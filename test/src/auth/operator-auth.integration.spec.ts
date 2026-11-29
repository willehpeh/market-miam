import { Controller, Get, INestApplication, Req, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { OperatorAuthGuard, OperatorAuthModule, OperatorRequest, VERIFIED_OPERATOR } from '@market-miam/auth-nestjs';
import {
  NotAnOperatorError,
  OperatorTokenVerifier,
  VerifiedOperator,
} from '@market-miam/auth';
import { FakeOperatorTokenVerifier } from './fake.operator-token-verifier';

const OPERATOR: VerifiedOperator = { operatorId: 'github|1234567' };

@Controller()
@UseGuards(OperatorAuthGuard)
class OperatorOnlyController {
  // Reads the operator as OperatorLineageInterceptor does.
  @Get('operator')
  operator(@Req() request: OperatorRequest) {
    return request[VERIFIED_OPERATOR];
  }
}

async function bootWith(verifier: OperatorTokenVerifier): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [OperatorAuthModule.forRootAsync({ useFactory: () => verifier })],
    controllers: [OperatorOnlyController],
  }).compile();

  const app = moduleRef.createNestApplication({ logger: false });
  await app.init();
  return app;
}

describe('Operator auth integration (guard + module)', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  it('authenticates an operator token and hands the operator to the route', async () => {
    app = await bootWith(new FakeOperatorTokenVerifier({ 'the.access.token': OPERATOR }));

    await request(app.getHttpServer())
      .get('/operator')
      .set('Authorization', 'Bearer the.access.token')
      .expect(200, { operatorId: OPERATOR.operatorId });
  });

  it('answers 401 to a token the verifier finds invalid', async () => {
    app = await bootWith(new FakeOperatorTokenVerifier({ 'the.access.token': OPERATOR }));

    await request(app.getHttpServer()).get('/operator').set('Authorization', 'Bearer rejected').expect(401);
  });

  it('answers 403 to a genuine token whose holder is not an operator', async () => {
    app = await bootWith(new FakeOperatorTokenVerifier({}, { 'signed.in': new NotAnOperatorError() }));

    await request(app.getHttpServer()).get('/operator').set('Authorization', 'Bearer signed.in').expect(403);
  });

  it("answers the server's own 500 when verification fails in a way the verifier doesn't name", async () => {
    app = await bootWith(new FakeOperatorTokenVerifier({}, { any: new Error('a bug in the verifier') }));

    await request(app.getHttpServer()).get('/operator').set('Authorization', 'Bearer any').expect(500);
  });

  it.each([
    { scenario: 'no Authorization header', header: undefined },
    { scenario: 'a valid token under a non-Bearer scheme', header: 'Basic the.access.token' },
    { scenario: 'an empty bearer token', header: 'Bearer ' },
  ])('rejects $scenario', async ({ header }) => {
    app = await bootWith(new FakeOperatorTokenVerifier({ 'the.access.token': OPERATOR }));

    const call = request(app.getHttpServer()).get('/operator');
    if (header !== undefined) {
      call.set('Authorization', header);
    }
    await call.expect(401);
  });
});
