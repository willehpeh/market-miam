import { Observable, of, Subject } from 'rxjs';
import { CompanyRegistry, RegisteredCompany } from './company-registry';

export class FakeCompanyRegistry implements CompanyRegistry {
  private readonly companies = new Map<string, RegisteredCompany>();
  private later: Subject<RegisteredCompany | null> | undefined;

  register(siret: string, company: RegisteredCompany): void {
    this.companies.set(siret, company);
  }

  answerLater(): void {
    this.later = new Subject();
  }

  find(siret: string): Observable<RegisteredCompany | null> {
    return this.later ?? of(this.companies.get(siret) ?? null);
  }
}
