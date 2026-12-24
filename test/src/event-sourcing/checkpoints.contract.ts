import { Checkpoint, Checkpoints, DomainEvent, EventStore } from '@market-miam/event-sourcing';
import { beforeEach, describe, expect, it } from 'vitest';

export function checkpointsContract(
  implementationName: string,
  createSubject: () => {
    writer: EventStore;
    checkpointNamed: (name: string) => Checkpoint;
    checkpoints: Checkpoints;
  },
): void {
  describe(`Checkpoints contract: ${implementationName}`, () => {
    let writer: EventStore;
    let checkpointNamed: (name: string) => Checkpoint;
    let checkpoints: Checkpoints;

    beforeEach(() => {
      ({ writer, checkpointNamed, checkpoints } = createSubject());
    });

    it('tells which subscriptions are behind the head of the log, from their stored checkpoints', async () => {
      await writer.append('stream-1', [dummyEvent(), dummyEvent(), dummyEvent()], 0);
      const [, second, head] = await writer.load('stream-1');
      await checkpointNamed('at-the-head').advance(0, head.globalPosition);
      await checkpointNamed('part-way').advance(0, second.globalPosition);

      const progress = await checkpoints.progress();

      const behind = ['at-the-head', 'part-way', 'never-advanced'].filter((name) => progress.isBehind(name));
      expect(behind).toEqual(['part-way', 'never-advanced']);
    });

    it('counts a subscription as behind a log that holds events while no checkpoint is stored at all', async () => {
      await writer.append('stream-1', [dummyEvent()], 0);

      const progress = await checkpoints.progress();

      expect(progress.isBehind('never-advanced')).toBe(true);
    });
  });
}

function dummyEvent(): DomainEvent {
  return { type: 'Recorded', payload: {}, version: 1 };
}
