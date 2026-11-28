import { InMemoryMerchantViews } from '@market-miam/ordering';
import { merchantViewsContract } from './merchant-views.contract';

merchantViewsContract('InMemoryMerchantViews', () => new InMemoryMerchantViews());
