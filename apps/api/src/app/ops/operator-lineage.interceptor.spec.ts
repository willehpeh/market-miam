import { afterEach, beforeEach, describe, it } from 'vitest';
import { Controller, Get, INestApplication, UseInterceptors } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CurrentLineage } from '@market-miam/event-sourcing';
import { OperatorLineageInterceptor } from './operator-lineage.interceptor';

@Controller('unguarded')
@UseInterceptors(OperatorLineageInterceptor)
class UnguardedController {
  @Get()
  answer(): string {
    return 'ran';
  }
}

describe('Operator lineage', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [UnguardedController],
      providers: [CurrentLineage, OperatorLineageInterceptor],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it("fails as the server's own error on a route no operator was verified for, rather than run it as no one", async () => {
    await request(app.getHttpServer()).get('/unguarded').expect(500);
  });
});
