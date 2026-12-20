import { Module } from '@nestjs/common';
import { CommandGateway, DataEncryptionKeyStore } from '@market-miam/event-sourcing';
import { Clock } from '@market-miam/common';
import {
  EraseVendorHandler,
  AssignSubdomainHandler,
  ErasesVendors,
  FindLegalNoticeHandler,
  FindVendorAtSubdomainHandler,
  FindVendorLegalIdentityHandler,
  FindSubdomainOfVendorHandler,
  ProvideVendorLegalIdentityHandler,
  SubdomainRegistry,
  RegisterVendorHandler,
  OpensVendorAccounts,
  ClosesVendorAccounts,
  InviteVendorHandler,
  RecordVendorAccountOpenedHandler,
  RecordVendorAccountClosedHandler,
  VendorAccounts,
  FindVatRegimeOfVendorHandler,
  HasCompleteLegalIdentityHandler,
  Vendors,
  VendorLegalIdentityViewProjection,
  VendorLegalIdentityViewStore,
} from '@market-miam/vendors';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { ClockModule } from '../clock.module';
import { VendorsController } from './vendors.controller';
import { LegalIdentityController } from './legal-identity.controller';
import { ShredSweep } from './shred-sweep';

const repositories = [
  { provide: Vendors, useFactory: (events: VendorScopedEvents) => new Vendors(events), inject: [VendorScopedEvents] },
];

const projections = [
  {
    provide: VendorLegalIdentityViewProjection,
    useFactory: (store: VendorLegalIdentityViewStore) => new VendorLegalIdentityViewProjection(store),
    inject: [VendorLegalIdentityViewStore],
  },
];

const processors = [
  {
    provide: ErasesVendors,
    useFactory: (keys: DataEncryptionKeyStore, subdomains: SubdomainRegistry) => new ErasesVendors(keys, subdomains),
    inject: [DataEncryptionKeyStore, SubdomainRegistry],
  },
  {
    provide: OpensVendorAccounts,
    useFactory: (vendors: Vendors, accounts: VendorAccounts, gateway: CommandGateway, appClock: Clock) =>
      new OpensVendorAccounts(vendors, accounts, gateway, appClock),
    inject: [Vendors, VendorAccounts, CommandGateway, Clock],
  },
  {
    provide: ClosesVendorAccounts,
    useFactory: (accounts: VendorAccounts, gateway: CommandGateway, appClock: Clock) =>
      new ClosesVendorAccounts(accounts, gateway, appClock),
    inject: [VendorAccounts, CommandGateway, Clock],
  },
];

const commandHandlers = [
  InviteVendorHandler,
  RegisterVendorHandler,
  ProvideVendorLegalIdentityHandler,
  EraseVendorHandler,
  AssignSubdomainHandler,
  RecordVendorAccountOpenedHandler,
  RecordVendorAccountClosedHandler,
];

const queryHandlers = [
  FindVendorLegalIdentityHandler,
  FindSubdomainOfVendorHandler,
  FindVendorAtSubdomainHandler,
  FindLegalNoticeHandler,
  HasCompleteLegalIdentityHandler,
  FindVatRegimeOfVendorHandler,
];

@Module({
  imports: [ClockModule],
  controllers: [VendorsController, LegalIdentityController],
  providers: [...repositories, ...projections, ...processors, ...commandHandlers, ...queryHandlers, ...ShredSweep],
})
export class VendorsModule {}
