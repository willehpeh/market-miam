import { Observable } from 'rxjs';

export type OrderAddress = { marketId: string; date: string; orderId: string };

export type OrderLine = { name: string; variant?: string; quantity: number; total: number };

export type PlacedOrder = { state: string; code?: string; lines: OrderLine[]; total: number };

export type NotPlacedOrder = { state: 'not-placed'; reason: string };

export type FollowedOrder = PlacedOrder | NotPlacedOrder | { state: 'not-yet-known' };

const STATES_CHANGING_ON_THEIR_OWN = ['not-yet-known', 'awaiting-answer', 'accepted'];

export function changesOnItsOwn(order: FollowedOrder): boolean {
  return STATES_CHANGING_ON_THEIR_OWN.includes(order.state);
}

export abstract class Orders {
  abstract at(subdomain: string, address: OrderAddress): Observable<FollowedOrder>;
}
