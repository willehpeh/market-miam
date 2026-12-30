import { Checkpoints, DomainEvent, EventStore } from '@market-miam/event-sourcing';
import { beforeEach, describe, expect, it } from 'vitest';

export function checkpointsContract(
  implementationName: string,
  createSubject: () => {
    writer: EventStore;
    checkpoints: Checkpoints;
  },
): void {
  describe(`Checkpoints contract: ${implementationName}`, () => {
    let writer: EventStore;
    let checkpoints: Checkpoints;

    beforeEach(() => {
      ({ writer, checkpoints } = createSubject());
    });

    it('counts a subscription as behind until the checkpoint it hands out under that name reaches the last event', async () => {
      await writer.append('stream-1', [dummyEvent(), dummyEvent(), dummyEvent()], 0);
      const [, second, head] = await writer.load('stream-1');
      await checkpoints.named('at-the-head').advance(0, head.globalPosition);
      await checkpoints.named('part-way').advance(0, second.globalPosition);

      const progress = await checkpoints.progress();

      const behind = ['at-the-head', 'part-way', 'never-advanced'].filter((name) => progress.isBehind(name));
      expect(behind).toEqual(['part-way', 'never-advanced']);
    });

    it('counts a subscription as behind a log with events while no checkpoint is stored at all', async () => {
      await writer.append('stream-1', [dummyEvent()], 0);

      const progress = await checkpoints.progress();

      expect(progress.isBehind('never-advanced')).toBe(true);
    });
  });
}

function dummyEvent(): DomainEvent {
  return { type: 'Recorded', payload: {}, version: 1 };
}
