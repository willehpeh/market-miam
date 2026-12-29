import { InMemoryCheckpoints, InMemoryEventStore } from '@market-miam/event-sourcing';
import { checkpointsContract } from './checkpoints.contract';

checkpointsContract('InMemoryCheckpoints', () => {
  const store = new InMemoryEventStore();
  return { writer: store, checkpoints: new InMemoryCheckpoints(store) };
});
