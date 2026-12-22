import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StepStatus } from './order-frame';

const LABELS = ['Envoyée', 'Réponse du stand', 'À retirer'];

@Component({
  selector: 'app-order-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol aria-label="Suivi de la commande" class="flex">
      @for (step of steps(); track step.label; let index = $index) {
        <li
          class="relative flex-1 text-center text-xs font-bold before:absolute before:top-3 before:right-1/2 before:-left-1/2 before:h-0.5 first:before:hidden"
          [class]="step.status === 'to-come' ? 'text-muted before:bg-line' : step.status === 'current' ? 'text-brand before:bg-brand' : 'text-ink before:bg-brand'"
          [attr.aria-current]="step.status === 'current' ? 'step' : null"
        >
          <span
            aria-hidden="true"
            class="relative z-10 mx-auto mb-1.5 grid size-6.5 place-items-center rounded-full text-[0.8125rem]"
            [class]="step.status === 'to-come' ? 'bg-line text-ink-soft' : step.status === 'current' ? 'border-2 border-brand bg-surface text-brand' : 'bg-brand text-white'"
          >{{ step.status === 'done' ? '✓' : index + 1 }}</span>
          {{ step.label }}
        </li>
      }
    </ol>
  `,
})
export class OrderSteps {
  readonly statuses = input.required<StepStatus[]>();
  protected readonly steps = computed(() => this.statuses().map((status, index) => ({ status, label: LABELS[index] })));
}
