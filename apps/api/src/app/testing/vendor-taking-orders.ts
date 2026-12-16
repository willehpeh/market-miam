import { INestApplication } from '@nestjs/common';
import { FakeStripe } from './fake-stripe';
import { Newcomer, PublishedVendor } from './published-vendor';
import { VendorApi } from './vendor-api';

export type ListedOrder = { orderId: string; number: number; customerName: string; state: string };

export class VendorTakingOrders {
  constructor(
    readonly id: string,
    readonly subdomain: string,
    readonly accountId: string,
    readonly api: VendorApi,
  ) {}

  static async onboard(app: INestApplication, stripe: FakeStripe, newcomer: Newcomer): Promise<VendorTakingOrders> {
    return (await PublishedVendor.publish(app, newcomer)).connectStripe(stripe);
  }

  async todaysOrders(marketId: string): Promise<ListedOrder[]> {
    return (await this.api.todaysOrders(marketId).expect(200)).body;
  }

  async orderIdOf(marketId: string, customerName: string): Promise<string> {
    const order = (await this.todaysOrders(marketId)).find((listed) => listed.customerName === customerName);
    if (!order) {
      throw new Error(`${this.subdomain} lists no order of ${customerName}`);
    }
    return order.orderId;
  }
}
