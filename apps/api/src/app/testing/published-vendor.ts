import { expect } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { eventually } from './api-postgres-app';
import { FakeStripe } from './fake-stripe';
import { legalIdentity } from './legal-identity';
import { OperatorApi } from './operator-api';
import { VendorApi } from './vendor-api';
import { VendorTakingOrders } from './vendor-taking-orders';
import { Visitor } from './visitor';

export type Newcomer = { email: string; subdomain: string; name: string; dishes: object[]; schedule: object };

export class PublishedVendor {
  private constructor(
    private readonly app: INestApplication,
    readonly id: string,
    readonly subdomain: string,
    readonly api: VendorApi,
  ) {}

  static async publish(app: INestApplication, { email, subdomain, name, dishes, schedule }: Newcomer): Promise<PublishedVendor> {
    const ops = new OperatorApi(app);
    const onRecord = await ops.inviteVendor(email);
    const history = await eventually(() => onRecord.history(), (events) => events.some((event) => event.type === 'VendorAccountOpened'));
    expect(history.map((event) => event.type)).toContain('VendorAccountOpened');
    await ops.assignSubdomain(onRecord.id, subdomain).expect(204);
    const api = new VendorApi(app, onRecord.id, email);
    await api.register().expect(201);
    expect(await eventually(async () => (await api.storefront()).status, (status) => status === 200)).toBe(200);
    await api.editStorefront({ name, description: 'Cuisine du marché' }).expect(200);
    await api.setCoverPhoto(1).expect(200);
    for (const dish of dishes) {
      await api.addItem(dish).expect(201);
    }
    await api.registerSchedule(schedule).expect(201);
    await api.provideLegalIdentity({ ...legalIdentity('franchise'), legalName: name, contactEmail: email }).expect(200);
    await api.publish().expect(204);
    expect(await eventually(async () => (await new Visitor(app).ordering(subdomain)).status, (status) => status === 200)).toBe(200);
    return new PublishedVendor(app, onRecord.id, subdomain, api);
  }

  async connectStripe(stripe: FakeStripe, registrationId = `registration-${this.subdomain}`): Promise<VendorTakingOrders> {
    await this.api.startPaymentAccountRegistration({ registrationId, accountToken: stripe.newAccountToken() }).expect(202);
    const accountId = await stripe.accountOpenedFor(this.id);
    stripe.completeOnboarding(accountId);
    const ordering = await eventually(async () => (await new Visitor(this.app).ordering(this.subdomain)).body, (body) => body.canTakePayments === true);
    expect(ordering).toEqual({ canTakePayments: true });
    return new VendorTakingOrders(this.id, this.subdomain, accountId, this.api);
  }
}
