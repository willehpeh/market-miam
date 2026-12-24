import { OperatorAlarmKind } from './operator-alarm';

export type ListedOperatorAlarm = {
  kind: OperatorAlarmKind;
  subdomain: string;
  stall: string;
  market: string;
  date: string;
  raisedAt: string;
  paymentId?: string;
};
