import { Observable, Subject } from 'rxjs';
import { OrderChanges } from './order-changes';

export class FakeOrderChanges implements OrderChanges {
  private readonly changed = new Subject<void>();

  changes(): Observable<void> {
    return this.changed;
  }

  change(): void {
    this.changed.next();
  }

  watched(): boolean {
    return this.changed.observed;
  }
}
