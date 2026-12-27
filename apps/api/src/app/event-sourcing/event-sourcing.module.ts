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
  FailedEvents,
  InMemoryFailedEvents,
  KeyScopes,
  Lineage,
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
import { Subscriptions } from './subscriptions';
import { HealthController } from './health.controller';

// The leaf adapter ApplicationEventStore wraps. One token for "whatever store the
// profile plugs in", so the wrapping stays written once instead of once per profile.
export const PERSISTED_EVENTS = Symbol('PERSISTED_EVENTS');

export interface PersonalDataLayer {
  imports?: ModuleMetadata['imports'];
  inject: FactoryProvider['inject'];
  useFactory: (...dependencies: never[]) => PersonalDataEncryption;
}

// The profile-independent half of event sourcing: wrap whichever leaf store the
// imported persistence module provides, and expose it as both the write port
// (EventStore) and the read port (Events). The leaves live in
// app/persistence/{in-memory,postgres}-persistence.module.ts.
function keyStoreOutages(): Outages {
  const outages = new Outages();
  outages.add(DataEncryptionKeyStoreUnreachableError);
  return outages;
}

@Module({})
export class EventSourcingModule {
  static forRoot(personalDataFields: PersonalDataFields = {}, keyScopes: KeyScopes = {}, layers: PersonalDataLayer[] = []): DynamicModule {
    const layerTokens = layers.map((_, index) => Symbol(`PERSONAL_DATA_LAYER_${index}`));
    return {
      module: EventSourcingModule,
      global: true,
      imports: [CqrsModule, DiscoveryModule, LineageModule, ClockModule, ...layers.flatMap((layer) => layer.imports ?? [])],
      controllers: [HealthController],
      providers: [
        ...layers.map((layer, index) => ({ provide: layerTokens[index], useFactory: layer.useFactory, inject: layer.inject })),
        {
          // The vendor's id in append metadata names the PII subject — application
          // policy, decided here, not in the package.
          provide: EventStore,
          useFactory: (inner: EventStore & Events, keys: DataEncryptionKeyStore, lineage: Lineage, ...encryptions: PersonalDataEncryption[]) =>
            new ApplicationEventStore(
              encryptions.reduce(
                (store, encryption) => new ShreddingEventStore(store, encryption),
                new ShreddingEventStore(inner, new PersonalDataEncryption(personalDataFields, new SubjectKeys(keys, VENDOR_ID_METADATA_KEY, keyScopes))),
              ),
              lineage,
              spanMetadata,
            ),
          inject: [PERSISTED_EVENTS, DataEncryptionKeyStore, Lineage, ...layerTokens],
        },
        { provide: Events, useExisting: EventStore },
        { provide: VendorScopedEvents, useFactory: (store: EventStore) => new VendorScopedEvents(store), inject: [EventStore] },
        TracingCommandGateway,
        { provide: CommandGateway, useExisting: TracingCommandGateway },
        TracingQueryGateway,
        { provide: QueryGateway, useExisting: TracingQueryGateway },
        { provide: FailedEvents, useClass: InMemoryFailedEvents },
        { provide: Outages, useFactory: keyStoreOutages },
        // PollSchedule comes from the persistence profile — the wake policy is
        // inseparable from where the pokes come from.
        Subscriptions,
      ],
      exports: [EventStore, Events, VendorScopedEvents, CommandGateway, QueryGateway, Subscriptions, Outages],
    };
  }
}
