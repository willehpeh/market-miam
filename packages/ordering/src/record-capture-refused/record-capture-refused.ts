import { Command } from '@nestjs/cqrs';

export class RecordCaptureRefused extends Command<void> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly orderId: string,
    readonly refusedAt: string,
  ) { super(); }
}
