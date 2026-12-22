import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  ElementRef,
  input,
  output,
  signal,
  TemplateRef,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { DragToDismiss } from './drag-to-dismiss';
import { SheetActions } from './sheet-actions';

@Component({
  selector: 'app-bottom-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'contents' },
  imports: [DragToDismiss, NgTemplateOutlet],
  styles: `
    .bottom-sheet {
      transform: translateY(100%);
      transition-property: transform, overlay, display;
      transition-duration: 0.3s;
      transition-timing-function: ease-out;
      transition-behavior: allow-discrete;
    }
    .bottom-sheet[open] {
      transform: translateY(0);
    }
    .bottom-sheet.closing {
      transform: translateY(100%);
    }
    @starting-style {
      .bottom-sheet[open] {
        transform: translateY(100%);
      }
    }
    .bottom-sheet::backdrop {
      background-color: rgb(0 0 0 / 0);
      transition-property: background-color, overlay, display;
      transition-duration: 0.3s;
      transition-timing-function: ease-out;
      transition-behavior: allow-discrete;
    }
    .bottom-sheet[open]::backdrop {
      background-color: rgb(0 0 0 / 0.5);
    }
    .bottom-sheet.closing::backdrop {
      background-color: rgb(0 0 0 / 0);
    }
    @starting-style {
      .bottom-sheet[open]::backdrop {
        background-color: rgb(0 0 0 / 0);
      }
    }
    @media (min-width: 40rem) {
      .bottom-sheet {
        transform: scale(0.96);
        opacity: 0;
        transition-property: transform, opacity, overlay, display;
      }
      .bottom-sheet[open] {
        transform: scale(1);
        opacity: 1;
      }
      .bottom-sheet.closing {
        transform: scale(0.96);
        opacity: 0;
      }
      @starting-style {
        .bottom-sheet[open] {
          transform: scale(0.96);
          opacity: 0;
        }
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .bottom-sheet,
      .bottom-sheet::backdrop {
        transition: none;
      }
    }
  `,
  template: `
    <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -- native dialog closes on Escape; click is backdrop-dismiss only -->
    <dialog
      #dialog
      [attr.aria-labelledby]="labelledBy()"
      class="bottom-sheet mx-auto mb-0 mt-auto w-full max-w-xl rounded-t-3xl bg-canvas p-0 overflow-hidden sm:mb-auto sm:mt-auto sm:rounded-3xl"
      [class.closing]="closing()"
      [style]="dragStyle()"
      (click)="dismissOnBackdrop($event)"
      (close)="shown.set(false); closed.emit()"
      (transitionend)="onSlideEnd($event)"
    >
      @if (shown()) {
        <div class="flex max-h-[90dvh] flex-col sm:max-h-[85dvh]">
          <div
            class="relative min-h-0 flex-1 overflow-y-auto overscroll-y-none"
            [appDragToDismiss]="dialog"
            (dragTo)="dragOffset.set($event)"
            (dismissed)="close()"
          >
            <button type="button" aria-label="Fermer" (click)="close()" class="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-soft">
              <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
            <div class="absolute inset-x-0 top-0 z-10 flex cursor-grab justify-center py-2 sm:hidden">
              <span class="h-1.5 w-10 rounded-pill bg-white/80 shadow-soft"></span>
            </div>
            <ng-container [ngTemplateOutlet]="content()" />
          </div>
          @if (actions(); as actions) {
            <div role="group" aria-label="Actions" class="border-t border-line px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <ng-container [ngTemplateOutlet]="actions.template" />
            </div>
          }
        </div>
      }
    </dialog>
  `,
})
export class BottomSheet {
  readonly labelledBy = input.required<string>();
  readonly closed = output();
  protected readonly content = contentChild.required(TemplateRef);
  protected readonly actions = contentChild(SheetActions);
  // The dialog element survives between openings, and an <img> keeps its old pixels on a src
  // change until the new photo decodes. Tearing the content down on close means the next
  // open builds a fresh <img> and a fresh scroller — no previous content's photo while the new
  // one loads, no inherited scroll offset. The close event also covers Escape, which the
  // native dialog handles without going through close().
  protected readonly shown = signal(false);
  protected readonly closing = signal(false);
  protected readonly dragOffset = signal<number | null>(null);
  protected readonly dragStyle = computed(() => {
    const offset = this.dragOffset();
    return offset === null ? null : { transform: `translateY(${offset}px)`, transition: 'none' };
  });
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.shown.set(true);
    this.dialog().nativeElement.showModal();
  }

  protected dismissOnBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.close();
    }
  }

  // Slide the sheet out via the `.closing` class while it stays in the top layer, then close on
  // transitionend — WebKit doesn't animate the native `overlay`/top-layer exit, so the dialog's own
  // close() vanishes. Reduced-motion (and non-browser/test) skips straight to it.
  close(): void {
    this.dragOffset.set(null);
    if (globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) {
      this.closing.set(true);
    } else {
      this.dialog().nativeElement.close();
    }
  }

  protected onSlideEnd(event: TransitionEvent): void {
    if (event.propertyName === 'transform' && this.closing()) {
      this.closing.set(false);
      this.dialog().nativeElement.close();
    }
  }
}
