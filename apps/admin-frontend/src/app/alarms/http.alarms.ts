import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AlarmListing, Alarms } from './alarms';

@Injectable()
export class HttpAlarms implements Alarms {
  private readonly http = inject(HttpClient);

  list(): Observable<AlarmListing[]> {
    return this.http.get<AlarmListing[]>(`${environment.apiBaseUrl}/api/ops/alarms`);
  }
}
