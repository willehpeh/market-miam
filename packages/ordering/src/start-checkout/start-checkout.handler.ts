import { randomUUID } from 'node:crypto';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { Merchants } from '../merchant';
import { AcceptedTermsOfSale, Basket } from '../order';
import { Payments } from '../payments';
import { PublishedStorefronts } from '../published-storefronts';
import { TradingDays } from '../trading-days';
import { StartCheckout } from './start-checkout';

const CHECKOUT_LIFETIME_IN_MINUTES = 30;

@CommandHandler(StartCheckout)
export class StartCheckoutHandler implements ICommandHandler<StartCheckout> {
  constructor(
    private readonly storefronts: PublishedStorefronts,
    private readonly payments: Payments,
    private readonly tradingDays: TradingDays,
    private readonly merchants: Merchants,
    private readonly clock: Clock,
  ) {}

  async execute({ subdomain, marketId, basket: lines, acceptedTermsOfSale }: StartCheckout): Promise<string> {
    const basket = new Basket(lines);
    const termsOfSale = new AcceptedTermsOfSale(acceptedTermsOfSale);
    const vendor = await this.storefronts.vendorPublishingAt(subdomain);
    const date = this.clock.now().inParis().date().value();
    const [day, merchant] = await Promise.all([
      this.tradingDays.forVendorAtMarketOn(vendor, marketId, date),
      this.merchants.forVendor(vendor),
    ]);
    const quote = day.quote(basket);
    return merchant.startCheckout(
      {
        orderId: randomUUID(),
        vendorId: vendor.value(),
        marketId,
        date,
        lines: quote.lines(),
        expiresAt: this.clock.now().plusMinutes(CHECKOUT_LIFETIME_IN_MINUTES).value(),
        acceptedTermsOfSale: termsOfSale.value(),
      },
      this.payments,
    );
  }
}
