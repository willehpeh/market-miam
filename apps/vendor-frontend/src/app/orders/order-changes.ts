import { Observable } from 'rxjs';

// "Something changed" in today's orders: the live screen re-reads them on each. A timer for
// now; server-sent events later swap the adapter, not the screen (plan, *Live updates*).
export abstract class OrderChanges {
  abstract changes(): Observable<void>;
}
