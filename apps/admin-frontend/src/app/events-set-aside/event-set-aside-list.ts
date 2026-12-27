import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { EventSetAside } from './events-set-aside';

@Component({
  selector: 'admin-event-set-aside-list',
  imports: [DatePipe],
  host: { role: 'region', 'aria-labelledby': 'events-set-aside-heading', class: 'block' },
  template: `
    <h2 id="events-set-aside-heading" class="mt-8 mb-3 text-lg font-semibold text-gray-900">Events set aside</h2>
    @if (loading()) {
      <p class="text-gray-500">Loading the events set aside…</p>
    } @else if (loadFailed()) {
      <p role="alert" class="text-red-700">The events set aside could not be loaded.</p>
    } @else {
      <ul class="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200">
        @for (event of events(); track event.processor + ' ' + event.position) {
          <li class="px-4 py-3">
            <div class="flex flex-wrap items-baseline justify-between gap-x-4">
              <span class="font-medium break-all text-gray-900">{{ event.eventType }}</span>
              <span class="text-sm whitespace-nowrap text-gray-500">{{ event.setAsideAt | date: 'd MMM y, HH:mm' }}</span>
            </div>
            <p class="text-sm text-gray-700">
              <span class="font-mono">{{ event.processor }}</span> · event <span class="font-mono">{{ event.position }}</span>
              @if (event.vendorId; as vendorId) {
                · <span class="font-mono">{{ vendorId }}</span>
              }
            </p>
            <p class="text-sm text-red-700">
              {{ event.error.type }}
              @if (event.error.code; as code) {
                · <span class="font-mono">{{ code }}</span>
              }
              · {{ event.tries }} tries
            </p>
            <div class="mt-2 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                class="min-h-11 rounded border border-gray-300 px-3 text-sm disabled:opacity-50"
                [attr.aria-label]="'Dismiss: ' + event.processor + ', event ' + event.position"
                [disabled]="acting()"
                (click)="dismiss.emit(event)"
              >
                Dismiss
              </button>
              <button
                type="button"
                class="min-h-11 rounded bg-gray-900 px-3 text-sm text-white disabled:opacity-50"
                [attr.aria-label]="'Run again: ' + event.processor + ', event ' + event.position"
                [disabled]="acting()"
                (click)="runAgain.emit(event)"
              >
                Run again
              </button>
            </div>
            @if (couldNotActOn(event)) {
              <p role="alert" class="mt-2 text-right text-sm text-red-700">That could not be done. The event is still set aside.</p>
            }
          </li>
        } @empty {
          <li role="status" class="px-4 py-3 text-gray-500">No events set aside</li>
        }
      </ul>
    }
  `,
})
export class EventSetAsideList {
  readonly events = input.required<EventSetAside[]>();
  readonly loading = input.required<boolean>();
  readonly loadFailed = input.required<boolean>();
  readonly acting = input.required<boolean>();
  readonly actionFailed = input.required<EventSetAside | null>();
  readonly runAgain = output<EventSetAside>();
  readonly dismiss = output<EventSetAside>();

  protected couldNotActOn({ processor, position }: EventSetAside): boolean {
    const failed = this.actionFailed();
    return failed?.processor === processor && failed.position === position;
  }
}
