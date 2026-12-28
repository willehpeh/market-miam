import type { Command } from '@nestjs/cqrs';
import { CommandGateway } from '@market-miam/event-sourcing';

export class StubCommandGateway implements CommandGateway {
  execute<R>(command: Command<R>): Promise<R> {
    return Promise.reject(new Error(`No handler for ${command.constructor.name}`));
  }
}
