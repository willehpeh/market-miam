import { DestroyRef, inject, Injectable, Injector, Signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, map, merge, of, switchMap } from 'rxjs';
import { OrdersFacade } from './orders.facade';
import { OrderChanges } from './order-changes';

@Injectable()
export class TodaysOrdersReader {
  private readonly orders = inject(OrdersFacade);
  private readonly orderChanges = inject(OrderChanges);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  follow(marketIds: Signal<readonly string[]>): void {
    toObservable(marketIds, { injector: this.injector })
      .pipe(
        switchMap((ids) => (ids.length ? merge(of(undefined), this.orderChanges.changes()).pipe(map(() => ids)) : EMPTY)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((ids) => ids.forEach((id) => this.orders.load(id)));
  }
}
