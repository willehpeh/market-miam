import { Injectable } from '@nestjs/common';
import { Sweep, SweepStatus } from './sweep';

@Injectable()
export class Sweeps {
  private readonly registered: Sweep[] = [];

  register(sweep: Sweep): Sweep {
    this.registered.push(sweep);
    return sweep;
  }

  status(): SweepStatus[] {
    return this.registered.map((sweep) => sweep.status());
  }
}
