import { Checkpoint, InMemoryCheckpoint, InMemoryEventStore } from '@market-miam/event-sourcing';
import { Checkpoints, checkpointsContract, Progress } from './checkpoints.contract';

class InMemoryCheckpoints implements Checkpoints {
  named(name: string): Checkpoint {
    return new InMemoryCheckpoint(name);
  }

  progress(): Promise<Progress> {
    return Promise.resolve({ isBehind: () => false });
  }
}

checkpointsContract('InMemoryCheckpoints', () => {
  const checkpoints = new InMemoryCheckpoints();
  return {
    writer: new InMemoryEventStore(),
    checkpointNamed: (name) => checkpoints.named(name),
    checkpoints,
  };
});
