import { INestApplication } from '@nestjs/common';
import { FakeStripe } from './fake-stripe';
import { Newcomer, PublishedVendor } from './published-vendor';
import { VendorApi } from './vendor-api';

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
}
