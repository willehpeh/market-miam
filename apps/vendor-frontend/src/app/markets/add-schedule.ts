import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { form, FormField, required, validate } from '@angular/forms/signals';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { Attempt } from '../core/attempt';
import { Weekday } from '@market-miam/common';
import { MarketScheduleFacade } from './market-schedule.facade';
import { SaveOnceClear } from './save-once-clear';
import { MarketScheduleView } from './market-schedules';

type DayEntry = { day: string; startTime: string; endTime: string };
// Named for the same reason as the dish form's: the model is a linkedSignal whose
// computation returns its own previous value, which inference cannot unpick alone.
type MarketModel = { name: string; streetAddress: string; codePostal: string; town: string; pitch: string };

@Component({
  selector: 'mm-add-schedule',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card, FormField, Spinner, SaveOnceClear],
  template: `
    <mm-card>
      @if (loading()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Chargement du marché…" />
        </div>
      } @else if (missing()) {
        <!-- Save only exists inside the branch that found the market, so a cold refresh
             cannot render an empty form and write it back over the real one. -->
        <p class="text-sm text-ink-soft">Ce marché n'est plus dans votre calendrier.</p>
        <a routerLink="/dashboard/markets" class="mt-4 inline-block font-bold text-brand no-underline">
          Retour à vos marchés
        </a>
      } @else {
      <form novalidate (submit)="submit($event)">
        <div class="flex items-center justify-between">
          <h1 class="text-xl leading-tight">{{ isEditing ? 'Modifier le marché' : 'Nouveau marché' }}</h1>
          <a routerLink="/dashboard/markets" class="text-sm font-bold text-brand no-underline">Annuler</a>
        </div>
        <p class="mt-2 text-sm text-ink-soft">Ces informations disent à vos clients où vous retrouver.</p>

        <div class="mt-5">
          <p class="field-label">Fréquence</p>
          <div class="mt-1 flex gap-2">
            <button
              type="button"
              aria-pressed="true"
              class="flex-1 rounded-field border border-brand bg-brand-soft px-3 py-2 font-bold text-brand"
            >
              <i class="fa-solid fa-calendar-days mr-2" aria-hidden="true"></i>Chaque semaine
            </button>
            <button
              type="button"
              disabled
              class="flex-1 rounded-field border border-line bg-transparent px-3 py-2 text-muted opacity-60"
            >
              <i class="fa-solid fa-location-dot mr-2" aria-hidden="true"></i>Une seule fois
            </button>
          </div>
          <p class="mt-1 text-xs text-muted">Le marché reviendra automatiquement chaque semaine à ce jour.</p>
        </div>

        <div class="mt-5 space-y-4">
          <div>
            <label for="name" class="field-label">Nom du marché</label>
            <input
              id="name"
              type="text"
              class="mt-1"
              [formField]="fields.name"
              placeholder="ex. Marché de Monplaisir"
              [attr.aria-invalid]="nameFlagged()"
              [attr.aria-describedby]="nameFlagged() ? 'name-error' : null"
            />
            @if (nameFlagged()) {
              <p id="name-error" role="alert" class="mt-1 text-xs text-danger">Le nom du marché est requis.</p>
            }
          </div>

          <div>
            <label for="streetAddress" class="field-label">Adresse · optionnel</label>
            <input id="streetAddress" type="text" class="mt-1" [formField]="fields.streetAddress"
                   placeholder="ex. Place du Prado" />
          </div>

          <div>
            <div class="flex gap-3">
              <div class="w-1/3">
                <label for="codePostal" class="field-label">Code postal</label>
                <input
                  id="codePostal"
                  type="text"
                  inputmode="numeric"
                  class="mt-1"
                  [formField]="fields.codePostal"
                  placeholder="ex. 69008"
                  [attr.aria-invalid]="codePostalFlagged()"
                  [attr.aria-describedby]="codePostalFlagged() ? 'codePostal-error' : null"
                />
              </div>
              <div class="flex-1">
                <label for="town" class="field-label">Ville</label>
                <input
                  id="town"
                  type="text"
                  class="mt-1"
                  [formField]="fields.town"
                  placeholder="ex. Lyon"
                  [attr.aria-invalid]="townFlagged()"
                  [attr.aria-describedby]="townFlagged() ? 'town-error' : null"
                />
              </div>
            </div>
            @if (codePostalFlagged()) {
              <p id="codePostal-error" role="alert" class="mt-1 text-xs text-danger">Code postal à 5 chiffres.</p>
            }
            @if (townFlagged()) {
              <p id="town-error" role="alert" class="mt-1 text-xs text-danger">La ville est requise.</p>
            }
          </div>
        </div>

        <div class="mt-5">
          <p class="field-label">Jours de la semaine · un ou plusieurs</p>
          <div class="mt-1 flex gap-1.5">
            @for (weekday of week; track weekday.value()) {
              <button
                type="button"
                [attr.aria-pressed]="selected(weekday)"
                [attr.aria-label]="weekday.label()"
                (click)="toggleDay(weekday)"
                class="h-10 flex-1 rounded-field p-0 text-sm font-bold"
                [class.bg-brand]="selected(weekday)"
                [class.text-white]="selected(weekday)"
                [class.bg-surface]="!selected(weekday)"
                [class.border]="!selected(weekday)"
                [class.border-line-strong]="!selected(weekday)"
                [class.text-ink]="!selected(weekday)"
              >
                {{ weekday.initial() }}
              </button>
            }
          </div>
          @if (noDayFlagged()) {
            <p role="alert" class="mt-1 text-xs text-danger">Choisissez au moins un jour.</p>
          }
        </div>

        @if (rows().length) {
          <div class="mt-5">
            <p class="field-label">Horaires par jour</p>
            <div class="mt-1 space-y-2">
              @for (row of rows(); track row.day) {
                <div
                  class="flex items-center gap-2 rounded-card border p-3"
                  [class.border-line]="!hoursFlagged(row)"
                  [class.border-danger]="hoursFlagged(row)"
                >
                  <span class="w-10 shrink-0 font-bold text-ink">{{ row.weekday.abbreviation() }}</span>
                  <input
                    type="time"
                    class="flex-1"
                    [attr.aria-label]="'Début ' + row.weekday.label()"
                    [attr.aria-invalid]="emptyTimeFlagged(row.startTime)"
                    [attr.aria-describedby]="emptyTimeFlagged(row.startTime) ? 'hours-incomplete' : null"
                    [value]="row.startTime"
                    (input)="setTime(row.day, 'startTime', asValue($event))"
                  />
                  <span aria-hidden="true" class="text-muted">–</span>
                  <input
                    type="time"
                    class="flex-1"
                    [attr.aria-label]="'Fin ' + row.weekday.label()"
                    [attr.aria-invalid]="emptyTimeFlagged(row.endTime) || reversedFlagged(row)"
                    [attr.aria-describedby]="emptyTimeFlagged(row.endTime) ? 'hours-incomplete' : reversedFlagged(row) ? 'hours-reversed' : null"
                    [value]="row.endTime"
                    (input)="setTime(row.day, 'endTime', asValue($event))"
                  />
                </div>
              }
            </div>
            @if (emptyTimesFlagged()) {
              <p id="hours-incomplete" role="alert" class="mt-1 text-xs text-danger">Complétez les horaires de chaque jour.</p>
            }
            @if (reversedTimesFlagged()) {
              <p id="hours-reversed" role="alert" class="mt-1 text-xs text-danger">Une fermeture ne peut pas précéder son ouverture.</p>
            }
          </div>
        }

        <div class="mt-4">
          <label for="pitch" class="field-label">Emplacement · optionnel</label>
          <input id="pitch" type="text" class="mt-1" [formField]="fields.pitch"
                 placeholder="ex. Allée centrale, stand 24" />
        </div>

        @if (editing(); as schedule) {
          <mm-save-once-clear [marketId]="schedule.marketId" />
        } @else {
          <button type="submit" class="mt-6 flex w-full max-w-xs mx-auto justify-center">Ajouter le marché ✓</button>
        }
      </form>
      }
    </mm-card>
  `
})
export class AddSchedule {
  protected readonly week = Weekday.all();
  protected readonly rows = computed(() => {
    const entries = this.days();
    return this.week.flatMap((weekday) => {
      const entry = entries.find((e) => weekday.is(e.day));
      return entry ? [{ ...entry, weekday }] : [];
    });
  });
  private readonly markets = inject(MarketScheduleFacade);
  private readonly route = inject(ActivatedRoute);

  // The route decides which screen this is, not the store: a link naming a market is an
  // edit even before the market has arrived.
  private readonly routeScheduleId = this.route.snapshot.paramMap.get('scheduleId');
  protected readonly isEditing = this.routeScheduleId !== null;

  protected readonly editing = computed(() =>
    this.routeScheduleId === null
      ? undefined
      : this.markets.schedules().find((schedule) => schedule.scheduleId === this.routeScheduleId)
  );
  protected readonly loading = computed(() => this.isEditing && this.markets.loading());
  protected readonly missing = computed(() => this.isEditing && this.editing() === undefined);

  // Both seeded on the market's identity, not its contents: a linkedSignal recomputes
  // whenever its source's dependencies change rather than comparing source values, so
  // the check is made here — otherwise any store update retypes the form under the
  // vendor.
  protected readonly days = linkedSignal<MarketScheduleView | undefined, DayEntry[]>({
    source: () => this.editing(),
    computation: (schedule, previous) =>
      previous && previous.source?.scheduleId === schedule?.scheduleId
        ? previous.value
        : schedule?.days.map((day) => ({
            day: day.day,
            startTime: day.startTime ?? '',
            endTime: day.endTime ?? ''
          })) ?? []
  });
  protected readonly fields = form(
    linkedSignal<MarketScheduleView | undefined, MarketModel>({
      source: () => this.editing(),
      computation: (schedule, previous) =>
        previous && previous.source?.scheduleId === schedule?.scheduleId
          ? previous.value
          : {
              name: schedule?.market.name ?? '',
              streetAddress: schedule?.market.streetAddress ?? '',
              codePostal: schedule?.market.codePostal ?? '',
              town: schedule?.market.town ?? '',
              pitch: schedule?.market.pitch ?? ''
            }
    }),
    (path) => {
      required(path.name);
      required(path.town);
      // Trimmed rather than `pattern`, so a code pasted with stray spaces is judged on
      // its digits — which is what the vendor meant by it.
      validate(path.codePostal, ({ value }) =>
        /^\d{5}$/.test(value().trim()) ? undefined : { kind: 'codePostal' }
      );
    }
  );

  // The one rule the form cannot own: `days` is not a form field but a set of custom
  // toggles and time inputs, so its validity is judged here.
  private readonly daysInvalid = computed(() => {
    const days = this.days();
    return days.length === 0 || days.some(hasEmptyTime) || days.some(closesBeforeOpening);
  });

  private readonly attempt = new Attempt<{ market: MarketModel; days: DayEntry[] }>();

  protected readonly nameFlagged = computed(() => this.attempt.flags(this.fields.name(), (tried) => tried.market.name));
  protected readonly townFlagged = computed(() => this.attempt.flags(this.fields.town(), (tried) => tried.market.town));
  protected readonly codePostalFlagged = computed(() =>
    this.attempt.flags(this.fields.codePostal(), (tried) => tried.market.codePostal),
  );

  private readonly daysAsTried = computed(() => this.attempt.matches(this.days(), (tried) => tried.days));

  protected readonly noDayFlagged = computed(() => this.daysAsTried() && this.days().length === 0);

  protected readonly emptyTimesFlagged = computed(() => this.daysAsTried() && this.days().some(hasEmptyTime));

  protected readonly reversedTimesFlagged = computed(() => this.days().some((day) => this.reversedFlagged(day)));

  protected emptyTimeFlagged(time: string): boolean {
    return this.daysAsTried() && time === '';
  }

  protected reversedFlagged(day: DayEntry): boolean {
    return this.daysAsTried() && closesBeforeOpening(day);
  }

  protected hoursFlagged(day: DayEntry): boolean {
    return this.emptyTimeFlagged(day.startTime) || this.emptyTimeFlagged(day.endTime) || this.reversedFlagged(day);
  }

  protected selected(weekday: Weekday): boolean {
    return this.days().some((day) => weekday.is(day.day));
  }

  protected toggleDay(weekday: Weekday): void {
    const current = this.days();
    this.days.set(
      this.selected(weekday)
        ? current.filter((day) => !weekday.is(day.day))
        : [...current, { day: weekday.value(), startTime: '08:00', endTime: '13:00' }]
    );
  }

  protected asValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected setTime(code: string, field: 'startTime' | 'endTime', value: string): void {
    this.days.set(this.days().map((day) => (day.day === code ? { ...day, [field]: value } : day)));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.attempt.record({ market: this.fields().value(), days: this.days() });
    if (this.fields().invalid() || this.daysInvalid()) {
      return;
    }
    const { name, streetAddress, codePostal, town, pitch } = this.fields().value();
    const schedule = {
      market: {
        name: name.trim(),
        streetAddress: streetAddress.trim() || undefined,
        codePostal: codePostal.trim(),
        town: town.trim(),
        pitch: pitch.trim() || undefined
      },
      days: this.rows().map((day) => ({
        day: day.day,
        startTime: day.startTime,
        endTime: day.endTime
      })),
      frequency: this.editing()?.frequency ?? { weeks: 1 }
    };
    const editing = this.editing();
    if (editing) {
      this.markets.amendSchedule(editing.scheduleId, schedule);
    } else {
      this.markets.registerSchedule(schedule);
    }
  }

  constructor() {
    // Warm-only in the facade. No guard does this for the screen any more.
    this.markets.load();
  }

}

function hasEmptyTime(day: DayEntry): boolean {
  return !day.startTime || !day.endTime;
}

function closesBeforeOpening(day: DayEntry): boolean {
  return !hasEmptyTime(day) && day.endTime <= day.startTime;
}
