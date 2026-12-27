import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { EventSetAside } from './events-set-aside';

export const LoadEventsSetAside = createAction('[Events Set Aside] Load');
export const LoadEventsSetAsideSuccess = createAction('[Events Set Aside] Load Success', props<{ events: EventSetAside[] }>());
export const LoadEventsSetAsideFailure = createAction('[Events Set Aside] Load Failure');
export const RunEventAgain = createAction('[Events Set Aside] Run Again', props<{ event: EventSetAside }>());
export const DismissEvent = createAction('[Events Set Aside] Dismiss', props<{ event: EventSetAside }>());
export const EventActedOn = createAction('[Events Set Aside] Acted On');
export const EventActionFailed = createAction('[Events Set Aside] Action Failed', props<{ event: EventSetAside }>());

export interface EventsSetAsideState {
  loading: boolean;
  failed: boolean;
  events: EventSetAside[];
  acting: boolean;
  actionFailed: EventSetAside | null;
}

export const initialState: EventsSetAsideState = { loading: false, failed: false, events: [], acting: false, actionFailed: null };

export const eventsSetAsideFeature = createFeature({
  name: 'eventsSetAside',
  reducer: createReducer<EventsSetAsideState>(
    initialState,
    on(LoadEventsSetAside, (state): EventsSetAsideState => ({ ...state, loading: true, failed: false })),
    on(LoadEventsSetAsideSuccess, (state, { events }): EventsSetAsideState => ({ ...state, loading: false, events })),
    on(LoadEventsSetAsideFailure, (state): EventsSetAsideState => ({ ...state, loading: false, failed: true })),
    on(RunEventAgain, DismissEvent, (state): EventsSetAsideState => ({ ...state, acting: true, actionFailed: null })),
    on(EventActedOn, (state): EventsSetAsideState => ({ ...state, acting: false })),
    on(EventActionFailed, (state, { event }): EventsSetAsideState => ({ ...state, acting: false, actionFailed: event })),
  ),
});
