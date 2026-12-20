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

  async sendMalformedCheckouts(count: number): Promise<void> {
    for (let attempt = 1; attempt <= count; attempt++) {
      await this.startCheckout('nobody', { marketId: 'market-1', basket: [] }).expect(400);
    }
  }

  storefront(subdomain: string): Test {
    return request(this.app.getHttpServer()).get(`/public/storefront/${subdomain}`);
  }

  ordering(subdomain: string, marketId?: string): Test {
    return request(this.app.getHttpServer()).get(`/public/storefront/${subdomain}/ordering`).query(marketId === undefined ? {} : { market: marketId });
  }

  order(subdomain: string, marketId: string, date: string, orderId: string): Test {
    return request(this.app.getHttpServer())
      .get(`/public/storefront/${subdomain}/orders/${marketId}/${date}/${orderId}`)
      .set(this.headers);
  }

  cancelOrder(subdomain: string, marketId: string, date: string, orderId: string): Test {
    return request(this.app.getHttpServer())
      .post(`/public/storefront/${subdomain}/orders/${marketId}/${date}/${orderId}/cancel`)
      .set(this.headers);
  }

  startCheckout(subdomain: string, checkout: object): Test {
    return request(this.app.getHttpServer())
      .post(`/public/storefront/${subdomain}/checkout`)
      .set(this.headers)
      .send({ acceptedTermsOfSale: TERMS_OF_SALE, ...checkout });
  }
}
