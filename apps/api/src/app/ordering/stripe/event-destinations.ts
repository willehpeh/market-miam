import { EventDestinationId } from './event-destination-id';

export abstract class EventDestinations {
  abstract setEvents(destination: EventDestinationId, types: string[]): Promise<void>;
}
