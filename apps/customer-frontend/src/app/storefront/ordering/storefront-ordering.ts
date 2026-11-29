import { computed, inject, Injectable } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { StorefrontHost } from '../../core/storefront-host';
import { StorefrontFacade } from '../storefront.facade';
import { live } from '../live-status';

@Injectable()
export class StorefrontOrdering {
  private readonly subdomain = inject(StorefrontHost).subdomain;
  private readonly storefront = inject(StorefrontFacade).view;
  private readonly live = computed(() => live(this.storefront()));
  private readonly answer = httpResource<{ canTakePayments: boolean }>(() =>
    this.live() ? { url: `${environment.apiBaseUrl}/api/public/storefront/${this.subdomain}/ordering` } : undefined,
  );
  readonly canTakePayments = computed(() => (this.answer.hasValue() ? this.answer.value().canTakePayments : false));
}
