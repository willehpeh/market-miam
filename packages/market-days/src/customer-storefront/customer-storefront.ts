
export type CustomerStorefrontItem = {
  itemId: string;
  name: string;
  description: string;
  price?: number;
  imageReference: string;
  variants?: { id: string; name: string; description: string; price: number }[];
  allergens: string[] | null;
};

export type UpcomingMarket = {
  marketId: string;
  date: string;
  weekday: string;
  marketName: string;
  startTime?: string;
  endTime?: string;
  street?: string;
  town: string;
  pitch?: string;
  cancelled: boolean;
  // The market is happening right now — the "En cours" badge. Never true for a
  // cancelled day.
  inProgress: boolean;
  // The market is today and has not opened yet: the storefront says "aujourd'hui" from this, never from its own clock.
  opensToday: boolean;
  // The day's menu, joined from the catalogue upstream; empty when nothing is planned
  // or the day is cancelled.
  items: CustomerStorefrontItem[];
  // Which of those items sold out during service — the customer card greys them in place.
  soldOutItemIds: string[];
  soldOutVariantIds: Record<string, string[]>;
};

export type CustomerStorefront =
  | {
      status: 'published';
      name: string;
      description: string;
      phone: string;
      coverPhoto: string | null;
      items: CustomerStorefrontItem[];
      // Whether the carte draws the prices it is carrying. The vendor's choice, opted in
      // by default; every price stays in the payload either way, and the featured market
      // card is not governed by it — that figure is the market's, not the carte's.
      cartePricesVisible: boolean;
      upcomingMarkets: UpcomingMarket[];
      // Null until the vendor provides their legal identity.
    }
  | {
      status: 'coming-soon';
      name: string | null;
    };
