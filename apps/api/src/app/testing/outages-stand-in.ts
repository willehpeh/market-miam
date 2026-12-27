import { Global, Module } from '@nestjs/common';
import { Outages } from '@market-miam/event-sourcing';

@Global()
@Module({ providers: [Outages], exports: [Outages] })
export class OutagesStandIn {}
