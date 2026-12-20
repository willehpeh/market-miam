// The vendor as éditeur of their storefront (LCEN art. 6-III-1 and 19, ADR 0054), with
// what the page derives already applied: who directs publication, and which lines exist.
export type LegalNotice = {
  legalName: string;
  address: string;
  siret: string;
  contactEmail: string;
  phone: string;
  publicationDirector: string;
  vatRegime: string;
  vatNumber: string | null;
  company: { legalForm: string; shareCapital: string; registryCity: string; siren: string } | null;
  mediator: { name: string; url: string } | null;
};
