import { Injectable, Signal, signal } from '@angular/core';
import { Now } from './now';

const PARIS_TIME = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

@Injectable()
export class WebNow implements Now {
  private readonly current = signal(PARIS_TIME.format(new Date()));

  time(): Signal<string> {
    return this.current.asReadonly();
  }
}
