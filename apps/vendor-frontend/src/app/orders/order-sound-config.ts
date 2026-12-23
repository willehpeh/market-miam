import { booleanAttribute, ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, fromEvent } from 'rxjs';
import { ScreenWakeLock } from '../core/screen-wake-lock';
import { OrderSound } from './order-sound';

@Component({
  selector: 'mm-order-sound-config',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "compact() ? 'shrink-0' : 'mx-auto block max-w-4xl border-t border-line px-4'" },
  template: `
    <label
      class="flex min-h-11 cursor-pointer items-center gap-3 text-sm"
      [class]="compact() ? 'rounded-field border border-line-strong px-3 has-focus-visible:outline-2 has-focus-visible:outline-brand ' + (muted() ? 'bg-surface-sunk text-muted' : 'text-ink') : 'text-ink'"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      @if (muted()) {
        <span class="grow text-muted">Son coupé</span>
      } @else if (warning(); as warning) {
        <span id="order-sound-warning" class="grow font-bold" [class]="compact() ? 'max-w-36 leading-4' : ''">{{ warning }}</span>
      } @else if (!compact()) {
        <span class="grow">Son à chaque demande</span>
      }
      <input
        type="checkbox"
        role="switch"
        [class.sr-only]="compact()"
        class="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-line-strong transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white before:transition-transform checked:bg-brand checked:before:translate-x-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        aria-label="Son à chaque demande"
        [attr.aria-describedby]="warning() ? 'order-sound-warning' : null"
        [checked]="!muted()"
        (change)="switchSound()"
      />
    </label>
  `,
})
export class OrderSoundConfig {
  readonly compact = input(false, { transform: booleanAttribute });

  private readonly sound = inject(OrderSound);
  private readonly wakeLock = inject(ScreenWakeLock);

  protected readonly muted = this.sound.isMuted();
  protected readonly warning = computed(() => {
    if (this.muted()) {
      return undefined;
    }
    if (!this.sound.isArmed()()) {
      return 'Touchez l’écran pour activer le son';
    }
    return this.wakeLock.isSupported() ? undefined : 'Gardez l’écran allumé pour le son';
  });

  constructor() {
    this.keepAwakeUnlessMuted();
    fromEvent(document, 'visibilitychange')
      .pipe(
        filter(() => document.visibilityState === 'visible'),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.keepAwakeUnlessMuted());
    inject(DestroyRef).onDestroy(() => this.wakeLock.release());
  }

  private keepAwakeUnlessMuted(): void {
    if (!this.muted()) {
      this.wakeLock.keepAwake();
    }
  }

  protected switchSound(): void {
    if (this.muted()) {
      this.sound.unmute();
      this.wakeLock.keepAwake();
    } else {
      this.sound.mute();
      this.wakeLock.release();
    }
  }
}
