import { randomUUID } from 'node:crypto';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { CurrentLineage, LineageDispatcher } from '@market-miam/event-sourcing';
import { LineageMiddleware } from './lineage.middleware';

@Module({
  providers: [
    CurrentLineage,
    {
      provide: LineageDispatcher,
      useFactory: (lineage: CurrentLineage) =>
        new LineageDispatcher(lineage, () => randomUUID()),
      inject: [CurrentLineage],
    },
    LineageMiddleware,
  ],
  exports: [CurrentLineage, LineageDispatcher],
})
export class LineageModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(LineageMiddleware).forRoutes('{*path}');
  }
}
