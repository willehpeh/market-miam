import { createHash } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import request, { Test } from 'supertest';

export const TERMS_OF_SALE = createHash('sha256').update('Chez Marie’s terms of sale').digest('hex');

// Someone on a storefront's public site, signed in as no one (ADR 0064).
export class Visitor {
  constructor(private readonly app: INestApplication, private readonly headers: Record<string, string> = {}) {}

  static at(app: INestApplication, address: string): Visitor {
    return new Visitor(app, { 'CF-Connecting-IP': address });
  }

  forgingForwardedFor(address: string): Visitor {
    return new Visitor(this.app, { ...this.headers, 'X-Forwarded-For': address });
  }

  storefront(subdomain: string): Test {
    return request(this.app.getHttpServer()).get(`/public/storefront/${subdomain}`);
  }

  ordering(subdomain: string): Test {
    return request(this.app.getHttpServer()).get(`/public/storefront/${subdomain}/ordering`);
  }

  startCheckout(subdomain: string, checkout: object): Test {
    return request(this.app.getHttpServer())
      .post(`/public/storefront/${subdomain}/checkout`)
      .set(this.headers)
      .send({ acceptedTermsOfSale: TERMS_OF_SALE, ...checkout });
  }
}
