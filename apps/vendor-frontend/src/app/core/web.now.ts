import { Injectable, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';
import { Now } from './now';

const PARIS_TIME = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const TICK = 15_000;

@Injectable()
export class WebNow implements Now {
  private readonly current = toSignal(interval(TICK).pipe(map(() => PARIS_TIME.format(new Date()))), {
    initialValue: PARIS_TIME.format(new Date()),
  });

  time(): Signal<string> {
    return this.current;
  }
}
