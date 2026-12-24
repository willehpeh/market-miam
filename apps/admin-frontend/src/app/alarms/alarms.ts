import { Observable } from 'rxjs';

export type AlarmKind = 'wrong-codes' | 'payment-captured-by-hand';

export interface AlarmListing {
  kind: AlarmKind;
  vendorId: string;
  marketId: string;
  subdomain?: string;
  stall?: string;
  market?: string;
  date: string;
  raisedAt: string;
  paymentId?: string;
}

export abstract class Alarms {
  abstract list(): Observable<AlarmListing[]>;
}
