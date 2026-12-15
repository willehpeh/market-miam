export const PAYMENT_EVENT_TYPES = [
  'v1.checkout.session.completed',
  'v1.payment_intent.succeeded',
  'v1.payment_intent.canceled',
  'v1.refund.created',
  'v1.refund.updated',
  'v1.refund.failed',
  'v1.charge.dispute.funds_withdrawn',
  'v1.charge.dispute.closed',
] as const;
