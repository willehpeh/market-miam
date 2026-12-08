import { LocalDate } from '@market-miam/common';
import { EventStore } from '@market-miam/event-sourcing';
import { CustomerDetailsErased } from './customer-details-erased';

export class CustomerDetailsErasures {
  constructor(private readonly store: EventStore) {}

  async record(through: LocalDate): Promise<void> {
    const erased: CustomerDetailsErased = { type: 'CustomerDetailsErased', payload: { through: through.value() }, version: 1 };
    await this.store.append(`ordering-customer-details-erasure/${through.value()}`, [erased], 0);
  }
}
