import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { CurrentLineage } from '@market-miam/event-sourcing';
import { LineageMiddleware } from './lineage.middleware';

@Module({
  providers: [
    CurrentLineage,
    LineageMiddleware,
  ],
  exports: [CurrentLineage],
})
export class LineageModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(LineageMiddleware).forRoutes('{*path}');
  }
}
