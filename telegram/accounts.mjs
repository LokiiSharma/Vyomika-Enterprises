export function smsReady(env) {
  return Boolean(
    env.TWILIO_AUTH_TOKEN &&
      /^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID) &&
      /^VA[a-f0-9]{32}$/i.test(env.TWILIO_VERIFY_SID),
  );
}

async function hash(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function session(req, env) {
  const token = req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) return null;
  return env.DB.prepare('SELECT digest,phone FROM sessions WHERE digest=? AND expires>?')
    .bind(await hash(token), Date.now())
    .first();
}

async function verify(env, phone, code) {
  const url =
    'https://verify.twilio.com/v2/Services/' +
    env.TWILIO_VERIFY_SID +
    (code ? '/VerificationCheck' : '/Verifications');
  const response = await fetch(url, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    headers: { Authorization: 'Basic ' + btoa(env.TWILIO_ACCOUNT_SID + ':' + env.TWILIO_AUTH_TOKEN) },
    body: new URLSearchParams({ To: '+91' + phone, ...(code ? { Code: code } : { Channel: 'sms' }) }),
  });
  if (code && [400, 404].includes(response.status)) return false;
  if (!response.ok) throw new Error('SMS provider unavailable');
  const result = await response.json();
  return result.to === '+91' + phone && result.status === (code ? 'approved' : 'pending');
}

// Atomic limits across Worker locations, in addition to the edge IP limiter.
async function allow(db, bucket, limit, wait = 0) {
  const now = Date.now();
  return db
    .prepare(
      `INSERT INTO sms_limits(bucket,uses,updated) VALUES(?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET uses=uses+1,updated=excluded.updated
    WHERE uses<? AND updated<=? RETURNING uses`,
    )
    .bind(bucket, now, limit, now - wait)
    .first();
}

export async function account(req, env, path, reply) {
  if (req.method === 'OPTIONS') return reply(204);
  if (req.method !== 'POST') return reply(405);
  const json = (data) => reply(200, JSON.stringify(data));
  if (path === '/config') return json({ sms: smsReady(env) });
  if (path === '/me' || path === '/logout') {
    const user = await session(req, env);
    if (!user) return reply(401);
    if (path === '/logout') {
      await env.DB.prepare('DELETE FROM sessions WHERE digest=?').bind(user.digest).run();
      return reply(204);
    }
    const profile = await env.DB.prepare('SELECT name,email FROM customers WHERE phone=?')
      .bind(user.phone)
      .first();
    const { results } = await env.DB.prepare(
      `SELECT id,itinerary,decision,pickup,owner_notified FROM trips
      WHERE verified_phone=? ORDER BY created DESC LIMIT 30`,
    )
      .bind(user.phone)
      .all();
    return json({
      phone: user.phone,
      ...profile,
      trips: results.map((row) => ({
        ...JSON.parse(row.itinerary),
        key: row.id,
        state:
          row.decision ||
          (row.pickup <= Date.now() ? 'expired' : row.owner_notified ? 'pending' : 'queued'),
      })),
    });
  }
  if (!smsReady(env)) return reply(503);
  if (
    req.headers.get('Content-Type') !== 'application/json' ||
    Number(req.headers.get('Content-Length') ?? Infinity) > 512
  )
    return reply(400);
  const { phone, code } = (await req.json().catch(() => null)) || {};
  const check = path === '/otp/check';
  if (
    typeof phone !== 'string' ||
    !/^[6-9]\d{9}$/.test(phone) ||
    (check && (typeof code !== 'string' || !/^\d{4,10}$/.test(code)))
  )
    return reply(400);
  const ip = req.headers.get('CF-Connecting-IP');
  if (!(await env.LIMIT.limit({ key: 'otp:' + ip })).success) return reply(429);
  const day = Math.floor(Date.now() / 86400000);
  const person = await hash(phone);
  if (check) {
    if (!(await allow(env.DB, 'check:' + person + ':' + Math.floor(Date.now() / 600000), 5)))
      return reply(429);
    if (!(await verify(env, phone, code))) return reply(401);
    const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
    await env.DB.prepare('INSERT INTO sessions VALUES(?,?,?)')
      .bind(await hash(token), phone, Date.now() + 12 * 3600000)
      .run();
    return json({ token });
  }
  if (
    !(await allow(env.DB, 'ip:' + day + ':' + (await hash(ip)), 12)) ||
    !(await allow(env.DB, 'sms:' + day + ':' + person, 5, 60000)) ||
    !(await allow(env.DB, 'global:' + day, 100))
  )
    return reply(429);
  return reply((await verify(env, phone)) ? 202 : 503);
}
