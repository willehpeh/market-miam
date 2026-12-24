export type OperatorAlarmKind = 'wrong-codes' | 'payment-captured-by-hand';

export type OperatorAlarm = {
  kind: OperatorAlarmKind;
  vendorId: string;
  marketId: string;
  date: string;
  raisedAt: string;
  paymentId?: string;
};
