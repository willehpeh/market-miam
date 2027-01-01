import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FoundOrder, OutcomeWithAnOrder } from './code-entry';

type Verdict = { role: 'status' | 'alert'; sign: string; panel: string; mark: string; said: string; saidLook: string; why?: string; leave: string; leaveLook: string };

const NOT_TO_HAND_OVER = { role: 'alert', sign: '✕', panel: 'bg-danger-soft', mark: 'bg-danger', said: 'Ne pas remettre', saidLook: 'text-danger', leave: 'Fermer', leaveLook: 'neutral' } as const;

const VERDICTS: Record<OutcomeWithAnOrder, Verdict> = {
  collected: { role: 'status', sign: '✓', panel: 'bg-surface shadow-soft', mark: 'bg-action', said: 'Code valide', saidLook: 'text-success', leave: 'Commande remise', leaveLook: '' },
  'already-collected': { role: 'status', sign: '!', panel: 'bg-warn-soft', mark: 'bg-warn', said: 'Commande déjà remise', saidLook: 'text-warn', why: 'Vérifiez avec le client.', leave: 'Fermer', leaveLook: 'neutral' },
  refunded: { ...NOT_TO_HAND_OVER, why: 'Commande remboursée.' },
  disputed: { ...NOT_TO_HAND_OVER, why: 'Paiement contesté par le client.' },
  forfeited: { ...NOT_TO_HAND_OVER, why: 'Remboursée à la fermeture du stand.' },
};

@Component({
  selector: 'mm-code-verdict',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @let order = this.order();
    @let verdict = this.verdict();
    <section [attr.role]="verdict.role" aria-labelledby="verdict-order" class="flex flex-1 flex-col items-center gap-3 rounded-3xl p-6 text-center" [class]="verdict.panel">
      <span aria-hidden="true" class="grid size-16 shrink-0 place-items-center rounded-full text-3xl font-bold text-white" [class]="verdict.mark">{{ verdict.sign }}</span>
      <h3 id="verdict-order" class="text-4xl leading-tight font-bold text-ink">n° {{ order.number }}@if (order.customerName) { · {{ order.customerName }}}</h3>
      <p class="text-xl font-bold" [class]="verdict.saidLook">{{ verdict.said }}</p>
      @if (verdict.why) {
        <p class="text-base text-ink">{{ verdict.why }}</p>
      }
      <ul class="mt-2 text-2xl leading-9 text-ink">
        @for (line of order.lines; track $index) {
          <li>{{ line.quantity }} × {{ line.name }}</li>
        }
      </ul>
      <button type="button" class="mt-auto h-16 w-full text-xl" [class]="verdict.leaveLook" (click)="closed.emit()">{{ verdict.leave }}</button>
    </section>
  `,
})
export class CodeVerdict {
  readonly outcome = input.required<OutcomeWithAnOrder>();
  readonly order = input.required<FoundOrder>();
  readonly closed = output();
  protected readonly verdict = computed(() => VERDICTS[this.outcome()]);
}
