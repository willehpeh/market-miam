import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of } from 'rxjs';
import { CompanyRegistry, RegisteredCompany } from './company-registry';

interface Establishment {
  siret: string;
  adresse: string;
  code_postal: string;
  libelle_commune: string;
}

interface SearchResponse {
  results: {
    nom_complet: string;
    nom_raison_sociale: string | null;
    complements: { est_entrepreneur_individuel: boolean };
    matching_etablissements: Establishment[];
  }[];
}

// Open data, no key, CORS open (ADR 0054): called from the browser, not through our API.
@Injectable()
export class RechercheEntreprisesCompanyRegistry implements CompanyRegistry {
  private readonly http = inject(HttpClient);

  find(siret: string): Observable<RegisteredCompany | null> {
    return this.http
      .get<SearchResponse>('https://recherche-entreprises.api.gouv.fr/search', { params: { q: siret } })
      .pipe(
        map(({ results }) => {
          for (const company of results) {
            const establishment = company.matching_etablissements.find((candidate) => candidate.siret === siret);
            if (establishment) {
              return {
                legalName: company.nom_raison_sociale ?? company.nom_complet,
                street: streetOf(establishment),
                codePostal: establishment.code_postal,
                town: establishment.libelle_commune,
                individual: company.complements.est_entrepreneur_individuel,
              };
            }
          }
          return null;
        }),
        catchError(() => of(null)),
      );
  }
}

function streetOf({ adresse, code_postal, libelle_commune }: Establishment): string {
  const end = ` ${code_postal} ${libelle_commune}`;
  return adresse.endsWith(end) ? adresse.slice(0, -end.length) : adresse;
}
