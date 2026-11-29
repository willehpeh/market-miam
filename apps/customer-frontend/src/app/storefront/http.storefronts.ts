import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { CustomerStorefront } from './customer-storefront';
import { Storefronts } from './storefronts';

@Injectable()
export class HttpStorefronts implements Storefronts {
  private readonly http = inject(HttpClient);

  at(subdomain: string): Observable<CustomerStorefront> {
    return this.http.get<CustomerStorefront>(`${environment.apiBaseUrl}/api/public/storefront/${subdomain}`);
  }
}
