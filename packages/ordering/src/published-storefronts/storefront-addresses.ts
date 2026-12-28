import { Url } from '@market-miam/common';
import { OrderId } from '../order/order-id';
import { VendorMarketDay } from '../order/vendor-market-day';
import { Subdomain } from './subdomain';

export class StorefrontAddresses {
  constructor(private readonly homePattern: string) {}

  home(subdomain: Subdomain): Url {
    return this.pageAt(subdomain, '/');
  }

  basketAt(subdomain: Subdomain): Url {
    return this.pageAt(subdomain, '/panier');
  }

  privacyPolicyAt(subdomain: Subdomain): Url {
    return this.pageAt(subdomain, '/confidentialite');
  }

  orderPageAt(subdomain: Subdomain, marketDay: VendorMarketDay, orderId: OrderId): Url {
    const { marketId, date } = marketDay.value();
    return this.pageAt(subdomain, `/commande/${marketId}/${date}/${orderId.value()}`);
  }

  private pageAt(subdomain: Subdomain, path: string): Url {
    const address = new URL(this.homePattern.replace('{subdomain}', subdomain.value()));
    address.pathname = path;
    return new Url(address.toString());
  }
}
