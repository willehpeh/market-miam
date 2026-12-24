import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { AlarmKind, AlarmListing } from './alarms';

const TITLES: Record<AlarmKind, string> = {
  'wrong-codes': 'Eight wrong codes in one market day',
  'payment-captured-by-hand': 'Payment captured by hand',
};

@Component({
  selector: 'admin-alarm-list',
  imports: [DatePipe],
  host: { role: 'region', 'aria-labelledby': 'alarms-heading', class: 'block' },
  template: `
    <h2 id="alarms-heading" class="mt-8 mb-3 text-lg font-semibold text-gray-900">Alarms</h2>
    @if (loading()) {
      <p class="text-gray-500">Loading alarms…</p>
    } @else if (loadFailed()) {
      <p role="alert" class="text-red-700">The alarms could not be loaded.</p>
    } @else {
      <ul class="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200">
        @for (alarm of alarms(); track $index) {
          <li class="px-4 py-3">
            <div class="flex items-baseline justify-between gap-4">
              <span class="font-medium text-gray-900">{{ titles[alarm.kind] }}</span>
              <span class="text-sm whitespace-nowrap text-gray-500">{{ alarm.raisedAt | date: 'd MMM y, HH:mm' }}</span>
            </div>
            <p class="text-sm text-gray-700">
              @if (alarm.subdomain) {
                {{ alarm.subdomain }} · {{ alarm.market }}
              } @else {
                <span class="font-mono">{{ alarm.vendorId }}</span> · <span class="font-mono">{{ alarm.marketId }}</span>
              }
              · market day {{ alarm.date }}
            </p>
            @if (alarm.paymentId; as paymentId) {
              <p class="font-mono text-sm text-gray-500">{{ paymentId }}</p>
            }
          </li>
        } @empty {
          <li role="status" class="px-4 py-3 text-gray-500">No alarms</li>
        }
      </ul>
    }
  `,
})
export class AlarmList {
  readonly alarms = input.required<AlarmListing[]>();
  readonly loading = input.required<boolean>();
  readonly loadFailed = input.required<boolean>();

  protected readonly titles = TITLES;
}
