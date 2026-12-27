import { FailedEvent } from '../../domain/failed-event';
import { FailedEvents } from '../../ports/failed-events';
import { FailedEventsUnreachableError } from './failed-events-unreachable.error';

export class InMemoryFailedEvents implements FailedEvents {
  private listed: FailedEvent[] = [];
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

  all(): Promise<FailedEvent[]> {
    return Promise.resolve([...this.listed].sort(bySettingAside));
  }

  remove(processor: string, position: number): Promise<void> {
    this.listed = this.listed.filter((entry) => entry.processor !== processor || entry.position !== position);
    return Promise.resolve();
  }

  positions(): number[] {
    return this.listed.map(({ position }) => position);
  }
}

function bySettingAside(one: FailedEvent, other: FailedEvent): number {
  return one.setAsideAt.localeCompare(other.setAsideAt) || one.position - other.position || one.processor.localeCompare(other.processor);
}
