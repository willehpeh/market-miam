import { FailedEvents } from '../../ports/failed-events';

export class InMemoryFailedEvents implements FailedEvents {
  private readonly listed: number[] = [];

  add(position: number): Promise<void> {
    this.listed.push(position);
    return Promise.resolve();
  }

  positions(): number[] {
    return [...this.listed];
  }
}
