import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { EventSetAside, EventsSetAside } from './events-set-aside';

@Injectable()
export class HttpEventsSetAside implements EventsSetAside {
  private readonly http = inject(HttpClient);

  list(): Observable<EventSetAside[]> {
    return this.http.get<EventSetAside[]>(`${environment.apiBaseUrl}/api/ops/events-set-aside`);
  }
}
