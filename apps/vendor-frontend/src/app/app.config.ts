import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { appRoutes } from './app.routes';
import { provideNotifications } from './core/notifications/notifications.providers';
import { provideAuth } from './core/auth/auth.providers';
import { provideVendor } from './vendor/vendor.providers';
import { provideStorefront } from './storefront/storefront.providers';
import { provideLegalIdentity } from './legal-identity/legal-identity.providers';
import { providePaymentAccount } from './payment-account/payment-account.providers';
import { provideOrders } from './orders/orders.providers';
import { provideLiveStand } from './live-stand/live-stand.providers';
import { provideCatalogue } from './catalogue/catalogue.providers';
import { provideMarketSchedules } from './markets/market-schedule.providers';
import { provideMarketDays } from './market-days/market-day.providers';
import { provideMarketPrices } from './market-prices/market-prices.providers';
import { provideSellingRecord } from './selling-record/selling-record.providers';
import { provideOnboarding } from './onboarding/onboarding.providers';
import { provideNgrx } from './core/ngrx.providers';
import { Share } from './core/share';
import { WebShare } from './core/web.share';
import { Now } from './core/now';
import { WebNow } from './core/web.now';
import { Viewport } from './core/viewport';
import { WebViewport } from './core/web.viewport';
import { ScreenWakeLock } from './core/screen-wake-lock';
import { WebScreenWakeLock } from './core/web.screen-wake-lock';
import { provideEnvHttp } from './core/http/provide-env-http';
import { QrCodeExport } from './qr-code/qr-code-export';
import { CanvasQrCodeExport } from './qr-code/canvas.qr-code-export';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    provideEnvHttp(),
    { provide: Share, useClass: WebShare },
    { provide: Now, useClass: WebNow },
    { provide: Viewport, useClass: WebViewport },
    { provide: ScreenWakeLock, useClass: WebScreenWakeLock },
    { provide: QrCodeExport, useClass: CanvasQrCodeExport },
    provideNotifications(),
    provideAuth(),
    provideVendor(),
    provideStorefront(),
    provideLegalIdentity(),
    provideCatalogue(),
    provideMarketSchedules(),
    provideMarketDays(),
    providePaymentAccount(),
    provideOrders(),
    provideLiveStand(),
    provideMarketPrices(),
    provideSellingRecord(),
    provideOnboarding(),
    provideNgrx()
  ],
};
