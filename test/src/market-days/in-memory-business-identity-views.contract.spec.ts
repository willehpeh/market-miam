import { businessIdentityViewsContract } from './business-identity-views.contract';
import { InMemoryBusinessIdentityViews } from '@market-miam/market-days';

businessIdentityViewsContract('InMemoryBusinessIdentityViews', () => new InMemoryBusinessIdentityViews());
