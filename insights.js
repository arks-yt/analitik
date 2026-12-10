// Аналіз прев'ю (картинки), назв і утримання + порівняння сильних і слабких роликів
var YTA_INS = (function () {
  'use strict';

  // ---------- прев'ю: ознаки картинки ----------
  async function thumbFeatures(id) {
    const res = await fetch('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg');
    if (!res.ok) throw new Error('немає прев\'ю');
    return featuresFromBlob(await res.blob());
  }
  async function featuresFromBlob(blob) {
    const bmp = await createImageBitmap(blob);
    const W = 160, H = 90;
    const cv = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data;
    const n = W * H;
    const L = new Float32Array(n);
    let sumL = 0, sumS = 0, warm = 0, cool = 0, rgSum = 0, ybSum = 0, rgSq = 0, ybSq = 0, red = 0, yellow = 0, dark = 0, bright = 0;
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const r = d[p] / 255, g = d[p + 1] / 255, b = d[p + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      L[i] = l; sumL += l;
      const s = mx === 0 ? 0 : (mx - mn) / mx;
      sumS += s;
      if (l < 0.15) dark++; if (l > 0.85) bright++;
      // відтінок
      let h = 0;
      if (mx !== mn) {
        if (mx === r) h = ((g - b) / (mx - mn)) % 6; else if (mx === g) h = (b - r) / (mx - mn) + 2; else h = (r - g) / (mx - mn) + 4;
        h *= 60; if (h < 0) h += 360;
      }
      if (s > 0.35 && mx > 0.3) {
        if (h < 60 || h > 330) warm++; else if (h > 170 && h < 260) cool++;
        if (h < 15 || h > 345) red++;
        if (h > 40 && h < 70) yellow++;
      }
      // барвистість (Hasler–Süsstrunk)
      const rg = r - g, yb = 0.5 * (r + g) - b;
      rgSum += rg; ybSum += yb; rgSq += rg * rg; ybSq += yb * yb;
    }
    const meanL = sumL / n;
    let varL = 0;
    for (let i = 0; i < n; i++) varL += (L[i] - meanL) ** 2;
    const contrast = Math.sqrt(varL / n);
    const rgM = rgSum / n, ybM = ybSum / n;
    const colorful = Math.sqrt(Math.max(rgSq / n - rgM * rgM, 0) + Math.max(ybSq / n - ybM * ybM, 0)) + 0.3 * Math.sqrt(rgM * rgM + ybM * ybM);
    // «перевантаженість»: частка різких переходів
    let edges = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const gx = L[i + 1] - L[i - 1], gy = L[i + W] - L[i - W];
      if (Math.abs(gx) + Math.abs(gy) > 0.25) edges++;
    }
    // контраст центру (головний об'єкт)
    let cs = 0, cn = 0, cm = 0;
    for (let y = 22; y < 68; y++) for (let x = 40; x < 120; x++) { cm += L[y * W + x]; cn++; }
    cm /= cn;
    for (let y = 22; y < 68; y++) for (let x = 40; x < 120; x++) cs += (L[y * W + x] - cm) ** 2;
    return {
      brightness: Math.round(meanL * 100),
      contrast: Math.round(contrast * 100 * 2),            // 0–100
      saturation: Math.round((sumS / n) * 100),
      colorful: Math.round(Math.min(colorful * 100 / 1.2, 100)),
      clutter: Math.round((edges / ((W - 2) * (H - 2))) * 100 * 2.5),
      warm: Math.round((warm / n) * 100),
      cool: Math.round((cool / n) * 100),
      red: Math.round((red / n) * 100),
      yellow: Math.round((yellow / n) * 100),
      dark: Math.round((dark / n) * 100),
      centerContrast: Math.round(Math.sqrt(cs / cn) * 100 * 2),
    };
  }

  const THUMB_LABELS = {
    brightness: { name: 'яскравість', more: 'яскравіші', less: 'темніші', tipMore: 'Роби прев\'ю світлішими: підніми експозицію, уникай темного фону.', tipLess: 'Не перепалюй світло — трохи темніший фон робить головний об\'єкт помітнішим.' },
    contrast: { name: 'контраст', more: 'контрастніші', less: 'м\'якші', tipMore: 'Додай контрасту: темний фон + світлий персонаж/текст, обведення по краю.', tipLess: 'Менше різких перепадів — спокійніший фон.' },
    saturation: { name: 'насиченість кольорів', more: 'насиченіші за кольором', less: 'спокійніші за кольором', tipMore: 'Підніми насиченість (Saturation/Vibrance +20–30%) — на телефоні прев\'ю дрібні, кольори мають «кричати».', tipLess: 'Менше «кислотних» кольорів — спокійна палітра в твоїй ніші працює краще.' },
    colorful: { name: 'барвистість', more: 'барвистіші', less: 'однотонніші', tipMore: 'Використовуй 2–3 контрастні кольори (жовтий+синій, червоний+чорний).', tipLess: 'Тримай 1–2 основні кольори — однотонні прев\'ю в тебе спрацьовують краще.' },
    clutter: { name: 'кількість дрібних деталей', more: 'детальніші', less: 'простіші, з меншою кількістю дрібниць', tipMore: 'Можна показувати більше дії та деталей сцени.', tipLess: 'Спрощуй: один головний об\'єкт, великий план, мінімум дрібних елементів і тексту.' },
    warm: { name: 'теплі кольори (червоний, жовтий, помаранчевий)', more: 'тепліші за кольором', less: 'холодніші за кольором', tipMore: 'Додавай червоний/жовтий/помаранчевий — ці кольори найсильніше притягують погляд.', tipLess: 'Холодні кольори (синій, бірюзовий) у твоїй ніші працюють краще.' },
    centerContrast: { name: 'виділеність головного об\'єкта в центрі', more: 'з яскраво виділеним головним об\'єктом', less: 'з рівномірнішою картинкою', tipMore: 'Став головного персонажа/об\'єкт великим у центрі й відділи від фону (світіння, обведення, розмитий фон).', tipLess: 'Можна не концентрувати все в центрі.' },
  };

  // ---------- назви ----------
  const EMO = /(неймовірн|шок|жах|найкращ|найгірш|секрет|правда|ніхто|ніколи|топ|епічн|божевільн|безкоштовн|легко|швидко|вперше|нарешті|insane|crazy|best|worst|secret|never|epic|free|easy|first|impossible|craziest|ultimate|самый|лучш|секрет|никто|бесплатн)/i;
  function titleFeatures(t) {
    t = t || '';
    const words = t.split(/\s+/).filter(Boolean);
    const caps = words.filter((w) => w.length >= 3 && /\p{Lu}/u.test(w) && w === w.toUpperCase()).length;
    return {
      length: t.length,
      words: words.length,
      number: /\d/.test(t) ? 1 : 0,
      question: /\?/.test(t) ? 1 : 0,
      exclaim: /!/.test(t) ? 1 : 0,
      caps: caps > 0 ? 1 : 0,
      brackets: /[\(\[\|]/.test(t) ? 1 : 0,
      emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t) ? 1 : 0,
      emotion: EMO.test(t) ? 1 : 0,
      howto: /^(як|how|как|чому|why|почему|що|what|что)(?![\p{L}])/iu.test(t) ? 1 : 0,
      you: /(^|[^\p{L}])(ти|тебе|твій|твоя|твою|you|your|ты|тебя|твой)(?![\p{L}])/iu.test(t) ? 1 : 0,
      latin: /[a-z]/i.test(t) && !/[а-яіїєґ]/i.test(t) ? 1 : 0,
      hashtag: /#/.test(t) ? 1 : 0,
    };
  }
  const TITLE_LABELS = {
    length: { name: 'довжина', more: 'довші', less: 'коротші', num: true, tipMore: 'Можна писати трохи довші назви з деталями (до 60–70 символів).', tipLess: 'Скорочуй назви до 40–55 символів — на телефоні видно лише початок.' },
    number: { name: 'цифри', has: 'з цифрою', tip: 'Додавай цифри: «5 способів», «за 24 години», «1000 ресурсів».' },
    question: { name: 'питання', has: 'з питанням', tip: 'Формулюй назву як питання, на яке хочеться дізнатися відповідь.' },
    exclaim: { name: 'знак оклику', has: 'зі знаком оклику', tip: 'Знак оклику додає емоції — але не більше одного.' },
    caps: { name: 'слово ВЕЛИКИМИ', has: 'зі словом ВЕЛИКИМИ літерами', tip: 'Виділяй одне ключове слово ВЕЛИКИМИ літерами, не всю назву.' },
    brackets: { name: 'дужки / риска', has: 'з дужками або «|»', tip: 'Додавай уточнення в дужках: (ЧАСТИНА 2), [ROBLOX], | гайд.' },
    emotion: { name: 'емоційні слова', has: 'з емоційним словом', tip: 'Використовуй емоційні слова: «неймовірний», «секрет», «вперше», «ніхто не знав».' },
    howto: { name: '«Як / Чому…» на початку', has: 'що починаються з «Як / Чому»', tip: 'Назви-відповіді «Як…», «Чому…» добре працюють у пошуку.' },
    you: { name: 'звертання «ти / твій»', has: 'зі звертанням до глядача', tip: 'Звертайся до глядача: «твоя база», «ти не знав».' },
    emoji: { name: 'емодзі', has: 'з емодзі', tip: 'Одне емодзі в назві може виділити її в стрічці.' },
  };

  function titleScore(t) {
    const f = titleFeatures(t);
    const tips = [];
    let s = 50;
    if (f.length >= 30 && f.length <= 60) s += 15; else tips.push(f.length > 60 ? `Скороти до 60 символів (зараз ${f.length})` : `Додай деталей — назва закоротка (${f.length} символів)`);
    if (f.number) s += 8; else tips.push('Додай цифру');
    if (f.emotion) s += 10; else tips.push('Додай емоційне слово або інтригу');
    if (f.question || f.howto) s += 5;
    if (f.caps) s += 4;
    if (f.brackets) s += 3;
    if (f.hashtag) { s -= 5; tips.push('Прибери хештеги з назви — краще в опис'); }
    if (f.words > 12) { s -= 8; tips.push('Забагато слів — залиш головне'); }
    return { score: Math.max(0, Math.min(100, s)), tips: tips.slice(0, 3), f };
  }

  // ---------- порівняння сильних і слабких ----------
  // items: [{perf, feat:{...}}]; повертає ознаки, де різниця помітна
  function compare(items, labels, opts = {}) {
    const ok = items.filter((x) => x.perf != null && x.feat);
    if (ok.length < 4) return { enough: false, n: ok.length, findings: [] };
    const sorted = [...ok].sort((a, b) => b.perf - a.perf);
    const half = Math.max(2, Math.floor(sorted.length / 2));
    const top = sorted.slice(0, half), low = sorted.slice(-half);
    const avg = (arr, k) => arr.reduce((s, x) => s + (x.feat[k] || 0), 0) / arr.length;
    const findings = [];
    for (const k of Object.keys(labels)) {
      const a = avg(top, k), b = avg(low, k);
      const lab = labels[k];
      if (lab.has !== undefined) { // так/ні ознака
        const diff = a - b; // частки 0..1
        if (Math.abs(diff) >= 0.25) findings.push({ k, dir: diff > 0 ? 1 : -1, a, b, weight: Math.abs(diff), binary: true });
      } else {
        const base = Math.max(Math.abs(b), opts.floor || 5);
        const rel = (a - b) / base;
        if (Math.abs(rel) >= 0.15 && Math.abs(a - b) >= (opts.minAbs || 3)) findings.push({ k, dir: rel > 0 ? 1 : -1, a, b, weight: Math.abs(rel) });
      }
    }
    findings.sort((x, y) => y.weight - x.weight);
    return { enough: true, n: ok.length, top, low, findings };
  }

  return { thumbFeatures, featuresFromBlob, THUMB_LABELS, titleFeatures, TITLE_LABELS, titleScore, compare };
})();
