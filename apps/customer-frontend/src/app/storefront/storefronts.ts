import { Observable } from 'rxjs';
import { StorefrontViewModel } from './storefront-view-model';

export abstract class Storefronts {
  abstract at(subdomain: string): Observable<StorefrontViewModel>;
}
