import { Command } from '@nestjs/cqrs';

export class OpenPaymentDashboard extends Command<string> {
  constructor(readonly vendorId: string) { super(); }
}
