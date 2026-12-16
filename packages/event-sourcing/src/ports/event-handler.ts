import { StoredEvent } from '../domain/stored-event';

export interface EventHandler {
  handle(event: StoredEvent): void | Promise<void>;
  eventTypes(): string[];
}
