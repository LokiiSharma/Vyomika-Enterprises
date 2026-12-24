import { account, session, smsReady } from './accounts.mjs';
const linkLifetime = 60 * 60 * 1000;
const site = 'https://www.vyomikaenterprises.in';
const allowedSites = new Set([site, 'https://travelindia.vyomikaenterprises.in', 'https://hisartaxi.vyomikaenterprises.in']);
const cors = {
  Vary: 'Origin',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const replyFor = req => (status, body = null) => {
  const origin = req.headers.get('Origin');
  return new Response(body, {status, headers:{...cors, ...(allowedSites.has(origin) ? {'Access-Control-Allow-Origin': origin} : {})}});
};
const city = (v) =>
  typeof v === 'string' && v.length <= 80 && /^[\p{L}\p{M}\p{N} .,'&()-]+$/u.test(v) && /\p{L}/u.test(v);

async function create(req, env, web) {
  const reply = replyFor(req);
  if (!allowedSites.has(req.headers.get('Origin'))) return reply(403);
  if (req.method === 'OPTIONS') return reply(204);
  if (req.method !== 'POST') return reply(405);
  if (
    req.headers.get('Content-Type') !== 'application/json' ||
    Number(req.headers.get('Content-Length') ?? Infinity) > 4096
  )
    return reply(400);
  if (!(await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') })).success) return reply(429);
  const {
    pickup,
    destination,
    day,
    hour,
    vehicle,
    journey,
    phone,
    key,
    name = '',
    email = '',
  } = (await req.json().catch(() => null)) || {};
  const time = day + 'T' + hour;
  const when = Date.parse(time + '+05:30');
  if (
    !city(pickup) ||
    !city(destination) ||
    pickup.trim().toLowerCase() === destination.trim().toLowerCase() ||
    typeof phone !== 'string' ||
    !/^[6-9]\d{9}$/.test(phone) ||
    !['Swift', 'Ertiga CNG'].includes(vehicle) ||
    !['Round trip', 'One way'].includes(journey) ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time) ||
    !(when > Date.now()) ||
    new Date(when + 19800000).toISOString().slice(0, 16) !== time
  )
    return reply(400);
  const user = web ? await session(req, env) : null;
  if ((smsReady(env) || req.headers.has('Authorization')) && (!user || user.phone !== phone))
    return reply(401);
  if (
    typeof name !== 'string' ||
    name.length > 64 ||
    (user && !name.trim()) ||
    (name && !/^[\p{L}\p{M} .'’-]+$/u.test(name)) ||
    typeof email !== 'string' ||
    email.length > 160 ||
    (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  )
    return reply(400);
  const id = crypto.randomUUID().replaceAll('-', '');
  const details = [
    pickup + ' → ' + destination,
    day + ' ' + hour + ' IST',
    vehicle + ' · ' + journey,
    (user ? 'Verified +91 ' : 'Contact +91 ') + phone,
    name,
    email,
  ]
    .filter(Boolean)
    .join('\n');
  if (web) {
    if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key)) return reply(400);
    const inserted = await env.DB.prepare(
      "INSERT OR IGNORE INTO trips(id,details,pickup,created,customer,verified_phone,itinerary) VALUES(?,?,?,?,'web',?,?) RETURNING id",
    )
      .bind(
        key,
        details,
        when,
        Date.now(),
        user?.phone ?? null,
        user ? JSON.stringify({ pickup, destination, day, hour, vehicle, journey }) : null,
      )
      .first();
    if (!inserted) {
      const previous = await env.DB.prepare("SELECT details FROM trips WHERE id=? AND customer='web'")
        .bind(key)
        .first();
      return reply(previous?.details === details ? 200 : 409);
    }
    if (user)
      await env.DB.prepare(
        'INSERT INTO customers VALUES(?,?,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,email=excluded.email',
      )
        .bind(phone, name.trim(), email)
        .run();
    // The request remains available on the status page during a Telegram outage.
    await notifyOwner(env, key, details).catch(() => {});
    return reply(201);
  }
  await env.DB.prepare('INSERT INTO trips(id,details,pickup,created) VALUES(?,?,?,?)')
    .bind(id, details, when, Date.now())
    .run();
  return reply(201, 'https://t.me/' + env.BOT_USERNAME + '?start=trip_' + id);
}

async function notifyOwner(env, id, details) {
  await telegram(env, 'sendMessage', {
    chat_id: env.OWNER_ID,
    protect_content: true,
    text:
      'Web request ' + id.slice(0, 8) + '\n' + details + '\nVerify the phone and fare before accepting.',
    reply_markup: {
      inline_keyboard: [
        [
          { text: 'Accept', callback_data: 'confirmed:' + id },
          { text: 'Reject', callback_data: 'declined:' + id },
        ],
      ],
    },
  });
  await env.DB.prepare('UPDATE trips SET owner_notified=1 WHERE id=?').bind(id).run();
}

async function webStatus(req, env) {
  const reply = replyFor(req);
  if (!allowedSites.has(req.headers.get('Origin'))) return reply(403);
  if (req.method === 'OPTIONS') return reply(204);
  if (req.method !== 'POST') return reply(405);
  const key = req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{32})$/)?.[1];
  if (!key) return reply(400);
  const row = await env.DB.prepare(
    "SELECT decision,pickup,owner_notified FROM trips WHERE id=? AND customer='web'",
  )
    .bind(key)
    .first();
  if (!row) return reply(404);
  return reply(
    200,
    row.decision || (row.pickup <= Date.now() ? 'expired' : row.owner_notified ? 'pending' : 'queued'),
  );
}

async function telegram(env, method, body) {
  const res = await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('Telegram request failed');
  const response = await res.json();
  if (!response.ok) throw new Error('Telegram request failed');
  return response.result;
}

// Bootstrap only the dedicated production bot. Never replace another service's webhook.
async function connectBot(env) {
  if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET || env.OWNER_ID) return;
  const url = 'https://vyomika-telegram.vyomika-enterprises.workers.dev/telegram';
  const bot = await telegram(env, 'getMe', {});
  if (!bot.is_bot || bot.username?.toLowerCase() !== 'vyomikatravelbookingbot') return;
  const hook = await telegram(env, 'getWebhookInfo', {});
  if (hook.url !== '') return;
  await telegram(env, 'setWebhook', {
    url,
    secret_token: env.WEBHOOK_SECRET,
    allowed_updates: ['message', 'callback_query'],
    max_connections: 1,
  });
}

async function update(env, event) {
  const owner = env.OWNER_ID;
  const send = (chat_id, text, buttons) =>
    telegram(env, 'sendMessage', {
      chat_id,
      text,
      protect_content: true,
      reply_markup: buttons && { inline_keyboard: [buttons] },
    });
  const msg = event.message;
  const cb = event.callback_query;
  const chat = msg?.chat ?? cb?.message?.chat;
  if (chat?.type !== 'private') return;
  const user = String(chat.id);
  const sql = (query, ...values) => env.DB.prepare(query).bind(...values);
  if (msg?.text === '/start') {
    return send(
      user,
      'Welcome to Vyomika Travel. Enter your trip details on the website, then open the private link and tap Start within one hour.',
      [{ text: 'Request a trip', url: site + '/trip.html' }],
    );
  }
  if (msg?.text === '/id') return send(user, 'Your Telegram ID: ' + user);
  if (!owner) return;
  const start = msg?.text?.match(/^\/start (trip|status)_([a-f0-9]{32})$/);
  const action = cb?.data?.match(/^(confirmed|declined):([a-f0-9]{32})$/);
  if (!start && !action) return;
  const [, type, id] = start || action;
  const read = () => sql('SELECT * FROM trips WHERE id=?', id).first();
  const statusLink = 'https://t.me/' + env.BOT_USERNAME + '?start=status_' + id;
  const status = (row) =>
    send(
      row.customer,
      'Vyomika Travel · ' +
        id.slice(0, 8) +
        '\nBooking: ' +
        (row.decision || 'pending owner approval') +
        '\n' +
        row.details,
      [{ text: 'View booking status', url: statusLink }],
    );
  if (start) {
    if (type === 'trip') {
      await sql(
        'UPDATE trips SET customer=? WHERE id=? AND customer IS NULL AND created>? AND pickup>?',
        user,
        id,
        Date.now() - linkLifetime,
        Date.now(),
      ).run();
    }
    const row = await read();
    if (row?.customer !== user) return send(user, 'Link expired or unavailable for this account.');
    if (!row.owner_notified && !row.decision && row.pickup > Date.now()) {
      await send(owner, 'Trip request ' + id.slice(0, 8) + '\n' + row.details, [
        { text: 'Accept', callback_data: 'confirmed:' + id },
        { text: 'Reject', callback_data: 'declined:' + id },
      ]);
      await sql('UPDATE trips SET owner_notified=1 WHERE id=?', id).run();
    }
    return status(row);
  }
  if (user !== owner || String(cb.from.id) !== owner) return;
  await sql(
    'UPDATE trips SET decision=? WHERE id=? AND decision IS NULL AND customer IS NOT NULL AND pickup>? AND NOT EXISTS (SELECT 1 FROM trip_owner_approvals WHERE trip_id=trips.id)',
    type,
    id,
    Date.now(),
  ).run();
  const row = await read();
  if (row?.decision && row.customer !== 'web' && !row.delivered) {
    await status(row);
    await sql('UPDATE trips SET delivered=1 WHERE id=?', id).run();
  }
  await telegram(env, 'answerCallbackQuery', {
    callback_query_id: cb.id,
    text: row?.decision || 'Request expired',
  }).catch(() => {});
}

// Server-to-server, deliberately read-only. Never returns the full private receipt key.
const dashboardHeaders = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const dashboardReply = (status, value) => new Response(JSON.stringify(value), {status,headers:dashboardHeaders});
// The dashboard holds the private key in encrypted server configuration. This worker holds only its public verification key.
const dashboardVerificationKey={"kty":"EC","x":"zYEtZJZfRICPZj27xVr_8xrd-L7H0WrIcWoDqXg8eDI","y":"wna0SDTvIG-9WR3EUka35TWv2AE0Av28e0NJgqDWLuI","crv":"P-256"};
async function dashboardAuth(req, env) {
  const auth=req.headers.get('Authorization')?.match(/^VyomikaSig (\d{13})\.([a-f0-9]{128})$/);
  const offset=new URL(req.url).searchParams.get('offset')??'0';
  if(!auth||req.headers.has('Origin')||!/^\d{1,7}$/.test(offset)||Math.abs(Date.now()-Number(auth[1]))>60000)return false;
  try{
    const publicKey=await crypto.subtle.importKey('jwk',dashboardVerificationKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    const signature=Uint8Array.from(auth[2].match(/../g),h=>parseInt(h,16));
    const payload=new TextEncoder().encode('GET|/owner/booking-list|'+offset+'|'+auth[1]);
    return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,signature,payload);
  }catch{return false;}
}
export async function ownerDashboardBookings(req, env) {
  if (req.method !== 'GET') return dashboardReply(405,{ok:false});
  if (!(await dashboardAuth(req,env))) return dashboardReply(403,{ok:false});
  const v=new URL(req.url).searchParams.get('offset')??'0';
  if (!/^\d{1,7}$/.test(v)) return dashboardReply(400,{ok:false});
  const offset=Number(v), limit=100;
  try {
    const {results=[]} = await env.DB.prepare(
      "SELECT substr(t.id,1,8) AS reference,t.details,t.pickup,t.created,t.decision,t.owner_notified,a.amount_paise,a.approved_by,a.approved_at,a.notified_at FROM trips t LEFT JOIN trip_owner_approvals a ON a.trip_id=t.id WHERE t.customer IS NOT NULL ORDER BY t.created DESC,t.id DESC LIMIT ? OFFSET ?"
    ).bind(limit,offset).all();
    const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM trips WHERE customer IS NOT NULL").first();
    return dashboardReply(200,{ok:true,total:Number(count.total),offset,limit,rows:results});
  } catch { return dashboardReply(503,{ok:false}); }
}
// Dashboard approval is separate from payment/confirmation. Signed POST binds the actor and full body.
async function ownerDashboardApprove(req, env) {
  if (req.method !== 'POST') return dashboardReply(405,{ok:false});
  const auth=req.headers.get('Authorization')?.match(/^VyomikaSig (\d{13})\.([a-f0-9]{128})$/);
  if(!auth||req.headers.has('Origin')||Math.abs(Date.now()-Number(auth[1]))>60000)return dashboardReply(403,{ok:false});
  try {
    const raw=await req.text(); if(raw.length>2048)return dashboardReply(400,{ok:false});
    const publicKey=await crypto.subtle.importKey('jwk',dashboardVerificationKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    const sig=Uint8Array.from(auth[2].match(/../g),h=>parseInt(h,16));
    const payload=new TextEncoder().encode('POST|/owner/booking-approve|'+raw+'|'+auth[1]);
    if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,sig,payload))return dashboardReply(403,{ok:false});
    const {reference,amountPaise,actor}=JSON.parse(raw);
    if(!/^[a-f0-9]{8}$/.test(reference)||!Number.isSafeInteger(amountPaise)||amountPaise<1||amountPaise>100000000||typeof actor!=='string'||actor.length>254||!/^\S+@\S+\.\S+$/.test(actor)||/[\r\n]/.test(actor))return dashboardReply(400,{ok:false});
    const now=Date.now();
    const row=await env.DB.prepare(`INSERT INTO trip_owner_approvals(trip_id,amount_paise,approved_by,approved_at) SELECT id,?,?,? FROM trips WHERE substr(id,1,8)=? AND customer IS NOT NULL AND decision IS NULL AND pickup>? AND (SELECT COUNT(*) FROM trips WHERE substr(id,1,8)=?)=1 ON CONFLICT(trip_id) DO NOTHING RETURNING trip_id,amount_paise,approved_by,approved_at`).bind(amountPaise,actor,now,reference,now,reference).first();
    if(!row)return dashboardReply(409,{ok:false,reason:'Booking no longer pending or reference not unique'});
    let notified=false;
    try{notified=await notifyDashboardApproval(env,row);}catch{}
    return dashboardReply(200,{ok:true,reference,amountPaise,actor,approvedAt:now,notified});
  }catch{return dashboardReply(503,{ok:false});}
}
async function notifyDashboardApproval(env,row){
  if(!env.OWNER_ID)return false;
  // claim before sending; stale claims may retry after 15 minutes, so a failed network response can duplicate a notification, never an approval.
  const claim=await env.DB.prepare('UPDATE trip_owner_approvals SET notification_claim=? WHERE trip_id=? AND notified_at IS NULL AND (notification_claim IS NULL OR notification_claim<?) RETURNING trip_id').bind(Date.now(),row.trip_id,Date.now()-900000).first();
  if(!claim)return false;
  const money=p=>'₹'+(p/100).toFixed(2);
  try{
    await telegram(env,'sendMessage',{chat_id:env.OWNER_ID,protect_content:true,text:'Vyomika Travel · Owner approved (advance pending)\nOrder ID: '+row.trip_id.slice(0,8)+'\nApproved fare: '+money(row.amount_paise)+'\nAdvance (20%): '+money(Math.round(row.amount_paise/5))+'\nApproved by: '+row.approved_by+'\nApproved at: '+new Date(row.approved_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST\nNo payment confirmed.'});
    await env.DB.prepare('UPDATE trip_owner_approvals SET notified_at=? WHERE trip_id=?').bind(Date.now(),row.trip_id).run();return true;
  }catch{await env.DB.prepare('UPDATE trip_owner_approvals SET notification_claim=NULL WHERE trip_id=? AND notified_at IS NULL').bind(row.trip_id).run();return false;}
}

export default {
  async scheduled(event, env) {
    if (event.cron === '*/5 * * * *') {
      if (env.OWNER_ID) {
        const pending=await env.DB.prepare('SELECT * FROM trip_owner_approvals WHERE notified_at IS NULL AND (notification_claim IS NULL OR notification_claim<?) ORDER BY approved_at LIMIT 10').bind(Date.now()-900000).all();
        for(const approval of pending.results||[])await notifyDashboardApproval(env,approval).catch(()=>{});
        const { results } = await env.DB.prepare(
          "SELECT id,details FROM trips WHERE customer='web' AND owner_notified=0 AND decision IS NULL AND created<? AND pickup>? ORDER BY created LIMIT 10",
        )
          .bind(Date.now() - 60000, Date.now())
          .all();
        for (const row of results) await notifyOwner(env, row.id, row.details);
      } else await connectBot(env);
      return;
    }
    await env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()).run();
    await env.DB.prepare('DELETE FROM sms_limits WHERE updated<?')
      .bind(Date.now() - 86400000)
      .run();
    await env.DB.prepare('DELETE FROM trips WHERE (customer IS NULL AND created<?) OR pickup<?')
      .bind(Date.now() - linkLifetime, Date.now() - 30 * 86400000)
      .run();
  },
  async fetch(req, env) {
    const reply = replyFor(req);
    const path = new URL(req.url).pathname;
    if (path === '/owner/booking-approve') return await ownerDashboardApprove(req,env);
    if (path === '/owner/booking-list') return await ownerDashboardBookings(req,env);
    if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET || !/^[\w]{2,29}bot$/i.test(env.BOT_USERNAME || ''))
      return reply(503);
    try {
      if (['/config', '/otp/send', '/otp/check', '/me', '/logout'].includes(path)) {
        if (!allowedSites.has(req.headers.get('Origin'))) return reply(403);
        return await account(req, env, path, reply);
      }
      if (path === '/status') return await webStatus(req, env);
      if (['/trip', '/request'].includes(path) && /^[1-9]\d+$/.test(env.OWNER_ID))
        return await create(req, env, path === '/request');
      if (path !== '/telegram' || req.method !== 'POST') return reply(404);
      if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return reply(403);
      await update(env, await req.json());
      return reply(204);
    } catch {
      return reply(503);
    }
  },
};
