import { afterEach, beforeEach } from 'vitest';
import { Url } from '@market-miam/common';
import { brevoApiContract } from '../../testing/brevo-api.contract';
import { FAKE_BREVO_KEY, FakeBrevo } from '../../testing/fake-brevo';
import { BrevoApi } from './brevo-api';
import { BrevoKey } from './brevo-key';

let brevo: FakeBrevo;
let api: BrevoApi;

beforeEach(async () => {
  brevo = new FakeBrevo();
  api = new BrevoApi(new Url(await brevo.start()), new BrevoKey(FAKE_BREVO_KEY));
});

afterEach(async () => {
  await brevo.stop();
});

brevoApiContract('on FakeBrevo', () => ({ api, headers: {} }));
