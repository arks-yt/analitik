// Доступ до даних: вхід Google, YouTube Data API, Analytics API, Reporting API, Google Drive (синхронізація).
// Якщо програма в демо-режимі, ті самі функції повертають згенеровані дані (demo.js).
var API = (function () {
  'use strict';
  const SCOPES = [
    'openid', 'email',
    'https://www.googleapis.com/auth/youtube.readonly',
    'https://www.googleapis.com/auth/yt-analytics.readonly',
    'https://www.googleapis.com/auth/yt-analytics-monetary.readonly',
    'https://www.googleapis.com/auth/drive.appdata',
  ].join(' ');

  let tokenClient = null, pending = null;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('yta.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('yta.' + k, JSON.stringify(v)); } catch (e) {} },
  };
  // accounts: { email: {token, exp} }, channels: { id: {..., email} }
  const isDemo = () => !(window.YTA_CONFIG && YTA_CONFIG.CLIENT_ID) || store.get('forceDemo', false);

  function loadGis() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => res(); s.onerror = () => rej(new Error('gis'));
      document.head.appendChild(s);
    });
  }

  async function requestToken(hint, prompt) {
    await loadGis();
    if (!tokenClient) {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: YTA_CONFIG.CLIENT_ID, scope: SCOPES,
        callback: (r) => { const p = pending; pending = null; if (!p) return; r.error ? p.rej(new Error(r.error)) : p.res(r); },
        error_callback: (e) => { const p = pending; pending = null; if (p) p.rej(new Error(e.type || 'popup')); },
      });
    }
    return new Promise((res, rej) => {
      pending = { res, rej };
      tokenClient.requestAccessToken({ prompt: prompt == null ? 'select_account consent' : prompt, login_hint: hint || undefined });
    });
  }

  // Додати акаунт: відкриває вікно Google, повертає канал(и) цього входу
  async function signIn() {
    const r = await requestToken(null, 'select_account consent');
    const token = r.access_token, exp = Date.now() + (r.expires_in - 60) * 1000;
    const info = await raw('https://www.googleapis.com/oauth2/v3/userinfo', token).catch(() => ({}));
    const email = info.email || ('acc' + Date.now());
    const accounts = store.get('accounts', {});
    accounts[email] = { token, exp };
    store.set('accounts', accounts);
    const d = await raw('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true', token);
    const channels = store.get('channels', {});
    const added = [];
    (d.items || []).forEach((it) => { channels[it.id] = chanFrom(it, email); added.push(it.id); });
    store.set('channels', channels);
    return added;
  }

  function chanFrom(it, email) {
    return {
      id: it.id, email, title: it.snippet.title, thumb: (it.snippet.thumbnails.default || {}).url || '',
      published: it.snippet.publishedAt, country: it.snippet.country || '',
      subs: +it.statistics.subscriberCount || 0, views: +it.statistics.viewCount || 0, videoCount: +it.statistics.videoCount || 0,
      uploads: it.contentDetails.relatedPlaylists.uploads, updated: Date.now(),
    };
  }

  async function tokenFor(chId) {
    const ch = store.get('channels', {})[chId];
    if (!ch) throw new Error('nochannel');
    const accounts = store.get('accounts', {});
    const a = accounts[ch.email];
    if (a && a.exp > Date.now()) return a.token;
    const r = await requestToken(ch.email.includes('@') ? ch.email : null, '');
    accounts[ch.email] = { token: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 };
    store.set('accounts', accounts);
    return r.access_token;
  }

  async function raw(url, token, opts) {
    opts = opts || {};
    const res = await fetch(url, Object.assign({}, opts, { headers: Object.assign({ Authorization: 'Bearer ' + token }, opts.headers || {}) }));
    if (!res.ok) {
      let msg = res.status + '';
      try { const j = await res.json(); msg = (j.error && (j.error.message || j.error.status)) || msg; } catch (e) {}
      const err = new Error(msg); err.status = res.status; throw err;
    }
    const ct = res.headers.get('content-type') || '';
    return ct.includes('json') ? res.json() : res.text();
  }
  const get = async (chId, url, opts) => raw(url, await tokenFor(chId), opts);

  // ---------- Дані каналу ----------
  async function refreshChannel(chId) {
    if (isDemo()) return DEMO.channel(chId);
    const d = await get(chId, 'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true');
    const it = (d.items || []).find((x) => x.id === chId) || (d.items || [])[0];
    if (!it) throw new Error('nochannel');
    const channels = store.get('channels', {});
    channels[chId] = chanFrom(it, channels[chId].email);
    store.set('channels', channels);
    return channels[chId];
  }

  function parseDur(s) {
    const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s || '') || [];
    return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
  }
  function vidFrom(it) {
    const dur = parseDur(it.contentDetails && it.contentDetails.duration);
    const th = it.snippet.thumbnails || {};
    return {
      id: it.id, title: it.snippet.title, desc: it.snippet.description || '', tags: it.snippet.tags || [],
      thumb: (th.medium || th.high || th.default || {}).url || '', published: it.snippet.publishedAt, dur,
      isShort: dur > 0 && dur <= 180, views: +(it.statistics || {}).viewCount || 0, likes: +(it.statistics || {}).likeCount || 0,
      comments: +(it.statistics || {}).commentCount || 0, privacy: (it.status || {}).privacyStatus || 'public',
    };
  }
  // Останні відео каналу (до max)
  async function videos(chId, max) {
    if (isDemo()) return DEMO.videos(chId);
    max = max || 100;
    const ch = store.get('channels', {})[chId];
    let ids = [], page = '';
    while (ids.length < max) {
      const d = await get(chId, 'https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=' + ch.uploads + (page ? '&pageToken=' + page : ''));
      ids = ids.concat((d.items || []).map((x) => x.contentDetails.videoId));
      page = d.nextPageToken; if (!page) break;
    }
    ids = ids.slice(0, max);
    let out = [];
    for (let i = 0; i < ids.length; i += 50) {
      const d = await get(chId, 'https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails,status&id=' + ids.slice(i, i + 50).join(','));
      out = out.concat((d.items || []).map(vidFrom));
    }
    return out;
  }

  // ---------- YouTube Analytics ----------
  // p: {start, end, metrics, dimensions, filters, sort, max}
  async function analytics(chId, p) {
    if (isDemo()) return DEMO.analytics(chId, p);
    const q = new URLSearchParams({ ids: 'channel==MINE', startDate: p.start, endDate: p.end, metrics: p.metrics });
    if (p.dimensions) q.set('dimensions', p.dimensions);
    if (p.filters) q.set('filters', p.filters);
    if (p.sort) q.set('sort', p.sort);
    if (p.max) q.set('maxResults', p.max);
    const d = await get(chId, 'https://youtubeanalytics.googleapis.com/v2/reports?' + q);
    const cols = (d.columnHeaders || []).map((c) => c.name);
    return (d.rows || []).map((r) => { const o = {}; cols.forEach((c, i) => { o[c] = r[i]; }); return o; });
  }

  // ---------- Покази та CTR (Reporting API, звіт channel_reach_basic_a1) ----------
  const REP = 'https://youtubereporting.googleapis.com/v1/';
  async function reach(chId) {
    if (isDemo()) return DEMO.reach(chId);
    const key = 'reach.' + chId;
    const cache = store.get(key, null);
    if (cache && Date.now() - cache.t < 6 * 3600e3) return cache;
    const jobs = await get(chId, REP + 'jobs');
    let job = (jobs.jobs || []).find((j) => j.reportTypeId === 'channel_reach_basic_a1');
    if (!job) {
      job = await get(chId, REP + 'jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportTypeId: 'channel_reach_basic_a1', name: 'yta-reach' }) });
      const r = { t: Date.now(), status: 'created', byVideo: {}, byDay: {} };
      store.set(key, r); return r;
    }
    const reps = await get(chId, REP + 'jobs/' + job.id + '/reports?pageSize=60');
    const list = (reps.reports || []).sort((a, b) => (a.startTime < b.startTime ? 1 : -1)).slice(0, 30);
    if (!list.length) { const r = { t: Date.now(), status: 'pending', byVideo: {}, byDay: {} }; store.set(key, r); return r; }
    const byVideo = {}, byDay = {};
    for (const rep of list) {
      const csv = await get(chId, rep.downloadUrl);
      const lines = String(csv).trim().split('\n');
      const h = lines.shift().split(',');
      const iv = h.indexOf('video_id'), ii = h.indexOf('video_thumbnail_impressions'), ic = h.indexOf('video_thumbnail_impressions_ctr'), id = h.indexOf('date');
      lines.forEach((ln) => {
        const c = ln.split(','); const imp = +c[ii] || 0, ctr = +c[ic] || 0, v = c[iv], day = c[id];
        const o = byVideo[v] || (byVideo[v] = { imp: 0, clicks: 0 });
        o.imp += imp; o.clicks += imp * ctr;
        const dd = byDay[day] || (byDay[day] = { imp: 0, clicks: 0 });
        dd.imp += imp; dd.clicks += imp * ctr;
      });
    }
    Object.values(byVideo).concat(Object.values(byDay)).forEach((o) => { o.ctr = o.imp ? (o.clicks / o.imp) * 100 : 0; });
    const r = { t: Date.now(), status: 'ok', byVideo, byDay };
    store.set(key, r);
    return r;
  }

  // ---------- Публічні дані (конкуренти, пошук) ----------
  async function anyToken() {
    const chs = Object.keys(store.get('channels', {}));
    if (!chs.length) throw new Error('nosignin');
    return { chId: chs[0] };
  }
  async function publicChannel(input) {
    if (isDemo()) return DEMO.publicChannel(input);
    const { chId } = await anyToken();
    input = input.trim();
    let q = '';
    const m = /(UC[\w-]{22})/.exec(input);
    if (m) q = 'id=' + m[1];
    else { const h = /@([\w.\-]+)/.exec(input); q = 'forHandle=' + encodeURIComponent(h ? '@' + h[1] : '@' + input.replace(/^@/, '')); }
    const d = await get(chId, 'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&' + q);
    const it = (d.items || [])[0];
    if (!it) throw new Error('notfound');
    return chanFrom(it, '');
  }
  async function publicVideos(ch, max) {
    if (isDemo()) return DEMO.publicVideos(ch);
    const { chId } = await anyToken();
    const d = await get(chId, 'https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=' + (max || 20) + '&playlistId=' + ch.uploads);
    const ids = (d.items || []).map((x) => x.contentDetails.videoId);
    if (!ids.length) return [];
    const v = await get(chId, 'https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=' + ids.join(','));
    return (v.items || []).map(vidFrom);
  }
  // Пошук (коштує 100 одиниць квоти з 10 000 на добу — лише за натисканням)
  async function search(q) {
    if (isDemo()) return DEMO.search(q);
    const { chId } = await anyToken();
    const d = await get(chId, 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=15&q=' + encodeURIComponent(q));
    const ids = (d.items || []).map((x) => x.id.videoId).filter(Boolean);
    if (!ids.length) return [];
    const v = await get(chId, 'https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=' + ids.join(','));
    return (v.items || []).map((it) => Object.assign(vidFrom(it), { channel: it.snippet.channelTitle }));
  }
  // Підказки пошуку YouTube (JSONP, без входу)
  let sugN = 0;
  function suggest(q, lang) {
    return new Promise((res) => {
      const cb = '__ytaSug' + (++sugN);
      const s = document.createElement('script');
      const done = (v) => { delete window[cb]; s.remove(); res(v); };
      const timer = setTimeout(() => done(isDemo() ? DEMO.suggest(q) : []), 4000);
      window[cb] = (d) => { clearTimeout(timer); done(((d && d[1]) || []).map((x) => (Array.isArray(x) ? x[0] : x))); };
      s.src = 'https://suggestqueries-clients6.youtube.com/complete/search?client=youtube&ds=yt&hl=' + (lang || 'uk') + '&q=' + encodeURIComponent(q) + '&callback=' + cb;
      s.onerror = () => { clearTimeout(timer); done(isDemo() ? DEMO.suggest(q) : []); };
      document.head.appendChild(s);
    });
  }

  // ---------- Синхронізація через Google Drive (прихована папка програми) ----------
  async function syncDownload() {
    if (isDemo()) return null;
    const { chId } = await anyToken();
    const l = await get(chId, "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'yta-sync.json'&fields=files(id,modifiedTime)");
    const f = (l.files || [])[0];
    if (!f) return null;
    const data = await get(chId, 'https://www.googleapis.com/drive/v3/files/' + f.id + '?alt=media');
    return typeof data === 'string' ? JSON.parse(data) : data;
  }
  async function syncUpload(obj) {
    if (isDemo()) return false;
    const { chId } = await anyToken();
    const l = await get(chId, "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'yta-sync.json'&fields=files(id)");
    const f = (l.files || [])[0];
    const body = JSON.stringify(obj);
    if (f) {
      await get(chId, 'https://www.googleapis.com/upload/drive/v3/files/' + f.id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    } else {
      const meta = { name: 'yta-sync.json', parents: ['appDataFolder'] };
      const fd = new FormData();
      fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
      fd.append('file', new Blob([body], { type: 'application/json' }));
      await get(chId, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', body: fd });
    }
    return true;
  }

  function signOutAll() { store.set('accounts', {}); store.set('channels', {}); }
  function removeChannel(id) { const c = store.get('channels', {}); delete c[id]; store.set('channels', c); }

  return { store, isDemo, signIn, refreshChannel, videos, analytics, reach, publicChannel, publicVideos, search, suggest, syncDownload, syncUpload, signOutAll, removeChannel, parseDur };
})();
