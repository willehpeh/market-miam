import { FailedEvent } from '../../domain/failed-event';
import { FailedEvents } from '../../ports/failed-events';
import { FailedEventsUnreachableError } from './failed-events-unreachable.error';

export class InMemoryFailedEvents implements FailedEvents {
  private readonly listed: FailedEvent[] = [];
  private reachable = true;

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  add(entry: FailedEvent): Promise<void> {
    if (!this.reachable) {
      return Promise.reject(new FailedEventsUnreachableError());
    }
    this.listed.push(entry);
    return Promise.resolve();
  }

  entries(): FailedEvent[] {
    return [...this.listed];
  }

  positions(): number[] {
    return this.listed.map(({ position }) => position);
  }
}
