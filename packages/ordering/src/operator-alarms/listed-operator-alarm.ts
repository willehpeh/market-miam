import { OperatorAlarmKind } from './operator-alarm';

export type ListedOperatorAlarm = {
  kind: OperatorAlarmKind;
  vendorId: string;
  marketId: string;
  subdomain?: string;
  stall?: string;
  market?: string;
  date: string;
  raisedAt: string;
  paymentId?: string;
};
