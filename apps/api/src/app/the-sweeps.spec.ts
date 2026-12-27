import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootApiTestApp, fixedClock } from './testing/api-test-app';

describe('The api’s sweeps', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await bootApiTestApp({ clock: fixedClock });
  });

  afterEach(async () => {
    await app.close();
  });

  it('are all four on the health route, the two erasures beside the two order deadlines', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);

    const names = response.body.sweeps.map(({ name }: { name: string }) => name);
    expect(names.sort()).toEqual(['CustomerDetailsSweep', 'ShredSweep', 'UnansweredOrdersSweep', 'UncollectedOrdersSweep']);
  });
});
