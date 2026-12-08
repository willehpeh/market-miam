import { LocalDate } from '@market-miam/common';
import { EventStore } from '@market-miam/event-sourcing';
import { CustomerDetailsErased } from './customer-details-erased';

export class CustomerDetailsErasures {
  constructor(private readonly store: EventStore) {}

  async record(through: LocalDate): Promise<void> {
    const streamId = `ordering-customer-details-erasure/${through.value()}`;
    const erased: CustomerDetailsErased = { type: 'CustomerDetailsErased', payload: { through: through.value() }, version: 1 };
    await this.store.append(streamId, [erased], 0).catch(async (error: unknown) => {
      if (await this.isRecorded(streamId)) {
        return;
      }
      throw error;
    });
  }

  private async isRecorded(streamId: string): Promise<boolean> {
    return (await this.store.load(streamId)).length > 0;
  }
}
