import { FollowedOrder, PlacedState } from './order';
import { frameOf } from './order-frame';

const placed = (state: Exclude<PlacedState, 'awaiting-answer' | 'refused'>): FollowedOrder => ({ state, lines: [], total: 0 });

describe('Order frame', () => {
  it.each<[string, FollowedOrder, string]>([
    ['not-yet-known', { state: 'not-yet-known' }, 'sending'],
    ['awaiting-answer', { state: 'awaiting-answer', answerBy: '2026-06-23T10:52:00.000Z', minutesToAnswer: 7, lines: [], total: 0 }, 'waiting'],
    ['accepted', placed('accepted'), 'accepted'],
    ['paid', placed('paid'), 'code'],
    ['collected', placed('collected'), 'handed-over'],
    ['collected-without-code', placed('collected-without-code'), 'handed-over'],
    ['not-collected', placed('not-collected'), 'not-collected'],
    ['cancelled', placed('cancelled'), 'cancelled-by-you'],
    ['refused', { state: 'refused', soldOut: { name: 'Pizza' }, lines: [], total: 0 }, 'ran-out'],
    ['expired', placed('expired'), 'not-taken'],
    ['withdrawn', placed('withdrawn'), 'not-taken'],
    ['released', placed('released'), 'not-taken'],
    ['unpaid', placed('unpaid'), 'payment-refused'],
    ['refused-by-closing', placed('refused-by-closing'), 'not-taken'],
    ['not-placed, sold-out', { state: 'not-placed', reason: 'sold-out' }, 'sold-out'],
    ['not-placed, closed', { state: 'not-placed', reason: 'closed' }, 'ordering-closed'],
    ['not-placed, not-yet-open', { state: 'not-placed', reason: 'not-yet-open' }, 'ordering-closed'],
    ['not-placed, ended', { state: 'not-placed', reason: 'ended' }, 'ordering-closed'],
    ['not-placed, not-taking-orders', { state: 'not-placed', reason: 'not-taking-orders' }, 'ordering-closed'],
    ['not-placed, paused', { state: 'not-placed', reason: 'paused' }, 'ordering-closed'],
    ['refunded', placed('refunded'), 'refunded'],
    ['forfeited', placed('forfeited'), 'refunded'],
    ['captured-by-hand', placed('captured-by-hand'), 'refunded'],
    ['disputed', placed('disputed'), 'disputed'],
    ['not-found', { state: 'not-found' }, 'not-found'],
  ])('shows an order %s in the %s frame', (_, order, frame) => {
    expect(frameOf(order)).toBe(frame);
  });
});
