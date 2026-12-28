import { EventHandler } from '../ports/event-handler';
import { StoredEvent } from './stored-event';

export interface Processor extends EventHandler {
  /**
   * Runs outside any transaction and may run more than once for the same event:
   * every call and every write it makes must be safe to repeat (ADR 0084).
   */
  handle(event: StoredEvent): void | Promise<void>;
}
