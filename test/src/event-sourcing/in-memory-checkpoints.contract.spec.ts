import { InMemoryCheckpoints, InMemoryEventStore } from '@market-miam/event-sourcing';
import { checkpointsContract } from './checkpoints.contract';

checkpointsContract('InMemoryCheckpoints', () => {
  const store = new InMemoryEventStore();
  const checkpoints = new InMemoryCheckpoints(store);
  return {
    writer: store,
    checkpointNamed: (name) => checkpoints.named(name),
    checkpoints,
  };
});
