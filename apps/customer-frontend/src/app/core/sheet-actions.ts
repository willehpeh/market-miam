import { Directive, inject, TemplateRef } from '@angular/core';

@Directive({ selector: 'ng-template[appSheetActions]' })
export class SheetActions {
  readonly template = inject(TemplateRef);
}
