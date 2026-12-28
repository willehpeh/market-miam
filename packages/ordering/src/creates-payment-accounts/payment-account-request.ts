import { Command } from '@nestjs/cqrs';

export interface PaymentAccountRequest {
  deliver(): Promise<Command<unknown>[]>;
}
