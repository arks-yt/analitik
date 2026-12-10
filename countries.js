// Країни + орієнтовний RPM (дохід автора за 1000 переглядів довгих відео, $).
// Це грубі середні оцінки — їх можна змінити на сторінці «Налаштування».
var YTA_COUNTRIES = (function () {
  'use strict';
  // [код, укр, англ, рос, RPM від, RPM до, ...додаткові назви]
  const RAW = [
    ['US', 'Сполучені Штати', 'United States', 'США', 3, 8, 'Сполучені Штати Америки', 'Соединенные Штаты', 'USA'],
    ['CA', 'Канада', 'Canada', 'Канада', 2.5, 6],
    ['GB', 'Велика Британія', 'United Kingdom', 'Великобритания', 2.5, 6, 'Сполучене Королівство', 'UK'],
    ['AU', 'Австралія', 'Australia', 'Австралия', 3, 7],
    ['NZ', 'Нова Зеландія', 'New Zealand', 'Новая Зеландия', 2, 5],
    ['IE', 'Ірландія', 'Ireland', 'Ирландия', 2, 5],
    ['DE', 'Німеччина', 'Germany', 'Германия', 2.5, 6],
    ['AT', 'Австрія', 'Austria', 'Австрия', 2, 5],
    ['CH', 'Швейцарія', 'Switzerland', 'Швейцария', 3, 7],
    ['NL', 'Нідерланди', 'Netherlands', 'Нидерланды', 2, 5],
    ['BE', 'Бельгія', 'Belgium', 'Бельгия', 1.5, 4],
    ['FR', 'Франція', 'France', 'Франция', 1.5, 4],
    ['NO', 'Норвегія', 'Norway', 'Норвегия', 3, 7],
    ['SE', 'Швеція', 'Sweden', 'Швеция', 2, 5],
    ['DK', 'Данія', 'Denmark', 'Дания', 2, 5],
    ['FI', 'Фінляндія', 'Finland', 'Финляндия', 1.5, 4],
    ['IT', 'Італія', 'Italy', 'Италия', 1, 3],
    ['ES', 'Іспанія', 'Spain', 'Испания', 1, 3],
    ['PT', 'Португалія', 'Portugal', 'Португалия', 0.8, 2],
    ['GR', 'Греція', 'Greece', 'Греция', 0.6, 1.8],
    ['PL', 'Польща', 'Poland', 'Польша', 0.6, 1.8],
    ['CZ', 'Чехія', 'Czechia', 'Чехия', 0.6, 1.8, 'Czech Republic', 'Чеська Республіка'],
    ['SK', 'Словаччина', 'Slovakia', 'Словакия', 0.5, 1.5],
    ['HU', 'Угорщина', 'Hungary', 'Венгрия', 0.6, 1.6],
    ['RO', 'Румунія', 'Romania', 'Румыния', 0.5, 1.5],
    ['BG', 'Болгарія', 'Bulgaria', 'Болгария', 0.4, 1.2],
    ['LT', 'Литва', 'Lithuania', 'Литва', 0.5, 1.5],
    ['LV', 'Латвія', 'Latvia', 'Латвия', 0.5, 1.5],
    ['EE', 'Естонія', 'Estonia', 'Эстония', 0.5, 1.5],
    ['UA', 'Україна', 'Ukraine', 'Украина', 0.2, 0.8],
    ['MD', 'Молдова', 'Moldova', 'Молдова', 0.2, 0.6],
    ['GE', 'Грузія', 'Georgia', 'Грузия', 0.2, 0.6],
    ['KZ', 'Казахстан', 'Kazakhstan', 'Казахстан', 0.2, 0.7],
    ['BY', 'Білорусь', 'Belarus', 'Беларусь', 0.1, 0.4],
    ['RU', 'Росія', 'Russia', 'Россия', 0, 0.1],
    ['TR', 'Туреччина', 'Turkey', 'Турция', 0.3, 1, 'Türkiye', 'Туреччина (Türkiye)'],
    ['IL', 'Ізраїль', 'Israel', 'Израиль', 1, 3],
    ['AE', 'Обʼєднані Арабські Емірати', 'United Arab Emirates', 'ОАЭ', 1.5, 4, "Об'єднані Арабські Емірати", 'ОАЕ', 'Объединенные Арабские Эмираты'],
    ['SA', 'Саудівська Аравія', 'Saudi Arabia', 'Саудовская Аравия', 1, 3],
    ['EG', 'Єгипет', 'Egypt', 'Египет', 0.1, 0.4],
    ['JP', 'Японія', 'Japan', 'Япония', 1.5, 4],
    ['KR', 'Південна Корея', 'South Korea', 'Южная Корея', 1, 3, 'Республіка Корея', 'Korea'],
    ['SG', 'Сінгапур', 'Singapore', 'Сингапур', 2, 5],
    ['MY', 'Малайзія', 'Malaysia', 'Малайзия', 0.5, 1.5],
    ['TH', 'Таїланд', 'Thailand', 'Таиланд', 0.4, 1.2],
    ['VN', 'Вʼєтнам', 'Vietnam', 'Вьетнам', 0.2, 0.5, "В'єтнам", 'Viet Nam'],
    ['PH', 'Філіппіни', 'Philippines', 'Филиппины', 0.2, 0.6],
    ['ID', 'Індонезія', 'Indonesia', 'Индонезия', 0.2, 0.6],
    ['IN', 'Індія', 'India', 'Индия', 0.2, 0.6],
    ['PK', 'Пакистан', 'Pakistan', 'Пакистан', 0.1, 0.4],
    ['BD', 'Бангладеш', 'Bangladesh', 'Бангладеш', 0.1, 0.3],
    ['BR', 'Бразилія', 'Brazil', 'Бразилия', 0.4, 1.2],
    ['MX', 'Мексика', 'Mexico', 'Мексика', 0.4, 1.2],
    ['AR', 'Аргентина', 'Argentina', 'Аргентина', 0.2, 0.8],
    ['CL', 'Чилі', 'Chile', 'Чили', 0.4, 1.2],
    ['CO', 'Колумбія', 'Colombia', 'Колумбия', 0.3, 0.9],
    ['PE', 'Перу', 'Peru', 'Перу', 0.3, 0.8],
    ['ZA', 'Південно-Африканська Республіка', 'South Africa', 'ЮАР', 0.5, 1.5, 'ПАР'],
    ['NG', 'Нігерія', 'Nigeria', 'Нигерия', 0.1, 0.4],
  ];
  const OTHER = { code: 'ZZ', uk: 'Інші країни', lo: 0.3, hi: 1 };

  const list = RAW.map((r) => ({ code: r[0], uk: r[1], en: r[2], ru: r[3], lo: r[4], hi: r[5], alt: r.slice(6) }));
  const byCode = {};
  const byName = {};
  const norm = (s) => String(s || '').toLowerCase().replace(/[ʼ'’`]/g, '').replace(/\s+/g, ' ').trim();
  for (const c of list) {
    byCode[c.code] = c;
    for (const n of [c.uk, c.en, c.ru, ...c.alt]) byName[norm(n)] = c.code;
  }

  function find(text) {
    if (!text) return null;
    const t = String(text).trim();
    if (/^[A-Z]{2}$/.test(t)) return byCode[t] ? t : null;
    return byName[norm(t)] || null;
  }

  function name(code) {
    return byCode[code] ? byCode[code].uk : code === 'ZZ' ? OTHER.uk : code;
  }

  function rpm(code, overrides) {
    if (overrides && overrides[code]) return overrides[code];
    const c = byCode[code];
    return c ? [c.lo, c.hi] : (overrides && overrides.ZZ) || [OTHER.lo, OTHER.hi];
  }

  return { list, OTHER, find, name, rpm, byCode };
})();

// Налаштування прогнозу за замовчуванням
var YTA_DEFAULT_SETTINGS = {
  rpmOverrides: {},
  shortsPct: 0,       // % переглядів, що припадають на Shorts
  shortsFactor: 8,    // Shorts приносять ~8% від RPM довгих відео
  kids: false,        // контент «для дітей» -> дешевша реклама
  kidsFactor: 50,     // % від звичайного, якщо «для дітей»
  nicheFactor: 80,    // ігри/Roblox зазвичай дешевші за середнє
};

// Прогноз доходу: rows = [{code, views}], повертає діапазон у $
function ytaForecast(rows, s) {
  s = Object.assign({}, YTA_DEFAULT_SETTINGS, s || {});
  const shortsShare = Math.min(Math.max(+s.shortsPct || 0, 0), 100) / 100;
  const k = ((+s.nicheFactor || 100) / 100) * (s.kids ? (+s.kidsFactor || 50) / 100 : 1);
  const sf = (+s.shortsFactor || 0) / 100;
  let lo = 0, hi = 0, views = 0;
  const out = rows.map((r) => {
    const [rlo, rhi] = YTA_COUNTRIES.rpm(r.code, s.rpmOverrides);
    const v = +r.views || 0;
    const mixLo = rlo * ((1 - shortsShare) + shortsShare * sf) * k;
    const mixHi = rhi * ((1 - shortsShare) + shortsShare * sf) * k;
    const elo = (v * mixLo) / 1000, ehi = (v * mixHi) / 1000;
    lo += elo; hi += ehi; views += v;
    return Object.assign({}, r, { rpmLo: rlo, rpmHi: rhi, estLo: elo, estHi: ehi });
  });
  return {
    rows: out, lo, hi, views,
    rpmLo: views ? (lo / views) * 1000 : 0,
    rpmHi: views ? (hi / views) * 1000 : 0,
  };
}

if (typeof module !== 'undefined') module.exports = { YTA_COUNTRIES, YTA_DEFAULT_SETTINGS, ytaForecast };
