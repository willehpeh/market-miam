import { Aggregate } from '@market-miam/event-sourcing';
import { VendorId } from '@market-miam/shared-kernel';
import { Email, Instant, SignInAddress } from '@market-miam/common';
import { VendorAccountClosed, VendorAccountOpened, VendorErased, VendorSubdomainAssigned, VendorEvent, VendorInvited, VendorLegalIdentityProvided, VendorRegistered } from './events';
import { ErasedVendor, InvitedVendor, RegisteredVendor, UnknownVendor, VendorState } from './vendor-state';
import { LegalIdentity } from './legal-identity';
import { Subdomain } from '../subdomain-registry/subdomain';
import { NoLegalIdentity, ProvidedLegalIdentity, VendorLegalIdentity } from './vendor-legal-identity';
import { AccountState, ClosedAccount, OpenAccount, UnknownAccount } from './account-state';
import { AssignedSubdomain, NoSubdomain, VendorSubdomain } from './vendor-subdomain';

export class Vendor extends Aggregate {

  private _state: VendorState = new UnknownVendor();
  private _legalIdentity: VendorLegalIdentity = new NoLegalIdentity();
  private _account: AccountState = new UnknownAccount();
  private _subdomain: VendorSubdomain = new NoSubdomain();

  constructor(private readonly _id: VendorId) {
    super();
  }

  invite(invitedAt: Instant, address: SignInAddress) {
    this._state.invite(() => this.raise(this.invited(invitedAt, address)));
  }

  register(registeredAt: Instant, email: Email) {
    this._state.register(() => this.raise(this.registered(registeredAt, email)));
  }

  provideLegalIdentity(identity: LegalIdentity, providedAt: Instant) {
    this._state.provideLegalIdentity(() => {
      const details = identity.providedBy(this._id.value());
      if (!this._legalIdentity.sameAs(details)) {
        this.raise(this.legalIdentityProvided({ ...details, providedAt: providedAt.value() }));
      }
    });
  }

  erase(erasedAt: Instant) {
    this._state.erase(() => this.raise(this.erased(erasedAt)));
  }

  assignSubdomain(subdomain: Subdomain, assignedAt: Instant) {
    this._state.assignSubdomain(() => {
      if (!this._subdomain.sameAs(subdomain)) {
        this.raise(this.subdomainAssigned(subdomain, assignedAt));
      }
    });
  }

  recordAccountOpened(openedAt: Instant) {
    this._state.recordAccountOpened(() => this._account.recordOpened(() => this.raise(this.accountOpened(openedAt))));
  }

  recordAccountClosed(closedAt: Instant) {
    this._state.recordAccountClosed(() => this._account.recordClosed(() => this.raise(this.accountClosed(closedAt))));
  }

  isErased(): boolean {
    return this._state.isErased();
  }

  // Complete once provided: the value objects checked every field when it was recorded.
  hasCompleteLegalIdentity(): boolean {
    return this._legalIdentity.isProvided();
  }

  private invited(invitedAt: Instant, address: SignInAddress): VendorInvited {
    return {
      type: 'VendorInvited',
      payload: { vendorId: this._id.value(), invitedAt: invitedAt.value(), email: address.value() },
      version: 1,
    };
  }

  private registered(registeredAt: Instant, email: Email): VendorRegistered {
    return {
      type: 'VendorRegistered',
      payload: { vendorId: this._id.value(), registeredAt: registeredAt.value(), email: email.value() },
      version: 1,
    };
  }

  private legalIdentityProvided(payload: VendorLegalIdentityProvided['payload']): VendorLegalIdentityProvided {
    return { type: 'VendorLegalIdentityProvided', payload, version: 1 };
  }

  private erased(erasedAt: Instant): VendorErased {
    return {
      type: 'VendorErased',
      payload: { vendorId: this._id.value(), erasedAt: erasedAt.value() },
      version: 1,
    };
  }

  private subdomainAssigned(subdomain: Subdomain, assignedAt: Instant): VendorSubdomainAssigned {
    return {
      type: 'VendorSubdomainAssigned',
      payload: { vendorId: this._id.value(), subdomain: subdomain.value(), assignedAt: assignedAt.value() },
      version: 1,
    };
  }

  private accountOpened(openedAt: Instant): VendorAccountOpened {
    return {
      type: 'VendorAccountOpened',
      payload: { vendorId: this._id.value(), openedAt: openedAt.value() },
      version: 1,
    };
  }

  private accountClosed(closedAt: Instant): VendorAccountClosed {
    return {
      type: 'VendorAccountClosed',
      payload: { vendorId: this._id.value(), closedAt: closedAt.value() },
      version: 1,
    };
  }

  apply(event: VendorEvent): void {
    switch (event.type) {
      case 'VendorInvited':
        this._state = new InvitedVendor();
        break;
      case 'VendorRegistered':
        this._state = new RegisteredVendor();
        break;
      case 'VendorLegalIdentityProvided': {
        const { providedAt: _, ...details } = event.payload;
        this._legalIdentity = new ProvidedLegalIdentity(details);
        break;
      }
      case 'VendorErased':
        this._state = new ErasedVendor();
        break;
      case 'VendorSubdomainAssigned':
        this._subdomain = new AssignedSubdomain(event.payload.subdomain);
        break;
      case 'VendorAccountOpened':
        this._account = new OpenAccount();
        break;
      case 'VendorAccountClosed':
        this._account = new ClosedAccount();
        break;
    }
  }
}
