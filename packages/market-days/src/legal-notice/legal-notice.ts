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
