(() => {
const D = document, $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = n => Math.round(n).toLocaleString('en-US'), rs = n => 'Rs ' + fmt(n);
D.documentElement.classList.add('js');

/* menu */
const nav = $('#nav'), burger = $('.burger'), head = $('.head');
const menu = open => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Menu'); D.body.style.overflow = open ? 'hidden' : ''; };
burger.addEventListener('click', () => { head.classList.toggle('stuck', head.getBoundingClientRect().top <= 1 && scrollY > 30); menu(burger.getAttribute('aria-expanded') !== 'true'); });
nav.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); burger.focus(); } });
addEventListener('resize', () => { if (innerWidth > 1020) menu(false); });

/* counters */
const count = el => { const to = +el.dataset.count; if (calm) return; const ms = 'slow' in el.dataset ? 5200 : 1500, t0 = performance.now(); el._c = t0;
  const f = t => { if (el._c !== t0) return; const p = Math.min(1, (t - t0) / ms); el.textContent = fmt(to * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };

/* things that move into place when they come into view */
const seen = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; e.target.classList.add('in'); $$('[data-count]', e.target).forEach(count); seen.unobserve(e.target); }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
$$('.rise,[data-in],.hpic').forEach(e => seen.observe(e));

/* the route on the home page: a pin follows the line as you scroll */
$$('[data-route]').forEach(r => { const path = $('.rgo', r), pin = $('.rpin', r), svg = $('svg', r), lis = $$('li', r); let tick = 0;
  const draw = () => { tick = 0; const b = r.getBoundingClientRect(); if (!b.width) return; const small = innerWidth <= 860;
    let p = calm ? 1 : (innerHeight * .88 - b.top) / (small ? b.height * .9 : innerHeight * .5); p = Math.max(0, Math.min(1, p));
    r.style.setProperty('--p', p); lis.forEach((l, i) => l.classList.toggle('lit', p >= i / 4 - .02));
    if (!small) { const s = svg.getBoundingClientRect(), pt = path.getPointAtLength(path.getTotalLength() * p); pin.style.transform = `translate(${pt.x * s.width / 1200}px,${pt.y * s.height / 220}px)`; } };
  const ask = () => { if (!tick) tick = requestAnimationFrame(draw); }; addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); addEventListener('pageshow', ask); draw(); });

/* step-by-step walkthroughs */
$$('[data-walk]').forEach(w => { const scr = $$('.scr', w), lis = $$('.wside li', w), pos = $('.wpos', w), play = $('.wplay', w), n = scr.length, T = 5600; let i = 0, on = !calm, vis = false, t = 0, last = 0;
  const show = k => { i = (k + n) % n; t = 0; scr.forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('past', j < i); }); lis.forEach((l, j) => { l.classList.toggle('on', j === i); $('button', l).setAttribute('aria-expanded', j === i); $('.wbar', l).style.width = 0; }); pos.textContent = `Step ${i + 1} of ${n}`; $$('[data-count]', scr[i]).forEach(count); };
  const set = v => { on = v; w.classList.toggle('paused', !on); play.setAttribute('aria-label', on ? 'Pause' : 'Play'); };
  const loop = now => { if (!vis) return; if (on && !D.hidden) { t += Math.min(100, now - last); $('.wbar', lis[i]).style.width = Math.min(100, t / T * 100) + '%'; if (t >= T) show(i + 1); } last = now; requestAnimationFrame(loop); };
  $('.wnext', w).onclick = () => { set(false); show(i + 1); }; $('.wprev', w).onclick = () => { set(false); show(i - 1); }; play.onclick = () => set(!on);
  lis.forEach((l, j) => $('button', l).onclick = () => { set(false); show(j); });
  new IntersectionObserver(([e]) => { const was = vis; vis = e.isIntersecting; if (vis && !was) { last = performance.now(); requestAnimationFrame(loop); } }, { threshold: .25 }).observe(w);
  set(on); show(0); });

/* calculators */
const fill = r => r.style.setProperty('--f', (r.value - r.min) / (r.max - r.min) * 100 + '%');
const cc = $('[data-calc=creator]'); if (cc) { const steps = v => { const x = 100 * 10 ** (v / 100 * 3.8); const m = 10 ** (Math.floor(Math.log10(x)) - 1); return Math.round(x / m) * m; };
  const run = () => { const pl = $('input[name=cplat]:checked', cc), w = +pl.value, name = pl.nextElementSibling.textContent, r = $('#cviews'), v = steps(+r.value), raw = v < 500 ? 0 : Math.floor(v * w / 1000 * 150), bonus = Math.min(raw, 3000), tot = 250 + bonus, fee = Math.floor(tot * .05); fill(r);
    $('#cviews-o').textContent = fmt(v); r.setAttribute('aria-valuetext', fmt(v) + ' views'); $('#c-net').textContent = rs(tot - fee); $('#c-bonus').textContent = rs(bonus); $('#c-fee').textContent = '− ' + rs(fee);
    $('#c-note').textContent = v < 500 ? 'Under 500 views you get the base reward. Reach 500 to unlock the bonus.' : raw > 3000 ? 'You\'ve reached the most one post\'s bonus can earn in this example.' : w === 1 ? 'Instagram views count in full.' : `${name} views count at ${w * 100}%, so ${fmt(v)} views count as ${fmt(v * w)}.`; };
  cc.addEventListener('input', run); run(); }
const bc = $('[data-calc=budget]'); if (bc) { const q = k => $('#b-' + k), run = e => { const B = +q('budget').value, P = B * .8, base = +q('base').value, rate = +q('rate').value; let n = +q('spots').value;
    const left = P - n * base, cap = P * (n >= 30 ? .1 : .15), usable = Math.max(0, Math.min(left, cap * n)), ig = usable / rate * 1000, r3 = x => x >= 1e5 ? Math.round(x / 1e3) * 1e3 : Math.round(x / 100) * 100;
    ['budget', 'spots', 'base', 'rate'].forEach(k => fill(q(k))); q('budget-o').textContent = rs(B); q('spots-o').textContent = n; q('base-o').textContent = rs(base); q('rate-o').textContent = rs(rate);
    q('com').textContent = rs(B * .2); q('pool').textContent = rs(P); q('bases').textContent = rs(n * base); q('left').textContent = rs(Math.max(0, left)); q('cap').textContent = rs(cap); q('views').textContent = left < 0 ? '0' : fmt(r3(ig));
    q('note').textContent = left < 0 ? 'Base rewards are higher than the pool. Lower the spots or the base reward, or raise the budget.' : n * base > P / 2 ? 'Base rewards use more than half the pool. Fewer spots leave more for views.' : `Same money in TikTok views: about ${fmt(r3(ig / .6))}.`; };
  bc.addEventListener('input', run); run(); }

/* FAQ search */
const fq = $('#faq-q'); if (fq) { const box = $('[data-faq]'); fq.addEventListener('input', () => { const q = fq.value.trim().toLowerCase(); let any = false; $$('.fgroup', box).forEach(g => { let hit = false; $$('details', g).forEach(d => { const m = !q || d.textContent.toLowerCase().includes(q); d.hidden = !m; d.open = !!q && q.length > 2 && m; hit = hit || m; }); g.hidden = !hit; any = any || hit; }); $('.none', box).hidden = any; }); }

/* legal page: highlight the section being read */
const toc = $$('.toc a'); if (toc.length) { const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) toc.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), { rootMargin: '-20% 0px -70% 0px' }); $$('article>section[id]').forEach(s => spy.observe(s)); }

/* forms */
const phone = v => /^(\+?92|0)3\d{9}$/.test(v.replace(/[\s()-]/g, ''));
const adult = v => { const [y, m, d] = v.split('-').map(Number), a = new Date(y + 18, m - 1, d); return y > 1900 && a <= new Date(); };
const check = el => { if (el.type === 'hidden' || el.name === 'website') return true; const f = el.closest('.fld'); if (!f) return true; const v = el.value.trim(); let m = '';
  if (el.type === 'checkbox') { if (el.required && !el.checked) m = 'Please tick this box to continue.'; }
  else if (el.required && !v) m = el.tagName === 'SELECT' ? 'Please choose one.' : 'Please fill this in.';
  else if (v && el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) m = 'Check the email address, for example name@example.com.';
  else if (v && el.dataset.v === 'phone' && !phone(v)) m = 'Enter a Pakistani mobile number, for example 0300 1234567.';
  else if (v && el.dataset.v === 'adult' && !adult(v)) m = 'You need to be 18 or over to join.';
  else if (v && el.minLength > 0 && v.length < el.minLength) m = 'Please write a little more.';
  else if (v && el.type === 'number' && !el.checkValidity()) m = 'Enter a valid number.';
  f.classList.toggle('bad', !!m); $('.err', f).textContent = m; el.setAttribute('aria-invalid', !!m); return !m; };
$$('form[data-form]').forEach(f => { const steps = $$('[data-step]', f), prog = $$('.prog li', f), msg = $('.fmsg', f); let cur = 0;
  $$('.err', f).forEach((e, i) => { const el = $('input,select,textarea', e.parentNode); e.id = el.id + '-e'; el.setAttribute('aria-describedby', e.id); });
  const valid = box => { const bad = $$('input,select,textarea', box).filter(e => !check(e)); if (bad[0]) bad[0].focus(); return !bad.length; };
  const go = k => { cur = k; steps.forEach((s, j) => s.hidden = j !== k); prog.forEach((p, j) => p.classList.toggle('on', j <= k)); const l = $('legend', steps[k]); l.tabIndex = -1; l.focus({ preventScroll: true }); f.closest('.sform')?.scrollIntoView({ block: 'start' }); };
  f.addEventListener('click', e => { if (e.target.closest('[data-next]') && valid(steps[cur])) go(cur + 1); if (e.target.closest('[data-back]')) go(cur - 1); });
  f.addEventListener('change', e => { if (e.target.closest('.bad')) check(e.target); });
  const el = $('.elig', f); if (el) f.addEventListener('input', () => { const n = $('#cr-followers').value, a = $('#cr-age').value; if (!n || !a) { el.textContent = ''; return; } const ok = +n >= 300 && !a.startsWith('Less'); el.classList.toggle('yes', ok); el.textContent = ok ? 'Looks good. You meet the follower and account age rules.' : +n < 300 ? 'You need 300 followers to join promotions. You can still apply and we\'ll keep your place.' : 'Your account needs to be 90 days old. You can still apply and we\'ll keep your place.'; });
  f.addEventListener('submit', async e => { e.preventDefault(); if (steps.length && cur < steps.length - 1) { if (valid(steps[cur])) go(cur + 1); return; } if (!valid(steps.length ? steps[cur] : f)) return;
    const b = $('[type=submit]', f), mail = $('.foot a[href^="mailto:"]')?.textContent || ''; b.disabled = true; msg.textContent = 'Sending…';
    try { if (window.CC_PREVIEW) throw 'preview'; const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } }), j = await r.json(); if (!r.ok || !j.ok) throw (j.error || 'fail');
      [...f.children].forEach(c => c.hidden = !c.classList.contains('fdone')); if (j.ref) $('.ref', f).textContent = 'Reference: ' + j.ref; $('.fdone h2', f).focus(); f.reset(); }
    catch (x) { b.disabled = false; msg.textContent = x === 'preview' ? 'Everything is filled in correctly. This is the preview, so nothing was sent. On the live website this goes to your inbox.' : typeof x === 'string' && x !== 'fail' ? x : `We couldn't send this. Please try again, or email ${mail}.`; } }); });
})();
