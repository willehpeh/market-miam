import { Global, Module, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Outages } from '@market-miam/event-sourcing';
import { VendorAccounts } from '@market-miam/vendors';
import { Accounts } from './accounts';
import { Auth0Accounts } from './auth0-accounts';
import { Auth0ManagementApi } from './auth0-management-api';
import { Auth0VendorAccounts } from './auth0-vendor-accounts';
import { Auth0UnreachableError } from './auth0-unreachable.error';
import { Auth0Users } from './auth0-users';
import { KeyRefusedByAuth0Error } from './key-refused-by-auth0.error';

@Global()
@Module({
  providers: [
    {
      provide: Auth0ManagementApi,
      useFactory: (config: ConfigService) =>
        new Auth0ManagementApi(
          config.getOrThrow<string>('AUTH0_ISSUER'),
          config.getOrThrow<string>('AUTH0_MGMT_CLIENT_ID'),
          config.getOrThrow<string>('AUTH0_MGMT_CLIENT_SECRET'),
        ),
      inject: [ConfigService],
    },
    { provide: Auth0Users, useFactory: (api: Auth0ManagementApi) => new Auth0Users(api), inject: [Auth0ManagementApi] },
    { provide: Accounts, useFactory: (users: Auth0Users) => new Auth0Accounts(users), inject: [Auth0Users] },
    { provide: VendorAccounts, useFactory: (users: Auth0Users) => new Auth0VendorAccounts(users), inject: [Auth0Users] },
  ],
  exports: [Accounts, VendorAccounts],
})
export class Auth0AccountsModule implements OnModuleInit {
  constructor(private readonly outages: Outages) {}

  onModuleInit(): void {
    this.outages.add(Auth0UnreachableError, KeyRefusedByAuth0Error);
  }
}
