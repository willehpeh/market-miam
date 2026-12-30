import { StoredEvent } from './stored-event';

export class EventPage {
  constructor(
    readonly events: StoredEvent[],
    readonly readTo: number,
  ) {}

  readBeyond(position: number): boolean {
    return this.readTo > position;
  }
}
