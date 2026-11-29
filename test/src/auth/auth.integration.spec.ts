import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule, CurrentVendor, JwtAuthGuard } from '@market-miam/auth-nestjs';
import { TokenVerifier, VerifiedVendor } from '@market-miam/auth';
import { VendorId } from '@market-miam/shared-kernel';
import { Email } from '@market-miam/common';
import { FakeTokenVerifier } from './fake.token-verifier';

const VENDOR: VerifiedVendor = {
  vendorId: new VendorId('b8c9d0e1-2f34-4a56-8b90-1c2d3e4f5a6b'),
  email: new Email('vendor@domain.com'),
};

@Controller()
class ProtectedController {
  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentVendor() vendor: VerifiedVendor) {
    return { vendorId: vendor.vendorId.value() };
  }

  @Get('unguarded')
  unguarded(@CurrentVendor() vendor: VerifiedVendor) {
    return { vendor };
  }
}

async function bootWith(verifier: TokenVerifier): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AuthModule.forRootAsync({ useFactory: () => verifier })],
    controllers: [ProtectedController],
  }).compile();

  const app = moduleRef.createNestApplication({ logger: false });
  await app.init();
  return app;
}

describe('Auth integration (guard + decorator + module)', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  it('authenticates a valid bearer token and hands the vendor to the route', async () => {
    app = await bootWith(new FakeTokenVerifier({ 'the.access.token': VENDOR }));

    await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', 'Bearer the.access.token')
      .expect(200, { vendorId: VENDOR.vendorId.value() });
  });

  it('rejects a token the verifier refuses', async () => {
    app = await bootWith(new FakeTokenVerifier({ 'the.access.token': VENDOR }));

    await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', 'Bearer rejected')
      .expect(401);
  });

  it.each([
    { scenario: 'no Authorization header', header: undefined },
    { scenario: 'a valid token under a non-Bearer scheme', header: 'Basic the.access.token' },
    { scenario: 'an empty bearer token', header: 'Bearer ' },
  ])('rejects $scenario', async ({ header }) => {
    app = await bootWith(new FakeTokenVerifier({ 'the.access.token': VENDOR }));

    const call = request(app.getHttpServer()).get('/me');
    if (header !== undefined) {
      call.set('Authorization', header);
    }
    await call.expect(401);
  });

  it("fails as the server's own error on a route that takes the vendor without its guard", async () => {
    app = await bootWith(new FakeTokenVerifier({ 'the.access.token': VENDOR }));

    await request(app.getHttpServer())
      .get('/unguarded')
      .set('Authorization', 'Bearer the.access.token')
      .expect(500);
  });
});
