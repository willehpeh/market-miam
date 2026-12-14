import { Command } from '@nestjs/cqrs';

export class MarkVariantAsAvailable extends Command<void> {
  constructor(
    readonly vendorId: string,
    readonly itemId: string,
    readonly variantId: string,
    readonly marketId: string,
    readonly date: string,
  ) { super(); }
}
