import type { Command } from '@nestjs/cqrs';
import { Processor, UnconvertedProcessor } from '../domain/processor';
import { StoredEvent } from '../domain/stored-event';

export class HandlingProcessor {
  static from(processor: Processor | UnconvertedProcessor): Processor {
    return 'process' in processor ? processor : new HandlingProcessor(processor);
  }

  private constructor(private readonly unconverted: UnconvertedProcessor) {}

  eventTypes(): string[] {
    return this.unconverted.eventTypes();
  }

  async process(event: StoredEvent): Promise<Command<unknown>[]> {
    await this.unconverted.handle(event);
    return [];
  }
}
