import { FollowedOrder } from './order';

export type OrderFrame =
  | 'sending'
  | 'waiting'
  | 'accepted'
  | 'code'
  | 'handed-over'
  | 'not-collected'
  | 'cancelled-by-you'
  | 'not-taken'
  | 'payment-refused'
  | 'ran-out'
  | 'sold-out'
  | 'ordering-closed'
  | 'refunded'
  | 'disputed'
  | 'not-found';

const FRAME_BY_STATE: Record<Exclude<FollowedOrder['state'], 'not-placed' | 'refused'>, OrderFrame> = {
  'not-yet-known': 'sending',
  'awaiting-answer': 'waiting',
  accepted: 'accepted',
  paid: 'code',
  collected: 'handed-over',
  'collected-without-code': 'handed-over',
  'not-collected': 'not-collected',
  cancelled: 'cancelled-by-you',
  expired: 'not-taken',
  withdrawn: 'not-taken',
  released: 'not-taken',
  unpaid: 'payment-refused',
  'refused-by-closing': 'not-taken',
  refunded: 'refunded',
  forfeited: 'refunded',
  'captured-by-hand': 'refunded',
  disputed: 'disputed',
  'not-found': 'not-found',
};

const FRAMES_LEADING_BACK: OrderFrame[] = ['cancelled-by-you', 'not-taken', 'payment-refused', 'ran-out', 'sold-out', 'ordering-closed', 'not-found'];

export function leadsBackToTheStorefront(frame: OrderFrame): boolean {
  return FRAMES_LEADING_BACK.includes(frame);
}

const FRAMES_PAID_FOR: OrderFrame[] = ['code', 'handed-over', 'not-collected'];

export function isPaidFor(frame: OrderFrame): boolean {
  return FRAMES_PAID_FOR.includes(frame);
}

export function frameOf(order: FollowedOrder): OrderFrame {
  if (order.state === 'not-placed') {
    return order.reason === 'sold-out' ? 'sold-out' : 'ordering-closed';
  }
  if (order.state === 'refused') {
    return 'ran-out';
  }
  return FRAME_BY_STATE[order.state];
}

export type StepStatus = 'done' | 'current' | 'to-come';

const STEPS_BY_FRAME: Partial<Record<OrderFrame, StepStatus[]>> = {
  sending: ['current', 'to-come', 'to-come'],
  waiting: ['done', 'current', 'to-come'],
  accepted: ['done', 'done', 'to-come'],
  code: ['done', 'done', 'current'],
  'handed-over': ['done', 'done', 'done'],
};

export function stepsOf(frame: OrderFrame): StepStatus[] | null {
  return STEPS_BY_FRAME[frame] ?? null;
}
