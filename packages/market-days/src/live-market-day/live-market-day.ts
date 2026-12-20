import { MarketDayPhase } from '../market-schedule-view/market-day-clock';

export type LiveDish = {
  itemId: string;
  name: string;
  price?: number;
  variants?: { id: string; name: string; price: number; soldOut: boolean }[];
  vatBasisPoints?: number;
  soldOut: boolean;
};

export type LiveMarketDay = {
  dishes: LiveDish[];
  closed: boolean;
  phase: MarketDayPhase;
  takesOrders: boolean;
  usualVatRateSet: boolean;
  endsAt: string;
};
