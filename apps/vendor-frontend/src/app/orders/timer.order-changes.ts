import { Injectable } from '@angular/core';
import { interval, map, Observable } from 'rxjs';
import { OrderChanges } from './order-changes';

@Injectable()
export class TimerOrderChanges implements OrderChanges {
  changes(): Observable<void> {
    return interval(15_000).pipe(map(() => undefined));
  }
}
