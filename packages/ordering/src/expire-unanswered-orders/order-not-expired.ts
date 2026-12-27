import { OrderId, VendorMarketDay } from '../order';

export type OrderNotExpired = { day: VendorMarketDay; orderId: OrderId; failure: unknown };
