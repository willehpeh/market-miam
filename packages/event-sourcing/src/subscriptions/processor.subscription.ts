import { Checkpoint } from './checkpoint';
import { CommandGateway } from '../gateways/command-gateway';
import { Events } from '../event-store/events';
import { FailedEvents } from '../failed-events/failed-events';
import { LineageIds } from '../lineage/lineage-ids';
import { Processor } from './processor';
import { StoredEvent } from '../event-store/stored-event';
import { Tries } from '../failed-events/tries';
import { CurrentLineage } from '../lineage/current-lineage';
import { Subscription } from './subscription';
import { UnitOfWork } from '../unit-of-work/unit-of-work';
import { AdvanceCheckpoint, EventStoreCursor } from './event-store-cursor';
import { SpanMetadata } from '../tracing/span-metadata';
import { SubscriptionTracing } from './subscription-tracing';

interface Options {
  tries: Tries;
  failedEvents: FailedEvents;
  commands: CommandGateway;
  lineage?: CurrentLineage;
  unitOfWork?: UnitOfWork;
  name: string;
  spanMetadata?: SpanMetadata;
}

export class ProcessorSubscription implements Subscription {
  private readonly cursor: EventStoreCursor;
  private readonly name: string;
  private readonly commands: CommandGateway;
  private readonly lineage: CurrentLineage;
  private readonly tries: Tries;
  private readonly failedEvents: FailedEvents;
  private readonly unitOfWork: UnitOfWork;
  private readonly tracing: SubscriptionTracing;

  constructor(
    events: Events,
    private readonly processor: Processor,
    checkpoint: Checkpoint,
    { tries, failedEvents, commands, lineage = new CurrentLineage(), unitOfWork = UnitOfWork.none(), name, spanMetadata = SpanMetadata.none() }: Options,
  ) {
    this.cursor = new EventStoreCursor(events, checkpoint);
    this.name = name;
    this.commands = commands;
    this.lineage = lineage;
    this.tries = tries;
    this.failedEvents = failedEvents;
    this.unitOfWork = unitOfWork;
    this.tracing = new SubscriptionTracing(name, spanMetadata);
  }

  poll(): Promise<void> {
    return this.tracing.poll(this.cursor, () =>
      this.cursor.deliverEach(this.processor.eventTypes(), (event, advance) => this.continuing(event, () => this.processOrSetAside(event, advance))),
    );
  }

  runAgain(event: StoredEvent): Promise<void> {
    return this.continuing(event, () => this.processThen(event, () => this.failedEvents.remove(this.name, event.globalPosition)));
  }

  private continuing(event: StoredEvent, work: () => Promise<void>): Promise<void> {
    return this.lineage.run(LineageIds.continuedFrom(event), work);
  }

  private async processOrSetAside(event: StoredEvent, advance: AdvanceCheckpoint): Promise<void> {
    let advancesRefused: unknown[];
    try {
      advancesRefused = await this.tracing.handling(event, () => this.advancesRefusedAfterProcessing(event, advance));
    } catch (failure) {
      const spent = this.tries.spentBy(event, failure);
      if (!spent) {
        throw failure;
      }
      return this.unitOfWork.transaction(async () => {
        await this.failedEvents.add({ processor: this.name, ...spent });
        await advance();
      });
    }
    if (advancesRefused.length > 0) {
      throw advancesRefused[0];
    }
  }

  private async advancesRefusedAfterProcessing(event: StoredEvent, advance: AdvanceCheckpoint): Promise<unknown[]> {
    const refusals: unknown[] = [];
    const advanceOrKeepItsRefusal = () =>
      advance().catch((refusal: unknown) => {
        refusals.push(refusal);
        throw refusal;
      });
    await this.processThen(event, advanceOrKeepItsRefusal).catch((failure: unknown) => {
      if (!refusals.includes(failure)) {
        throw failure;
      }
    });
    return refusals;
  }

  private async processThen(event: StoredEvent, commitWithItsCommands: () => Promise<void>): Promise<void> {
    const commands = await this.processor.process(event);
    await this.unitOfWork.transaction(async () => {
      for (const command of commands) {
        await this.commands.execute(command);
      }
      await commitWithItsCommands();
    });
  }
}
