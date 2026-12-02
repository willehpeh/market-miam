import { Injectable, signal } from '@angular/core';
import { AccountsFacade } from './accounts.facade';
import { AccountListing } from './accounts';
import { Answers } from '../core/answers';
import { byEmail, changed } from './accounts.state';

@Injectable()
export class FakeAccountsFacade implements AccountsFacade {
  private readonly listed = signal<AccountListing[]>([]);
  private readonly asking = signal(false);
  private readonly unreachable = signal(false);
  private readonly refusing = signal(false);
  private readonly answers = new Answers();
  private held: AccountListing[] = [];
  private outcome = (): void => {
    this.asking.set(false);
    this.listed.set(this.held);
  };

  readonly accounts = this.listed.asReadonly();
  readonly loading = this.asking.asReadonly();
  readonly failed = this.unreachable.asReadonly();
  readonly refused = this.refusing.asReadonly();

  holding(...accounts: AccountListing[]): void {
    this.held = accounts;
  }

  refreshedTo(...accounts: AccountListing[]): void {
    this.held = accounts;
    this.listed.set(accounts);
  }

  goUnreachable(): void {
    this.outcome = () => {
      this.asking.set(false);
      this.unreachable.set(true);
    };
  }

  refuseTheSignIn(): void {
    this.outcome = () => {
      this.asking.set(false);
      this.refusing.set(true);
    };
  }

  answerLater(): void {
    this.answers.holdBack();
  }

  answer(): void {
    this.answers.release();
  }

  invited(email: string, vendorId: string): void {
    this.listed.set([...this.listed(), { email, vendorId, subdomain: null, invited: true as const }].sort(byEmail));
  }

  erased(vendorId: string): void {
    this.listed.set(this.listed().map(changed(vendorId, { erased: true })));
  }

  assigned(vendorId: string, subdomain: string): void {
    this.listed.set(this.listed().map(changed(vendorId, { subdomain: subdomain.toLowerCase() })));
  }

  load(): void {
    this.asking.set(true);
    this.unreachable.set(false);
    this.refusing.set(false);
    this.answers.give(() => this.outcome());
  }
}
