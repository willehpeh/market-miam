import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryVendorAccounts } from '@market-miam/vendors';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { bootApiTestApp, FIXED_NOW, fixedClock } from '../testing/api-test-app';
import { testOperator } from '../testing/fake-operator-token-verifier';
import { OperatorApi } from '../testing/operator-api';
import { registerSpanCapture } from '../testing/span-capture';
import { VendorOnRecord } from '../testing/vendor-on-record';

const OPENS_ACCOUNTS = 'opens-vendor-accounts';

const exporter = registerSpanCapture();

const spansNamed = (name: string) =>
  exporter
    .getFinishedSpans()
    .filter((span) => span.name === name)
    .map(({ attributes }) => attributes);

describe("The operator's events set aside", () => {
  let app: INestApplication;
  let ops: OperatorApi;
  let vendorAccounts: InMemoryVendorAccounts;

  beforeEach(async () => {
    exporter.reset();
    vendorAccounts = new InMemoryVendorAccounts();
    app = await bootApiTestApp({ clock: fixedClock, vendorAccounts });
    ops = new OperatorApi(app);
  });

  afterEach(async () => {
    await app.close();
  });

  async function processorsTry(times: number): Promise<void> {
    for (let tries = 0; tries < times; tries++) {
      await app.get(Subscriptions).drain().catch(() => undefined);
    }
  }

  async function anInvitationSetAside(): Promise<{ marie: VendorOnRecord; position: number }> {
    vendorAccounts.refuseRequests();
    const marie = await ops.inviteVendor('marie@example.com');
    await processorsTry(7);
    const invited = await marie.recorded('VendorInvited');
    return { marie, position: invited?.globalPosition ?? 0 };
  }

  it('lists an event set aside with its processor, its tries, its error, and its event’s type and vendor', async () => {
    const { marie, position } = await anInvitationSetAside();

    await ops.eventsSetAside().expect(200, [
      {
        processor: OPENS_ACCOUNTS,
        position,
        tries: 7,
        setAsideAt: FIXED_NOW,
        error: { type: 'VendorAccountRequestRefusedError' },
        eventType: 'VendorInvited',
        vendorId: marie.id,
      },
    ]);
  });

  it('runs an event again once its cause is repaired, and takes it off the list', async () => {
    const { marie, position } = await anInvitationSetAside();
    vendorAccounts.comeBack();

    await ops.runAgain(OPENS_ACCOUNTS, position).expect(200, { outcome: 'handled' });

    await ops.eventsSetAside().expect(200, []);
    expect(vendorAccounts.all()).toEqual([{ email: 'marie@example.com', vendorId: marie.id }]);
  });

  it('keeps an event whose run fails again, with its new error, after that one try', async () => {
    const { position } = await anInvitationSetAside();
    vendorAccounts.goUnreachable();

    await ops.runAgain(OPENS_ACCOUNTS, position).expect(200, { outcome: 'failed' });

    const { body } = await ops.eventsSetAside().expect(200);
    expect(body).toMatchObject([{ processor: OPENS_ACCOUNTS, position, tries: 8, error: { type: 'VendorAccountsUnreachableError' } }]);
  });

  it('dismisses an event: it leaves the list and is never run', async () => {
    const { position } = await anInvitationSetAside();
    vendorAccounts.comeBack();

    await ops.dismiss(OPENS_ACCOUNTS, position).expect(204);

    await ops.eventsSetAside().expect(200, []);
    expect(vendorAccounts.all()).toEqual([]);
  });

  it('refuses to run again an event no longer on the list, and runs nothing', async () => {
    const { position } = await anInvitationSetAside();
    await ops.dismiss(OPENS_ACCOUNTS, position).expect(204);
    vendorAccounts.comeBack();

    await ops.runAgain(OPENS_ACCOUNTS, position).expect(404);

    expect(vendorAccounts.all()).toEqual([]);
  });

  it('refuses to dismiss an event no longer on the list', async () => {
    const { position } = await anInvitationSetAside();
    await ops.dismiss(OPENS_ACCOUNTS, position).expect(204);

    await ops.dismiss(OPENS_ACCOUNTS, position).expect(404);
  });

  it('traces a run again with the operator who asked for it, and how it ended', async () => {
    const { position } = await anInvitationSetAside();
    vendorAccounts.comeBack();

    await ops.runAgain(OPENS_ACCOUNTS, position).expect(200);

    expect(spansNamed('event set aside run again')).toEqual([
      { 'processor.name': OPENS_ACCOUNTS, 'event.position': position, 'operator.id': testOperator.operatorId, 'run.outcome': 'handled' },
    ]);
  });

  it('traces a dismissal with the operator who asked for it', async () => {
    const { position } = await anInvitationSetAside();

    await ops.dismiss(OPENS_ACCOUNTS, position).expect(204);

    expect(spansNamed('event set aside dismissed')).toEqual([
      { 'processor.name': OPENS_ACCOUNTS, 'event.position': position, 'operator.id': testOperator.operatorId },
    ]);
  });
});
