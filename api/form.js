// Receives the website forms and emails them to the team.
// Settings live in Vercel > Project > Settings > Environment Variables:
//   SMTP_PASS  password of the mailbox (required)
//   SMTP_USER  mailbox that sends the email (default below)
//   SMTP_HOST  mail server (default: Hostinger's)
//   SMTP_PORT  465 (default) or 587
//   FORM_TO    where forms are delivered (default: same as SMTP_USER)
import { randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';

const MAILBOX = 'connect@creatorsconnects.com';
const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (status, error) => reply(status, { ok: false, error });

const FORMS = {
  contact: ['Contact message', ['name', 'email', 'topic', 'message'], []],
  creator: ['Creator application', ['name', 'phone', 'email', 'city', 'dob', 'platform', 'handle', 'followers', 'age'], ['about']],
  restaurant: ['Restaurant registration', ['brand', 'kind', 'city', 'branches', 'name', 'role', 'phone', 'email', 'budget'], ['link', 'offer']],
  deletion: ['DATA DELETION request', ['name', 'email', 'scope'], ['phone', 'handle']],
};
const LONG = new Set(['message', 'about', 'offer']);

const clean = (form, key) => {
  const v = form.get(key);
  if (typeof v !== 'string') return '';
  const s = v.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
  return LONG.has(key) ? s.slice(0, 3000) : s.replace(/[\r\n]+/g, ' ').slice(0, 200);
};
const isAdult = v => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const born = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  if (born.getUTCMonth() !== m[2] - 1) return false;
  return Date.UTC(+m[1] + 18, m[2] - 1, +m[3]) <= Date.now();
};

// Slows down repeat senders. Each running copy of this function keeps its own count.
const hits = new Map();
const tooMany = ip => {
  const now = Date.now(), recent = (hits.get(ip) || []).filter(t => t > now - 3600e3);
  if (recent.length >= 8) return true;
  if (hits.size > 5000) hits.clear();
  hits.set(ip, [...recent, now]);
  return false;
};

export async function POST(request) {
  const origin = request.headers.get('origin');
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch {}
    if (host !== (request.headers.get('x-forwarded-host') || request.headers.get('host'))) return fail(403, 'This form can only be sent from our website.');
  }
  if (+request.headers.get('content-length') > 50000) return fail(413, 'That message is too long.');
  let form;
  try { form = await request.formData(); } catch { return fail(400, 'Please fill in the form on our website.'); }
  if (form.get('website')) return reply(200, { ok: true }); // hidden field filled in: a bot

  const type = form.get('type');
  if (typeof type !== 'string' || !Object.hasOwn(FORMS, type)) return fail(422, 'Unknown form.');
  const [title, need, optional] = FORMS[type];
  const data = {};
  for (const k of need) if (!(data[k] = clean(form, k))) return fail(422, 'Please fill in every required field.');
  for (const k of optional) data[k] = clean(form, k);
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(data.email)) return fail(422, 'Please check the email address.');
  if (data.phone && !/^(\+?92|0)3\d{9}$/.test(data.phone.replace(/[\s()-]/g, ''))) return fail(422, 'Please check the mobile number.');
  if ('dob' in data && !isAdult(data.dob)) return fail(422, 'You need to be 18 or over to join.');
  if (form.get('consent') !== 'yes') return fail(422, 'Please tick the agreement box.');
  if (tooMany((request.headers.get('x-forwarded-for') || '').split(',')[0].trim())) return fail(429, 'Too many forms sent. Please try again in an hour.');

  const { SMTP_PASS, SMTP_USER = MAILBOX, SMTP_HOST = 'smtp.hostinger.com', SMTP_PORT = '465', FORM_TO = SMTP_USER } = process.env;
  const sorry = `We couldn't send this. Please email ${MAILBOX}.`;
  if (!SMTP_PASS) { console.error('SMTP_PASS is not set in Vercel'); return fail(503, sorry); }

  const ref = 'CC-' + randomBytes(4).toString('hex').toUpperCase();
  const text = `${title}\nReference: ${ref}\n\n` + Object.entries(data).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)}: ${v}`).join('\n') + '\n';
  try {
    const mail = nodemailer.createTransport({ host: SMTP_HOST, port: +SMTP_PORT, secure: +SMTP_PORT === 465, requireTLS: +SMTP_PORT !== 465, auth: { user: SMTP_USER, pass: SMTP_PASS }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    await mail.sendMail({ from: SMTP_USER, to: FORM_TO, replyTo: data.email, subject: `${title} (${ref})`, text });
  } catch (e) {
    console.error('Email failed:', e.code || 'unknown'); // no personal data in logs
    return fail(502, sorry);
  }
  return reply(200, { ok: true, ref });
}
