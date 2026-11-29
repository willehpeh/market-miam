import { createHash } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import request, { Test } from 'supertest';

export const TERMS_OF_SALE = createHash('sha256').update('Chez Marie’s terms of sale').digest('hex');

// Someone on a storefront's public site, signed in as no one (ADR 0064).
export class Visitor {
  constructor(private readonly app: INestApplication) {}

  storefront(subdomain: string): Test {
    return request(this.app.getHttpServer()).get(`/public/storefront/${subdomain}`);
  }

  ordering(subdomain: string): Test {
    return request(this.app.getHttpServer()).get(`/public/storefront/${subdomain}/ordering`);
  }

  startCheckout(subdomain: string, checkout: object): Test {
    return request(this.app.getHttpServer())
      .post(`/public/storefront/${subdomain}/checkout`)
      .send({ acceptedTermsOfSale: TERMS_OF_SALE, ...checkout });
  }
}
