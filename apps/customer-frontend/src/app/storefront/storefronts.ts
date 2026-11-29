import { Observable } from 'rxjs';
import { CustomerStorefront } from './customer-storefront';

export abstract class Storefronts {
  abstract at(subdomain: string): Observable<CustomerStorefront>;
}
