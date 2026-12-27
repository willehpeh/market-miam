import { FailedEvent } from '@market-miam/event-sourcing';
import { beforeEach, describe, expect, it } from 'vitest';

interface ListedFailedEvents {
  add(entry: FailedEvent): Promise<void>;
  all(): Promise<FailedEvent[]>;
}

export function failedEventsContract(implementationName: string, createFailedEvents: () => ListedFailedEvents): void {
  describe(`FailedEvents contract: ${implementationName}`, () => {
    let failedEvents: ListedFailedEvents;

    beforeEach(() => {
      failedEvents = createFailedEvents();
    });

    it('lists nothing before any event is set aside', async () => {
      expect(await failedEvents.all()).toEqual([]);
    });

    it('lists an event set aside as it was given, an error without a code included', async () => {
      const coded = entry({ position: 4, error: { type: 'CaptureRefusedByStripeError', code: 'card_declined' } });
      const uncoded = entry({ position: 9, error: { type: 'TypeError' } });

      await failedEvents.add(coded);
      await failedEvents.add(uncoded);

      expect(await failedEvents.all()).toEqual([coded, uncoded]);
    });

    it('lists the events in the order they were set aside, whatever their positions', async () => {
      const later = entry({ position: 3, setAsideAt: '2026-12-27T10:00:00.000Z' });
      const earlier = entry({ position: 8, setAsideAt: '2026-12-27T09:00:00.000Z' });

      await failedEvents.add(later);
      await failedEvents.add(earlier);

      expect(await failedEvents.all()).toEqual([earlier, later]);
    });

    it('lists one event once for each processor that set it aside', async () => {
      const captures = entry({ processor: 'captures-payments' });
      const emails = entry({ processor: 'emails-customers' });

      await failedEvents.add(captures);
      await failedEvents.add(emails);

      expect(await failedEvents.all()).toEqual([captures, emails]);
    });
  });
}

function entry(overrides: Partial<FailedEvent>): FailedEvent {
  return {
    processor: 'captures-payments',
    position: 1,
    tries: 7,
    setAsideAt: '2026-12-27T09:00:00.000Z',
    error: { type: 'Error' },
    ...overrides,
  };
}
