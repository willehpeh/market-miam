import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthFacade } from './auth/auth.facade';
import { NotificationsFacade } from './notifications/notifications.facade';
import { LogoutButton } from './auth/logout-button';

@Component({
  selector: 'mm-layout',
  template: `
    <div class="grid min-h-svh grid-cols-1 grid-rows-[auto_1fr_auto] has-[mm-live-screen]:grid-rows-[1fr_auto] has-[mm-live-screen]:[&>header]:hidden has-[mm-counter-board]:[&>footer]:hidden">
      <header class="sticky top-0 z-40 flex h-15 items-center justify-between px-6 bg-surface">
        <img src="assets/logo-transparent.png" alt="Market Miam" class="h-6 w-auto rounded-2xl">
        @if (signedIn()) {
          <mm-logout-button />
        }
      </header>
      <main class="px-6 py-3 bg-canvas">
        @if (errorMessage(); as message) {
          <div
            role="alert"
            animate.enter="error-enter"
            animate.leave="error-leave"
            class="fixed bottom-4 left-1/2 z-50 w-[calc(100%-3rem)] max-w-md -translate-x-1/2 flex items-center justify-between gap-4 rounded-card bg-surface p-4 text-sm shadow-frame border-2 border-danger"
          >
            <span>{{ message }}</span>
            <button type="button" aria-label="Fermer" (click)="dismiss()">×</button>
          </div>
        }
        <div class="mx-auto max-w-160 has-[mm-live-screen]:max-w-none">
          <router-outlet />
        </div>
      </main>
      <!-- AGPL §13 source offer and policy A for the vendor app: its users live here
           and never pass through the marketing site. -->
      <footer class="border-t border-line px-6 py-4 text-center text-xs text-ink-soft bg-canvas">
        Market Miam ·
        <a
          class="underline underline-offset-2"
          href="https://marketmiam.fr/mentions-legales#licence"
          target="_blank"
          rel="noopener"
        >
          Logiciel libre
        </a>
        ·
        <a
          class="underline underline-offset-2"
          href="https://marketmiam.fr/confidentialite-traiteurs"
          target="_blank"
          rel="noopener"
        >
          Confidentialité
        </a>
      </footer>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, LogoutButton],
  styles: `
    @keyframes error-slide-up {
      from { transform: translate(0, calc(100% + 1rem)); opacity: 0; }
      to   { transform: translate(0, 0); opacity: 1; }
    }
    @keyframes error-slide-down {
      from { transform: translate(0, 0); opacity: 1; }
      to   { transform: translate(0, calc(100% + 1rem)); opacity: 0; }
    }
    .error-enter { animation: error-slide-up 260ms ease-out; }
    .error-leave { animation: error-slide-down 220ms ease-in; }
  `,
})
export class Layout {
  private readonly auth = inject(AuthFacade);
  private readonly notifications = inject(NotificationsFacade);

  protected readonly signedIn = this.auth.signedIn;
  protected readonly errorMessage = this.notifications.message;

  protected dismiss(): void {
    this.notifications.dismiss();
  }
}
