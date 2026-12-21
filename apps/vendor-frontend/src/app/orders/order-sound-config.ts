import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { OrderSound } from './order-sound';

@Component({
  selector: 'mm-order-sound-config',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mx-auto block max-w-4xl border-t border-line px-4' },
  template: `
    <label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      @if (sound.isArmed()()) {
        <span class="grow">Son à chaque commande</span>
      } @else {
        <span id="order-sound-warning" class="grow font-bold">Touchez l’écran pour activer le son</span>
      }
      <input
        type="checkbox"
        role="switch"
        class="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-line-strong transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white before:transition-transform checked:bg-brand checked:before:translate-x-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        aria-label="Son à chaque commande"
        [attr.aria-describedby]="sound.isArmed()() ? null : 'order-sound-warning'"
        [checked]="!sound.isMuted()()"
        (change)="switchSound()"
      />
    </label>
  `,
})
export class OrderSoundConfig {
  protected readonly sound = inject(OrderSound);

  protected switchSound(): void {
    if (this.sound.isMuted()()) {
      this.sound.unmute();
    } else {
      this.sound.mute();
    }
  }
}
