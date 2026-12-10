// Аналітик каналу — програма для телефону й комп'ютера (PWA)
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const st = API.store;
  const t = (k, p) => I18N.t(k, p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DAY = 864e5;

  // ---------- стан ----------
  const S = {
    cur: st.get('cur', ''), period: st.get('period', 28),
    planner: st.get('planner', []), competitors: st.get('competitors', []),
    alerts: st.get('alerts', { growth: true, comp: true, plan: true, weekly: true }), alertLog: st.get('alertLog', []), seen: st.get('seen', {}),
    niche: st.get('niche', { nicheFactor: 100, kids: false }), syncAt: st.get('syncAt', 0), upd: st.get('upd', 0),
  };
  const cache = new Map();
  const save = (k) => { st.set(k, S[k]); if (['planner', 'competitors', 'alerts', 'niche'].includes(k)) { S.upd = Date.now(); st.set('upd', S.upd); scheduleSync(); } };

  // ---------- формат ----------
  const nf = () => new Intl.NumberFormat(I18N.lang, { maximumFractionDigits: 1 });
  const fmt = (n) => (n == null || isNaN(n) ? '—' : new Intl.NumberFormat(I18N.lang, { notation: Math.abs(n) >= 10000 ? 'compact' : 'standard', maximumFractionDigits: Math.abs(n) >= 10000 ? 1 : 0 }).format(n));
  const fmt1 = (n) => (n == null || isNaN(n) ? '—' : nf().format(Math.round(n * 10) / 10));
  const money = (n) => (n == null || isNaN(n) ? '—' : new Intl.NumberFormat(I18N.lang, { style: 'currency', currency: 'USD', maximumFractionDigits: n < 100 ? 2 : 0 }).format(n));
  const pct = (n) => fmt1(n) + '%';
  const dur = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const ago = (d) => {
    const days = (Date.now() - new Date(d)) / DAY;
    const rtf = new Intl.RelativeTimeFormat(I18N.lang, { numeric: 'auto' });
    if (days < 1) return rtf.format(-Math.max(1, Math.round(days * 24)), 'hour');
    if (days < 30) return rtf.format(-Math.round(days), 'day');
    if (days < 365) return rtf.format(-Math.round(days / 30), 'month');
    return rtf.format(-Math.round(days / 365), 'year');
  };
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const median = (a) => { const s = a.filter((x) => x != null && !isNaN(x)).sort((x, y) => x - y); if (!s.length) return 0; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const sum = (a, k) => a.reduce((x, r) => x + (+r[k] || 0), 0);
  const regionName = (c) => { try { return new Intl.DisplayNames([I18N.lang], { type: 'region' }).of(c); } catch (e) { return c; } };

  // ---------- іконки ----------
  const I = {
    overview: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    videos: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5l4.5 2.5-4.5 2.5z"/>',
    audience: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
    traffic: '<path d="M4 6h16M4 12h10M4 18h6"/><path d="M17 15l3 3-3 3"/>',
    revenue: '<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-.6-1-1.7-1.5-3-1.5-1.8 0-3 1-3 2.3 0 3.2 6 1.7 6 4.9 0 1.3-1.3 2.3-3 2.3-1.4 0-2.6-.6-3.2-1.6M12 5.5v13"/>',
    shorts: '<rect x="7" y="2.5" width="10" height="19" rx="3"/><path d="M10.5 9.5l4 2.5-4 2.5z"/>',
    weekly: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    retention: '<path d="M3 5v14h18"/><path d="M6 8c3 0 4 2 6 5s4 4 9 4"/>',
    keywords: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6"/>',
    abtest: '<rect x="3" y="5" width="8" height="14" rx="2"/><rect x="13" y="5" width="8" height="14" rx="2"/><path d="M6 13l1.5-4 1.5 4M6.5 11.5h2M16 9v6h1.5a1.5 1.5 0 000-3H16h1.2a1.5 1.5 0 000-3z"/>',
    niche: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    competitors: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14c2.2.6 3.5 2.6 3.5 6"/>',
    planner: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6"/>',
    alerts: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>',
    team: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2.5 19c.5-3 2.8-5 5.5-5s5 2 5.5 5M13 14.6c.9-.4 1.9-.6 3-.6 2.7 0 5 2 5.5 5"/>',
    settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', refresh: '<path d="M20 11a8 8 0 00-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0014.3 4.9L20 16M20 20v-4h-4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>', back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M7 10l5 5 5-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-6a2 2 0 012-2h12a2 2 0 012 2v6h-3"/><rect x="7" y="14" width="10" height="7" rx="1"/>', check: '<path d="M5 12l5 5 9-10"/>',
    logo: '<defs><linearGradient id="zg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#00e0ff"/><stop offset="1" stop-color="#8a5bff"/></linearGradient></defs><rect x="4" y="13" width="3.2" height="7" rx="1.4" fill="url(#zg)" stroke="none"/><rect x="10.4" y="9" width="3.2" height="11" rx="1.4" fill="url(#zg)" stroke="none"/><path d="M16.8 19.6V5.6" stroke="url(#zg)" stroke-width="3.2"/><path d="M14.4 8l2.4-2.6L19.2 8" stroke="url(#zg)" stroke-width="2.4"/>', google: '',
  };
  const ic = (k) => '<svg viewBox="0 0 24 24">' + (I[k] || '') + '</svg>';

  const SECTIONS = [
    { g: 'g_stats', items: ['overview', 'videos', 'audience', 'traffic', 'revenue', 'shorts'] },
    { g: 'g_grow', items: ['weekly', 'retention', 'keywords', 'abtest', 'niche', 'competitors'] },
    { g: 'g_work', items: ['planner', 'alerts', 'team', 'settings'] },
  ];
  const BOTTOM = ['overview', 'videos', 'weekly', 'planner'];

  // ---------- дані ----------
  const channels = () => (API.isDemo() ? DEMO.channels() : Object.values(st.get('channels', {})));
  const curCh = () => channels().find((c) => c.id === S.cur) || channels()[0];
  function q(key, fn) {
    if (!cache.has(key)) cache.set(key, fn().catch((e) => { cache.delete(key); throw e; }));
    return cache.get(key);
  }
  const endDate = () => iso(new Date(Date.now() - 2 * DAY));
  function periodRange(p, ch) {
    const end = new Date(Date.now() - 2 * DAY);
    let start;
    if (p === 'all') start = new Date(ch && ch.published ? ch.published : Date.now() - 3650 * DAY);
    else start = new Date(end.getTime() - (p - 1) * DAY);
    const len = Math.round((end - start) / DAY) + 1;
    const pend = new Date(start.getTime() - DAY), pstart = new Date(pend.getTime() - (len - 1) * DAY);
    return { start: iso(start), end: iso(end), pstart: iso(pstart), pend: iso(pend), days: len };
  }
  const A = (p) => { const ch = curCh(); return q('a:' + ch.id + JSON.stringify(p), () => API.analytics(ch.id, p)); };
  const vids = () => { const ch = curCh(); return q('v:' + ch.id, () => API.videos(ch.id, 120)); };
  const reach = () => { const ch = curCh(); return q('r:' + ch.id, () => API.reach(ch.id).catch(() => ({ status: 'err', byVideo: {}, byDay: {} }))); };
  const BASIC = 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost,likes,comments,shares';

  // ---------- UI-каркас ----------
  function shell() {
    document.body.innerHTML = `
    <header class="topbar">
      <div class="brand"><span class="logo">${ic('logo')}</span><span class="brand-t">${t('app_short')}</span></div>
      <button class="chan-switch" id="chan-btn"><span class="cs-av"></span><span class="cs-name"></span>${ic('chev')}</button>
      <div class="sp"></div>
      <button class="btn icon ghost" id="theme-btn" title="${t('theme')}"></button>
      <button class="btn icon ghost" id="refresh-btn" title="${t('refresh')}">${ic('refresh')}</button>
    </header>
    <div class="layout"><nav class="side" id="side"></nav><main id="main"></main></div>
    <nav class="bottom" id="bottom"></nav>
    <div class="pop" id="pop" hidden></div><div class="sheet" id="sheet" hidden></div>
    <div class="toast" id="toast" hidden></div>`;
    $('#theme-btn').onclick = () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); };
    $('#refresh-btn').onclick = () => { cache.clear(); const ch = curCh(); if (ch && !API.isDemo()) API.refreshChannel(ch.id).catch(() => {}); route(); toast(t('refreshed')); };
    $('#chan-btn').onclick = (e) => { e.stopPropagation(); togglePop(); };
    document.addEventListener('click', (e) => { if (!e.target.closest('#pop')) $('#pop').hidden = true; if (e.target.id === 'sheet') $('#sheet').hidden = true; });
    renderNav(); setTheme(st.get('theme', 'dark'), true);
  }
  function setTheme(th, quiet) {
    document.documentElement.dataset.theme = th; st.set('theme', th);
    const b = $('#theme-btn'); if (b) b.innerHTML = ic(th === 'dark' ? 'sun' : 'moon');
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = th === 'dark' ? '#07080f' : '#f5f5f7';
    if (!quiet) route();
  }
  function renderNav() {
    const cur = (location.hash.slice(1).split('/')[0]) || 'overview';
    $('#side').innerHTML = SECTIONS.map((g) => `<div class="ng">${t(g.g)}</div>` + g.items.map((k) => `<a href="#${k}" class="ni${k === cur ? ' on' : ''}">${ic(k)}<span>${t('s_' + k)}</span></a>`).join('')).join('');
    $('#bottom').innerHTML = BOTTOM.map((k) => `<a href="#${k}" class="bi${k === cur ? ' on' : ''}">${ic(k)}<span>${t(k === 'weekly' ? 'b_weekly' : 's_' + k)}</span></a>`).join('') + `<button class="bi" id="more-btn">${ic('menu')}<span>${t('more')}</span></button>`;
    $('#more-btn').onclick = () => {
      const sh = $('#sheet'); sh.hidden = false;
      sh.innerHTML = `<div class="sheet-in">${SECTIONS.map((g) => `<div class="ng">${t(g.g)}</div><div class="sgrid">` + g.items.map((k) => `<a href="#${k}" class="si">${ic(k)}<span>${t('s_' + k)}</span></a>`).join('') + '</div>').join('')}</div>`;
      $$('.si', sh).forEach((a) => (a.onclick = () => { sh.hidden = true; }));
    };
    const ch = curCh();
    $('.cs-av').innerHTML = ch && ch.thumb ? `<img src="${esc(ch.thumb)}" alt="">` : '';
    $('.cs-name').textContent = ch ? ch.title : t('no_channel');
    $('#chan-btn').hidden = !ch;
  }
  function togglePop() {
    const p = $('#pop');
    if (!p.hidden) { p.hidden = true; return; }
    const list = channels();
    p.innerHTML = `<div class="pop-t">${t('channels')}</div>` + list.map((c) => `<button class="pc${c.id === (curCh() || {}).id ? ' on' : ''}" data-id="${c.id}"><img src="${esc(c.thumb)}" alt=""><span><b>${esc(c.title)}</b><small>${fmt(c.subs)} ${t('subs_short')}${c.email && !c.demo ? ' · ' + esc(c.email) : ''}</small></span></button>`).join('') +
      `<div class="pop-sep"></div>` + (API.isDemo() ? `<div class="pop-note">${t('demo_note')}</div>` : `<button class="btn wide" id="add-acc">${ic('plus')}${t('add_channel')}</button>`);
    p.hidden = false;
    $$('.pc', p).forEach((b) => (b.onclick = () => { S.cur = b.dataset.id; st.set('cur', S.cur); p.hidden = true; cache.clear(); renderNav(); route(); }));
    const a = $('#add-acc', p); if (a) a.onclick = () => { p.hidden = true; addAccount(); };
  }
  async function addAccount() {
    try {
      const added = await API.signIn();
      if (added.length) { S.cur = added[0]; st.set('cur', S.cur); }
      cache.clear(); renderNav(); route(); toast(added.length ? t('added') : t('no_yt_channel'));
      syncNow(true);
    } catch (e) { toast(t('signin_err') + ' (' + e.message + ')'); }
  }
  let toastT;
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 3500); }

  // ---------- графіки ----------
  function lineChart(series, opts) {
    opts = opts || {};
    const narrow = window.innerWidth < 820; const W = narrow ? 360 : 640, H = opts.h || (narrow ? 220 : 200), P = { l: 44, r: 10, t: 10, b: 24 };
    const all = series.flatMap((s) => s.pts.map((p) => p.y));
    const max = Math.max(1e-9, opts.max || Math.max(...all) * 1.1), min = opts.min != null ? opts.min : 0;
    const n = Math.max(...series.map((s) => s.pts.length));
    const X = (i) => P.l + (i / Math.max(1, n - 1)) * (W - P.l - P.r), Y = (v) => H - P.b - ((v - min) / (max - min)) * (H - P.t - P.b);
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = min + ((max - min) * i) / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${P.l - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${opts.fmtY ? opts.fmtY(v) : fmt(v)}</text>`; }
    const lbl = series[0].pts;
    const step = Math.ceil(lbl.length / 6);
    lbl.forEach((p, i) => { if (i % step === 0 || (i === lbl.length - 1 && i % step > step / 2)) g += `<text x="${X(i)}" y="${H - 6}" class="ax" text-anchor="middle">${esc(p.x)}</text>`; });
    const paths = series.map((s, si) => {
      const d = s.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
      const area = si === 0 && !opts.noArea ? `<path d="${d} L${X(s.pts.length - 1)} ${H - P.b} L${X(0)} ${H - P.b}Z" class="area"/>` : '';
      return area + `<path d="${d}" class="ln ${s.cls || ''}"/>`;
    }).join('');
    const marks = (opts.marks || []).map((m) => `<line x1="${X(m.i)}" x2="${X(m.i)}" y1="${P.t}" y2="${H - P.b}" class="mk"/><circle cx="${X(m.i)}" cy="${Y(series[0].pts[m.i].y)}" r="4" class="mkd"/>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}">${g}${paths}${marks}</svg>` + (series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i class="${s.cls || ''}"></i>${esc(s.name)}</span>`).join('')}</div>` : '');
  }
  function bars(items, opts) {
    opts = opts || {};
    const max = Math.max(1e-9, ...items.map((i) => i.v));
    return `<div class="bars">${items.map((i) => `<div class="bar"><div class="bl"><span>${i.l}</span><b>${i.txt != null ? i.txt : fmt(i.v)}</b></div><div class="bt"><i style="width:${Math.max(1, (i.v / max) * 100)}%" class="${i.cls || ''}"></i></div>${i.sub ? `<div class="bs">${i.sub}</div>` : ''}</div>`).join('')}</div>`;
  }
  const card = (title, body, extra) => `<section class="card${extra ? ' ' + extra : ''}">${title ? `<h3>${title}</h3>` : ''}${body}</section>`;
  const kpi = (label, val, delta, hint) => `<div class="kpi"><div class="kl">${label}</div><div class="kv">${val}</div>${delta != null && isFinite(delta) ? `<div class="kd ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '+' : ''}${fmt1(delta)}%</div>` : `<div class="kd">${hint || ''}</div>`}</div>`;
  const chg = (a, b) => (b ? ((a - b) / b) * 100 : null);
  const periodSeg = () => `<div class="seg" id="pseg">${[7, 28, 90, 365, 'all'].map((p) => `<button data-p="${p}" class="${String(S.period) === String(p) ? 'on' : ''}">${p === 'all' ? t('p_all') : t('p_days', { n: p })}</button>`).join('')}</div>`;
  function bindPeriod() { $$('#pseg button').forEach((b) => (b.onclick = () => { S.period = b.dataset.p === 'all' ? 'all' : +b.dataset.p; st.set('period', S.period); route(); })); }
  const head = (k, right) => `<div class="phead"><h1>${t('s_' + k)}</h1>${right || ''}</div>`;
  const loading = () => `<div class="loading"><span></span><span></span><span></span></div>`;
  const errBox = (e) => `<div class="note err">${t('load_err')}: ${esc(e && e.message)}</div>`;
  const note = (txt, cls) => `<div class="note ${cls || ''}">${txt}</div>`;

  // ---------- поради ----------
  async function adviceList() {
    const ch = curCh(); const r = periodRange(28, ch);
    const [tot, vs, rc, tr] = await Promise.all([A({ start: r.start, end: r.end, metrics: BASIC }), vids(), reach(), A({ start: r.start, end: r.end, metrics: 'views', dimensions: 'insightTrafficSourceType' })]);
    const T = tot[0] || {}; const out = [];
    const ctrs = Object.values(rc.byVideo || {}).filter((x) => x.imp > 100).map((x) => x.ctr);
    const ctr = median(ctrs);
    if (ctrs.length && ctr < 4) out.push(['bad', 'adv_ctr_low', { v: fmt1(ctr) }]);
    else if (ctrs.length && ctr >= 7) out.push(['good', 'adv_ctr_good', { v: fmt1(ctr) }]);
    if (T.averageViewPercentage && T.averageViewPercentage < 35) out.push(['bad', 'adv_ret_low', { v: fmt1(T.averageViewPercentage) }]);
    const spk = T.views ? ((T.subscribersGained - T.subscribersLost) / T.views) * 1000 : 0;
    if (T.views > 500 && spk < 3) out.push(['mid', 'adv_subs_low', { v: fmt1(spk) }]);
    const recent = vs.filter((v) => Date.now() - new Date(v.published) < 28 * DAY).length;
    if (recent < 4) out.push(['mid', 'adv_freq', { n: recent }]);
    const noDesc = vs.slice(0, 20).filter((v) => (v.desc || '').length < 100).length;
    if (noDesc >= 3) out.push(['mid', 'adv_desc', { n: noDesc }]);
    const noTags = vs.slice(0, 20).filter((v) => !v.tags.length).length;
    if (noTags >= 5) out.push(['mid', 'adv_tags', { n: noTags }]);
    const tv = sum(tr, 'views'), srch = (tr.find((x) => x.insightTrafficSourceType === 'YT_SEARCH') || {}).views || 0;
    if (tv && srch / tv < 0.1) out.push(['mid', 'adv_search', { v: fmt1((srch / tv) * 100) }]);
    const sh = vs.filter((v) => v.isShort).length, lg = vs.length - sh;
    if (sh > 0 && lg === 0) out.push(['mid', 'adv_only_shorts', {}]);
    if (!out.length) out.push(['good', 'adv_ok', {}]);
    return out;
  }
  const adviceHtml = (list) => `<div class="adv">${list.map(([c, k, p]) => `<div class="advi ${c}"><i></i><div><b>${t(k + '_t', p)}</b><p>${t(k, p)}</p></div></div>`).join('')}</div>`;

  // ---------- розділи ----------
  const R = {};

  R.overview = async (m) => {
    const ch = curCh(); const r = periodRange(S.period, ch);
    m.innerHTML = head('overview', `<button class="btn ghost" id="pdf">${ic('print')}<span class="hide-s">${t('pdf')}</span></button>`) + periodSeg() + loading();
    bindPeriod(); $('#pdf').onclick = () => printReport();
    const [cur, prev, days, top, rc, adv] = await Promise.all([
      A({ start: r.start, end: r.end, metrics: BASIC }), A({ start: r.pstart, end: r.pend, metrics: BASIC }),
      A({ start: r.start, end: r.end, metrics: 'views,subscribersGained,subscribersLost', dimensions: 'day' }),
      A({ start: r.start, end: r.end, metrics: 'views,averageViewPercentage', dimensions: 'video', sort: '-views', max: 5 }), reach(), adviceList(),
    ]);
    const c = cur[0] || {}, p = prev[0] || {};
    const net = (x) => (x.subscribersGained || 0) - (x.subscribersLost || 0);
    const rd = Object.entries(rc.byDay || {}).filter(([d]) => d >= r.start && d <= r.end).map(([, v]) => v);
    const imp = sum(rd, 'imp'), ctr = imp ? (rd.reduce((a, x) => a + x.imp * x.ctr, 0) / imp) : null;
    const vs = await vids(); const vmap = Object.fromEntries(vs.map((v) => [v.id, v]));
    let dpts = days.map((d) => ({ x: d.day.slice(5).split('-').reverse().join('.'), y: d.views }));
    if (dpts.length > 120) { const k = Math.ceil(dpts.length / 120); dpts = dpts.filter((_, i) => i % k === 0); }
    m.querySelector('.loading').outerHTML =
      `<div class="kpis">${kpi(t('m_views'), fmt(c.views), chg(c.views, p.views))}${kpi(t('m_watch'), fmt((c.estimatedMinutesWatched || 0) / 60), chg(c.estimatedMinutesWatched, p.estimatedMinutesWatched))}${kpi(t('m_subs'), (net(c) >= 0 ? '+' : '') + fmt(net(c)), chg(net(c), net(p)))}${kpi(t('m_avgpct'), pct(c.averageViewPercentage), null, dur(c.averageViewDuration))}${kpi(t('m_imp'), imp ? fmt(imp) : '—', null, rc.status !== 'ok' ? t('reach_wait') : '')}${kpi('CTR', ctr != null ? pct(ctr) : '—', null, '')}</div>` +
      card(t('daily_views'), dpts.length ? lineChart([{ pts: dpts }]) : note(t('no_data'))) +
      `<div class="two">` + card(t('top_videos'), top.map((x) => { const v = vmap[x.video] || { title: x.video }; return `<a class="vrow" href="#video/${x.video}">${v.thumb ? `<img src="${esc(v.thumb)}" alt="">` : ''}<span><b>${esc(v.title)}</b><small>${fmt(x.views)} ${t('views_l')} · ${pct(x.averageViewPercentage)}</small></span></a>`; }).join('') || note(t('no_data'))) +
      card(t('advice'), adviceHtml(adv)) + `</div>` +
      card(t('totals'), `<div class="mini">${[['m_likes', c.likes], ['m_comments', c.comments], ['m_shares', c.shares], ['m_all_subs', ch.subs], ['m_all_views', ch.views], ['m_videos', ch.videoCount]].map(([k, v]) => `<div><small>${t(k)}</small><b>${fmt(v)}</b></div>`).join('')}</div>`);
  };

  R.videos = async (m) => {
    m.innerHTML = head('videos') + `<div class="toolbar"><input id="vq" class="inp" placeholder="${t('search_videos')}"><div class="seg" id="vf"><button data-f="all" class="on">${t('all')}</button><button data-f="long">${t('long')}</button><button data-f="short">Shorts</button></div></div>` + loading();
    const [vs, rc] = await Promise.all([vids(), reach()]);
    const list = document.createElement('div'); list.className = 'card vlist';
    m.querySelector('.loading').replaceWith(list);
    let f = 'all';
    const draw = () => {
      const qq = $('#vq').value.trim().toLowerCase();
      const med = median(vs.map((v) => v.views));
      const items = vs.filter((v) => (f === 'all' || (f === 'short') === v.isShort) && (!qq || v.title.toLowerCase().includes(qq)));
      list.innerHTML = items.map((v) => { const rr = rc.byVideo[v.id]; const x = med ? v.views / med : 0; return `<a class="vitem" href="#video/${v.id}"><div class="vth"><img src="${esc(v.thumb)}" alt="" loading="lazy"><em>${dur(v.dur)}</em></div><div class="vin"><b>${esc(v.title)}</b><small>${ago(v.published)}${v.isShort ? ' · Shorts' : ''}</small><div class="vst"><span>${fmt(v.views)} ${t('views_l')}</span>${rr ? `<span>CTR ${pct(rr.ctr)}</span>` : ''}<span>${pct(v.views ? ((v.likes + v.comments) / v.views) * 100 : 0)} ${t('eng')}</span>${x >= 2 ? `<span class="tag good">x${fmt1(x)}</span>` : x < 0.5 ? `<span class="tag bad">x${fmt1(x)}</span>` : ''}</div></div></a>`; }).join('') || note(t('no_data'));
    };
    $('#vq').oninput = draw;
    $$('#vf button').forEach((b) => (b.onclick = () => { f = b.dataset.f; $$('#vf button').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
    draw();
  };

  // аналіз утримання: знаходимо різкі падіння
  function retentionInsights(rows, v) {
    const pts = rows.map((r) => r.audienceWatchRatio);
    const drops = [];
    for (let i = 2; i < pts.length - 1; i++) {
      const d = pts[i - 1] - pts[i];
      const norm = median(pts.slice(1).map((x, j) => pts[j] - x));
      if (d > Math.max(0.025, norm * 3)) drops.push({ i, d });
    }
    drops.sort((a, b) => b.d - a.d);
    const top = drops.slice(0, 3).sort((a, b) => a.i - b.i);
    const out = top.map((x) => {
      const sec = Math.round((x.i / 100) * v.dur);
      const where = x.i <= 10 ? 'ret_intro' : x.i >= 90 ? 'ret_end' : 'ret_mid';
      return { i: x.i, txt: t(where, { time: dur(sec), p: fmt1(x.d * 100) }) };
    });
    const spikes = [];
    for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > 0.02) spikes.push(i);
    if (spikes.length) out.push({ i: spikes[0], txt: t('ret_spike', { time: dur((spikes[0] / 100) * v.dur) }), up: true });
    const at30 = pts[Math.min(29, pts.length - 1)];
    const first = pts[Math.min(v.isShort ? Math.max(0, Math.round((2 / Math.max(v.dur, 2)) * 100) - 1) : 9, pts.length - 1)];
    return { out, at30, first, end: pts[pts.length - 1] };
  }
  async function retentionBlock(v) {
    const rows = await A({ start: '2015-01-01', end: endDate(), metrics: 'audienceWatchRatio,relativeRetentionPerformance', dimensions: 'elapsedVideoTimeRatio', filters: 'video==' + v.id });
    if (!rows.length) return note(t('ret_none'));
    const ins = retentionInsights(rows, v);
    const pts = rows.map((r) => ({ x: dur((r.elapsedVideoTimeRatio) * v.dur), y: r.audienceWatchRatio * 100 }));
    const rel = rows[0].relativeRetentionPerformance;
    return lineChart([{ pts }], { max: Math.max(100, ...pts.map((p) => p.y)), fmtY: (x) => Math.round(x) + '%', marks: ins.out.filter((o) => !o.up).map((o) => ({ i: o.i - 1 })) }) +
      `<div class="mini">${[[v.isShort ? 'ret_first2' : 'ret_first10', pct(ins.first * 100)], ['ret_half', pct(rows[Math.min(49, rows.length - 1)].audienceWatchRatio * 100)], ['ret_endv', pct(ins.end * 100)], ['ret_rel', rel != null ? fmt1(rel * 100) + '/100' : '—']].map(([k, val]) => `<div><small>${t(k)}</small><b>${val}</b></div>`).join('')}</div>` +
      `<ul class="ins">${ins.out.map((o) => `<li class="${o.up ? 'good' : 'bad'}">${o.txt}</li>`).join('') || `<li class="good">${t('ret_smooth')}</li>`}</ul>`;
  }

  R.video = async (m, id) => {
    const [vs, rc] = await Promise.all([vids(), reach()]);
    const v = vs.find((x) => x.id === id);
    if (!v) { m.innerHTML = note(t('no_data')); return; }
    const rr = rc.byVideo[v.id];
    const seo = [];
    const tl = v.title.length;
    seo.push([tl >= 30 && tl <= 70, t('seo_title', { n: tl })]);
    seo.push([v.desc.length >= 200, t('seo_desc', { n: v.desc.length })]);
    seo.push([v.tags.length >= 5, t('seo_tags', { n: v.tags.length })]);
    seo.push([/#\w/.test(v.desc + ' ' + v.title), t('seo_hash')]);
    seo.push([/\d{1,2}:\d{2}/.test(v.desc) || v.dur < 480, t('seo_chapters')]);
    m.innerHTML = `<button class="btn ghost back" onclick="history.back()">${ic('back')}${t('back')}</button>
      <div class="vhead"><img src="${esc(v.thumb)}" alt=""><div><h1>${esc(v.title)}</h1><div class="muted">${ago(v.published)} · ${dur(v.dur)}${v.isShort ? ' · Shorts' : ''}</div>
      <div class="row-btns"><a class="btn ghost" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${v.id}">${ic('ext')}YouTube</a><a class="btn ghost" target="_blank" rel="noopener" href="https://studio.youtube.com/video/${v.id}/analytics">${ic('ext')}Studio</a></div></div></div>
      <div class="kpis">${kpi(t('m_views'), fmt(v.views))}${kpi(t('m_likes'), fmt(v.likes))}${kpi(t('m_comments'), fmt(v.comments))}${kpi(t('m_imp'), rr ? fmt(rr.imp) : '—')}${kpi('CTR', rr ? pct(rr.ctr) : '—')}${kpi(t('eng'), pct(v.views ? ((v.likes + v.comments) / v.views) * 100 : 0))}</div>
      ${card(t('s_retention'), `<div id="vret">${loading()}</div>`)}<div class="two">${card(t('s_traffic'), `<div id="vtr">${loading()}</div>`)}${card('SEO', `<ul class="checks">${seo.map(([ok, txt]) => `<li class="${ok ? 'good' : 'bad'}">${ic(ok ? 'check' : 'plus')}<span>${txt}</span></li>`).join('')}</ul>`)}</div>`;
    retentionBlock(v).then((h) => ($('#vret').innerHTML = h)).catch((e) => ($('#vret').innerHTML = errBox(e)));
    A({ start: iso(new Date(v.published)), end: endDate(), metrics: 'views', dimensions: 'insightTrafficSourceType', filters: 'video==' + v.id, sort: '-views' })
      .then((rows) => { const tot = sum(rows, 'views'); $('#vtr').innerHTML = bars(rows.sort((a, b) => b.views - a.views).map((r) => ({ l: t('src_' + r.insightTrafficSourceType) || r.insightTrafficSourceType, v: r.views, txt: pct(tot ? (r.views / tot) * 100 : 0) }))) || note(t('no_data')); })
      .catch((e) => ($('#vtr').innerHTML = errBox(e)));
  };

  R.audience = async (m) => {
    const ch = curCh(); const r = periodRange(S.period, ch);
    m.innerHTML = head('audience') + periodSeg() + loading(); bindPeriod();
    const [cs, dv, ag] = await Promise.all([
      A({ start: r.start, end: r.end, metrics: 'views,estimatedMinutesWatched', dimensions: 'country', sort: '-views', max: 25 }),
      A({ start: r.start, end: r.end, metrics: 'views', dimensions: 'deviceType' }),
      A({ start: r.start, end: r.end, metrics: 'viewerPercentage', dimensions: 'ageGroup,gender' }),
    ]);
    const tot = sum(cs, 'views'), dt = sum(dv, 'views');
    const ages = {}; ag.forEach((x) => { const a = ages[x.ageGroup] || (ages[x.ageGroup] = { male: 0, female: 0, other: 0 }); a[x.gender === 'male' ? 'male' : x.gender === 'female' ? 'female' : 'other'] += x.viewerPercentage; });
    const male = ag.filter((x) => x.gender === 'male').reduce((a, x) => a + x.viewerPercentage, 0);
    m.querySelector('.loading').outerHTML = card(t('countries'), bars(cs.sort((a, b) => b.views - a.views).map((c) => { const [lo, hi] = YTA_COUNTRIES.rpm(c.country); return { l: esc(regionName(c.country)), v: c.views, txt: fmt(c.views) + ' · ' + pct(tot ? (c.views / tot) * 100 : 0), sub: 'RPM ~' + money(lo) + '–' + money(hi) }; }))) +
      `<div class="two">` + card(t('devices'), bars(dv.sort((a, b) => b.views - a.views).map((d) => ({ l: t('dev_' + d.deviceType) || d.deviceType, v: d.views, txt: pct(dt ? (d.views / dt) * 100 : 0) })))) +
      card(t('age_gender'), `<div class="gbar"><i style="width:${male}%"></i></div><div class="legend"><span><i></i>${t('male')} ${pct(male)}</span><span><i class="s2"></i>${t('female')} ${pct(100 - male)}</span></div>` + bars(Object.entries(ages).map(([a, g]) => ({ l: a.replace('age', '').replace('-', '–'), v: g.male + g.female + g.other, txt: pct(g.male + g.female + g.other) })))) + `</div>`;
  };

  R.traffic = async (m) => {
    const ch = curCh(); const r = periodRange(S.period, ch);
    m.innerHTML = head('traffic') + periodSeg() + loading(); bindPeriod();
    const [src, terms] = await Promise.all([
      A({ start: r.start, end: r.end, metrics: 'views,estimatedMinutesWatched', dimensions: 'insightTrafficSourceType', sort: '-views' }),
      A({ start: r.start, end: r.end, metrics: 'views', dimensions: 'insightTrafficSourceDetail', filters: 'insightTrafficSourceType==YT_SEARCH', sort: '-views', max: 25 }).catch(() => []),
    ]);
    const tot = sum(src, 'views');
    m.querySelector('.loading').outerHTML = `<div class="two">` + card(t('sources'), bars(src.sort((a, b) => b.views - a.views).map((s) => ({ l: t('src_' + s.insightTrafficSourceType) || s.insightTrafficSourceType, v: s.views, txt: fmt(s.views) + ' · ' + pct(tot ? (s.views / tot) * 100 : 0) })))) +
      card(t('search_terms'), terms.length ? `<p class="muted small">${t('search_terms_hint')}</p>` + bars(terms.map((x) => ({ l: `<a href="#keywords/${encodeURIComponent(x.insightTrafficSourceDetail)}">${esc(x.insightTrafficSourceDetail)}</a>`, v: x.views })) ) : note(t('no_data'))) + `</div>`;
  };

  R.revenue = async (m) => {
    const ch = curCh(); const r = periodRange(S.period, ch);
    m.innerHTML = head('revenue') + periodSeg() + loading(); bindPeriod();
    let real = null;
    try { const x = await A({ start: r.start, end: r.end, metrics: 'estimatedRevenue', dimensions: 'day' }); if (sum(x, 'estimatedRevenue') > 0) real = x; } catch (e) {}
    const [cs, ct] = await Promise.all([A({ start: r.start, end: r.end, metrics: 'views', dimensions: 'country', sort: '-views', max: 50 }), A({ start: r.start, end: r.end, metrics: 'views', dimensions: 'creatorContentType' }).catch(() => [])]);
    const shortsV = (ct.find((x) => x.creatorContentType === 'SHORTS') || {}).views || 0, ctt = sum(ct, 'views');
    const f = ytaForecast(cs.map((c) => ({ code: c.country, views: c.views })), Object.assign({}, S.niche, { shortsPct: ctt ? (shortsV / ctt) * 100 : 0, shortsFactor: 8, kidsFactor: 50 }));
    const perMonth = (x) => (x / r.days) * 30;
    let html = '';
    if (real) { const tot = sum(real, 'estimatedRevenue'); html += `<div class="kpis">${kpi(t('rev_real'), money(tot))}${kpi(t('rev_month'), money(perMonth(tot)))}${kpi('RPM', money(f.views ? (tot / f.views) * 1000 : 0))}</div>` + card(t('rev_by_day'), lineChart([{ pts: real.map((d) => ({ x: d.day.slice(5), y: d.estimatedRevenue })) }], { fmtY: (v) => '$' + fmt1(v) })); }
    else html += note(t('rev_forecast_note'), 'info');
    html += `<div class="kpis">${kpi(t('rev_fore'), money(f.lo) + ' – ' + money(f.hi))}${kpi(t('rev_month'), money(perMonth(f.lo)) + ' – ' + money(perMonth(f.hi)))}${kpi('RPM', money(f.rpmLo) + ' – ' + money(f.rpmHi))}</div>`;
    html += card(t('rev_by_country'), bars(f.rows.sort((a, b) => b.estHi - a.estHi).slice(0, 15).map((x) => ({ l: esc(regionName(x.code)), v: x.estHi, txt: money(x.estLo) + '–' + money(x.estHi), sub: fmt(x.views) + ' ' + t('views_l') }))));
    html += card(t('rev_settings'), `<label class="fld">${t('niche_factor')}<input type="number" id="nf" class="inp" value="${S.niche.nicheFactor}" min="10" max="400"> %</label><label class="sw"><input type="checkbox" id="kids" ${S.niche.kids ? 'checked' : ''}><span></span>${t('kids')}</label>`);
    m.querySelector('.loading').outerHTML = html;
    $('#nf').onchange = (e) => { S.niche.nicheFactor = +e.target.value || 100; save('niche'); route(); };
    $('#kids').onchange = (e) => { S.niche.kids = e.target.checked; save('niche'); route(); };
  };

  R.shorts = async (m) => {
    const ch = curCh(); const r = periodRange(S.period, ch);
    m.innerHTML = head('shorts') + periodSeg() + loading(); bindPeriod();
    const [ct, vs, top] = await Promise.all([A({ start: r.start, end: r.end, metrics: 'views,averageViewPercentage,subscribersGained,likes', dimensions: 'creatorContentType' }).catch(() => []), vids(), A({ start: r.start, end: r.end, metrics: 'views,averageViewPercentage', dimensions: 'video', sort: '-views', max: 50 })]);
    const S2 = ct.find((x) => x.creatorContentType === 'SHORTS') || {}, L = ct.find((x) => x.creatorContentType === 'VIDEO_ON_DEMAND') || {};
    const pmap = Object.fromEntries(top.map((x) => [x.video, x]));
    const shorts = vs.filter((v) => v.isShort).slice(0, 30);
    const tot = (S2.views || 0) + (L.views || 0);
    m.querySelector('.loading').outerHTML = `<div class="kpis">${kpi(t('sh_share'), pct(tot ? (S2.views / tot) * 100 : 0))}${kpi(t('m_views') + ' Shorts', fmt(S2.views))}${kpi(t('sh_avgpct'), pct(S2.averageViewPercentage))}${kpi(t('sh_subs_per'), fmt1(S2.views ? (S2.subscribersGained / S2.views) * 1000 : 0), null, t('per1000'))}${kpi(t('m_avgpct') + ' ' + t('long'), pct(L.averageViewPercentage))}</div>` +
      note(t('sh_tip'), 'info') +
      card(t('sh_list'), `<button class="btn" id="hook">${t('sh_hook_btn')}</button><div class="vlist">${shorts.map((v) => { const x = pmap[v.id]; return `<a class="vitem" href="#video/${v.id}"><div class="vth sh"><img src="${esc(v.thumb)}" alt="" loading="lazy"></div><div class="vin"><b>${esc(v.title)}</b><small>${ago(v.published)} · ${dur(v.dur)}</small><div class="vst"><span>${fmt(v.views)} ${t('views_l')}</span>${x ? `<span>${t('watched')} ${pct(x.averageViewPercentage)}</span>` : ''}<span class="hk" data-id="${v.id}"></span></div></div></a>`; }).join('') || note(t('sh_none'))}</div>`);
    const hb = $('#hook'); if (hb) hb.onclick = async () => {
      hb.disabled = true;
      for (const v of shorts.slice(0, 10)) {
        try {
          const rows = await A({ start: '2015-01-01', end: endDate(), metrics: 'audienceWatchRatio', dimensions: 'elapsedVideoTimeRatio', filters: 'video==' + v.id });
          const ins = retentionInsights(rows, v); const el = $(`.hk[data-id="${v.id}"]`);
          if (el) { const p = ins.first * 100; el.className = 'hk tag ' + (p >= 85 ? 'good' : p >= 70 ? 'mid' : 'bad'); el.textContent = t('sh_hook', { p: fmt1(p) }); }
        } catch (e) {}
      }
      hb.disabled = false;
    };
  };

  async function weeklyData() {
    const end = new Date(Date.now() - 2 * DAY), s = new Date(end - 6 * DAY), pe = new Date(s - DAY), ps = new Date(pe - 6 * DAY);
    const [a, b, top, vs] = await Promise.all([A({ start: iso(s), end: iso(end), metrics: BASIC }), A({ start: iso(ps), end: iso(pe), metrics: BASIC }), A({ start: iso(s), end: iso(end), metrics: 'views,averageViewPercentage', dimensions: 'video', sort: '-views', max: 10 }), vids()]);
    return { a: a[0] || {}, b: b[0] || {}, top, vs, s: iso(s), e: iso(end) };
  }
  R.weekly = async (m) => {
    m.innerHTML = head('weekly', `<button class="btn ghost" id="pdf">${ic('print')}<span class="hide-s">${t('pdf')}</span></button>`) + loading();
    $('#pdf').onclick = () => window.print();
    const [w, adv] = await Promise.all([weeklyData(), adviceList()]);
    const vm = Object.fromEntries(w.vs.map((v) => [v.id, v]));
    const net = (x) => (x.subscribersGained || 0) - (x.subscribersLost || 0);
    const best = w.top[0], newV = w.vs.filter((v) => new Date(v.published) >= new Date(w.s));
    const line = (k, a, b, f) => { const d = chg(a, b); return `<li class="${d == null ? '' : d >= 0 ? 'good' : 'bad'}">${t(k)}: <b>${f(a)}</b>${d != null ? ` (${d >= 0 ? '+' : ''}${fmt1(d)}% ${t('vs_prev')})` : ''}</li>`; };
    m.querySelector('.loading').outerHTML = `<p class="muted">${w.s} — ${w.e}</p>` +
      card(t('wk_summary'), `<ul class="ins">${line('m_views', w.a.views, w.b.views, fmt)}${line('m_watch', (w.a.estimatedMinutesWatched || 0) / 60, (w.b.estimatedMinutesWatched || 0) / 60, fmt)}${line('m_subs', net(w.a), net(w.b), (x) => (x >= 0 ? '+' : '') + fmt(x))}${line('m_avgpct', w.a.averageViewPercentage, w.b.averageViewPercentage, pct)}</ul>`) +
      `<div class="two">` + card(t('wk_best'), best ? `<a class="vrow" href="#video/${best.video}">${vm[best.video] ? `<img src="${esc(vm[best.video].thumb)}" alt="">` : ''}<span><b>${esc((vm[best.video] || {}).title || best.video)}</b><small>${fmt(best.views)} ${t('views_l')} · ${pct(best.averageViewPercentage)}</small></span></a>` : note(t('no_data'))) +
      card(t('wk_new'), newV.length ? newV.map((v) => `<a class="vrow" href="#video/${v.id}"><img src="${esc(v.thumb)}" alt=""><span><b>${esc(v.title)}</b><small>${fmt(v.views)} ${t('views_l')}</small></span></a>`).join('') : note(t('wk_no_new'), 'warn')) + `</div>` +
      card(t('wk_todo'), adviceHtml(adv.slice(0, 3)));
    st.set('weeklySeen', iso(new Date()));
  };

  R.retention = async (m, id) => {
    m.innerHTML = head('retention') + loading();
    const vs = await vids();
    if (!vs.length) { m.querySelector('.loading').outerHTML = note(t('no_data')); return; }
    const v = vs.find((x) => x.id === id) || vs.find((x) => !x.isShort) || vs[0];
    m.querySelector('.loading').outerHTML = `<select class="inp" id="rsel">${vs.slice(0, 60).map((x) => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${esc(x.title)}${x.isShort ? ' (Shorts)' : ''}</option>`).join('')}</select>` + card(esc(v.title), `<div id="rbody">${loading()}</div>`) + card(t('ret_how'), `<ul class="ins">${['ret_tip1', 'ret_tip2', 'ret_tip3', 'ret_tip4'].map((k) => `<li>${t(k)}</li>`).join('')}</ul>`);
    $('#rsel').onchange = (e) => { location.hash = 'retention/' + e.target.value; };
    retentionBlock(v).then((h) => ($('#rbody').innerHTML = h)).catch((e) => ($('#rbody').innerHTML = errBox(e)));
  };

  R.keywords = async (m, kw) => {
    kw = kw ? decodeURIComponent(kw) : '';
    m.innerHTML = head('keywords') + `<form class="toolbar" id="kf"><input id="kq" class="inp" placeholder="${t('kw_ph')}" value="${esc(kw)}"><button class="btn primary">${t('kw_go')}</button></form><div id="ksug"></div><div id="kres"></div>` + card(t('kw_own'), `<div id="kown">${loading()}</div>`);
    const run = async (word) => {
      $('#kq').value = word;
      $('#ksug').innerHTML = loading(); $('#kres').innerHTML = '';
      const sg = await API.suggest(word, I18N.lang);
      $('#ksug').innerHTML = sg.length ? `<div class="chips">${sg.map((s) => `<button class="chip" data-k="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : '';
      $$('#ksug .chip').forEach((b) => (b.onclick = () => run(b.dataset.k)));
      const pos = sg.findIndex((s) => s.toLowerCase() === word.toLowerCase());
      $('#kres').innerHTML = card(t('kw_analysis') + ': ' + esc(word), `<p class="muted small">${t('kw_cost')}</p><button class="btn" id="kdeep">${t('kw_deep')}</button><div id="kdeepr"></div><div class="mini"><div><small>${t('kw_demand')}</small><b>${sg.length >= 8 ? t('high') : sg.length >= 4 ? t('mid') : t('low')}</b></div><div><small>${t('kw_variants')}</small><b>${sg.length}</b></div><div><small>${t('kw_pos')}</small><b>${pos >= 0 ? pos + 1 : '—'}</b></div></div>`);
      $('#kdeep').onclick = async () => {
        $('#kdeepr').innerHTML = loading();
        try {
          const res = await API.search(word);
          const v = res.map((x) => x.views), med = median(v);
          const fresh = res.filter((x) => Date.now() - new Date(x.published) < 365 * DAY).length / Math.max(1, res.length);
          const big = res.filter((x) => x.views > 1e6).length;
          const comp = Math.min(100, Math.round(Math.log10(med + 10) * 15 + big * 4));
          const demand = Math.min(100, Math.round(sg.length * 8 + Math.log10(med + 10) * 6));
          const score = Math.max(0, Math.min(100, Math.round(demand * 0.6 + (100 - comp) * 0.4 + fresh * 10)));
          $('#kdeepr').innerHTML = `<div class="score"><div class="ring" style="--p:${score}"><b>${score}</b></div><div><b>${t(score >= 65 ? 'kw_good' : score >= 45 ? 'kw_ok' : 'kw_bad')}</b><p class="muted small">${t('kw_expl', { med: fmt(med), big, fresh: pct(fresh * 100) })}</p></div></div>` +
            `<div class="vlist">${res.slice(0, 8).map((x) => `<a class="vitem" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${x.id}"><div class="vth"><img src="${esc(x.thumb)}" alt="" loading="lazy"></div><div class="vin"><b>${esc(x.title)}</b><small>${esc(x.channel || '')} · ${ago(x.published)}</small><div class="vst"><span>${fmt(x.views)} ${t('views_l')}</span></div></div></a>`).join('')}</div>`;
        } catch (e) { $('#kdeepr').innerHTML = errBox(e); }
      };
    };
    $('#kf').onsubmit = (e) => { e.preventDefault(); const w = $('#kq').value.trim(); if (w) run(w); };
    if (kw) run(kw);
    const r = periodRange(90, curCh());
    A({ start: r.start, end: r.end, metrics: 'views', dimensions: 'insightTrafficSourceDetail', filters: 'insightTrafficSourceType==YT_SEARCH', sort: '-views', max: 15 })
      .then((rows) => ($('#kown').innerHTML = rows.length ? `<p class="muted small">${t('kw_own_hint')}</p><div class="chips">${rows.map((x) => `<button class="chip" data-k="${esc(x.insightTrafficSourceDetail)}">${esc(x.insightTrafficSourceDetail)} <small>${fmt(x.views)}</small></button>`).join('')}</div>` : note(t('no_data'))))
      .then(() => $$('#kown .chip').forEach((b) => (b.onclick = () => { window.scrollTo(0, 0); run(b.dataset.k); })))
      .catch((e) => ($('#kown').innerHTML = errBox(e)));
  };

  R.abtest = async (m) => {
    m.innerHTML = head('abtest') + loading();
    const [vs, rc] = await Promise.all([vids(), reach()]);
    const withCtr = vs.filter((v) => !v.isShort && rc.byVideo[v.id] && rc.byVideo[v.id].imp > 200).map((v) => Object.assign({}, v, rc.byVideo[v.id]));
    const med = median(withCtr.map((v) => v.ctr));
    const worst = withCtr.filter((v) => v.ctr < med).sort((a, b) => b.imp * (med - b.ctr) - a.imp * (med - a.ctr)).slice(0, 5);
    m.querySelector('.loading').outerHTML =
      card(t('ab_candidates'), worst.length ? `<p class="muted small">${t('ab_cand_hint', { med: pct(med) })}</p>` + worst.map((v) => `<a class="vrow" href="#video/${v.id}"><img src="${esc(v.thumb)}" alt=""><span><b>${esc(v.title)}</b><small>CTR ${pct(v.ctr)} · ${fmt(v.imp)} ${t('impr_l')} · ${t('ab_lost', { n: fmt(Math.round(v.imp * (med - v.ctr) / 100)) })}</small></span></a>`).join('') : note(rc.status === 'ok' ? t('no_data') : t('reach_wait'))) +
      card(t('ab_compare'), `<p class="muted small">${t('ab_upload_hint')}</p><input type="file" id="abf" accept="image/*" multiple class="inp"><input id="abt" class="inp" placeholder="${t('ab_title_ph')}"><div id="abres"></div>`) +
      card(t('ab_how'), `<ol class="steps">${['ab_s1', 'ab_s2', 'ab_s3', 'ab_s4'].map((k) => `<li>${t(k)}</li>`).join('')}</ol>`);
    const run = async () => {
      const files = Array.from($('#abf').files || []).slice(0, 3);
      if (!files.length) return;
      const title = $('#abt').value || t('ab_title_ph');
      const feats = await Promise.all(files.map((f) => YTA_INS.featuresFromBlob(f).catch(() => null)));
      const urls = files.map((f) => URL.createObjectURL(f));
      const score = (f) => !f ? 0 : Math.round(Math.min(f.contrast, 60) * 0.35 + Math.min(f.colorful, 70) * 0.3 + Math.min(f.centerContrast, 60) * 0.3 + (f.brightness > 25 && f.brightness < 75 ? 10 : 0) - Math.max(0, f.clutter - 35) * 0.5);
      const sc = feats.map(score), bi = sc.indexOf(Math.max(...sc));
      const tips = (f) => { const o = []; if (!f) return o; if (f.contrast < 30) o.push(t('ab_t_contrast')); if (f.colorful < 30) o.push(t('ab_t_color')); if (f.clutter > 45) o.push(t('ab_t_clutter')); if (f.brightness < 25) o.push(t('ab_t_dark')); if (f.centerContrast < 25) o.push(t('ab_t_subject')); return o; };
      const grid = (dark, phone) => `<div class="yt ${dark ? 'dk' : ''} ${phone ? 'ph' : ''}">${urls.map((u, i) => `<div class="ytc"><div class="ytt"><img src="${u}" alt=""><em>12:34</em></div><div class="ytm"><i></i><div><b>${esc(title)}</b><small>${esc(curCh().title)} · 12K · 2h</small></div></div><span class="ytl">${String.fromCharCode(65 + i)}</span></div>`).join('')}</div>`;
      $('#abres').innerHTML = `<div class="seg" id="abv"><button class="on" data-v="0">${t('light')}</button><button data-v="1">${t('dark')}</button><button data-v="2">${t('phone')}</button></div><div id="abg">${grid(false, false)}</div>` +
        `<div class="abcards">${feats.map((f, i) => `<div class="abc ${i === bi && files.length > 1 ? 'win' : ''}"><b>${String.fromCharCode(65 + i)} · ${sc[i]}/100${i === bi && files.length > 1 ? ' · ' + t('ab_winner') : ''}</b><small>${f ? `${t('f_contrast')} ${f.contrast} · ${t('f_color')} ${f.colorful} · ${t('f_clutter')} ${f.clutter}` : ''}</small><ul>${tips(f).map((x) => `<li>${x}</li>`).join('') || `<li class="good">${t('ab_t_ok')}</li>`}</ul></div>`).join('')}</div>`;
      $$('#abv button').forEach((b) => (b.onclick = () => { $$('#abv button').forEach((x) => x.classList.toggle('on', x === b)); $('#abg').innerHTML = grid(b.dataset.v === '1', b.dataset.v === '2'); }));
    };
    $('#abf').onchange = run; $('#abt').onchange = run;
  };

  R.niche = async (m) => {
    m.innerHTML = head('niche') + loading();
    const ch = curCh(); const r = periodRange(90, ch);
    const [tot, ct, vs, rc] = await Promise.all([A({ start: r.start, end: r.end, metrics: BASIC }), A({ start: r.start, end: r.end, metrics: 'views,averageViewPercentage', dimensions: 'creatorContentType' }).catch(() => []), vids(), reach()]);
    const T = tot[0] || {};
    const ctr = median(Object.values(rc.byVideo).filter((x) => x.imp > 100).map((x) => x.ctr));
    const L = ct.find((x) => x.creatorContentType === 'VIDEO_ON_DEMAND') || {}, Sh = ct.find((x) => x.creatorContentType === 'SHORTS') || {};
    const per = vs.filter((v) => Date.now() - new Date(v.published) < 90 * DAY).length / 13;
    const spk = T.views ? ((T.subscribersGained - T.subscribersLost) / T.views) * 1000 : 0;
    const eng = T.views ? ((T.likes + T.comments) / T.views) * 100 : 0;
    const rows = [
      ['CTR', ctr || null, 4, 6, 10, pct],
      [t('m_avgpct') + ' ' + t('long'), L.averageViewPercentage || T.averageViewPercentage, 30, 40, 55, pct],
      [t('m_avgpct') + ' Shorts', Sh.averageViewPercentage || null, 60, 75, 90, pct],
      [t('nc_freq'), per, 0.5, 1, 3, fmt1],
      [t('nc_subs'), spk, 2, 4, 8, fmt1],
      [t('eng'), eng, 2, 4, 7, pct],
    ];
    let comp = '';
    if (S.competitors.length) {
      comp = card(t('nc_vs_comp'), `<div id="ncc">${loading()}</div>`);
    }
    m.querySelector('.loading').outerHTML = note(t('nc_note'), 'info') + card(t('nc_title'), `<div class="bench">${rows.map(([l, v, lo, mid, hi, f]) => {
      const cls = v == null ? '' : v >= mid ? 'good' : v >= lo ? 'mid' : 'bad';
      const pos = v == null ? 0 : Math.max(2, Math.min(98, (v / (hi * 1.25)) * 100));
      return `<div class="bm"><div class="bl"><span>${l}</span><b class="${cls}">${v == null ? '—' : f(v)}</b></div><div class="bt bench-t"><i class="z1" style="width:${(lo / (hi * 1.25)) * 100}%"></i><i class="z2" style="width:${((mid - lo) / (hi * 1.25)) * 100}%"></i><i class="z3" style="width:${((hi - mid) / (hi * 1.25)) * 100}%"></i>${v != null ? `<em style="left:${pos}%"></em>` : ''}</div><div class="bs">${t('nc_range', { lo: f(lo), mid: f(mid), hi: f(hi) })}</div></div>`;
    }).join('')}</div>`) + comp;
    if (S.competitors.length) {
      try {
        const mine = { title: ch.title, med: median(vs.slice(0, 20).map((v) => v.views)), per, subs: ch.subs };
        const others = await Promise.all(S.competitors.slice(0, 6).map(async (c) => { const v = await API.publicVideos(c, 20); const pv = v.filter((x) => Date.now() - new Date(x.published) < 90 * DAY).length / 13; return { title: c.title, med: median(v.map((x) => x.views)), per: pv, subs: c.subs }; }));
        const all = [mine].concat(others);
        $('#ncc').innerHTML = `<div class="tbl"><table><thead><tr><th></th><th>${t('nc_med')}</th><th>${t('nc_freq')}</th><th>${t('m_all_subs')}</th></tr></thead><tbody>${all.map((x, i) => `<tr class="${i ? '' : 'me'}"><td>${esc(x.title)}</td><td>${fmt(x.med)}</td><td>${fmt1(x.per)}</td><td>${fmt(x.subs)}</td></tr>`).join('')}</tbody></table></div>`;
      } catch (e) { $('#ncc').innerHTML = errBox(e); }
    }
  };

  R.competitors = async (m) => {
    m.innerHTML = head('competitors') + `<form class="toolbar" id="cf"><input id="cq" class="inp" placeholder="${t('comp_ph')}"><button class="btn primary">${ic('plus')}${t('add')}</button></form><div id="clist"></div>`;
    const draw = async () => {
      const box = $('#clist');
      if (!S.competitors.length) { box.innerHTML = note(t('comp_empty')); return; }
      box.innerHTML = loading();
      const data = await Promise.all(S.competitors.map((c) => API.publicVideos(c, 20).then((v) => ({ c, v })).catch(() => ({ c, v: [] }))));
      const ideas = [];
      box.innerHTML = data.map(({ c, v }) => {
        const med = median(v.map((x) => x.views));
        v.forEach((x) => { if (med && x.views >= med * 2.5) ideas.push(Object.assign({ ch: c.title, x: x.views / med }, x)); });
        return card('', `<div class="chead"><img src="${esc(c.thumb)}" alt=""><div><b>${esc(c.title)}</b><small>${fmt(c.subs)} ${t('subs_short')} · ${t('nc_med')} ${fmt(med)}</small></div><button class="btn icon ghost del" data-id="${c.id}">${ic('trash')}</button></div><div class="hs">${v.slice(0, 8).map((x) => `<a class="hv" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${x.id}"><img src="${esc(x.thumb)}" alt="" loading="lazy"><b>${esc(x.title)}</b><small>${fmt(x.views)} · ${ago(x.published)}${med && x.views >= med * 2.5 ? ` · <span class="good">x${fmt1(x.views / med)}</span>` : ''}</small></a>`).join('')}</div>`);
      }).join('') + card(t('comp_ideas'), ideas.length ? `<p class="muted small">${t('comp_ideas_hint')}</p>` + ideas.sort((a, b) => b.x - a.x).slice(0, 10).map((x) => `<a class="vrow" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${x.id}"><img src="${esc(x.thumb)}" alt=""><span><b>${esc(x.title)}</b><small>${esc(x.ch)} · x${fmt1(x.x)} · ${fmt(x.views)}</small></span></a>`).join('') : note(t('comp_no_ideas')));
      $$('.del', box).forEach((b) => (b.onclick = () => { S.competitors = S.competitors.filter((c) => c.id !== b.dataset.id); save('competitors'); draw(); }));
    };
    $('#cf').onsubmit = async (e) => {
      e.preventDefault(); const v = $('#cq').value.trim(); if (!v) return;
      try { const c = await API.publicChannel(v); if (!S.competitors.find((x) => x.id === c.id)) { S.competitors.push(c); save('competitors'); } $('#cq').value = ''; draw(); }
      catch (err) { toast(t('comp_nf')); }
    };
    draw();
  };

  const STATUSES = ['idea', 'shoot', 'edit', 'ready', 'done'];
  R.planner = async (m) => {
    m.innerHTML = head('planner') + `<form class="card pform" id="pf"><input id="pt" class="inp" placeholder="${t('pl_title_ph')}" required><div class="prow"><input id="pd" class="inp" type="date"><select id="pk" class="inp"><option value="long">${t('long')}</option><option value="short">Shorts</option></select><button class="btn primary">${ic('plus')}${t('add')}</button></div></form><div class="board" id="board"></div>`;
    const draw = () => {
      $('#board').innerHTML = STATUSES.map((s) => { const items = S.planner.filter((p) => p.status === s).sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1); return `<div class="col"><div class="colh">${t('st_' + s)} <span>${items.length}</span></div>${items.map((p) => { const late = p.date && p.date < iso(new Date()) && s !== 'done'; return `<div class="pi" data-id="${p.id}"><b>${esc(p.title)}</b><small class="${late ? 'bad' : ''}">${p.kind === 'short' ? 'Shorts · ' : ''}${p.date || t('pl_nodate')}</small><textarea class="pn" placeholder="${t('pl_notes')}">${esc(p.notes || '')}</textarea><div class="pa">${s !== 'idea' ? `<button class="btn icon ghost" data-mv="-1">${ic('back')}</button>` : ''}<input type="date" class="pdate" value="${p.date || ''}"><button class="btn icon ghost" data-del>${ic('trash')}</button>${s !== 'done' ? `<button class="btn icon ghost fwd" data-mv="1">${ic('back')}</button>` : ''}</div></div>`; }).join('') || `<div class="empty">—</div>`}</div>`; }).join('');
      $$('#board .pi').forEach((el) => {
        const p = S.planner.find((x) => x.id === el.dataset.id);
        $$('[data-mv]', el).forEach((b) => (b.onclick = () => { p.status = STATUSES[STATUSES.indexOf(p.status) + +b.dataset.mv]; save('planner'); draw(); }));
        $('[data-del]', el).onclick = () => { S.planner = S.planner.filter((x) => x !== p); save('planner'); draw(); };
        $('.pn', el).onchange = (e) => { p.notes = e.target.value; save('planner'); };
        $('.pdate', el).onchange = (e) => { p.date = e.target.value; save('planner'); draw(); };
      });
    };
    $('#pf').onsubmit = (e) => { e.preventDefault(); S.planner.push({ id: 'p' + Date.now(), title: $('#pt').value.trim(), date: $('#pd').value, kind: $('#pk').value, status: 'idea', notes: '' }); save('planner'); $('#pt').value = ''; draw(); };
    draw();
  };

  R.alerts = async (m) => {
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    m.innerHTML = head('alerts') + card(t('al_settings'), `${perm !== 'granted' ? `<div class="note warn">${t(perm === 'unsupported' ? 'al_unsup' : 'al_perm')}${perm === 'default' ? ` <button class="btn primary" id="aperm">${t('al_allow')}</button>` : ''}</div>` : ''}
      ${[['growth', 'al_growth'], ['comp', 'al_comp'], ['plan', 'al_plan'], ['weekly', 'al_weekly']].map(([k, l]) => `<label class="sw"><input type="checkbox" data-k="${k}" ${S.alerts[k] ? 'checked' : ''}><span></span>${t(l)}</label>`).join('')}
      <p class="muted small">${t('al_how')}</p><button class="btn" id="acheck">${ic('refresh')}${t('al_check')}</button>`) +
      card(t('al_log'), S.alertLog.length ? `<ul class="ins">${S.alertLog.slice(0, 30).map((a) => `<li><b>${esc(a.title)}</b><br><span class="muted small">${esc(a.body)} · ${new Date(a.t).toLocaleString(I18N.lang)}</span></li>`).join('')}</ul>` : note(t('al_empty')));
    $$('[data-k]', m).forEach((c) => (c.onchange = () => { S.alerts[c.dataset.k] = c.checked; save('alerts'); }));
    const ap = $('#aperm'); if (ap) ap.onclick = async () => { await Notification.requestPermission(); route(); };
    $('#acheck').onclick = async () => { const n = await checkAlerts(true); toast(n ? t('al_found', { n }) : t('al_none')); route(); };
  };

  R.team = async (m) => {
    m.innerHTML = head('team') + card(t('tm_how'), `<ol class="steps">${['tm_s1', 'tm_s2', 'tm_s3', 'tm_s4'].map((k) => `<li>${t(k)}</li>`).join('')}</ol><a class="btn" target="_blank" rel="noopener" href="https://studio.youtube.com/channel/UC/settings/permissions">${ic('ext')}${t('tm_open')}</a>`) +
      card(t('tm_roles'), `<ul class="ins">${['tm_r1', 'tm_r2', 'tm_r3'].map((k) => `<li>${t(k)}</li>`).join('')}</ul>`) +
      card(t('tm_share'), `<p class="muted small">${t('tm_share_hint')}</p><button class="btn" id="tcopy">${t('tm_copy')}</button> <button class="btn" id="tpdf">${ic('print')}${t('pdf')}</button>`);
    $('#tcopy').onclick = async () => { const w = await weeklyData(); const txt = `${curCh().title} — ${w.s}…${w.e}\n${t('m_views')}: ${fmt(w.a.views)}\n${t('m_watch')}: ${fmt((w.a.estimatedMinutesWatched || 0) / 60)}\n${t('m_subs')}: +${fmt((w.a.subscribersGained || 0) - (w.a.subscribersLost || 0))}\n${t('m_avgpct')}: ${pct(w.a.averageViewPercentage)}`; try { await navigator.clipboard.writeText(txt); toast(t('copied')); } catch (e) { prompt('', txt); } };
    $('#tpdf').onclick = () => printReport();
  };

  R.settings = async (m) => {
    const accs = API.isDemo() ? [] : Object.values(st.get('channels', {}));
    const hasClient = !!(window.YTA_CONFIG && YTA_CONFIG.CLIENT_ID);
    m.innerHTML = head('settings') +
      card(t('st_lang'), `<div class="langs">${I18N.LANGS.map(([c, n]) => `<button class="chip ${c === I18N.lang ? 'on' : ''}" data-l="${c}">${n}</button>`).join('')}</div>`) +
      card(t('theme'), `<div class="seg" id="ths"><button data-t="light" class="${document.documentElement.dataset.theme !== 'dark' ? 'on' : ''}">${t('light')}</button><button data-t="dark" class="${document.documentElement.dataset.theme === 'dark' ? 'on' : ''}">${t('dark')}</button></div>`) +
      card(t('channels'), (API.isDemo() ? note(hasClient ? t('demo_on') : t('demo_setup'), 'info') : '') + accs.map((c) => `<div class="vrow"><img src="${esc(c.thumb)}" alt=""><span><b>${esc(c.title)}</b><small>${esc(c.email)}</small></span><button class="btn icon ghost" data-rm="${c.id}">${ic('trash')}</button></div>`).join('') +
        `<div class="row-btns">${hasClient ? `<button class="btn primary" id="sadd">${ic('plus')}${t('add_channel')}</button>` : ''}${hasClient ? `<label class="sw"><input type="checkbox" id="sdemo" ${st.get('forceDemo', false) ? 'checked' : ''}><span></span>${t('demo_mode')}</label>` : ''}</div>`) +
      card(t('sync'), `<p class="muted small">${t('sync_hint')}</p><p class="small">${S.syncAt ? t('sync_last', { d: new Date(S.syncAt).toLocaleString(I18N.lang) }) : t('sync_never')}</p><button class="btn" id="ssync" ${API.isDemo() ? 'disabled' : ''}>${ic('refresh')}${t('sync_now')}</button>`) +
      card(t('install'), `<p class="muted small">${t('install_hint')}</p><button class="btn" id="sinst" ${deferredPrompt ? '' : 'hidden'}>${t('install_btn')}</button>`) +
      card(t('about'), `<p class="muted small">${t('about_txt')}</p><a href="privacy.html" target="_blank">${t('privacy')}</a>${accs.length ? ` · <button class="link" id="sout">${t('signout')}</button>` : ''}`);
    $$('[data-l]', m).forEach((b) => (b.onclick = () => { I18N.set(b.dataset.l); renderNav(); route(); }));
    $$('#ths button').forEach((b) => (b.onclick = () => setTheme(b.dataset.t)));
    $$('[data-rm]', m).forEach((b) => (b.onclick = () => { API.removeChannel(b.dataset.rm); cache.clear(); renderNav(); route(); }));
    const sa = $('#sadd'); if (sa) sa.onclick = addAccount;
    const sd = $('#sdemo'); if (sd) sd.onchange = () => { st.set('forceDemo', sd.checked); cache.clear(); renderNav(); route(); };
    $('#ssync').onclick = () => syncNow(false).then(() => route());
    const si = $('#sinst'); if (si) si.onclick = async () => { if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; si.hidden = true; } };
    const so = $('#sout'); if (so) so.onclick = () => { API.signOutAll(); cache.clear(); renderNav(); route(); };
  };

  // ---------- вітальний екран ----------
  function welcome(m) {
    m.innerHTML = `<div class="welcome"><span class="logo big">${ic('logo')}</span><h1>${t('welcome_t')}</h1><p class="muted">${t('welcome_p')}</p><button class="btn primary big" id="wsign"><svg viewBox="0 0 24 24" class="g"><path fill="#4285F4" stroke="none" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 01-2.2 3.3v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.1z"/><path fill="#34A853" stroke="none" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0012 23z"/><path fill="#FBBC05" stroke="none" d="M5.8 14.1a6.6 6.6 0 010-4.2V7H2.1a11 11 0 000 10z"/><path fill="#EA4335" stroke="none" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 002.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z"/></svg>${t('signin')}</button><button class="link" id="wdemo">${t('try_demo')}</button><div class="langs">${I18N.LANGS.map(([c, n]) => `<button class="chip ${c === I18N.lang ? 'on' : ''}" data-l="${c}">${n}</button>`).join('')}</div></div>`;
    $('#wsign').onclick = addAccount;
    $('#wdemo').onclick = () => { st.set('forceDemo', true); cache.clear(); renderNav(); route(); };
    $$('[data-l]', m).forEach((b) => (b.onclick = () => { I18N.set(b.dataset.l); shell(); route(); }));
  }

  // ---------- друк / PDF ----------
  async function printReport() {
    location.hash = 'weekly';
    await new Promise((r) => setTimeout(r, 50));
    await routeDone;
    setTimeout(() => window.print(), 300);
  }

  // ---------- сповіщення ----------
  async function notify(title, body, tag) {
    S.alertLog.unshift({ title, body, t: Date.now() }); S.alertLog = S.alertLog.slice(0, 60); st.set('alertLog', S.alertLog);
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }); else new Notification(title, { body, tag }); } catch (e) {}
  }
  async function checkAlerts(manual) {
    let n = 0;
    const once = (key) => { if (S.seen[key]) return false; S.seen[key] = Date.now(); st.set('seen', S.seen); return true; };
    try {
      for (const ch of channels()) {
        if (S.alerts.growth) {
          const vs = await q('v:' + ch.id, () => API.videos(ch.id, 60));
          const vph = (v) => v.views / Math.max(1, (Date.now() - new Date(v.published)) / 3600e3);
          const old = vs.filter((v) => Date.now() - new Date(v.published) > 7 * DAY).slice(0, 25);
          const base = median(old.map((v) => v.views / Math.min(30 * 24, Math.max(1, (Date.now() - new Date(v.published)) / 3600e3))));
          vs.filter((v) => Date.now() - new Date(v.published) <= 7 * DAY).forEach((v) => { const x = base ? vph(v) / base : 0; if (x >= 1.5 && once('g' + v.id + Math.floor(x))) { n++; notify(t('al_n_growth', { ch: ch.title }), t('al_n_growth_b', { title: v.title, x: fmt1(x) }), 'g' + v.id); } });
        }
      }
      if (S.alerts.comp) for (const c of S.competitors.slice(0, 8)) {
        const v = await API.publicVideos(c, 15).catch(() => []); const med = median(v.map((x) => x.views));
        v.filter((x) => Date.now() - new Date(x.published) < 14 * DAY && med && x.views >= med * 2.5).forEach((x) => { if (once('c' + x.id)) { n++; notify(t('al_n_comp', { ch: c.title }), t('al_n_comp_b', { title: x.title, x: fmt1(x.views / med) }), 'c' + x.id); } });
      }
      if (S.alerts.plan) { const d = iso(new Date()); S.planner.filter((p) => p.date === d && p.status !== 'done').forEach((p) => { if (once('p' + p.id + d)) { n++; notify(t('al_n_plan'), p.title, 'p' + p.id); } }); }
      if (S.alerts.weekly && new Date().getDay() === 1 && once('w' + iso(new Date()))) { n++; notify(t('al_n_week'), t('al_n_week_b'), 'week'); }
    } catch (e) { if (manual) toast(t('load_err')); }
    return n;
  }

  // ---------- синхронізація ----------
  let syncT;
  function scheduleSync() { clearTimeout(syncT); syncT = setTimeout(() => syncNow(true), 3000); }
  async function syncNow(quiet) {
    if (API.isDemo() || !Object.keys(st.get('channels', {})).length) return;
    try {
      const remote = await API.syncDownload();
      if (remote && remote.upd > S.upd) {
        ['planner', 'competitors', 'alerts', 'niche'].forEach((k) => { if (remote[k]) { S[k] = remote[k]; st.set(k, S[k]); } });
        S.upd = remote.upd; st.set('upd', S.upd);
        if (remote.lang && remote.lang !== I18N.lang) I18N.set(remote.lang);
      } else {
        await API.syncUpload({ upd: S.upd || Date.now(), lang: I18N.lang, planner: S.planner, competitors: S.competitors, alerts: S.alerts, niche: S.niche });
      }
      S.syncAt = Date.now(); st.set('syncAt', S.syncAt);
      if (!quiet) toast(t('synced'));
    } catch (e) { if (!quiet) toast(t('sync_err') + ' (' + e.message + ')'); }
  }

  // ---------- маршрутизація ----------
  let routeDone = Promise.resolve();
  function route() {
    const [sec, arg] = location.hash.slice(1).split('/');
    const m = $('#main');
    renderNav();
    if (!channels().length) { welcome(m); return; }
    const k = sec === 'video' ? 'video' : R[sec] ? sec : 'overview';
    window.scrollTo(0, 0);
    routeDone = Promise.resolve(R[k](m, arg)).catch((e) => { const l = m.querySelector('.loading'); if (l) l.outerHTML = errBox(e); else m.insertAdjacentHTML('beforeend', errBox(e)); });
    return routeDone;
  }

  // ---------- старт ----------
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
  window.addEventListener('hashchange', route);
  I18N.init();
  shell();
  route();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (channels().length) {
    setTimeout(() => { syncNow(true); checkAlerts(false); }, 4000);
    setInterval(() => checkAlerts(false), 30 * 60e3);
  }
  window.__yta = { S, route, checkAlerts };
})();
