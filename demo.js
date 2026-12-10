// Демо-дані: щоб програму можна було подивитися й перевірити без входу в Google.
var DEMO = (function () {
  'use strict';
  function rng(seed) { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const DAY = 864e5;
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

  const CH = {
    'UCdemoArkss0000000000001': { title: 'Arkss', subs: 4820, base: 900, color: ['#ff6a3d', '#7a1fff'], topic: 'Roblox Rust', words: ['Raid', 'Base', 'Rust', 'Solo', 'Clan', 'Loot', 'Survival', 'Bunker', 'Night', 'Wipe'] },
    'UCdemoBlockWar0000000002': { title: 'Block Warfront', subs: 1310, base: 340, color: ['#1fb5ff', '#173b8f'], topic: 'Roblox war', words: ['Tank', 'Voxel', 'Frontline', 'Sniper', 'Squad', 'Bomb', 'Fort', 'Army', 'Attack', 'Defense'] },
  };
  function thumbSvg(text, c1, c2, seed) {
    const r = rng(seed);
    const x = Math.round(r() * 160 + 60), y = Math.round(r() * 60 + 40);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/><circle cx="${x}" cy="${y + 40}" r="${30 + Math.round(r() * 30)}" fill="rgba(255,255,255,.25)"/><text x="16" y="160" font-family="Arial" font-weight="900" font-size="30" fill="#fff" stroke="#000" stroke-width="1.5">${text}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  const VCACHE = {};
  function videos(chId) {
    if (VCACHE[chId]) return VCACHE[chId];
    const c = CH[chId] || CH[Object.keys(CH)[0]];
    const r = rng(chId);
    const out = [];
    for (let i = 0; i < 36; i++) {
      const ageDays = i * 4 + Math.floor(r() * 3) + 1;
      const isShort = r() < 0.35;
      const dur = isShort ? 20 + Math.floor(r() * 40) : 300 + Math.floor(r() * 900);
      const w1 = c.words[Math.floor(r() * c.words.length)], w2 = c.words[Math.floor(r() * c.words.length)];
      const hit = r() < 0.12 ? 4 + r() * 4 : 0.4 + r() * 1.4;
      const views = Math.round(c.base * (isShort ? 1.6 : 1) * hit * Math.min(ageDays, 30) * (0.6 + r() * 0.6));
      const title = (r() < 0.5 ? 'I ' : '') + w1 + ' ' + w2 + (r() < 0.4 ? ' in ' + c.topic : '') + (r() < 0.3 ? '!' : '') + (isShort ? ' #shorts' : '');
      out.push({
        id: chId.slice(-4) + 'v' + String(i).padStart(3, '0'), title, desc: r() < 0.3 ? '' : 'Video about ' + c.topic + '. Subscribe!', tags: r() < 0.4 ? [] : [w1, w2, c.topic],
        thumb: thumbSvg(w1.toUpperCase(), c.color[i % 2], c.color[(i + 1) % 2], chId + i), published: new Date(Date.now() - ageDays * DAY - r() * 8 * 3600e3).toISOString(),
        dur, isShort, views, likes: Math.round(views * (0.025 + r() * 0.03)), comments: Math.round(views * (0.002 + r() * 0.004)), privacy: 'public',
        _ret: 0.25 + r() * 0.35, _ctr: 2 + r() * 8 * (hit > 2 ? 1.3 : 1),
      });
    }
    VCACHE[chId] = out;
    return out;
  }
  function channel(chId) {
    const c = CH[chId];
    const vs = videos(chId);
    return { id: chId, email: 'demo@example.com', title: c.title, thumb: thumbSvg(c.title[0], c.color[0], c.color[1], chId), published: new Date(Date.now() - 700 * DAY).toISOString(), country: 'UA', subs: c.subs, views: vs.reduce((a, v) => a + v.views, 0) * 3, videoCount: 120, uploads: 'UU' + chId.slice(2), updated: Date.now(), demo: true };
  }
  function dailyViews(chId, d) {
    const c = CH[chId] || CH[Object.keys(CH)[0]];
    const daysAgo = Math.round((today() - d) / DAY);
    const r = rng(chId + daysAgo);
    const trend = 1 + Math.max(0, 365 - daysAgo) / 365 * 0.8;
    const wk = [1.15, 0.9, 0.92, 0.95, 1, 1.1, 1.2][d.getDay()];
    let v = c.base * trend * wk * (0.8 + r() * 0.4);
    if (r() < 0.05) v *= 2.5;
    return Math.round(v);
  }
  const COUNTRIES = [['UA', .34], ['US', .14], ['PL', .08], ['DE', .07], ['RU', .06], ['GB', .04], ['CA', .03], ['KZ', .03], ['BR', .03], ['ES', .02], ['FR', .02], ['IN', .02], ['CZ', .02], ['PT', .01], ['TR', .01]];
  const DEVICES = [['MOBILE', .66], ['DESKTOP', .2], ['TV', .09], ['TABLET', .05]];
  const TRAFFIC = [['SUBSCRIBER', .28], ['RELATED_VIDEO', .24], ['YT_SEARCH', .18], ['SHORTS', .15], ['YT_CHANNEL', .06], ['NOTIFICATION', .04], ['EXT_URL', .03], ['PLAYLIST', .02]];
  const AGES = [['age13-17', .22], ['age18-24', .34], ['age25-34', .24], ['age35-44', .12], ['age45-54', .05], ['age55-64', .02], ['age65-', .01]];

  function metricsFor(v, metrics, r) {
    const o = {};
    metrics.split(',').forEach((m) => {
      const j = 0.85 + r() * 0.3;
      switch (m) {
        case 'views': o[m] = Math.round(v); break;
        case 'estimatedMinutesWatched': o[m] = Math.round(v * 2.9 * j); break;
        case 'averageViewDuration': o[m] = Math.round(175 * j); break;
        case 'averageViewPercentage': o[m] = +(41 * j).toFixed(1); break;
        case 'subscribersGained': o[m] = Math.round(v * 0.0065 * j); break;
        case 'subscribersLost': o[m] = Math.round(v * 0.0016 * j); break;
        case 'likes': o[m] = Math.round(v * 0.036 * j); break;
        case 'comments': o[m] = Math.round(v * 0.004 * j); break;
        case 'shares': o[m] = Math.round(v * 0.002 * j); break;
        case 'estimatedRevenue': o[m] = +(v / 1000 * 1.05 * j).toFixed(2); break;
        default: o[m] = 0;
      }
    });
    return o;
  }
  function range(p) { const s = new Date(p.start + 'T00:00:00'), e = new Date(p.end + 'T00:00:00'); const out = []; for (let d = new Date(s); d <= e; d = new Date(d.getTime() + DAY)) out.push(d); return out; }

  function analytics(chId, p) {
    const days = range(p);
    const r = rng(chId + p.start + p.end + (p.dimensions || '') + (p.filters || ''));
    let total = days.reduce((a, d) => a + dailyViews(chId, d), 0);
    const vf = /video==([\w-]+)/.exec(p.filters || '');
    const vs = videos(chId);
    if (vf) { const v = vs.find((x) => x.id === vf[1]); total = v ? v.views * 0.6 : 0; }
    const ctf = /creatorContentType==(\w+)/.exec(p.filters || '');
    if (ctf) total *= ctf[1] === 'SHORTS' ? 0.38 : 0.62;
    const dims = p.dimensions || '';
    const share = (list) => list.map(([k, s]) => [k, s * (0.85 + r() * 0.3)]);
    let rows = [];
    if (dims === 'day') rows = days.map((d) => Object.assign({ day: iso(d) }, metricsFor(dailyViews(chId, d) * (vf ? 0.01 : 1), p.metrics, r)));
    else if (dims === 'country') rows = share(COUNTRIES).map(([k, s]) => Object.assign({ country: k }, metricsFor(total * s, p.metrics, r)));
    else if (dims === 'deviceType') rows = share(DEVICES).map(([k, s]) => Object.assign({ deviceType: k }, metricsFor(total * s, p.metrics, r)));
    else if (dims === 'insightTrafficSourceType') rows = share(TRAFFIC).map(([k, s]) => Object.assign({ insightTrafficSourceType: k }, metricsFor(total * s, p.metrics, r)));
    else if (dims === 'creatorContentType') rows = [['VIDEO_ON_DEMAND', .62], ['SHORTS', .38]].map(([k, s]) => Object.assign({ creatorContentType: k }, metricsFor(total * s, p.metrics, r), { averageViewPercentage: k === 'SHORTS' ? +(78 + r() * 20).toFixed(1) : +(38 + r() * 8).toFixed(1) }));
    else if (dims === 'insightTrafficSourceDetail') {
      const c = CH[chId] || CH[Object.keys(CH)[0]];
      rows = c.words.map((w, i) => ({ insightTrafficSourceDetail: ('roblox ' + w + (i % 3 ? ' ' + c.topic : '')).toLowerCase(), views: Math.round(total * 0.18 / (i + 1.5)) }));
    } else if (dims === 'ageGroup,gender') {
      rows = [];
      AGES.forEach(([a, s]) => { rows.push({ ageGroup: a, gender: 'male', viewerPercentage: +(s * 78).toFixed(1) }); rows.push({ ageGroup: a, gender: 'female', viewerPercentage: +(s * 22).toFixed(1) }); });
    } else if (dims === 'video') {
      const n = Math.max(1, days.length);
      rows = vs.filter((v) => (Date.now() - new Date(v.published)) / DAY < n + 30).map((v) => Object.assign({ video: v.id }, metricsFor(v.views * Math.min(1, n / 30), p.metrics, r), { averageViewPercentage: +((v.isShort ? 70 : 32) + v._ret * 40).toFixed(1) }))
        .sort((a, b) => b.views - a.views).slice(0, +p.max || 25);
    } else if (dims === 'elapsedVideoTimeRatio') {
      const v = vs.find((x) => x.id === (vf && vf[1])) || vs[0];
      const rr = rng(v.id);
      let a = v.isShort ? 1.0 : 0.92;
      const drop1 = 3 + Math.floor(rr() * 6), drop2 = 30 + Math.floor(rr() * 40);
      for (let i = 1; i <= 100; i++) {
        let step = v.isShort ? 0.0035 : (i < 10 ? 0.02 : 0.0045);
        if (i === drop1) step += 0.09;
        if (i === drop2) step += 0.06;
        if (i > 92) step += 0.012;
        a = Math.max(0.03, a - step * (0.7 + rr() * 0.6) * (1.2 - v._ret));
        if (i === 55 && rr() < 0.5) a += 0.04;
        rows.push({ elapsedVideoTimeRatio: i / 100, audienceWatchRatio: +a.toFixed(4), relativeRetentionPerformance: +(0.35 + v._ret).toFixed(3) });
      }
    } else rows = [metricsFor(total, p.metrics, r)];
    return Promise.resolve(rows);
  }
  function reach(chId) {
    const byVideo = {}, byDay = {};
    videos(chId).forEach((v) => { const imp = Math.round(v.views / (v._ctr / 100) * 0.55); byVideo[v.id] = { imp, ctr: +v._ctr.toFixed(1) }; });
    for (let i = 3; i < 33; i++) { const d = iso(new Date(today() - i * DAY)); const imp = Math.round(dailyViews(chId, new Date(today() - i * DAY)) * 12); byDay[d] = { imp, ctr: 4 + Math.sin(i) * 1.2 }; }
    return Promise.resolve({ t: Date.now(), status: 'ok', byVideo, byDay });
  }
  function publicChannel(input) {
    const name = String(input).replace(/^.*@/, '').replace(/[^\w ]/g, '') || 'Competitor';
    const id = 'UCdemoComp' + (name + '00000000000000').slice(0, 14);
    const r = rng(id);
    CH[id] = { title: name, subs: Math.round(5000 + r() * 90000), base: Math.round(800 + r() * 6000), color: ['#2fbf71', '#0b3d2e'], topic: 'Roblox', words: ['Raid', 'Base', 'Secret', 'Trap', 'Noob', 'Pro', 'Rich', 'Hack', 'Win', 'Fail'] };
    const c = channel(id); c.email = ''; return Promise.resolve(c);
  }
  function publicVideos(ch) { return Promise.resolve(videos(ch.id).slice(0, 20)); }
  function search(q) {
    const r = rng(q);
    return Promise.resolve(Array.from({ length: 15 }, (_, i) => ({ id: 'srch' + i, title: q + ' ' + ['guide', 'tips', 'best', 'raid', 'update'][i % 5], channel: 'Channel ' + (i + 1), views: Math.round(r() * r() * 900000), published: new Date(Date.now() - r() * 500 * DAY).toISOString(), dur: 200 + Math.round(r() * 900), thumb: thumbSvg(q.slice(0, 8).toUpperCase(), '#444', '#999', q + i) })));
  }
  function suggest(q) { return ['', ' raid', ' base', ' tips', ' update', ' solo', ' best', ' 2026', ' for beginners', ' secret'].map((s) => (q + s).trim()); }
  return { channels: () => Object.keys(CH).filter((k) => !k.startsWith('UCdemoComp')).map(channel), channel: (id) => Promise.resolve(channel(id)), videos: (id) => Promise.resolve(videos(id)), analytics, reach, publicChannel, publicVideos, search, suggest };
})();
