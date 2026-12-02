import { toViewModel } from '../storefront-view-model';
import { basketContract } from './basket.contract';
import { basketFor } from './fake.basket.facade';

basketContract('the fake', (storefront) => {
  const basket = basketFor(toViewModel(storefront));
  return { basket, ordersStop: () => basket.ordersStop() };
});
