import { Global, Module } from '@nestjs/common';
import { WorkInFlight } from './work-in-flight';

@Global()
@Module({
  providers: [WorkInFlight],
  exports: [WorkInFlight],
})
export class WorkInFlightModule {}
