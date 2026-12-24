import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from './worker.mjs';

test('Twilio verification, throttling, private profiles, rebooking and logout', async (t) => {
  const db = new DatabaseSync(':memory:');
  for (const file of ['schema.sql', 'accounts.sql'])
    db.exec(readFileSync(new URL(file, import.meta.url), 'utf8'));
  const env = {
    BOT_TOKEN: 'test',
    OWNER_ID: '11',
    BOT_USERNAME: 'VyomikaTravelBookingBot',
    WEBHOOK_SECRET: 'test',
    LIMIT: { limit: () => ({ success: true }) },
    DB: {
      prepare: (q) => ({
        bind: (...args) => ({
          first: () => db.prepare(q).get(...args),
          all: () => ({ results: db.prepare(q).all(...args) }),
          run: () => db.prepare(q).run(...args),
        }),
      }),
    },
  };
  const phone = '9000000001',
    other = '9000000002';
  const post = (path, data = {}, token = '') => {
    const body = JSON.stringify(data);
    return worker.fetch(
      new Request('https://example.org/' + path, {
        method: 'POST',
        body,
        headers: {
          Origin: 'https://www.vyomikaenterprises.in',
          'Content-Type': 'application/json',
          'Content-Length': String(Buffer.byteLength(body)),
          'CF-Connecting-IP': '192.0.2.1',
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
        },
      }),
      env,
    );
  };
  const trip = {
    phone,
    pickup: 'Hisar',
    destination: 'Sikar',
    day: '2099-01-01',
    hour: '10:30',
    vehicle: 'Swift',
    journey: 'One way',
    name: 'रवि',
    email: 'test@example.org',
    key: 'a'.repeat(32),
  };
  let alerts = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/sendMessage')) {
      alerts++;
      return Response.json({ ok: true });
    }
    assert.ok(url.startsWith('https://verify.twilio.com/v2/Services/VA'));
    const to = options.body.get('To');
    if (url.endsWith('/Verifications')) {
      assert.equal(options.body.get('Channel'), 'sms');
      return Response.json({ status: 'pending', to });
    }
    assert.ok(url.endsWith('/VerificationCheck'));
    return Response.json({ status: options.body.get('Code') === '123456' ? 'approved' : 'pending', to });
  });
  assert.equal((await post('otp/send', { phone })).status, 503);
  assert.equal((await post('request', trip)).status, 201);
  Object.assign(env, {
    TWILIO_ACCOUNT_SID: 'AC' + '1'.repeat(32),
    TWILIO_AUTH_TOKEN: 'test',
    TWILIO_VERIFY_SID: 'VA' + '2'.repeat(32),
  });
  assert.equal((await post('request', trip)).status, 401);
  assert.equal((await post('otp/send', { phone: '123' })).status, 400);
  assert.equal((await post('otp/send', { phone })).status, 202);
  assert.equal((await post('otp/send', { phone })).status, 429);
  assert.equal((await post('otp/check', { phone, code: '654321' })).status, 401);
  const login = async (phone) =>
    (await (await post('otp/check', { phone, code: '123456' })).json()).token;
  const token = await login(phone);
  const me = async (tok) => (await post('me', {}, tok)).json();
  assert.deepEqual((await me(token)).trips, []);
  trip.key = 'b'.repeat(32);
  assert.equal((await post('request', { ...trip, phone: other }, token)).status, 401);
  assert.equal((await post('request', trip, token)).status, 201);
  assert.equal((await post('request', trip, token)).status, 200);
  assert.equal(alerts, 2);
  const profile = await me(token);
  assert.equal(profile.name, trip.name);
  assert.equal(profile.email, trip.email);
  assert.equal(profile.trips.length, 1);
  assert.equal(profile.trips[0].pickup, trip.pickup);
  assert.deepEqual((await me(await login(other))).trips, []);
  assert.equal((await post('logout', {}, token)).status, 204);
  assert.equal((await post('me', {}, token)).status, 401);
  const repeat = await login(phone);
  assert.equal((await me(repeat)).trips[0].key, trip.key);
  db.exec('UPDATE sessions SET expires=0');
  assert.equal((await post('me', {}, repeat)).status, 401);
  db.close();
});
