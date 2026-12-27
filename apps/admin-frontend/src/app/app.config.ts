import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { appRoutes } from './app.routes';
import { provideAuth } from './core/auth/auth.providers';
import { provideEnvHttp } from './core/http/provide-env-http';
import { provideNgrx } from './core/ngrx.providers';
import { provideInvitations } from './invitations/invitation.providers';
import { provideAccounts } from './accounts/accounts.providers';
import { provideErasures } from './erasures/erasure.providers';
import { provideAssignments } from './assignments/assignment.providers';
import { provideAlarms } from './alarms/alarms.providers';
import { provideEventsSetAside } from './events-set-aside/events-set-aside.providers';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    provideAuth(),
    provideEnvHttp(),
    provideNgrx(),
    provideInvitations(),
    provideAccounts(),
    provideErasures(),
    provideAssignments(),
    provideAlarms(),
    provideEventsSetAside(),
  ],
};
