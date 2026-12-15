export class ThinEvent {
  private constructor(private readonly fields: Record<string, unknown>) {}

  static accountChanged(id: string, type: string, accountId: string, created: string): ThinEvent {
    return new ThinEvent({
      id,
      object: 'v2.core.event',
      type,
      livemode: false,
      created,
      related_object: { id: accountId, type: 'v2.core.account', url: `/v2/core/accounts/${accountId}` },
    });
  }

  static checkoutCompleted(id: string, checkoutId: string, accountId: string, created: string): ThinEvent {
    return new ThinEvent({
      id,
      object: 'v2.core.event',
      type: 'v1.checkout.session.completed',
      livemode: false,
      created,
      context: accountId,
      related_object: { id: checkoutId, type: 'checkout.session', url: `/v1/checkout/sessions/${checkoutId}` },
    });
  }

  static paymentSucceeded(id: string, paymentId: string, accountId: string, created: string): ThinEvent {
    return new ThinEvent({
      id,
      object: 'v2.core.event',
      type: 'v1.payment_intent.succeeded',
      livemode: false,
      created,
      context: accountId,
      related_object: { id: paymentId, type: 'payment_intent', url: `/v1/payment_intents/${paymentId}` },
    });
  }

  with(changes: object): ThinEvent {
    return new ThinEvent({ ...this.fields, ...changes });
  }

  body(): string {
    return JSON.stringify(this.fields, null, 2);
  }
}
