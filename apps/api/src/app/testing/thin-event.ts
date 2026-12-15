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
    return ThinEvent.onAccount(id, 'v1.checkout.session.completed', accountId, created, { id: checkoutId, type: 'checkout.session', url: `/v1/checkout/sessions/${checkoutId}` });
  }

  static paymentSucceeded(id: string, paymentId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onAccount(id, 'v1.payment_intent.succeeded', accountId, created, { id: paymentId, type: 'payment_intent', url: `/v1/payment_intents/${paymentId}` });
  }

  static paymentCanceled(id: string, paymentId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onAccount(id, 'v1.payment_intent.canceled', accountId, created, { id: paymentId, type: 'payment_intent', url: `/v1/payment_intents/${paymentId}` });
  }

  private static onAccount(id: string, type: string, accountId: string, created: string, relatedObject: object): ThinEvent {
    return new ThinEvent({ id, object: 'v2.core.event', type, livemode: false, created, context: accountId, related_object: relatedObject });
  }

  with(changes: object): ThinEvent {
    return new ThinEvent({ ...this.fields, ...changes });
  }

  body(): string {
    return JSON.stringify(this.fields, null, 2);
  }
}
