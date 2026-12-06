import { Observable } from 'rxjs';

export abstract class OrderChanges {
  abstract changes(): Observable<void>;
}
