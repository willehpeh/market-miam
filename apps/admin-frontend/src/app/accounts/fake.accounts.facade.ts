import { Injectable, signal } from '@angular/core';
import { AccountsFacade } from './accounts.facade';
import { AccountListing } from './accounts';

@Injectable()
export class FakeAccountsFacade implements AccountsFacade {
  private readonly listed = signal<AccountListing[]>([]);
  private readonly asking = signal(false);
  private readonly unreachable = signal(false);
  private readonly refusing = signal(false);
  private held: AccountListing[] = [];
  private answer = (): void => {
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
    this.answer = () => {
      this.asking.set(false);
      this.unreachable.set(true);
    };
  }

  refuseTheSignIn(): void {
    this.answer = () => {
      this.asking.set(false);
      this.refusing.set(true);
    };
  }

  answerLater(): void {
    this.answer = () => undefined;
  }

  load(): void {
    this.asking.set(true);
    this.unreachable.set(false);
    this.refusing.set(false);
    this.answer();
  }
}
