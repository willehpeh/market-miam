import { StripeApi } from '../ordering/stripe/stripe-api';

export type Notice = { type: string; context?: string; relatedObject: string };

type ListedEvent = { type: string; context?: string | null; related_object: { id: string } };

export class StripeNotices {
  constructor(
    private readonly stripe: StripeApi,
    private readonly withinMs: number,
    private readonly account?: string,
  ) {}

  async of(type: string, objectId: string): Promise<Notice | undefined> {
    const deadline = Date.now() + this.withinMs;
    let notice = await this.read(type, objectId);
    while (!notice && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      notice = await this.read(type, objectId);
    }
    return notice;
  }

  private async read(type: string, objectId: string): Promise<Notice | undefined> {
    const response = await this.stripe.get(`v2/core/events?object_id=${objectId}`, this.account);
    const { data } = (await response.json()) as { data: ListedEvent[] };
    const event = data.find((listed) => listed.type === type);
    return event && { type: event.type, context: event.context ?? undefined, relatedObject: event.related_object.id };
  }
}
