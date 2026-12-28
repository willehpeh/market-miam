import type { Command } from '@nestjs/cqrs';
import { Checkpoint } from '../ports/checkpoint';
import { CommandGateway } from '../ports/command-gateway';
import { Events } from '../ports/events';
import { FailedEvents } from '../ports/failed-events';
import { LineageIds } from '../domain/lineage-ids';
import { Processor, UnconvertedProcessor } from '../domain/processor';
import { StoredEvent } from '../domain/stored-event';
import { Tries } from '../domain/tries';
import { Lineage } from '../ports/lineage';
import { Subscription } from '../ports/subscription';
import { UnitOfWork } from '../ports/unit-of-work';
import { AdvanceCheckpoint, EventStoreCursor } from './event-store-cursor';
import { HandlingProcessor } from './handling-processor';
import { SpanMetadata } from './span-metadata';
import { SubscriptionTracing } from './subscription-tracing';

interface Options {
  tries: Tries;
  failedEvents: FailedEvents;
  commands?: CommandGateway;
  lineage?: Lineage;
  unitOfWork?: UnitOfWork;
  name?: string;
  spanMetadata?: SpanMetadata;
}

export class ProcessorSubscription implements Subscription {
  private readonly cursor: EventStoreCursor;
  private readonly processor: Processor;
  private readonly commands: CommandGateway;
  private readonly lineage: Lineage;
  private readonly tries: Tries;
  private readonly failedEvents: FailedEvents;
  private readonly unitOfWork: UnitOfWork;
  private readonly tracing: SubscriptionTracing;

  constructor(
    events: Events,
    processor: Processor | UnconvertedProcessor,
    checkpoint: Checkpoint,
    { tries, failedEvents, commands = noCommands, lineage = new Lineage(), unitOfWork = UnitOfWork.none(), name = 'subscription', spanMetadata = SpanMetadata.none() }: Options,
  ) {
    this.cursor = new EventStoreCursor(events, checkpoint);
    this.processor = HandlingProcessor.from(processor);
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

  handleAgain(event: StoredEvent): Promise<void> {
    return this.continuing(event, async () => {
      const commands = await this.processor.process(event);
      await this.unitOfWork.transaction(() => this.send(commands));
    });
  }

  private continuing(event: StoredEvent, work: () => Promise<void>): Promise<void> {
    return this.lineage.run(LineageIds.continuedFrom(event), work);
  }

  private async processOrSetAside(event: StoredEvent, advance: AdvanceCheckpoint): Promise<void> {
    let checkpointLost = false;
    try {
      await this.tracing.handling(event, async () => {
        const commands = await this.processor.process(event);
        await this.unitOfWork.transaction(async () => {
          await this.send(commands);
          await advance().catch((conflict: unknown) => {
            checkpointLost = true;
            throw conflict;
          });
        });
      });
    } catch (failure) {
      const spent = checkpointLost ? undefined : this.tries.spentBy(event, failure);
      if (!spent) {
        throw failure;
      }
      await this.unitOfWork.transaction(async () => {
        await this.failedEvents.add(spent);
        await advance();
      });
    }
  }

  private async send(commands: Command<unknown>[]): Promise<void> {
    for (const command of commands) {
      await this.commands.execute(command);
    }
  }
}

const noCommands: CommandGateway = {
  execute: (command) => Promise.reject(new Error(`No command gateway to send ${command.constructor.name}`)),
};
