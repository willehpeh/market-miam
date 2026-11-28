import { Query } from '@nestjs/cqrs';

export class CanTakePayments extends Query<boolean> {
  constructor(public readonly subdomain: string) {
    super();
  }
}
