import { LocalDate } from '@market-miam/common';
import { EventStore } from '@market-miam/event-sourcing';
import { OncePerStream } from '../once-per-stream';
import { CustomerDetailsErased } from './customer-details-erased';

export class CustomerDetailsErasures {
  private readonly streams: OncePerStream;

  constructor(store: EventStore) {
    this.streams = new OncePerStream(store);
  }

  async record(through: LocalDate): Promise<void> {
    const erased: CustomerDetailsErased = { type: 'CustomerDetailsErased', payload: { through: through.value() }, version: 1 };
    await this.streams.record(`ordering-customer-details-erasure/${through.value()}`, erased);
  }
}
