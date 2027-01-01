import { environment } from '../../environments/environment';
import { CustomerStorefront, Editeur } from './customer-storefront';
import { CatalogueItem } from './items/catalogue-item';
import { OnlineOrdersPause, UpcomingMarket } from './markets/upcoming-market';
import { allergensLine } from './items/allergens';
import { DishPrice, priceOf } from './items/dish-price';
import { NO_AVAILABILITY, SoldOutVariants, VariantAvailability } from './items/variant-availability';
import { Euros } from '../core/euros';
import { Weekday } from '@market-miam/common';

export type FormatViewModel = { id: string; name: string; description: string; price?: Euros; soldOut?: boolean };

export type ItemViewModel = {
  itemId: string;
  name: string;
  description: string;
  // On the featured market's menu, and on the carte when the vendor shows carte prices.
  // The two figures differ on purpose: the featured card names what that market charges,
  // while the carte — tied to no market — can only name the catalogue price. The days
  // below the featured one are a schedule rather than a menu, so they name nothing.
  price: DishPrice;
  variants?: FormatViewModel[];
  photo: { src: string; srcset: string } | null;
  // What the sheet says under "Allergènes": their names, none of the 14, or ask the traiteur.
  allergens: string;
  // Only ever set on a market day's items — the carte has no availability to speak of.
  // A variant dish greys whole once every variant is sold out, Market Days listing it (decision 9).
  soldOut?: boolean;
};

// The format of a dish the day offers in one format alone: named on its row, chosen as its sheet opens.
export function onlyFormatOf({ variants = [] }: ItemViewModel): FormatViewModel | undefined {
  return variants.length === 1 ? variants[0] : undefined;
}

export type MarketViewModel = {
  // The day itself, kept so a market can be tracked by which market it is rather than by
  // where it sits in the list: the live refresh rebuilds this array every minute, and a
  // positional key rebinds every card below a day that drops off.
  marketId: string;
  date: string;
  weekday: string;
  day: string;
  month: string;
  marketName: string;
  hours: string;
  address: string;
  cancelled: boolean;
  inProgress: boolean;
  // The market's name and where it stands, on one line for the status.
  place: string;
  town: string;
  // "mardi 6 janv.", for a market named by its date.
  fullDate: string;
  opensToday: boolean;
  // When the day ends, in the hours' format, for "jusqu'à 13h".
  closesAt: string;
  // Full items, so the featured card can render the same cards as the carte and open the
  // same sheet. The upcoming list draws only their names — only the featured market's items
  // are priced, so there is no figure for those rows to have drawn.
  items: ItemViewModel[];
  // Online orders paused on the live day, and when they resume, in the hours' format; null for a pause until the
  // vendor resumes.
  pause?: PauseViewModel;
};

export type PauseViewModel = { resumesAt: string | null; lastsToTheClose: boolean };

export type StorefrontViewModel =
  | {
      status: 'published';
      name: string;
      description: string;
      phone: string;
      coverReference: string | null;
      // Absolute Open Graph / Twitter card image, cropped to the 1200×630 the
      // crawlers expect — null when the vendor has no cover photo yet.
      socialImageUrl: string | null;
      items: ItemViewModel[];
      upcomingMarkets: MarketViewModel[];
      editeur: Editeur | null;
      // Under the franchise en base (art. 293 B du CGI), every price shown says TVA does not apply.
      vatExempt: boolean;
    }
  | {
      status: 'coming-soon';
      name: string | null;
    };

export type PublishedStorefrontViewModel = Extract<StorefrontViewModel, { status: 'published' }>;

export function publishedStorefront(view: StorefrontViewModel | null): PublishedStorefrontViewModel | null {
  return view?.status === 'published' ? view : null;
}

export function featuredMarket(view: StorefrontViewModel | null): MarketViewModel | undefined {
  return view?.status === 'published' ? view.upcomingMarkets[0] : undefined;
}

export function toViewModel(storefront: CustomerStorefront): StorefrontViewModel {
  if (storefront.status === 'coming-soon') {
    return storefront;
  }
  return {
    status: 'published',
    name: storefront.name,
    description: storefront.description,
    phone: storefront.phone,
    coverReference: storefront.coverPhoto,
    socialImageUrl: storefront.coverPhoto ? cloudinaryUrl(storefront.coverPhoto, 'c_fill,w_1200,h_630,q_auto,f_auto') : null,
    items: storefront.items.map((item) => toItemViewModel(item, storefront.cartePricesVisible, NO_AVAILABILITY)),
    // Index 0 is the featured day, as featuredMarket() reads it. That card is where the trip
    // gets decided — at home, before setting out, which is exactly when a price is worth knowing.
    upcomingMarkets: storefront.upcomingMarkets.map((market, index) => toMarketViewModel(market, index === 0)),
    editeur: storefront.editeur,
    vatExempt: storefront.editeur?.vatRegime === 'franchise',
  };
}

function cloudinaryUrl(reference: string, transform: string): string {
  return `https://res.cloudinary.com/${environment.cloudinary.cloudName}/image/upload/${transform}/${reference}`;
}

// One 4:3 crop in a ladder of widths, and the browser picks per slot. The card and the
// sheet share the candidates, so opening a sheet reuses the photo its card already
// loaded — a second hand-picked URL here is what made the sheet flash the previous item.
const ITEM_PHOTO_WIDTHS = [400, 800, 1200, 1600];

function itemPhoto(reference: string): { src: string; srcset: string } {
  const candidate = (width: number) => cloudinaryUrl(reference, `c_fill,w_${width},h_${(width * 3) / 4},q_auto,f_auto`);
  return {
    src: candidate(800),
    srcset: ITEM_PHOTO_WIDTHS.map((width) => `${candidate(width)} ${width}w`).join(', '),
  };
}

// One mapping for both the carte and a market day's menu — they are the same catalogue
// items, and an item must not read differently depending on which section it lands in,
// beyond whether a market is charging for it there.
function toItemViewModel(item: CatalogueItem, priced: boolean, availability: VariantAvailability): ItemViewModel {
  const photo = item.imageReference ? itemPhoto(item.imageReference) : null;
  return {
    itemId: item.itemId,
    name: item.name,
    description: item.description,
    photo,
    allergens: allergensLine(item.allergens),
    ...priceOf(item, priced, availability),
  };
}

// ponytail: French single-region labels, keyed off the DTO's own weekday + date parts
// (no Date parsing → no timezone drift). Localise via Intl only when a second locale appears.
const PARIS_TIME = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const MONTHS = ['JANV', 'FÉVR', 'MARS', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC'];

const SHORT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function badgeFor(code: string): string {
  return Weekday.named(code).at(0)?.abbreviation().toUpperCase() ?? '';
}

function toMarketViewModel(market: UpcomingMarket, featured: boolean): MarketViewModel {
  const [, month, day] = market.date.split('-');
  return {
    marketId: market.marketId,
    date: market.date,
    weekday: badgeFor(market.weekday),
    day: String(Number(day)),
    month: MONTHS[Number(month) - 1] ?? '',
    marketName: market.marketName,
    hours: marketHours(market),
    address: [market.street, market.town].filter(Boolean).join(', '),
    cancelled: market.cancelled,
    inProgress: market.inProgress,
    place: [market.marketName, market.street, market.town].filter(Boolean).join(', '),
    town: market.town,
    fullDate: `${Weekday.named(market.weekday).at(0)?.label().toLowerCase() ?? ''} ${Number(day)} ${SHORT_MONTHS[Number(month) - 1] ?? ''}`.trim(),
    opensToday: market.opensToday ?? false,
    closesAt: formatHour(market.endTime),
    // Flagged in place, never re-sorted: shuffling rows under a reader's thumb is worse
    // than a dead row (decision 7).
    items: market.items.map(item => ({ ...toItemViewModel(item, featured, new SoldOutVariants(market.soldOutVariantIds[item.itemId] ?? [])), soldOut: market.soldOutItemIds.includes(item.itemId) })),
    pause: pauseOf(market.pause, market.endTime),
  };
}

function pauseOf(pause: OnlineOrdersPause | undefined, marketEnd: string | undefined): PauseViewModel | undefined {
  if (!pause) {
    return undefined;
  }
  switch (pause.kind) {
    case 'timed': {
      const resumes = PARIS_TIME.format(new Date(pause.until));
      return { resumesAt: formatHour(resumes), lastsToTheClose: resumes === marketEnd };
    }
    case 'until-resumed':
      return { resumesAt: null, lastsToTheClose: false };
    case 'none':
      return undefined;
  }
}

function marketHours(market: UpcomingMarket): string {
  const start = formatHour(market.startTime);
  const end = formatHour(market.endTime);
  return start && end ? `${start} – ${end}` : start || end;
}

function formatHour(time?: string): string {
  if (!time) {
    return '';
  }
  const [hour, minute] = time.split(':');
  return minute === '00' ? `${Number(hour)}h` : `${Number(hour)}h${minute}`;
}
