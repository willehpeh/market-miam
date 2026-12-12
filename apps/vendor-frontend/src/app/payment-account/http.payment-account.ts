import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DashboardLink, OnboardingLink, PaymentAccount, ServedPaymentAccount } from './payment-account';
import { environment } from '../../environments/environment';

@Injectable()
export class HttpPaymentAccount implements PaymentAccount {
  private readonly http = inject(HttpClient);

  view(): Observable<ServedPaymentAccount> {
    return this.http.get<ServedPaymentAccount>(`${environment.apiBaseUrl}/api/payment-account`);
  }

  onboardingLink(): Observable<OnboardingLink> {
    return this.http.post<OnboardingLink>(`${environment.apiBaseUrl}/api/payment-account/onboarding-link`, {});
  }

  dashboardLink(): Observable<DashboardLink> {
    return this.http.post<DashboardLink>(`${environment.apiBaseUrl}/api/payment-account/dashboard-link`, {});
  }

  register(registrationId: string, accountToken: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/payment-account/registrations`, { registrationId, accountToken });
  }
}
