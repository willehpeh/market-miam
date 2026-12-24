import { filter, fromEvent, map, Observable } from 'rxjs';

export function comingBackToTheApp(): Observable<void> {
  return fromEvent(document, 'visibilitychange').pipe(
    filter(() => document.visibilityState === 'visible'),
    map(() => undefined),
  );
}
