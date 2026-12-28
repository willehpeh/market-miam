import type { Command } from '@nestjs/cqrs';
import { EventHandler } from '../ports/event-handler';
import { StoredEvent } from './stored-event';

export interface Processor {
  eventTypes(): string[];

  /**
   * Runs outside any transaction, and may run more than once for the same event:
   * every call it makes must be safe to repeat. The commands it answers are sent
   * once, in the transaction that moves its checkpoint (ADR 0084).
   */
  process(event: StoredEvent): Promise<Command<unknown>[]>;
}

export type UnconvertedProcessor = EventHandler;
