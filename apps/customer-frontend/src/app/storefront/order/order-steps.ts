import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StepStatus } from './order-frame';

const LABELS = ['Envoyée', 'Réponse du stand', 'À retirer'];

const LOOKS: Record<StepStatus, { label: string; mark: string }> = {
  done: { label: 'text-ink before:bg-brand', mark: 'bg-brand text-white' },
  current: { label: 'text-brand before:bg-brand', mark: 'border-2 border-brand bg-surface text-brand' },
  'to-come': { label: 'text-muted before:bg-line', mark: 'bg-line text-ink-soft' },
};

@Component({
  selector: 'app-order-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol aria-label="Suivi de la commande" class="flex">
      @for (step of steps(); track step.label; let index = $index) {
        <li
          class="relative flex-1 text-center text-xs font-bold before:absolute before:top-3 before:right-1/2 before:-left-1/2 before:h-0.5 first:before:hidden"
          [class]="step.look.label"
          [attr.aria-current]="step.status === 'current' ? 'step' : null"
        >
          <span
            aria-hidden="true"
            class="relative z-10 mx-auto mb-1.5 grid size-6.5 place-items-center rounded-full text-[0.8125rem]"
            [class]="step.look.mark"
          >{{ step.status === 'done' ? '✓' : index + 1 }}</span>
          {{ step.label }}
        </li>
      }
    </ol>
  `,
})
export class OrderSteps {
  readonly statuses = input.required<StepStatus[]>();
  protected readonly steps = computed(() => this.statuses().map((status, index) => ({ status, label: LABELS[index], look: LOOKS[status] })));
}
