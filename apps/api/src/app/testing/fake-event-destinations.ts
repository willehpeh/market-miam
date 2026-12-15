import { EventDestinationId, EventDestinations } from '../ordering/stripe/event-destinations';

export class FakeEventDestinations implements EventDestinations {
  private readonly enabledEvents = new Map<string, string[]>();

  async setEvents(destination: EventDestinationId, types: string[]): Promise<void> {
    this.enabledEvents.set(destination.value(), types);
  }

  enabledEventsOf(destination: EventDestinationId): string[] {
    return this.enabledEvents.get(destination.value()) ?? [];
  }
}
