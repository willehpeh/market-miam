import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { EventSetAside } from './events-set-aside';

@Component({
  selector: 'admin-event-set-aside-list',
  imports: [DatePipe],
  host: { role: 'region', 'aria-labelledby': 'events-set-aside-heading', class: 'block' },
  template: `
    <h2 id="events-set-aside-heading" class="mt-8 mb-3 text-lg font-semibold text-gray-900">Events set aside</h2>
    <ul class="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200">
      @for (event of events(); track event.processor + ' ' + event.position) {
        <li class="px-4 py-3">
          <div class="flex items-baseline justify-between gap-4">
            <span class="font-medium text-gray-900">{{ event.eventType }}</span>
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
        </li>
      }
    </ul>
  `,
})
export class EventSetAsideList {
  readonly events = input.required<EventSetAside[]>();
}
