import { InMemoryOperatorAlarms, InMemoryStalls, OperatorAlarms, Stalls } from '@market-miam/ordering';

class FindOperatorAlarms {}

class FindOperatorAlarmsHandler {
  constructor(
    private readonly alarms: OperatorAlarms,
    private readonly stalls: Stalls,
  ) {}

  async execute(_query: FindOperatorAlarms): Promise<unknown[]> {
    return [];
  }
}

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

    expect(await handler.execute(new FindOperatorAlarms())).toEqual([
      { kind: 'payment-captured-by-hand', subdomain: 'chez-lina', stall: 'Chez Lina', market: 'Marché de Belleville', date: '2026-11-21', raisedAt: '2026-11-21T11:55:00.000Z', paymentId: 'payment-id' },
      { kind: 'wrong-codes', subdomain: 'chez-lina', stall: 'Chez Lina', market: 'Marché de Belleville', date: '2026-11-21', raisedAt: '2026-11-21T11:50:00.000Z' },
    ]);
  });
});
