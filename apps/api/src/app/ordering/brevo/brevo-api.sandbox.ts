import { Url } from '@market-miam/common';
import { brevoApiContract } from '../../testing/brevo-api.contract';
import { BrevoApi } from './brevo-api';
import { BrevoKey } from './brevo-key';

const key = process.env['BREVO_SANDBOX_KEY'];

if (!key) {
  throw new Error('Set BREVO_SANDBOX_KEY to a key kept for the nightly contract.');
}

const api = new BrevoApi(new Url('https://api.brevo.com/'), new BrevoKey(key), 30_000);

brevoApiContract('in Brevo’s sandbox mode', () => ({ api, headers: { 'X-Sib-Sandbox': 'drop' } }));
