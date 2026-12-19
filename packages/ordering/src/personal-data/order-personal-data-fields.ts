import { PersonalDataFields } from '@market-miam/event-sourcing';

export const orderPersonalDataFields: PersonalDataFields = {
  OrderPlaced: ['customerName', 'customerEmail'],
  OrderNotPlaced: ['customerEmail'],
  PaymentTaken: ['code'],
};
