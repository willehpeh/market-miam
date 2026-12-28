import { Command } from '@nestjs/cqrs';
import { beforeEach, describe, expect, it } from 'vitest';
import { DateClock } from '@market-miam/common';
import {
  Checkpoint,
  CheckpointedProcessor,
  DomainEvent,
  FailedEvent,
  FailedEvents,
  InMemoryCheckpoint,
  InMemoryEventStore,
  InMemoryFailedEvents,
  InMemoryUnitOfWork,
  Outages,
  Processor,
  ProcessorSubscription,
  ProjectionSubscription,
  Tries,
} from '@market-miam/event-sourcing';
import { FakeCommandGateway } from '../fake-command-gateway';
import { processorSubscription } from '../processor-subscription';

const orderAccepted = (): DomainEvent => ({ type: 'OrderAccepted', payload: {}, version: 1 });

class RecordCapture extends Command<void> {}

@CheckpointedProcessor('captures-payments')
class FakeProcessor implements Processor {
  constructor(private readonly callOutsideService: () => Promise<void>) {}

  eventTypes(): string[] {
    return ['OrderAccepted'];
  }

  async process(): Promise<Command<unknown>[]> {
    await this.callOutsideService();
    return [new RecordCapture()];
  }
}

class SpyCheckpoint implements Checkpoint {
  private readonly inner = new InMemoryCheckpoint('captures-payments');
  private readonly transactionOpenAtEachAdvance: boolean[] = [];

  constructor(private readonly unitOfWork: InMemoryUnitOfWork) {}

  read(): Promise<number> {
    return this.inner.read();
  }

  advance(from: number, to: number): Promise<void> {
    this.transactionOpenAtEachAdvance.push(this.unitOfWork.isOpen());
    return this.inner.advance(from, to);
  }

  reset(): Promise<void> {
    return this.inner.reset();
  }

  advancedInATransaction(): boolean[] {
    return this.transactionOpenAtEachAdvance;
  }
}

class SpyFailedEvents implements FailedEvents {
  private readonly inner = new InMemoryFailedEvents();
  private readonly transactionOpenAtEachAdd: boolean[] = [];
  private readonly transactionOpenAtEachRemoval: boolean[] = [];

  constructor(private readonly unitOfWork: InMemoryUnitOfWork) {}

  add(entry: FailedEvent): Promise<void> {
    this.transactionOpenAtEachAdd.push(this.unitOfWork.isOpen());
    return this.inner.add(entry);
  }

  all(): Promise<FailedEvent[]> {
    return this.inner.all();
  }

  remove(processor: string, position: number): Promise<void> {
    this.transactionOpenAtEachRemoval.push(this.unitOfWork.isOpen());
    return this.inner.remove(processor, position);
  }

  removedInATransaction(): boolean[] {
    return this.transactionOpenAtEachRemoval;
  }

  addedInATransaction(): boolean[] {
    return this.transactionOpenAtEachAdd;
  }
}

describe('What runs inside a database transaction when an event is handled', () => {
  let store: InMemoryEventStore;
  let unitOfWork: InMemoryUnitOfWork;

  beforeEach(async () => {
    store = new InMemoryEventStore();
    unitOfWork = new InMemoryUnitOfWork();
    await store.append('marie', [orderAccepted()], 0);
  });

  it('a projection updates its view and saves its new position in one transaction', async () => {
    let transactionOpenWhileUpdating: boolean | undefined;
    const projection = {
      eventTypes: () => ['OrderAccepted'],
      handle: async () => {
        transactionOpenWhileUpdating = unitOfWork.isOpen();
      },
      reset: () => Promise.resolve(),
    };
    const checkpoint = new SpyCheckpoint(unitOfWork);

    await new ProjectionSubscription(store, projection, checkpoint, { unitOfWork }).poll();

    expect(transactionOpenWhileUpdating).toBe(true);
    expect(checkpoint.advancedInATransaction()).toEqual([true]);
    expect(unitOfWork.transactionsOpened()).toBe(1);
  });

  it('a processor calls an outside service with no transaction open, so a slow service keeps no database connection busy', async () => {
    let transactionOpenDuringTheCall: boolean | undefined;
    const processor = new FakeProcessor(async () => {
      transactionOpenDuringTheCall = unitOfWork.isOpen();
    });
    const commands = new FakeCommandGateway().handling(RecordCapture, { execute: () => Promise.resolve() });

    await processorSubscription(store, processor, new InMemoryCheckpoint('captures-payments'), { unitOfWork, commands }).poll();

    expect(transactionOpenDuringTheCall).toBe(false);
  });

  it('a processor’s commands are sent and its new position saved in one transaction, after its call', async () => {
    let transactionOpenForTheCommand: boolean | undefined;
    const commands = new FakeCommandGateway().handling(RecordCapture, {
      execute: async () => {
        transactionOpenForTheCommand = unitOfWork.isOpen();
      },
    });
    const checkpoint = new SpyCheckpoint(unitOfWork);

    await processorSubscription(store, new FakeProcessor(() => Promise.resolve()), checkpoint, { unitOfWork, commands }).poll();

    expect(transactionOpenForTheCommand).toBe(true);
    expect(checkpoint.advancedInATransaction()).toEqual([true]);
    expect(unitOfWork.transactionsOpened()).toBe(1);
  });

  it('a processor’s position stays where it was when its call fails, so the event is tried again', async () => {
    const checkpoint = new InMemoryCheckpoint('captures-payments');
    const failing = new FakeProcessor(() => Promise.reject(new Error('Stripe refused')));

    await processorSubscription(store, failing, checkpoint, { unitOfWork }).poll().catch(() => undefined);

    expect(await checkpoint.read()).toBe(0);
  });

  it('an event set aside is written to the list and the processor’s new position saved in one transaction', async () => {
    const failedEvents = new SpyFailedEvents(unitOfWork);
    const checkpoint = new SpyCheckpoint(unitOfWork);
    const failing = new FakeProcessor(() => Promise.reject(new Error('Stripe refused')));
    const setAsideOnTheFirstFailure = Tries.upTo(1, { processor: 'captures-payments', outages: new Outages(), clock: new DateClock() });

    await new ProcessorSubscription(store, failing, checkpoint, { tries: setAsideOnTheFirstFailure, failedEvents, commands: new FakeCommandGateway(), unitOfWork }).poll();

    expect(failedEvents.addedInATransaction()).toEqual([true]);
    expect(checkpoint.advancedInATransaction()).toEqual([true]);
    expect(unitOfWork.transactionsOpened()).toBe(1);
  });

  it('an event set aside and run again has its commands sent and its entry taken off the list in one transaction, after its call', async () => {
    let transactionOpenDuringTheCall: boolean | undefined;
    let transactionOpenForTheCommand: boolean | undefined;
    const processor = new FakeProcessor(async () => {
      transactionOpenDuringTheCall = unitOfWork.isOpen();
    });
    const commands = new FakeCommandGateway().handling(RecordCapture, {
      execute: async () => {
        transactionOpenForTheCommand = unitOfWork.isOpen();
      },
    });
    const failedEvents = new SpyFailedEvents(unitOfWork);
    const [setAside] = await store.loadFrom(0, 1);
    await failedEvents.add({ processor: 'captures-payments', position: setAside.globalPosition, tries: 7, setAsideAt: '2026-12-28T09:00:00.000Z', error: { type: 'Error' } });
    const tries = Tries.upTo(7, { processor: 'captures-payments', outages: new Outages(), clock: new DateClock() });
    const subscription = new ProcessorSubscription(store, processor, new InMemoryCheckpoint('captures-payments'), {
      name: 'captures-payments',
      tries,
      failedEvents,
      unitOfWork,
      commands,
    });

    await subscription.runAgain(setAside);

    expect(transactionOpenDuringTheCall).toBe(false);
    expect(transactionOpenForTheCommand).toBe(true);
    expect(failedEvents.removedInATransaction()).toEqual([true]);
    expect(unitOfWork.transactionsOpened()).toBe(1);
    expect(await failedEvents.all()).toEqual([]);
  });
});
