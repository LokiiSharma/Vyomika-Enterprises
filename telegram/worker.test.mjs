import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from './worker.mjs';

for (const decision of ['confirmed', 'declined'])
  test(decision, async (t) => {
    const db = new DatabaseSync(':memory:');
    db.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'));
    db.exec(readFileSync(new URL('accounts.sql', import.meta.url), 'utf8'));
    const env = {
      BOT_TOKEN: 'test',
      OWNER_ID: '11',
      BOT_USERNAME: 'VyomikaTravelBookingBot',
      WEBHOOK_SECRET: 'secret',
      LIMIT: { limit: () => ({ success: true }) },
      DB: {
        prepare: (q) => ({
          bind: (...args) => ({
            all: () => ({ results: db.prepare(q).all(...args) }),
            first: () => db.prepare(q).get(...args),
            run: () => db.prepare(q).run(...args),
          }),
        }),
      },
    };
    const messages = [];
    t.mock.method(globalThis, 'fetch', async (url, opts) => {
      if (url.endsWith('/sendMessage')) messages.push(JSON.parse(opts.body));
      return Response.json({ ok: true });
    });
    function post(path, data, secret = 'secret') {
      const body = JSON.stringify(data);
      return worker.fetch(
        new Request('https://example.org/' + path, {
          method: 'POST',
          body,
          headers: {
            Origin: 'https://www.vyomikaenterprises.in',
            'Content-Type': 'application/json',
            'Content-Length': String(Buffer.byteLength(body)),
            'X-Telegram-Bot-Api-Secret-Token': secret,
          },
        }),
        env,
      );
    }
    const trip = {
      pickup: 'Hisar',
      destination: 'Sikar',
      day: '2099-01-01',
      hour: '10:30',
      phone: '9000000001',
      vehicle: 'Swift',
      journey: 'One way',
    };
    assert.equal((await post('trip', { ...trip, phone: '123' })).status, 400);
    const link = await (await post('trip', trip)).text();
    assert.match(link, /^https:\/\/t.me\/VyomikaTravelBookingBot\?start=trip_[a-f0-9]{32}$/);
    const id = link.split('trip_')[1];
    const chat = (id) => ({ id, type: 'private' });
    const start = (user, type = 'trip') =>
      post('telegram', { message: { chat: chat(user), text: '/start ' + type + '_' + id } });
    const decide = (user, d) =>
      post('telegram', {
        callback_query: { message: { chat: chat(user) }, from: { id: user }, data: d + ':' + id },
      });
    assert.equal((await post('telegram', {}, 'bad')).status, 403);
    await post('telegram', { message: { chat: chat(22), text: '/start' } });
    assert.equal(
      messages.pop().reply_markup.inline_keyboard[0][0].url,
      'https://www.vyomikaenterprises.in/trip.html',
    );
    await start(22);
    assert.equal(messages[0].chat_id, '11');
    assert.match(messages[1].text, /pending/);
    await start(33);
    assert.match(messages.at(-1).text, /unavailable/);
    await decide(22, decision);
    assert.equal(messages.length, 3);
    await decide(11, decision);
    await decide(11, decision === 'confirmed' ? 'declined' : 'confirmed');
    assert.equal(messages.length, 4);
    assert.equal(messages.at(-1).chat_id, '22');
    await start(22, 'status');
    assert.ok(messages.at(-1).text.includes(decision));
    await start(33, 'status');
    assert.match(messages.at(-1).text, /unavailable/);
    const key = 'a'.repeat(32);
    const webStatus = async (token) =>
      worker.fetch(
        new Request('https://example.org/status', {
          method: 'POST',
          headers: { Origin: 'https://www.vyomikaenterprises.in', Authorization: 'Bearer ' + token },
        }),
        env,
      );
    messages.length = 0;
    assert.equal((await post('request', { ...trip, key })).status, 201);
    assert.equal((await post('request', { ...trip, key })).status, 200);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].chat_id, '11');
    assert.equal((await webStatus(id)).status, 404);
    db.prepare('UPDATE trips SET owner_notified=0,created=1 WHERE id=?').run(key);
    assert.equal(await (await webStatus(key)).text(), 'queued');
    messages.length = 0;
    await worker.scheduled({ cron: '*/5 * * * *' }, env);
    assert.equal(messages.length, 1);
    assert.equal(await (await webStatus(key)).text(), 'pending');
    for (const user of [22, 11]) {
      await post('telegram', {
        callback_query: {
          message: { chat: chat(user) },
          from: { id: user },
          data: decision + ':' + key,
        },
      });
      assert.equal(await (await webStatus(key)).text(), user === 11 ? decision : 'pending');
    }
    assert.equal(messages.length, 1);
    db.prepare('DELETE FROM trips WHERE id=?').run(key);
    const now = Date.now();
    t.mock.method(Date, 'now', () => now);
    db.prepare('UPDATE trips SET customer=NULL, created=?').run(now - 3600000);
    await start(33);
    assert.match(messages.at(-1).text, /expired/);
    db.prepare('UPDATE trips SET created=?').run(now - 3599999);
    await start(33);
    assert.ok(messages.at(-1).text.includes(decision));
    db.close();
  });

test('setup verifies bot and keeps an existing webhook intact', async (t) => {
  const calls = [];
  const env = { BOT_TOKEN: 'test', WEBHOOK_SECRET: 'test' };
  let username = 'WrongBot',
    url = '';
  t.mock.method(globalThis, 'fetch', async (endpoint, opts) => {
    const method = endpoint.split('/').pop();
    calls.push(method);
    if (method === 'setWebhook') {
      const data = JSON.parse(opts.body);
      assert.equal(data.secret_token, env.WEBHOOK_SECRET);
      assert.equal(data.url, 'https://vyomika-telegram.vyomika-enterprises.workers.dev/telegram');
      url = data.url;
    }
    return Response.json({
      ok: true,
      result: method === 'getMe' ? { username, is_bot: true } : { url },
    });
  });
  const run = () => worker.scheduled({ cron: '*/5 * * * *' }, env);
  await run();
  assert.deepEqual(calls, ['getMe']);
  username = 'VyomikaTravelBookingBot';
  url = 'https://example.org/other';
  await run();
  assert.ok(!calls.includes('setWebhook'));
  url = '';
  await run();
  await run();
  assert.equal(calls.filter((x) => x === 'setWebhook').length, 1);
  env.OWNER_ID = '11';
  env.DB = { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) };
  calls.length = 0;
  await run();
  assert.equal(calls.length, 0);
});
