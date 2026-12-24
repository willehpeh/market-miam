import { beforeEach, describe, expect, it } from 'vitest';
import { OperatorAlarm, OperatorAlarms, OperatorAlarmsStore } from '@market-miam/ordering';

type Store = OperatorAlarms & OperatorAlarmsStore;

const wrongCodes = (raisedAt: string): OperatorAlarm => ({ kind: 'wrong-codes', vendorId: 'v1', marketId: 'market-1', date: '2026-11-21', raisedAt });

const capturedByHand = (raisedAt: string): OperatorAlarm => ({
  kind: 'payment-captured-by-hand',
  vendorId: 'v1',
  marketId: 'market-1',
  date: '2026-11-21',
  raisedAt,
  paymentId: 'payment-1',
});

export function operatorAlarmsContract(name: string, create: () => Store): void {
  describe(`OperatorAlarms contract: ${name}`, () => {
    let alarms: Store;

    beforeEach(() => {
      alarms = create();
    });

    it('lists the alarms of both kinds, the newest first', async () => {
      await alarms.add(wrongCodes('2026-11-21T10:00:00.000Z'));
      await alarms.add(capturedByHand('2026-11-21T11:00:00.000Z'));
      await alarms.add(wrongCodes('2026-11-21T09:00:00.000Z'));

      expect(await alarms.newestFirst()).toEqual([
        capturedByHand('2026-11-21T11:00:00.000Z'),
        wrongCodes('2026-11-21T10:00:00.000Z'),
        wrongCodes('2026-11-21T09:00:00.000Z'),
      ]);
    });

    it('lists nothing once cleared', async () => {
      await alarms.add(wrongCodes('2026-11-21T10:00:00.000Z'));

      await alarms.clear();

      expect(await alarms.newestFirst()).toEqual([]);
    });
  });
}
