import { inject, Injectable, RESPONSE_INIT } from '@angular/core';
import { PageStatus } from './page-status';

@Injectable()
export class ResponsePageStatus implements PageStatus {
  private readonly response = inject(RESPONSE_INIT, { optional: true });

  notFound(): void {
    if (this.response) {
      this.response.status = 404;
    }
  }
}
