import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FindCustomerStorefront } from './find-customer-storefront';
import { CustomerStorefront, CustomerStorefrontItem, Editeur, UpcomingMarket } from './customer-storefront';
import { SubdomainRegistry } from '../subdomain-registry';
import { VendorStorefrontViews } from '../vendor-storefront-view';
import { CatalogueViewItem, CatalogueViews } from '../catalogue-view';
import { VendorLegalIdentityView, VendorLegalIdentityViews } from '../vendor-legal-identity-view';
import { FindUpcomingMarketDays, FindUpcomingMarketDaysHandler, MarketDayOccurrence } from '../market-schedule-view';
import { ItemId, VariantId } from '../catalogue';
import { DishAvailability } from '../market-day/dish-availability';

const MAX_UPCOMING = 5;

@QueryHandler(FindCustomerStorefront)
export class FindCustomerStorefrontHandler implements IQueryHandler<FindCustomerStorefront> {
  constructor(
    private readonly registry: SubdomainRegistry,
    private readonly storefronts: VendorStorefrontViews,
    private readonly catalogues: CatalogueViews,
    private readonly upcoming: FindUpcomingMarketDaysHandler,
    private readonly legalIdentities: VendorLegalIdentityViews,
  ) {}

  async execute(query: FindCustomerStorefront): Promise<CustomerStorefront | undefined> {
    const vendorId = await this.registry.vendorFor(query.subdomain);
    if (!vendorId) {
      return undefined;
    }
    const view = await this.storefronts.findByVendor(vendorId);
    if (!view || !view.published) {
      return { status: 'coming-soon', name: view?.name || null };
    }
    const catalogue = await this.catalogues.forVendor(vendorId);
    return {
      status: 'published',
      name: view.name,
      description: view.description,
      phone: view.phone,
      coverPhoto: view.imageReference || null,
      items: catalogue.items.map(item => this.asCustomerItem(item)),
      cartePricesVisible: view.cartePricesVisible,
      upcomingMarkets: await this.upcomingMarketsFor(vendorId),
      editeur: editeurFrom(await this.legalIdentities.findByVendor(vendorId)),
    };
  }

  // No end-of-day filter here: FindUpcomingMarketDays already drops days that have ended,
  // so what arrives is only what is still to come. Closed is the one temporal fact it does
  // not apply, because the vendor keeps the day to reopen it (decision 11) — the customer
  // reads it as over. Filtered before the cut, so a closed morning market does not cost
  // them their fifth day.
  private async upcomingMarketsFor(vendorId: string): Promise<UpcomingMarket[]> {
    const { marketDays } = await this.upcoming.execute(new FindUpcomingMarketDays(vendorId));
    return marketDays
      .filter(day => !day.closed)
      .slice(0, MAX_UPCOMING)
      .map(day => this.asUpcomingMarket(day));
  }

  private asCustomerItem(item: CatalogueViewItem): CustomerStorefrontItem {
    return {
      itemId: item.itemId,
      name: item.name,
      description: item.description,
      price: item.price,
      imageReference: item.imageReference,
      variants: item.variants,
      allergens: item.allergens,
    };
  }

  private asUpcomingMarket(day: MarketDayOccurrence): UpcomingMarket {
    return {
      marketId: day.marketId,
      date: day.date,
      weekday: day.day,
      marketName: day.market.name,
      startTime: day.startTime,
      endTime: day.endTime,
      street: day.market.streetAddress,
      town: day.market.town,
      pitch: day.market.pitch,
      cancelled: day.absent,
      // Decision 56: the occurrence carries clock truth alone, so the absence guard this
      // field has always documented — never true for an absent day — lands here instead.
      inProgress: !day.absent && day.phase === 'trading',
      items: day.items.map(item => this.asCustomerItem(item)),
      soldOutItemIds: day.items.filter(item => availabilityOf(item, day).isSoldOutAcross(variantIdsOf(item))).map(item => item.itemId),
      soldOutVariantIds: day.soldOutVariantIds,
      pause: day.pause,
    };
  }
}

function availabilityOf({ itemId }: CatalogueViewItem, day: MarketDayOccurrence): DishAvailability {
  const soldOutVariants = (day.soldOutVariantIds[itemId] ?? []).map(variantId => new VariantId(variantId));
  return new DishAvailability(new ItemId(itemId), day.soldOutItemIds.includes(itemId), soldOutVariants);
}

function variantIdsOf({ variants = [] }: CatalogueViewItem): VariantId[] {
  return variants.map(({ id }) => new VariantId(id));
}

// CompanyDetails and Mediator are all-or-nothing in the domain, so one field stands for each.
function editeurFrom(identity: VendorLegalIdentityView | undefined): Editeur | null {
  if (!identity) {
    return null;
  }
  const { legalForm, shareCapital, registryCity, legalRepresentative, mediatorName, mediatorUrl } = identity;
  return {
    legalName: identity.legalName,
    address: `${identity.street}, ${identity.codePostal} ${identity.town}`,
    siret: identity.siret,
    contactEmail: identity.contactEmail,
    phone: identity.phone,
    publicationDirector: legalRepresentative ?? identity.legalName,
    vatRegime: identity.vatRegime,
    vatNumber: identity.vatNumber,
    company: legalForm && shareCapital && registryCity
      ? { legalForm, shareCapital, registryCity, siren: identity.siren }
      : null,
    mediator: mediatorName && mediatorUrl ? { name: mediatorName, url: mediatorUrl } : null,
  };
}
