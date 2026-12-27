import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { EventSetAside, EventsSetAside } from './events-set-aside';

const LIST = `${environment.apiBaseUrl}/api/ops/events-set-aside`;

const addressOf = ({ processor, position }: EventSetAside): string => `${LIST}/${encodeURIComponent(processor)}/${position}`;

@Injectable()
export class HttpEventsSetAside implements EventsSetAside {
  private readonly http = inject(HttpClient);

  list(): Observable<EventSetAside[]> {
    return this.http.get<EventSetAside[]>(LIST);
  }

  runAgain(event: EventSetAside): Observable<void> {
    return this.http.post<void>(`${addressOf(event)}/run`, null);
  }

  dismiss(event: EventSetAside): Observable<void> {
    return this.http.delete<void>(addressOf(event));
  }
}
