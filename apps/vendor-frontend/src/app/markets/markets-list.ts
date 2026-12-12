import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { Feeds } from '../core/feeds';
import { Spinner } from '../core/spinner';
import { timeRange } from '../core/french-date';
import { Weekday } from '@market-miam/common';
import { MarketScheduleFacade } from './market-schedule.facade';

type DayLine = { day: string; label: string; time: string };
type ScheduleCard = { scheduleId: string; marketId: string; marketName: string; cadence: string; days: DayLine[] };

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card, Spinner],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Vos marchés</h1>
      <p class="mt-3 text-sm text-ink-soft">Où et quand vos clients vous trouvent.</p>

      @if (feeds.loading()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Chargement de vos marchés…" />
        </div>
      } @else if (feeds.failed()) {
        <p class="mt-4 text-sm text-ink-soft">Vos marchés n'ont pas pu être chargés.</p>
        <button type="button" class="mt-4" (click)="feeds.load()">Réessayer</button>
      } @else {
        <div class="mt-4 flex flex-wrap gap-2">
          <a routerLink="/dashboard/markets/new" class="btn-link">
            <i class="fa-solid fa-plus" aria-hidden="true"></i>
            Ajouter
          </a>
        </div>

        <ul class="mt-6 space-y-3">
          @for (card of scheduleCards(); track card.scheduleId) {
            <li class="rounded-card border border-line bg-surface">
              <a
                [routerLink]="['/dashboard/markets', card.scheduleId, 'edit']"
                class="block p-3 no-underline"
              >
                <div class="flex items-start justify-between gap-3">
                  <h2 class="font-bold text-ink">{{ card.marketName }}</h2>
                  <i class="fa-solid fa-chevron-right text-xs text-muted" aria-hidden="true"></i>
                </div>
                <p class="text-xs text-muted">{{ card.cadence }}</p>
                <dl class="mt-3 space-y-1.5">
                  @for (day of card.days; track day.day) {
                    <div class="flex items-baseline justify-between gap-4 text-sm">
                      <dt class="font-bold text-ink">{{ day.label }}</dt>
                      <dd class="text-muted">{{ day.time }}</dd>
                    </div>
                  }
                </dl>
              </a>
              <a
                [routerLink]="['/dashboard/market-prices', card.marketId]"
                class="flex items-center gap-2 border-t border-line px-3 py-2.5 text-sm font-bold text-brand no-underline"
              >
                <i class="fa-solid fa-tag" aria-hidden="true"></i>
                Tarifs
              </a>
            </li>
          } @empty {
            <li class="text-sm text-ink-soft">Votre calendrier est vide pour l'instant.</li>
          }
        </ul>
      }
    </mm-card>
  `,
})
export class MarketsList {
  private readonly markets = inject(MarketScheduleFacade);

  readonly scheduleCards = computed<ScheduleCard[]>(() =>
    this.markets.schedules().map((schedule) => ({
      scheduleId: schedule.scheduleId,
      marketId: schedule.marketId,
      marketName: schedule.market.name,
      cadence: cadenceLabel(schedule.frequency.weeks),
      days: Weekday.all().flatMap((weekday) =>
        schedule.days
          .filter((day) => weekday.is(day.day))
          .map((day) => ({ day: day.day, label: weekday.label(), time: timeRange(day) })),
      ),
    })).reverse(),
  );

  protected readonly feeds = Feeds.of(this.markets);

  constructor() {
    this.feeds.load();
  }
}

function cadenceLabel(weeks: number): string {
  return weeks === 1 ? 'chaque semaine' : `toutes les ${weeks} semaines`;
}

