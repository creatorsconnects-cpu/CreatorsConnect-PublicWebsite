// TikTok connection test, sandbox only. Serves two addresses (see "rewrites" in vercel.json):
//   /app/tiktok-test       start page, and ?start=1 which sends the person to TikTok
//   /app/social/callback   where TikTok sends them back
// Settings live in Vercel > Project > Settings > Environment Variables:
//   TIKTOK_CLIENT_KEY      from the sandbox's Credentials section in TikTok for Developers
//   TIKTOK_CLIENT_SECRET   from the same place
// Nothing is stored: the data is shown once, then the access is handed back to TikTok.
import { randomBytes, timingSafeEqual } from 'node:crypto';

const SITE = 'https://creatorsconnects.com';
const TEST_PAGE = SITE + '/app/tiktok-test';
const REDIRECT = SITE + '/app/social/callback'; // must match Login Kit's redirect URI exactly
const API = 'https://open.tiktokapis.com/v2';
const SCOPES = ['user.info.basic', 'user.info.stats', 'video.list'];
const USER_FIELDS = { 'user.info.basic': 'open_id,display_name,avatar_url', 'user.info.stats': 'follower_count,following_count,likes_count,video_count' };
const VIDEO_FIELDS = 'id,title,video_description,create_time,cover_image_url,share_url,view_count,like_count,comment_count,share_count';
const COOKIE = '__Host-tt_state';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const https = v => (/^https:\/\//.test(v ?? '') ? esc(v) : '');
const num = v => (Number.isFinite(v) ? v.toLocaleString('en-US') : 'Not returned');
const cookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

const page = (title, body, { status = 200, setCookie } = {}) => {
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; img-src 'self' https:; font-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  });
  if (setCookie) headers.append('Set-Cookie', setCookie);
  return new Response(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Creators Connects</title><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<style>
@font-face{font-family:Gabarito;src:url(/assets/fonts/gabarito.woff2) format("woff2");font-weight:400 900}
@font-face{font-family:Jakarta;src:url(/assets/fonts/jakarta.woff2) format("woff2");font-weight:200 800}
*{box-sizing:border-box}body{margin:0;color:#1c1714;font:17px/1.6 Jakarta,system-ui,sans-serif}
main{max-width:860px;margin:0 auto;padding:32px 20px 64px}h1,h2{font-family:Gabarito,sans-serif;line-height:1.1;margin:0}h1{font-size:clamp(32px,6vw,48px)}h2{font-size:26px;margin-top:44px}
p{margin:14px 0 0;max-width:62ch}.mut{color:#655b54}a{color:#b92508}.home{display:inline-flex;align-items:center;gap:10px;font:700 19px Gabarito,sans-serif;color:inherit;text-decoration:none;margin-bottom:44px}
.btn{display:inline-block;margin-top:26px;padding:14px 28px;border-radius:99px;background:#d93210;color:#fff;font-weight:700;text-decoration:none}.btn:hover{background:#b92508}:focus-visible{outline:3px solid #ffb21e;outline-offset:3px}
.who{display:flex;align-items:center;gap:18px}.who img{width:72px;height:72px;border-radius:50%;object-fit:cover}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:20px;margin:28px 0 0;padding:20px 0;border-block:1px solid #eadfd8}dt{color:#655b54;font-size:15px}dd{margin:0;font:700 26px Gabarito,sans-serif}
ul{list-style:none;margin:16px 0 0;padding:0}li{display:grid;grid-template-columns:72px 1fr;gap:18px;padding:18px 0;border-bottom:1px solid #eadfd8}li img,.none{width:72px;height:96px;border-radius:10px;object-fit:cover;background:#fff0e9}
li b{display:block;overflow-wrap:anywhere}li span{display:block;font-size:15px;color:#655b54}li .v{color:#1c1714;font-weight:700}
</style></head><body><main><a class="home" href="/"><img src="/assets/favicon.svg" width="36" height="36" alt="">Creators Connects</a>
${body}</main></body></html>`, { status, headers });
};
const retry = `<a class="btn" href="${TEST_PAGE}">Start again</a>`;
const problem = (heading, text, status) => page(heading, `<h1>${esc(heading)}</h1><p>${esc(text)}</p>${retry}`, { status, setCookie: cookie('', 0) });

const form = (path, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cache-Control': 'no-cache' }, body: new URLSearchParams(body), signal: AbortSignal.timeout(10000) });
// Returns { data } or { error }. TikTok sends error.code "ok" on success.
const call = async (path, token, init = {}) => {
  try {
    const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers }, signal: AbortSignal.timeout(10000) });
    const j = await r.json();
    return j.error?.code && j.error.code !== 'ok' ? { error: `${j.error.code}: ${j.error.message}` } : { data: j.data ?? {} };
  } catch { return { error: 'TikTok did not answer in time' }; }
};
const sameState = (a, b) => { const x = Buffer.from(a ?? ''), y = Buffer.from(b ?? ''); return x.length > 0 && x.length === y.length && timingSafeEqual(x, y); };

const start = key => {
  const state = randomBytes(24).toString('hex');
  const url = 'https://www.tiktok.com/v2/auth/authorize/?' + new URLSearchParams({ client_key: key, response_type: 'code', scope: SCOPES.join(','), redirect_uri: REDIRECT, state, disable_auto_auth: '1' });
  return new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'no-store', 'Set-Cookie': cookie(state, 600) } });
};

const callback = async (request, q, key, secret) => {
  const saved = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  if (!sameState(q.get('state'), saved)) return problem('This sign-in has expired', 'Please start again in the same browser. A sign-in link works once, for 10 minutes.', 400);
  if (q.has('error')) return problem("TikTok didn't connect the account", `TikTok said: ${q.get('error_description') || q.get('error')}`, 400);

  let t;
  try { t = await (await form('/oauth/token/', { client_key: key, client_secret: secret, code: q.get('code') ?? '', grant_type: 'authorization_code', redirect_uri: REDIRECT })).json(); } catch { t = {}; }
  if (!t.access_token) {
    console.error('TikTok token error:', t.error || 'no answer', t.log_id || '');
    return problem("TikTok didn't accept the sign-in", `TikTok said: ${t.error_description || t.error || 'no answer'}`, 502);
  }

  const granted = (t.scope || '').split(',');
  const refused = s => ({ error: `${s} was not allowed during sign-in` });
  const user = s => (granted.includes(s) ? call('/user/info/?fields=' + USER_FIELDS[s], t.access_token) : refused(s));
  const [basic, stats, list] = await Promise.all([user('user.info.basic'), user('user.info.stats'),
    granted.includes('video.list') ? call('/video/list/?fields=' + VIDEO_FIELDS, t.access_token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"max_count":20}' }) : refused('video.list')]);
  let returned = false;
  try { returned = (await form('/oauth/revoke/', { client_key: key, client_secret: secret, token: t.access_token })).ok; } catch {}

  const u = basic.data?.user ?? {}, s = stats.data?.user ?? {}, videos = list.data?.videos ?? [];
  const wrong = [basic, stats, list].filter(r => r.error);
  const day = v => new Date(v * 1000).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' });
  return page('TikTok test result', `<div class="who">${https(u.avatar_url) && `<img src="${https(u.avatar_url)}" alt="">`}<h1>${esc(u.display_name || 'TikTok account')}</h1></div>
<p>${wrong.length ? 'TikTok connected, but part of the data did not arrive.' : 'The connection works. These numbers came straight from TikTok.'}</p>
${wrong.map(r => `<p><b>TikTok said:</b> ${esc(r.error)}</p>`).join('')}
<dl><div><dt>Followers</dt><dd>${num(s.follower_count)}</dd></div><div><dt>Following</dt><dd>${num(s.following_count)}</dd></div><div><dt>Likes</dt><dd>${num(s.likes_count)}</dd></div><div><dt>Videos</dt><dd>${num(s.video_count)}</dd></div></dl>
<h2>Latest public videos</h2>
${videos.length ? `<ul>${videos.map(v => `<li>${https(v.cover_image_url) ? `<img src="${https(v.cover_image_url)}" alt="">` : '<div class="none"></div>'}<div><b>${https(v.share_url) ? `<a href="${https(v.share_url)}" rel="noreferrer">${esc(v.title || v.video_description || 'Untitled video')}</a>` : esc(v.title || v.video_description || 'Untitled video')}</b><span>${v.create_time ? `Posted ${esc(day(v.create_time))}, Pakistan time` : ''}</span><span class="v">${num(v.view_count)} views</span><span>${num(v.like_count)} likes, ${num(v.comment_count)} comments, ${num(v.share_count)} shares</span></div></li>`).join('')}</ul>` : `<p>${list.error ? 'The video list did not arrive.' : 'This account has no public videos.'}</p>`}
<p class="mut">We didn't save any of this. ${returned ? 'Our access to the account has already been switched off, so the next test asks for permission again.' : "We couldn't switch off our access automatically. You can remove it in TikTok's settings, under apps and services permissions."}</p>
<a class="btn" href="${TEST_PAGE}">Test again</a>`, { setCookie: cookie('', 0) });
};

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const { TIKTOK_CLIENT_KEY: key, TIKTOK_CLIENT_SECRET: secret } = process.env;
  if (!key || !secret) return page('TikTok test', '<h1>TikTok connection test</h1><p>This page is not switched on yet. Its TikTok settings still have to be added in Vercel.</p>', { status: 503 });
  if (q.has('code') || q.has('error')) return callback(request, q, key, secret);
  if (q.has('start')) return start(key);
  return page('TikTok test', `<h1>TikTok connection test</h1>
<p>Sign in with TikTok to check that Creators Connects can read an account's followers, videos and view counts. We show the numbers once and don't save them.</p>
<p class="mut">Only TikTok accounts added to our test list can sign in for now.</p>
<a class="btn" href="${TEST_PAGE}?start=1">Continue with TikTok</a>`);
}
