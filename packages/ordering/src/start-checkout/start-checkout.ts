import { Command } from '@nestjs/cqrs';
import { BasketLineSnapshot } from '../order';

export class StartCheckout extends Command<string> {
  constructor(
    readonly subdomain: string,
    readonly marketId: string,
    readonly basket: BasketLineSnapshot[],
    readonly acceptedTermsOfSale: string,
    readonly customerName?: string,
  ) { super(); }
}
