const site = 'https://www.vyomikaenterprises.in';
const headers = {
  'Access-Control-Allow-Origin': site,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};
const reply = status => new Response(null, {status, headers});
const city = value => typeof value === 'string' && value.length <= 80 &&
  /^[\p{L}\p{M}\p{N} .,'&()-]+$/u.test(value) && /\p{L}/u.test(value);

function parameters(data) {
  const {pickup, destination, day, hour, journey, vehicle, phone} = data;
  if (!city(pickup) || !city(destination) ||
      pickup.trim().toLowerCase() === destination.trim().toLowerCase() ||
      !['Round trip','One way'].includes(journey) ||
      !['Ertiga CNG','Swift'].includes(vehicle) ||
      typeof phone !== 'string' || !/^[6-9]\d{9}$/.test(phone) ||
      typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      typeof hour !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hour)) return;
  const time = day + 'T' + hour;
  const utc = Date.parse(time + '+05:30');
  if (!(utc > Date.now()) || new Date(utc + 19800000).toISOString().slice(0,16) !== time) return;
  return [pickup, destination, day + ' ' + hour + ' IST', journey, vehicle, '+91' + phone]
    .map(text => ({type:'text', text:text.trim().replace(/ +/g,' ')}));
}

export default {
  async fetch(req, env) {
    if (new URL(req.url).pathname !== '/enquiry') return reply(404);
    if (req.headers.get('Origin') !== site) return reply(403);
    if (req.method === 'OPTIONS') return reply(204);
    if (req.method !== 'POST') return reply(405);
    if (req.headers.get('Content-Type') !== 'application/json') return reply(415);
    if (!(Number(req.headers.get('Content-Length') ?? Infinity) <= 8192)) return reply(413);
    if (!env.TOKEN || !env.TURNSTILE_SECRET || !/^\d+$/.test(env.PHONE_NUMBER_ID) ||
        !/^[1-9]\d{7,14}$/.test(env.OWNER)) return reply(503);
    const data = await req.json().catch(() => null);
    const params = data && parameters(data);
    if (!params || typeof data.challenge !== 'string' || !data.challenge) return reply(400);
    try {
      const ip = req.headers.get('CF-Connecting-IP');
      if (!(await env.LIMIT.limit({key:ip})).success) return reply(429);
      const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method:'POST', body:new URLSearchParams({
          secret:env.TURNSTILE_SECRET, response:data.challenge, remoteip:ip
        }), signal:AbortSignal.timeout(6000)
      });
      const check = await verification.json();
      if (!verification.ok || !check.success || check.hostname !== new URL(site).hostname ||
          check.action !== 'trip') return reply(403);
      const result = await fetch('https://graph.facebook.com/' + env.GRAPH_VERSION + '/' +
        env.PHONE_NUMBER_ID + '/messages', {
        method:'POST', signal:AbortSignal.timeout(10000),
        headers:{Authorization:'Bearer ' + env.TOKEN, 'Content-Type':'application/json'},
        body:JSON.stringify({
          messaging_product:'whatsapp', to:env.OWNER, type:'template',
          template:{name:env.TEMPLATE, language:{code:env.LANGUAGE},
            components:[{type:'body', parameters:params}]}
        })
      });
      if (!result.ok) return reply(502);
      return reply((await result.json()).messages?.[0]?.id ? 202 : 502);
    } catch {
      return reply(503);
    }
  }
};
