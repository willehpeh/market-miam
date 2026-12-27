import { Observable } from 'rxjs';

export interface EventSetAside {
  processor: string;
  position: number;
  tries: number;
  setAsideAt: string;
  error: { type: string; code?: string };
  eventType: string;
  vendorId?: string;
}

export abstract class EventsSetAside {
  abstract list(): Observable<EventSetAside[]>;
  abstract runAgain(event: EventSetAside): Observable<void>;
  abstract dismiss(event: EventSetAside): Observable<void>;
}
