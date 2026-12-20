import { KeyScopes, PersonalDataFieldsOf } from '@market-miam/event-sourcing';
import { VendorEvent } from './events';

/** The registry of which event payload fields hold PII, encrypted at rest and
 * crypto-shredded on erasure.
 */
export const vendorPersonalDataFields: PersonalDataFieldsOf<VendorEvent> = {
  VendorInvited: ['email'],
  VendorRegistered: ['email'],
  VendorErased: [],
  VendorAccountOpened: [],
  VendorSubdomainAssigned: ['subdomain'],
  VendorAccountClosed: [],
  VendorLegalIdentityProvided: [
    'siret', 'siren', 'vatNumber', 'legalName', 'street', 'codePostal', 'town', 'contactEmail', 'phone', 'vatRegime',
    'mediatorName', 'mediatorUrl', 'legalForm', 'shareCapital', 'registryCity', 'legalRepresentative',
  ],
};

/** Event types encrypted under their own per-vendor key. The legal identity outlives the
 * vendor's erasure by five years, so erasure must not reach its key (ADR 0056).
 */
export const vendorKeyScopes: KeyScopes = {
  VendorLegalIdentityProvided: 'legal',
};
