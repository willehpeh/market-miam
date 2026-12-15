import { PaymentsUnreachableError } from '@market-miam/ordering';
import { EventDestinationId } from './event-destination-id';
import { EventDestinations } from './event-destinations';

export class FakeEventDestinations implements EventDestinations {
  private readonly enabledEvents = new Map<string, string[]>();
  private reachable = true;
  private tries = 0;

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  async setEvents(destination: EventDestinationId, types: string[]): Promise<void> {
    this.tries += 1;
    if (!this.reachable) {
      throw new PaymentsUnreachableError();
    }
    this.enabledEvents.set(destination.value(), types);
  }

  enabledEventsOf(destination: EventDestinationId): string[] {
    return this.enabledEvents.get(destination.value()) ?? [];
  }

  attempts(): number {
    return this.tries;
  }
}
