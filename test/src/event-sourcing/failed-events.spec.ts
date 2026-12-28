import { Command } from '@nestjs/cqrs';
import {
  Checkpoint,
  CheckpointConflictError,
  DomainEvent,
  InMemoryCheckpoint,
  InMemoryEventStore,
  InMemoryFailedEvents,
  Outages,
  ProcessorSubscription,
  Subscription,
  Tries,
} from '@market-miam/event-sourcing';
import { beforeEach, describe, expect, it } from 'vitest';
import { clockAt } from '../clock-at';
import { FakeCommandGateway } from '../fake-command-gateway';
import { answeringNoCommands } from '../processor-subscription';
import { FakeProcessor } from './fake-processor';
import { FakeEventHandler } from './fake-event-handler';

class PaymentsUnreachableError extends Error {}

class CaptureRefusedError extends Error {
  override readonly name = 'CaptureRefusedError';
  readonly code = 'card_declined';
}

describe('A processor whose handler fails on an event', () => {
  let store: InMemoryEventStore;
  let handler: FakeEventHandler;
  let failedEvents: InMemoryFailedEvents;
  let outages: Outages;
  let processor: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    handler = new FakeEventHandler(['OrderAccepted']);
    failedEvents = new InMemoryFailedEvents();
    outages = new Outages();
    const clock = clockAt('2026-12-27');
    processor = new ProcessorSubscription(store, answeringNoCommands(handler), new InMemoryCheckpoint('captures-payments'), {
      name: 'captures-payments',
      tries: Tries.upTo(7, { outages, clock }),
      failedEvents,
      commands: new FakeCommandGateway(),
    });
  });

  it("sets aside an event that fails seven times, and handles the next vendor's event", async () => {
    await store.append('marie', [orderAccepted()], 0);
    await store.append('paul', [orderAccepted()], 0);
    handler.failOn('marie');

    await poll(processor, 7);

    const [maries] = await store.load('marie');
    expect(failedEvents.positions()).toEqual([maries.globalPosition]);
    expect(handler.handled().map((event) => event.streamId)).toEqual(['paul']);
  });

  it('handles an event that succeeds on its seventh try, setting nothing aside', async () => {
    await store.append('marie', [orderAccepted()], 0);
    handler.failOn('marie');
    await poll(processor, 6);

    handler.recover();
    await poll(processor, 1);

    expect(handler.handled().map((event) => event.streamId)).toEqual(['marie']);
    expect(failedEvents.positions()).toEqual([]);
  });

  it('sets nothing aside during an outage, however many tries, and handles the event once the outage ends', async () => {
    outages.add(PaymentsUnreachableError);
    await store.append('marie', [orderAccepted()], 0);
    handler.failOn('marie', new PaymentsUnreachableError());
    await poll(processor, 8);

    handler.recover();
    await poll(processor, 1);

    expect(failedEvents.positions()).toEqual([]);
    expect(handler.handled().map((event) => event.streamId)).toEqual(['marie']);
  });

  it("stays on the failing event while the list can't be written, then sets it aside and goes on", async () => {
    await store.append('marie', [orderAccepted()], 0);
    await store.append('paul', [orderAccepted()], 0);
    handler.failOn('marie');
    failedEvents.goUnreachable();
    await poll(processor, 7);
    const handledWithoutTheList = handler.handled();

    failedEvents.comeBack();
    await poll(processor, 1);

    const [maries] = await store.load('marie');
    expect(handledWithoutTheList).toEqual([]);
    expect(failedEvents.positions()).toEqual([maries.globalPosition]);
    expect(handler.handled().map((event) => event.streamId)).toEqual(['paul']);
  });

  it('takes an event it set aside off the list once that event is run again and succeeds', async () => {
    await store.append('marie', [orderAccepted()], 0);
    handler.failOn('marie');
    await poll(processor, 7);
    const [maries] = await store.load('marie');

    handler.recover();
    await processor.runAgain(maries);

    expect(failedEvents.positions()).toEqual([]);
    expect(handler.handled().map((event) => event.streamId)).toEqual(['marie']);
  });

  it('lists the event set aside with its processor, its position, the tries, the time and what the error was', async () => {
    await store.append('marie', [orderAccepted()], 0);
    handler.failOn('marie', new CaptureRefusedError('Stripe refused the card of marie@example.fr'));

    await poll(processor, 7);

    const [maries] = await store.load('marie');
    expect(await failedEvents.all()).toEqual([
      {
        processor: 'captures-payments',
        position: maries.globalPosition,
        tries: 7,
        setAsideAt: '2026-12-27T09:00:00.000Z',
        error: { type: 'CaptureRefusedError', code: 'card_declined' },
      },
    ]);
  });
});

class RecordCapture extends Command<void> {
  constructor(readonly vendor: string) {
    super();
  }
}

const recordsCaptures = (): FakeProcessor => new FakeProcessor(['OrderAccepted'], (event) => [new RecordCapture(event.streamId)]);

class StubCheckpoint implements Checkpoint {
  read(): Promise<number> {
    return Promise.resolve(0);
  }

  advance(from: number): Promise<void> {
    return Promise.reject(new CheckpointConflictError('captures-payments', from));
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

describe('A processor whose command fails for an event', () => {
  it("sets aside an event whose command fails seven times, and sends the next vendor's command", async () => {
    const store = new InMemoryEventStore();
    const failedEvents = new InMemoryFailedEvents();
    const capturesRecorded: string[] = [];
    const commands = new FakeCommandGateway().handling(RecordCapture, {
      execute: ({ vendor }) => (vendor === 'marie' ? Promise.reject(new CaptureRefusedError()) : Promise.resolve(void capturesRecorded.push(vendor))),
    });
    const processor = new ProcessorSubscription(store, recordsCaptures(), new InMemoryCheckpoint('captures-payments'), {
      name: 'captures-payments',
      tries: Tries.upTo(7, { outages: new Outages(), clock: clockAt('2026-12-27') }),
      failedEvents,
      commands,
    });
    await store.append('marie', [orderAccepted()], 0);
    await store.append('paul', [orderAccepted()], 0);

    await poll(processor, 7);

    const [maries] = await store.load('marie');
    expect(failedEvents.positions()).toEqual([maries.globalPosition]);
    expect(capturesRecorded).toEqual(['paul']);
  });
});

describe('A processor that finds another api instance has already handled its event', () => {
  it('counts no failed try and sets nothing aside, however many times it happens', async () => {
    const store = new InMemoryEventStore();
    const failedEvents = new InMemoryFailedEvents();
    const commands = new FakeCommandGateway().handling(RecordCapture, { execute: () => Promise.resolve() });
    const alwaysSecond = new ProcessorSubscription(store, recordsCaptures(), new StubCheckpoint(), {
      name: 'captures-payments',
      tries: Tries.upTo(7, { outages: new Outages(), clock: clockAt('2026-12-27') }),
      failedEvents,
      commands,
    });
    await store.append('marie', [orderAccepted()], 0);

    await poll(alwaysSecond, 8);

    expect(failedEvents.positions()).toEqual([]);
  });
});

function orderAccepted(): DomainEvent {
  return { type: 'OrderAccepted', payload: {}, version: 1 };
}

async function poll(subscription: Subscription, times: number): Promise<void> {
  for (let tries = 0; tries < times; tries++) {
    await subscription.poll().catch(() => undefined);
  }
}
