import { FailedEvents } from '../../ports/failed-events';
import { FailedEventsUnreachableError } from './failed-events-unreachable.error';

export class InMemoryFailedEvents implements FailedEvents {
  private readonly listed: number[] = [];
  private reachable = true;

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  add(position: number): Promise<void> {
    if (!this.reachable) {
      return Promise.reject(new FailedEventsUnreachableError());
    }
    this.listed.push(position);
    return Promise.resolve();
  }

  entries(): { position: number }[] {
    return this.listed.map((position) => ({ position }));
  }

  positions(): number[] {
    return [...this.listed];
  }
}
