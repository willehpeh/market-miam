import { DynamicModule, FactoryProvider, Module, ModuleMetadata } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { DiscoveryModule } from '@nestjs/core';
import {
  ApplicationEventStore,
  CommandGateway,
  DataEncryptionKeyStore,
  DataEncryptionKeyStoreUnreachableError,
  Events,
  EventStore,
  KeyScopes,
  CurrentLineage,
  Outages,
  PersonalDataEncryption,
  PersonalDataFields,
  QueryGateway,
  ShreddingEventStore,
  SubjectKeys,
} from '@market-miam/event-sourcing';
import { VENDOR_ID_METADATA_KEY, VendorScopedEvents } from '@market-miam/shared-kernel';
import { ClockModule } from '../clock.module';
import { LineageModule } from '../lineage/lineage.module';
import { TracingCommandGateway } from './tracing/command-gateway';
import { spanMetadata } from './tracing/span-metadata';
import { TracingQueryGateway } from './tracing/query-gateway';
import { EventsSetAside } from './events-set-aside';
import { PERSISTED_EVENTS } from './persisted-events';
import { SweepsModule } from '../sweeps/sweeps.module';
import { WorkInFlightModule } from '../shutdown/work-in-flight.module';
import { Subscriptions } from './subscriptions';

// The leaf adapter ApplicationEventStore wraps. One token for "whatever store the
// profile plugs in", so the wrapping stays written once instead of once per profile.
export { PERSISTED_EVENTS } from './persisted-events';

export interface PersonalDataLayer {
  imports?: ModuleMetadata['imports'];
  inject: FactoryProvider['inject'];
  useFactory: (...dependencies: never[]) => PersonalDataEncryption;
}

// The profile-independent half of event sourcing: wrap whichever leaf store the
// imported persistence module provides, and expose it as both the write port
// (EventStore) and the read port (Events). The leaves live in
// app/persistence/{in-memory,postgres}-persistence.module.ts.
@Module({})
export class EventSourcingModule {
  static forRoot(personalDataFields: PersonalDataFields = {}, keyScopes: KeyScopes = {}, layers: PersonalDataLayer[] = []): DynamicModule {
    const layerTokens = layers.map((_, index) => Symbol(`PERSONAL_DATA_LAYER_${index}`));
    return {
      module: EventSourcingModule,
      global: true,
      imports: [CqrsModule, DiscoveryModule, LineageModule, ClockModule, SweepsModule, WorkInFlightModule, ...layers.flatMap((layer) => layer.imports ?? [])],
      providers: [
        ...layers.map((layer, index) => ({ provide: layerTokens[index], useFactory: layer.useFactory, inject: layer.inject })),
        {
          // The vendor's id in append metadata names the PII subject — application
          // policy, decided here, not in the package.
          provide: EventStore,
          useFactory: (inner: EventStore & Events, keys: DataEncryptionKeyStore, lineage: CurrentLineage, ...encryptions: PersonalDataEncryption[]) =>
            new ApplicationEventStore(
              encryptions.reduce(
                (store, encryption) => new ShreddingEventStore(store, encryption),
                new ShreddingEventStore(inner, new PersonalDataEncryption(personalDataFields, new SubjectKeys(keys, VENDOR_ID_METADATA_KEY, keyScopes))),
              ),
              lineage,
              spanMetadata,
            ),
          inject: [PERSISTED_EVENTS, DataEncryptionKeyStore, CurrentLineage, ...layerTokens],
        },
        { provide: Events, useExisting: EventStore },
        { provide: VendorScopedEvents, useFactory: (store: EventStore) => new VendorScopedEvents(store), inject: [EventStore] },
        TracingCommandGateway,
        { provide: CommandGateway, useExisting: TracingCommandGateway },
        TracingQueryGateway,
        { provide: QueryGateway, useExisting: TracingQueryGateway },
        { provide: Outages, useFactory: () => Outages.of(DataEncryptionKeyStoreUnreachableError) },
        // PollSchedule comes from the persistence profile — the wake policy is
        // inseparable from where the pokes come from.
        Subscriptions,
        EventsSetAside,
      ],
      exports: [EventStore, Events, VendorScopedEvents, CommandGateway, QueryGateway, Subscriptions, Outages, EventsSetAside],
    };
  }
}
