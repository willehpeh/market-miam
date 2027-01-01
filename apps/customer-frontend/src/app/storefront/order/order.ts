import { Observable } from 'rxjs';

export type OrderAddress = { marketId: string; date: string; orderId: string };

export type OrderLine = { name: string; variant?: string; quantity: number; total: number };

export type OrderContents = { lines: OrderLine[]; total: number };

export type PlacedState =
  | 'awaiting-answer'
  | 'accepted'
  | 'paid'
  | 'not-collected'
  | 'collected'
  | 'collected-without-code'
  | 'cancelled'
  | 'refused'
  | 'expired'
  | 'withdrawn'
  | 'released'
  | 'unpaid'
  | 'refused-by-closing'
  | 'refunded'
  | 'forfeited'
  | 'captured-by-hand'
  | 'disputed';

export type RanOut = { name: string; variant?: string };

export type PlacedOrder = (
  | { state: Exclude<PlacedState, 'awaiting-answer' | 'refused'>; code?: string }
  | { state: 'refused'; soldOut: RanOut }
  | { state: 'awaiting-answer'; answerBy: string; minutesToAnswer: number }
) &
  OrderContents;

export type AnswerDue = { by: string; minutes: number };

export type NotPlacedOrder = { state: 'not-placed'; reason: string };

export type FollowedOrder = PlacedOrder | NotPlacedOrder | { state: 'not-yet-known' } | { state: 'not-found' };

export type Cancellation = 'idle' | 'sending' | 'too-late' | 'not-sent';

export type CancelAnswer = 'cancelled' | 'too-late';

export const NOT_YET_KNOWN: FollowedOrder = { state: 'not-yet-known' };

const GIVE_UP_AFTER_MS = 2 * 60_000;

const STATES_CHANGING_ON_THEIR_OWN = ['not-yet-known', 'awaiting-answer', 'accepted'];

export function changesOnItsOwn(order: FollowedOrder): boolean {
  return STATES_CHANGING_ON_THEIR_OWN.includes(order.state);
}

export function givenUpAfter(order: FollowedOrder, waitedMs: number): FollowedOrder {
  return order.state === 'not-yet-known' && waitedMs >= GIVE_UP_AFTER_MS ? { state: 'not-found' } : order;
}

export function cancelled(order: FollowedOrder): FollowedOrder {
  return 'lines' in order ? { ...order, state: 'cancelled' } : order;
}

export function contentsOf(order: FollowedOrder): OrderContents | null {
  return 'lines' in order ? { lines: order.lines, total: order.total } : null;
}

export function ranOutOf(order: FollowedOrder): string | null {
  const soldOut = order.state === 'refused' ? order.soldOut : undefined;
  if (!soldOut) {
    return null;
  }
  return soldOut.variant === undefined ? soldOut.name : `${soldOut.name} · ${soldOut.variant}`;
}

export function codeInPairs(order: FollowedOrder): string | null {
  const code = 'code' in order ? order.code : undefined;
  return code ? (code.match(/.{1,2}/g) ?? []).join(' ') : null;
}

const PARIS_HOUR = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });

export function answerDue(order: FollowedOrder): AnswerDue | null {
  if (order.state !== 'awaiting-answer') {
    return null;
  }
  return { by: PARIS_HOUR.format(new Date(order.answerBy)).replace(':', 'h'), minutes: order.minutesToAnswer };
}

export abstract class Orders {
  abstract at(address: OrderAddress): Observable<FollowedOrder>;
  abstract cancel(address: OrderAddress): Observable<CancelAnswer>;
}
