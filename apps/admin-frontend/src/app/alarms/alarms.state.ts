import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { AlarmListing } from './alarms';

export const LoadAlarms = createAction('[Alarms] Load');
export const LoadAlarmsSuccess = createAction('[Alarms] Load Success', props<{ alarms: AlarmListing[] }>());
export const LoadAlarmsFailure = createAction('[Alarms] Load Failure');

export interface AlarmsState {
  loading: boolean;
  failed: boolean;
  alarms: AlarmListing[];
}

export const initialState: AlarmsState = { loading: false, failed: false, alarms: [] };

export const alarmsFeature = createFeature({
  name: 'alarms',
  reducer: createReducer<AlarmsState>(
    initialState,
    on(LoadAlarms, (state): AlarmsState => ({ ...state, loading: true, failed: false })),
    on(LoadAlarmsSuccess, (state, { alarms }): AlarmsState => ({ ...state, loading: false, alarms })),
    on(LoadAlarmsFailure, (state): AlarmsState => ({ ...state, loading: false, failed: true })),
  ),
});
