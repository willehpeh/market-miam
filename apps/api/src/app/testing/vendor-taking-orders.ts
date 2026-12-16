import { expect } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { eventually } from './api-postgres-app';
import { FakeStripe } from './fake-stripe';
import { legalIdentity } from './legal-identity';
import { OperatorApi } from './operator-api';
import { VendorApi } from './vendor-api';
import { Visitor } from './visitor';

export type Newcomer = { email: string; subdomain: string; name: string; dishes: object[]; schedule: object };

export class VendorTakingOrders {
  private constructor(
    readonly id: string,
    readonly subdomain: string,
    readonly accountId: string,
    readonly api: VendorApi,
  ) {}

  static async onboard(app: INestApplication, stripe: FakeStripe, { email, subdomain, name, dishes, schedule }: Newcomer): Promise<VendorTakingOrders> {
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
    await api.startPaymentAccountRegistration({ registrationId: `registration-${subdomain}`, accountToken: stripe.newAccountToken() }).expect(202);
    const accountId = await stripe.accountOpenedFor(onRecord.id);
    stripe.completeOnboarding(accountId);
    const ordering = await eventually(async () => (await new Visitor(app).ordering(subdomain)).body, (body) => body.canTakePayments === true);
    expect(ordering).toEqual({ canTakePayments: true });
    return new VendorTakingOrders(onRecord.id, subdomain, accountId, api);
  }
}
