export class ThinEvent {
  private constructor(private readonly fields: Record<string, unknown>) {}

  static accountChanged(id: string, type: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onPlatform(id, type, created, { id: accountId, type: 'v2.core.account', url: `/v2/core/accounts/${accountId}` });
  }

  static accountPersonChanged(id: string, personId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onPlatform(id, 'v2.core.account_person.updated', created, { id: personId, type: 'v2.core.account_person', url: `/v2/core/accounts/${accountId}/persons/${personId}` });
  }

  static checkoutCompleted(id: string, checkoutId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onAccount(id, 'v1.checkout.session.completed', accountId, created, { id: checkoutId, type: 'checkout.session', url: `/v1/checkout/sessions/${checkoutId}` });
  }

  static paymentSucceeded(id: string, paymentId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onPayment(id, 'v1.payment_intent.succeeded', paymentId, accountId, created);
  }

  static paymentCanceled(id: string, paymentId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onPayment(id, 'v1.payment_intent.canceled', paymentId, accountId, created);
  }

  static refundChanged(id: string, type: string, refundId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onAccount(id, type, accountId, created, { id: refundId, type: 'refund', url: `/v1/refunds/${refundId}` });
  }

  static disputeChanged(id: string, type: string, disputeId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onAccount(id, type, accountId, created, { id: disputeId, type: 'dispute', url: `/v1/disputes/${disputeId}` });
  }

  private static onPayment(id: string, type: string, paymentId: string, accountId: string, created: string): ThinEvent {
    return ThinEvent.onAccount(id, type, accountId, created, { id: paymentId, type: 'payment_intent', url: `/v1/payment_intents/${paymentId}` });
  }

  static onPlatform(id: string, type: string, created: string, relatedObject: object): ThinEvent {
    return new ThinEvent({ id, object: 'v2.core.event', type, livemode: false, created, related_object: relatedObject });
  }

  static onAccount(id: string, type: string, accountId: string, created: string, relatedObject: object): ThinEvent {
    return new ThinEvent({ id, object: 'v2.core.event', type, livemode: false, created, context: accountId, related_object: relatedObject });
  }

  with(changes: object): ThinEvent {
    return new ThinEvent({ ...this.fields, ...changes });
  }

  body(): string {
    return JSON.stringify(this.fields, null, 2);
  }
}
