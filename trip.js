'use strict';
const api = 'https://vyomika-telegram.vyomika-enterprises.workers.dev';
const by = (id) => document.getElementById(id);
const plan = by('plan'),
  fields = plan.elements,
  review = by('review').elements;
const indiaNow = () => new Date(Date.now() + 19800000).toISOString().slice(0, 16);
const states = {
  queued: ['Request saved · सूचना भेज रहे हैं', 'We are notifying the operator. Please keep this link.'],
  pending: [
    'Pending · जवाब का इंतज़ार है',
    'Your request reached the operator. This page updates automatically.',
  ],
  confirmed: [
    'Booking confirmed · बुकिंग पक्की है',
    'The operator accepted your trip. Please confirm pickup arrangements by phone.',
  ],
  declined: [
    'Request declined · बुकिंग स्वीकार नहीं हुई',
    'You can submit a new request for a different pickup time.',
  ],
  expired: ['Request expired', 'The pickup time passed before confirmation.'],
  missing: ['Link unavailable', 'Check your saved link. This request may have expired.'],
  offline: ['Checking again shortly…', 'Unable to refresh. Keep your link and check again later.'],
};
function showStatus(key) {
  by('booking').hidden = true;
  by('historyBtn').hidden = by('logout').hidden = true;
  by('receipt').hidden = false;
  window.scrollTo(0, 0);
  by('reference').textContent = 'Request ID · ' + key.slice(0, 8);
  by('link').value = location.href;
  by('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(by('link').value);
      by('copy').textContent = 'Link copied';
    } catch {
      by('link').select();
      by('copy').textContent = 'Select and copy the link above';
    }
  };
  async function refresh() {
    let state = 'offline';
    try {
      const res = await fetch(api + '/status', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key },
        signal: AbortSignal.timeout(12000),
      });
      if (res.status === 404) state = 'missing';
      else if (res.ok) state = await res.text();
    } catch {}
    const [title, detail] = states[state] || states.offline;
    by('state').textContent = title;
    by('explain').textContent = detail;
    if (['offline', 'queued', 'pending'].includes(state)) setTimeout(refresh, 20000);
  }
  refresh();
}
window.addEventListener('hashchange', () => location.reload());
const saved = location.hash.match(/^#status=([a-f0-9]{32})$/);
const phone = by('mobile').elements.phone,
  code = by('check').elements.code;
const places = [
  'Hisar, Haryana',
  'Sikar, Rajasthan',
  'Delhi Airport, Delhi',
  'New Delhi, Delhi',
  'Gurugram, Haryana',
  'Jaipur, Rajasthan',
  'Chandigarh',
  'Sirsa, Haryana',
  'Rohtak, Haryana',
  'Bhiwani, Haryana',
  'Fatehabad, Haryana',
  'Hansi, Haryana',
  'Panipat, Haryana',
  'Sonipat, Haryana',
  'Jind, Haryana',
  'Kurukshetra, Haryana',
  'Ambala, Haryana',
  'Jhunjhunu, Rajasthan',
  'Churu, Rajasthan',
  'Khatu Shyam, Rajasthan',
  'Noida, Uttar Pradesh',
  'Agra, Uttar Pradesh',
  'Haridwar, Uttarakhand',
];
let token = '',
  profile = null,
  sms = null,
  historyOnly = false,
  requestKey,
  route,
  sequence = 0,
  timer,
  cooldown,
  waitUntil = 0;
const money = (paise) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
const notice = (text) => (by('error').textContent = text);
function remember(value) {
  token = value;
  try {
    if (value) sessionStorage.setItem('vy-session', value);
    else sessionStorage.removeItem('vy-session');
  } catch {}
}
async function post(path, data = {}, auth = '') {
  return fetch(api + path, {
    method: 'POST',
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(20000),
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: 'Bearer ' + auth } : {}),
    },
  });
}
function action(text, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'quiet';
  b.textContent = text;
  b.onclick = fn;
  return b;
}
function renderHistory() {
  by('list').replaceChildren();
  by('saved').replaceChildren();
  const trips = profile?.trips || [];
  const recent = [...new Set(trips.flatMap((t) => [t.pickup, t.destination]))];
  by('cities').replaceChildren(
    ...[...new Set([...recent, ...places])].map((place) => new Option(place, place)),
  );
  by('saved').hidden = !recent.length;
  if (recent.length) {
    by('saved').append('Recent locations · ');
    for (const place of recent.slice(0, 4))
      by('saved').append(
        action(place, () => {
          const target = fields.pickup.value.trim() ? fields.destination : fields.pickup;
          target.value = place;
          target.dispatchEvent(new Event('input', { bubbles: true }));
        }),
      );
  }
  if (!trips.length) by('list').textContent = 'No verified trips yet.';
  for (const t of trips) {
    const div = document.createElement('div');
    div.className = 'past';
    const routeLabel = document.createElement('b'),
      details = document.createElement('p');
    routeLabel.textContent = t.pickup + ' → ' + t.destination;
    details.textContent = [t.day, t.hour, t.journey, t.vehicle, t.state].join(' · ');
    const status = document.createElement('a');
    status.href = 'trip.html#status=' + t.key;
    status.textContent = 'Status';
    div.append(
      routeLabel,
      details,
      action('Book again', () => {
        for (const k of ['pickup', 'destination', 'vehicle', 'journey']) fields[k].value = t[k];
        fields.day.value = fields.hour.value = '';
        plan.dispatchEvent(new Event('input'));
        page('plan');
        fields.day.focus();
      }),
      status,
    );
    by('list').append(div);
  }
}
const steps = {
  plan: [0, 'कहाँ जाना है?', 'Check your fare before sharing your mobile number.'],
  mobile: [1, 'Your mobile number', 'Your trip details are saved on this page.'],
  check: [1, 'Check your SMS', 'Enter the code sent to your mobile.'],
  review: [2, 'Review your trip', 'Check the route, fare and contact details before sending.'],
  history: [0, 'Your bookings', 'Your last 30 verified requests, up to 30 days after pickup.'],
};
function page(name) {
  const [n, title, sub] = steps[name];
  notice('');
  for (const id of Object.keys(steps)) by(id).hidden = id !== name;
  by('steps').hidden = name === 'history';
  placeTicket(name);
  [...by('steps').children].forEach((li, i) => li.classList.toggle('active', i <= n));
  by('title').textContent = title;
  by('subtitle').textContent = sub;
  by('title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function fare() {
  const one = fields.journey.value === 'One way';
  const km = one ? route?.outboundKm : route?.roundTripKm;
  const valid = Number.isFinite(km) && km > 0;
  const base = valid ? Math.round(km * 1400) : 0;
  const advance = Math.round(base / 5);
  by('distance').textContent = fields.journey.value + (valid ? ' · ' + km + ' km' : '');
  by('amount').textContent = valid ? money(base) : '—';
  by('advance').textContent = valid ? money(advance) : '—';
  by('matched').textContent = valid
    ? [
        route.matchedPickup || fields.pickup.value,
        route.matchedDestination || fields.destination.value,
      ].join(' → ')
    : route === false
      ? 'Distance unavailable. Add district and state, or request a quote.'
      : route === null
        ? 'Checking road distance…'
        : 'Enter pickup and drop to check distance.';
  by('continue').disabled = route === null;
  by('continue').textContent =
    route === null ? 'Checking distance…' : valid ? 'Continue →' : 'Continue for a quote →';
  by('review').querySelector('button.primary').textContent = valid
    ? 'Send booking request →'
    : 'Request a quote →';
}
const mobileLayout = matchMedia('(max-width:780px)');
let activePage = 'plan';
function placeTicket(name) {
  activePage = name;
  const ticket = document.querySelector('.ticket');
  ticket.hidden = name === 'history' || historyOnly;
  if (mobileLayout.matches && (name === 'plan' || name === 'review')) {
    by(name).querySelector('.primary').before(ticket);
  } else document.querySelector('.layout').append(ticket);
}
mobileLayout.addEventListener('change', () => placeTicket(activePage));
let lastPair = '';
function locationLabel(input) {
  const value = input.value.trim();
  return places.find((place) => place.split(',')[0].toLowerCase() === value.toLowerCase()) || value;
}
function estimate() {
  const pickup = locationLabel(fields.pickup),
    destination = locationLabel(fields.destination);
  const pair = JSON.stringify({ pickup, destination });
  if (pair === lastPair) return fare();
  lastPair = pair;
  const current = ++sequence;
  clearTimeout(timer);
  route = undefined;
  if (pickup.length < 2 || destination.length < 2 || pickup.toLowerCase() === destination.toLowerCase())
    return fare();
  route = null;
  fare();
  timer = setTimeout(async () => {
    let result;
    try {
      const res = await fetch(
        'https://vyomika-travel-owner-preview.silkensong128.chatgpt.site/api/routes',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: pair,
          signal: AbortSignal.timeout(10000),
        },
      );
      if (res.ok) result = await res.json();
    } catch {}
    if (current !== sequence) return;
    route = result?.state === 'estimated' ? result : false;
    fare();
  }, 550);
}
plan.oninput = () => {
  requestKey = null;
  for (const input of plan.querySelectorAll('input')) input.setCustomValidity('');
  estimate();
};
by('swap').onclick = () => {
  [fields.pickup.value, fields.destination.value] = [fields.destination.value, fields.pickup.value];
  plan.dispatchEvent(new Event('input'));
};
function validTrip() {
  fields.pickup.value = locationLabel(fields.pickup);
  fields.destination.value = locationLabel(fields.destination);
  if (fields.pickup.value.trim().length < 2) fields.pickup.setCustomValidity('Enter pickup.');
  if (
    fields.destination.value.trim().length < 2 ||
    fields.pickup.value.trim().toLowerCase() === fields.destination.value.trim().toLowerCase()
  )
    fields.destination.setCustomValidity('Choose a different drop.');
  if (fields.day.value + 'T' + fields.hour.value <= indiaNow())
    fields.hour.setCustomValidity('Choose a future time in India.');
  return plan.checkValidity();
}
function reviewTrip() {
  if (historyOnly) return page('history');
  by('summary').textContent = [
    fields.pickup.value + ' → ' + fields.destination.value,
    fields.day.value + ' · ' + fields.hour.value + ' IST',
    fields.vehicle.value + ' · ' + fields.journey.value,
  ].join('\n');
  by('contact').textContent = '+91 ' + phone.value + (profile ? ' · Verified' : ' · Callback number');

  page('review');
}
function contact() {
  by('sendCode').textContent = sms ? 'Send SMS code' : 'Review trip →';
  by('mobileHelp').textContent = sms
    ? 'A one-time code signs you in or creates your account.'
    : 'Guest booking · We will call this number to confirm your trip.';
  page('mobile');
}
async function readProfile() {
  if (!token) return false;
  const res = await post('/me', {}, token);
  if (!res.ok) {
    if (res.status === 401) clearProfile();
    else throw Error();
    return false;
  }
  profile = await res.json();
  phone.value = profile.phone;
  review.fullName.value = profile.name || '';
  review.email.value = profile.email || '';
  by('logout').hidden = false;
  renderHistory();
  return true;
}
function clearProfile() {
  remember('');
  profile = null;
  phone.value = code.value = '';
  by('review').reset();
  by('logout').hidden = true;
  requestKey = null;
  renderHistory();
}
by('logout').onclick = async () => {
  const previous = token;
  clearProfile();
  plan.reset();
  plan.dispatchEvent(new Event('input'));
  historyOnly = false;
  page('plan');
  try {
    await post('/logout', {}, previous);
  } catch {
    notice('Signed out locally. Server session expires within 12 hours.');
  }
};
by('historyBtn').onclick = async () => {
  historyOnly = true;
  try {
    if (await readProfile()) page('history');
    else contact();
  } catch {
    notice('Could not load trips. Please try again.');
  }
};
for (const b of document.querySelectorAll('.back'))
  b.onclick = () => {
    historyOnly = false;
    page('plan');
  };
by('edit').onclick = () => page('plan');
by('change').onclick = contact;
function countdown() {
  const secs = Math.ceil((waitUntil - Date.now()) / 1000);
  by('resend').disabled = secs > 0;
  by('resend').textContent = secs > 0 ? 'Resend in ' + secs + 's' : 'Resend code';
  if (secs <= 0) clearInterval(cooldown);
}
async function sendCode() {
  const res = await post('/otp/send', { phone: phone.value });
  if (res.status !== 202)
    return notice(
      res.status === 429
        ? 'Too many requests. Please wait before retrying.'
        : 'SMS unavailable. Please try later.',
    );
  code.value = '';
  by('sentTo').textContent = '+91 ' + phone.value;
  page('check');
  setTimeout(() => code.focus());
  waitUntil = Date.now() + 60000;
  clearInterval(cooldown);
  countdown();
  cooldown = setInterval(countdown, 1000);
}
async function run(fn) {
  const section = document.querySelector('main');
  if (section.inert) return;
  section.inert = true;
  notice('');
  try {
    await fn();
  } catch {
    notice('Connection interrupted. Retry without changing your details.');
  } finally {
    section.inert = false;
  }
}
by('resend').onclick = () => run(sendCode);
function submit(id, fn) {
  by(id).onsubmit = (e) => {
    e.preventDefault();
    run(fn);
  };
}
submit('plan', async () => {
  if (!validTrip()) {
    setTimeout(() => plan.reportValidity());
    return;
  }
  if (route === null) return;
  historyOnly = false;
  if (sms === null) {
    try {
      const res = await post('/config');
      if (!res.ok) throw Error();
      sms = (await res.json()).sms;
      by('historyBtn').hidden = !sms;
    } catch {
      return notice('Booking service unavailable. Please retry.');
    }
  }
  if (profile) reviewTrip();
  else contact();
});
submit('mobile', () => (sms ? sendCode() : reviewTrip()));
submit('check', async () => {
  const res = await post('/otp/check', { phone: phone.value, code: code.value });
  if (!res.ok)
    return notice(
      res.status === 401
        ? 'Invalid or expired code.'
        : res.status === 429
          ? 'Too many attempts. Try later.'
          : 'Verification unavailable.',
    );
  remember((await res.json()).token);
  code.value = '';
  if (await readProfile()) reviewTrip();
  else contact();
});
by('review').oninput = phone.oninput = () => {
  requestKey = null;
};
submit('review', async () => {
  if (!validTrip()) {
    page('plan');
    notice('Check pickup time and route.');
    return;
  }
  if (!/^[\p{L}\p{M} .'’-]+$/u.test(review.fullName.value.trim())) return notice('Enter your name.');
  requestKey ||= crypto.randomUUID().replaceAll('-', '');
  const data = Object.fromEntries(new FormData(plan));
  const res = await post(
    '/request',
    {
      ...data,
      pickup: data.pickup.trim(),
      destination: data.destination.trim(),
      phone: phone.value,
      name: review.fullName.value.trim(),
      email: review.email.value.trim(),
      key: requestKey,
    },
    token,
  );
  if (res.status === 401) {
    clearProfile();
    sms = true;
    contact();
    return notice('Please verify your number again.');
  }
  if (!res.ok)
    return notice(
      res.status === 429
        ? 'Please wait a minute and retry.'
        : res.status === 400
          ? 'Check your name, cities and pickup time.'
          : 'Request unconfirmed. Retry without changing your details.',
    );
  history.replaceState(null, '', '#status=' + requestKey);
  showStatus(requestKey);
});
async function init() {
  if (saved) return showStatus(saved[1]);
  const args = new URLSearchParams(location.search);
  for (const [key, field] of [
    ['from', 'pickup'],
    ['to', 'destination'],
  ])
    fields[field].value = (args.get(key) || '').slice(0, 80);
  if (args.get('vehicle') === 'swift') fields.vehicle.value = 'Swift';
  fields.day.min = indiaNow().slice(0, 10);
  renderHistory();
  estimate();
  page('plan');
  try {
    remember(sessionStorage.getItem('vy-session') || '');
  } catch {}
  try {
    const res = await post('/config');
    if (!res.ok) throw Error();
    sms = (await res.json()).sms;
    by('historyBtn').hidden = !sms;
    if (sms) await readProfile();
  } catch {
    notice('Login unavailable. Your fare estimate still works.');
  }
}
init();
