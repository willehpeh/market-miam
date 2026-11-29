import { MarketDetails } from '../market';
import { ScheduleDetails } from './schedule/schedule';

export type MarketScheduleParams = ScheduleDetails & {
  vendorId: string;
  market: MarketDetails;
};
