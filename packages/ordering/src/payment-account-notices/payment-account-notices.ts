import { EventStore } from '@market-miam/event-sourcing';
import { OncePerStream } from '../once-per-stream';
import { PaymentAccountUpdateDetected } from './events';

export type Notice = PaymentAccountUpdateDetected['payload'];

export class PaymentAccountNotices {
  private readonly streams: OncePerStream;

  constructor(store: EventStore) {
    this.streams = new OncePerStream(store);
  }

  async recordUpdate({ noticeId, accountId }: Notice): Promise<void> {
    const detected: PaymentAccountUpdateDetected = { type: 'PaymentAccountUpdateDetected', payload: { noticeId, accountId }, version: 1 };
    await this.streams.record(`ordering-payment-account-notice-${noticeId}`, detected);
  }
}
