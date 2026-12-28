import { Command } from '@nestjs/cqrs';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';

@CheckpointedProcessor('fake-processor')
export class FakeProcessor implements Processor {
  constructor(
    private readonly types: string[],
    private readonly commandsFor: (event: StoredEvent) => Command<unknown>[],
    private readonly callOutsideService: () => Promise<void> = () => Promise.resolve(),
  ) {}

  eventTypes(): string[] {
    return this.types;
  }

  async process(event: StoredEvent): Promise<Command<unknown>[]> {
    await this.callOutsideService();
    return this.commandsFor(event);
  }
}
