import { Global, Module } from '@nestjs/common';
import { asyncScheduler } from 'rxjs';
import { SWEEP_SCHEDULER } from './sweep-scheduler';
import { Sweeps } from './sweeps';

@Global()
@Module({
  providers: [{ provide: SWEEP_SCHEDULER, useValue: asyncScheduler }, Sweeps],
  exports: [Sweeps],
})
export class SweepsModule {}
