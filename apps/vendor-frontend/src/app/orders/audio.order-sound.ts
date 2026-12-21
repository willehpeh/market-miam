import { Injectable } from '@angular/core';
import { OrderSound } from './order-sound';

@Injectable()
export class AudioOrderSound implements OrderSound {
  play(): void {
    void new Audio('assets/order-chime.wav').play();
  }
}
