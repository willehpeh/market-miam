import { Option } from '@market-miam/common';
import { CustomerStorefront } from '@market-miam/market-days';
import { OnlineOrdersPauseView } from '@market-miam/ordering';
import { LegalNotice } from '@market-miam/vendors';

type Published = Extract<CustomerStorefront, { status: 'published' }>;
export type MarketWithItsPause = Published['upcomingMarkets'][number] & { pause?: OnlineOrdersPauseView };

export type PublishedStorefront = Omit<Published, 'upcomingMarkets'> & { upcomingMarkets: MarketWithItsPause[]; editeur: LegalNotice | null };
export type StorefrontAnswer = Exclude<CustomerStorefront, Published> | PublishedStorefront;

export abstract class Storefronts {
  abstract at(subdomain: string): Promise<Option<StorefrontAnswer>>;
}
