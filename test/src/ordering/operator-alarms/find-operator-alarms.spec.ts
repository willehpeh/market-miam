import { FindOperatorAlarmsHandler, InMemoryOperatorAlarms, InMemoryStalls } from '@market-miam/ordering';

describe('FindOperatorAlarms', () => {
  let alarms: InMemoryOperatorAlarms;
  let stalls: InMemoryStalls;
  let handler: FindOperatorAlarmsHandler;

  beforeEach(() => {
    alarms = new InMemoryOperatorAlarms();
    stalls = new InMemoryStalls();
    stalls.open({ vendorId: 'vendor-id', marketId: 'market-id', name: 'Chez Lina', market: 'Marché de Belleville', subdomain: 'chez-lina' });
    handler = new FindOperatorAlarmsHandler(alarms, stalls);
  });

  it('answers each alarm with its stall’s subdomain and name and its market’s name, the newest first', async () => {
    await alarms.add({ kind: 'wrong-codes', vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', raisedAt: '2026-11-21T11:50:00.000Z' });
    await alarms.add({ kind: 'payment-captured-by-hand', vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', raisedAt: '2026-11-21T11:55:00.000Z', paymentId: 'payment-id' });

    expect(await handler.execute()).toEqual([
      { kind: 'payment-captured-by-hand', vendorId: 'vendor-id', marketId: 'market-id', subdomain: 'chez-lina', stall: 'Chez Lina', market: 'Marché de Belleville', date: '2026-11-21', raisedAt: '2026-11-21T11:55:00.000Z', paymentId: 'payment-id' },
      { kind: 'wrong-codes', vendorId: 'vendor-id', marketId: 'market-id', subdomain: 'chez-lina', stall: 'Chez Lina', market: 'Marché de Belleville', date: '2026-11-21', raisedAt: '2026-11-21T11:50:00.000Z' },
    ]);
  });
  it('answers an alarm whose stall can no longer be found with its vendor’s and its market’s IDs', async () => {
    await alarms.add({ kind: 'wrong-codes', vendorId: 'vendor-gone', marketId: 'market-id', date: '2026-11-21', raisedAt: '2026-11-21T11:50:00.000Z' });

    expect(await handler.execute()).toEqual([
      { kind: 'wrong-codes', vendorId: 'vendor-gone', marketId: 'market-id', date: '2026-11-21', raisedAt: '2026-11-21T11:50:00.000Z' },
    ]);
  });
});
