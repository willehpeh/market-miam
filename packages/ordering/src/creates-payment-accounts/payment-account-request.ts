import { Command } from '@nestjs/cqrs';

export interface PaymentAccountRequest {
  send(): Promise<Command<unknown>[]>;
}
