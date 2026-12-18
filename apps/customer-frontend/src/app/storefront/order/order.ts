import { Observable } from 'rxjs';

export type OrderAddress = { marketId: string; date: string; orderId: string };

export type OrderLine = { name: string; variant?: string; quantity: number; total: number };

export type PlacedOrder = { state: string; code?: string; lines: OrderLine[]; total: number };

export type FollowedOrder = PlacedOrder | { state: 'not-yet-known' };

export abstract class Orders {
  abstract at(subdomain: string, address: OrderAddress): Observable<FollowedOrder>;
}
