import { InMemoryFailedEvents } from '@market-miam/event-sourcing';
import { failedEventsContract } from './failed-events.contract';

failedEventsContract('InMemoryFailedEvents', () => new InMemoryFailedEvents());
