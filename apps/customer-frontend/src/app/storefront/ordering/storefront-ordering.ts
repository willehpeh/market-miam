import { computed, inject, Injectable } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { StorefrontHost } from '../../core/storefront-host';
import { StorefrontFeed } from '../storefront-feed';
import { broadcasting } from '../live-status';

@Injectable()
export class StorefrontOrdering {
  private readonly subdomain = inject(StorefrontHost).subdomain;
  private readonly storefront = inject(StorefrontFeed).view;
  private readonly live = computed(() => broadcasting(this.storefront()));
  private readonly answer = httpResource<{ canTakePayments: boolean }>(() =>
    this.live() ? { url: `${environment.apiBaseUrl}/api/public/storefront/${this.subdomain}/ordering` } : undefined,
  );
  readonly canTakePayments = computed(() => (this.answer.hasValue() ? this.answer.value().canTakePayments : false));
}
