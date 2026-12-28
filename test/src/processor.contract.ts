import { describe, expect, it } from 'vitest';
import { InMemoryEventStore, Processor, StoredEvent } from '@market-miam/event-sourcing';

interface ProcessorUnderContract {
  store: () => InMemoryEventStore;
  processor: () => Processor;
  examples: Record<string, () => void | Promise<void>>;
}

const EVERY_EVENT = 10_000;

async function lastOf(eventType: string, store: InMemoryEventStore): Promise<StoredEvent> {
  const [event] = (await store.loadFrom(0, EVERY_EVENT)).filter(({ type }) => type === eventType).slice(-1);
  expect(event, `the example of ${eventType} stores no ${eventType}`).toBeDefined();
  return event;
}

export function processorContract(name: string, { store, processor, examples }: ProcessorUnderContract): void {
  describe(`Processor contract: ${name} is safe to repeat`, () => {
    it('has an example of every event type it handles, so a new one cannot arrive unproved', () => {
      expect(Object.keys(examples).sort()).toEqual([...processor().eventTypes()].sort());
    });

    it.each(Object.keys(examples))('handles %s a second time without failing, and records nothing new', async (eventType) => {
      await examples[eventType]();
      const event = await lastOf(eventType, store());
      const handling = processor();

      await handling.handle(event);
      const recordedTheFirstTime = [...store().newEvents()];
      await handling.handle(event);

      expect(store().newEvents()).toEqual(recordedTheFirstTime);
    });
  });
}
