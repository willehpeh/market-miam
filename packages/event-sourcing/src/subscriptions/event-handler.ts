import { StoredEvent } from '../event-store/stored-event';

export interface EventHandler {
  handle(event: StoredEvent): void | Promise<void>;
  eventTypes(): string[];
}
