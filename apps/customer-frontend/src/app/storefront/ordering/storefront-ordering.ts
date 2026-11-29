import { Injectable, signal } from '@angular/core';

@Injectable()
export class StorefrontOrdering {
  readonly canTakePayments = signal(false).asReadonly();
}
