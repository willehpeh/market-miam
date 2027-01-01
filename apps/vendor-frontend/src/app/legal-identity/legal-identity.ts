import { Observable } from 'rxjs';

// What the vendor typed (ADR 0054): the SIREN is derived by the API, never sent.
export interface LegalIdentityView {
  siret: string;
  legalName: string;
  street: string;
  codePostal: string;
  town: string;
  contactEmail: string;
  phone: string;
  vatRegime: string;
  vatNumber: string | null;
  mediatorName: string | null;
  mediatorUrl: string | null;
  legalForm: string | null;
  shareCapital: string | null;
  registryCity: string | null;
  legalRepresentative: string | null;
}

export abstract class LegalIdentity {
  abstract view(): Observable<LegalIdentityView>;
  abstract provide(identity: LegalIdentityView): Observable<void>;
}
