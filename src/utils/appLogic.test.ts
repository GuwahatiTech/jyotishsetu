import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRANSLATIONS,
  SUPPORTED_LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  loadSavedLanguage,
  saveLanguage,
  getDictionary,
  type StorageLike,
} from '../i18n/index';
import {
  BASE_PATH,
  DEFAULT_GITHUB_PAGES_BASE_PATH,
  CUSTOM_DOMAIN_BASE_PATH,
  normalizeBasePath,
  parseRoute,
  normalizePathname,
  stripBasePath,
  withBasePath,
  resolveGitHubPagesRedirect,
  getActiveNavKey,
} from './routing';
import { validateEmail, validateContactForm } from './validation';
import { evaluateVedicYogas } from './yogas';
import * as Astronomy from 'astronomy-engine';
import {
  PANCHANG_CITIES,
  PANCHANG_CITY_STORAGE_KEY,
  DEFAULT_PANCHANG_CITY_ID,
  getPanchangCityById,
  getCityUtcOffsetMinutesForDate,
  loadSavedPanchangCity,
  savePanchangCity,
  formatPanchangDate,
  formatLocalTime,
  formatShortDate,
  formatDateInTimeZone,
  getTimeZoneDateIso,
} from './panchang';
import {
  getLahiriAyanamsha,
  getMeanLahiriAyanamsha,
  getSiderealAscendant,
  getSiderealLongitude,
  getNavamshaRashiIndex,
  getNakshatraAndPada,
  formatDMS,
  isGregorianLeapYear,
  daysInGregorianMonth,
  buildUtcDate,
  computeVimshottariDasha,
  computeAntardashasForMahadasha,
  computeKundli,
  computeLivePanchang,
  computeAshtakoota,
  computeMangalDosha,  
  evaluateMangalDoshaFromKundli,
  computeSaturnTransits,
  computeSadeSati,
  computeNakshatraDetails,
  computeNumerology,
  computeCurrentTransits,
} from './vedicAstrology';
import {
  buildValidatedCalculationPayload,
  createDefaultBirthFormState,
  formStateToBirthInput,
  formStateToBirthInputOrNull,
  reconcileSubmittedFormOnChange,
  reconcileSubmittedPairOnChange,
  validateBirthFormState,
} from '../components/BirthDetailsForm';
import {
  BIRTHPLACE_UI,
  areBirthplaceSelectionsEqual,
  assertBirthplaceMatchesCalculation,
  createCustomBirthplace,
  createEmptyCustomBirthplace,
  createPresetBirthplace,
  getAvailableIanaTimeZones,
  hasBirthplaceChanged,
  normalizeIanaTimeZone,
  parseCoordinateInput,
  parseSignedCoordinate,
  resolveIanaUtcOffsetMinutes,
  searchPresetCities,
  validateBirthplaceSelection,
} from './birthplace';
import {
  RASHI_NAMES,
  PLANET_NAMES,
  NAKSHATRA_NAMES,
  TITHI_NAMES,
  YOGA_NAMES,
  KARANA_NAMES,
  CHOGHADIYA_LABELS,
  CALC_UI,
  NUMEROLOGY_PROFILES,
  NAKSHATRA_PADA_SYLLABLES,
} from '../i18n/vedicLabels';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

test('all three languages exist with complete zodiac, 9 live tools, blog, and panchang parity', () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 3);
  const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
  assert.deepEqual(codes, ['en', 'hi', 'as']);

  const enToolIds = TRANSLATIONS.en.quickTools.items.map((t) => t.id);
  const enSignIds = TRANSLATIONS.en.horoscope.signs.map((s) => s.id);
  const enArticleSlugs = TRANSLATIONS.en.blog.articles.map((a) => a.slug);

  assert.equal(enToolIds.length, 9);
  assert.ok(enToolIds.includes('muhurat-finder'));
  assert.equal(enSignIds.length, 12);
  assert.equal(enArticleSlugs.length, 4);

  for (const code of codes) {
    const dict = getDictionary(code);
    assert.ok(dict.brand.name.length > 0, `${code}: brand name`);
    assert.ok(dict.hero.headline.length > 0, `${code}: hero headline`);
    assert.deepEqual(
      dict.quickTools.items.map((t) => t.id),
      enToolIds,
      `${code}: tool ids parity`,
    );
    // All 9 core tools must be marked live (no Coming Soon badges on working tools)
    for (const tool of dict.quickTools.items) {
      assert.equal(tool.status, 'live', `${code}: ${tool.id} must be live`);
    }
    assert.deepEqual(
      dict.horoscope.signs.map((s) => s.id),
      enSignIds,
      `${code}: zodiac ids parity`,
    );
    assert.deepEqual(
      dict.blog.articles.map((a) => a.slug),
      enArticleSlugs,
      `${code}: blog slugs parity`,
    );
    assert.equal(dict.whyChoose.pillars.length, 5, `${code}: whyChoose pillars`);
    assert.equal(dict.premium.features.length, 4, `${code}: premium features`);
    assert.ok(dict.horoscope.solarDateNote.length > 0, `${code}: solarDateNote`);
    assert.ok(dict.panchang.citySelectorLabel.length > 0, `${code}: panchang citySelectorLabel`);
    assert.ok(dict.toolsPage.shaniDhaiyaCard.title.length > 0, `${code}: shaniDhaiyaCard title`);
    assert.ok(dict.toolsPage.shaniDhaiyaCard.subtitle.length > 0, `${code}: shaniDhaiyaCard subtitle`);
    assert.ok(dict.toolsPage.shaniDhaiyaCard.openButton.length > 0, `${code}: shaniDhaiyaCard openButton`);
  }
  assert.equal(TRANSLATIONS.en.toolsPage.shaniDhaiyaCard.title, 'Shani Dhaiya Calculator');
  assert.equal(
    TRANSLATIONS.en.toolsPage.shaniDhaiyaCard.subtitle,
    'Check 4th-house Kantaka Shani and 8th-house Ashtama Shani periods',
  );
  assert.equal(TRANSLATIONS.en.toolsPage.shaniDhaiyaCard.openButton, 'Open Calculator');
});

test('language preference saves and loads from storage with safe fallback', () => {
  const storage = createMemoryStorage();
  assert.equal(loadSavedLanguage(storage), 'en');

  saveLanguage('hi', storage);
  assert.equal(storage.getItem(LANGUAGE_STORAGE_KEY), 'hi');
  assert.equal(loadSavedLanguage(storage), 'hi');

  saveLanguage('as', storage);
  assert.equal(loadSavedLanguage(storage), 'as');

  storage.setItem(LANGUAGE_STORAGE_KEY, 'fr');
  assert.equal(loadSavedLanguage(storage), 'en');
});

test('GitHub Pages /jyotishsetu/ base path helpers produce canonical URLs and preserve future custom-domain / support', () => {
  assert.equal(BASE_PATH, '/jyotishsetu');
  assert.equal(DEFAULT_GITHUB_PAGES_BASE_PATH, '/jyotishsetu');
  assert.equal(CUSTOM_DOMAIN_BASE_PATH, '/');
  assert.equal(normalizeBasePath('/jyotishsetu/'), '/jyotishsetu');
  assert.equal(normalizeBasePath('/'), '/');

  assert.equal(withBasePath('/'), '/jyotishsetu/');
  assert.equal(withBasePath('/jyotishsetu'), '/jyotishsetu/');
  assert.equal(withBasePath('/jyotishsetu/'), '/jyotishsetu/');
  assert.equal(withBasePath('/kundli'), '/jyotishsetu/kundli');
  assert.equal(withBasePath('/jyotishsetu/kundli'), '/jyotishsetu/kundli');
  assert.equal(withBasePath('/horoscope'), '/jyotishsetu/horoscope');
  assert.equal(withBasePath('/horoscope/simha'), '/jyotishsetu/horoscope/simha');
  assert.equal(withBasePath('/panchang'), '/jyotishsetu/panchang');
  assert.equal(withBasePath('/matching'), '/jyotishsetu/matching');
  assert.equal(withBasePath('/numerology'), '/jyotishsetu/numerology');
  assert.equal(withBasePath('/tools'), '/jyotishsetu/tools');
  assert.equal(withBasePath('/tools/sade-sati'), '/jyotishsetu/tools/sade-sati');
  assert.equal(withBasePath('/tools/muhurat'), '/jyotishsetu/tools/muhurat');
  assert.equal(withBasePath('/blog'), '/jyotishsetu/blog');
  assert.equal(withBasePath('/about'), '/jyotishsetu/about');
  assert.equal(withBasePath('/contact'), '/jyotishsetu/contact');
  assert.equal(withBasePath('/privacy'), '/jyotishsetu/privacy');
  assert.equal(withBasePath('/terms'), '/jyotishsetu/terms');
  assert.equal(withBasePath('/disclaimer'), '/jyotishsetu/disclaimer');

  assert.equal(stripBasePath('/jyotishsetu/'), '/');
  assert.equal(stripBasePath('/jyotishsetu'), '/');
  assert.equal(stripBasePath('/jyotishsetu/kundli/'), '/kundli');
  assert.equal(stripBasePath('/jyotishsetu/horoscope/simha'), '/horoscope/simha');

  assert.equal(resolveGitHubPagesRedirect('?p=%2Fkundli'), '/jyotishsetu/kundli');
  assert.equal(resolveGitHubPagesRedirect('?p=%2Fjyotishsetu%2Fkundli'), '/jyotishsetu/kundli');
  assert.equal(
    resolveGitHubPagesRedirect('?p=%2Fhoroscope%2Fsimha&q=ref%3Dshare', '#details'),
    '/jyotishsetu/horoscope/simha?ref=share#details',
  );
  assert.equal(resolveGitHubPagesRedirect('?foo=bar'), null);

  // Planned future custom-domain root configuration ('/') works cleanly via basePath parameter
  assert.equal(withBasePath('/', CUSTOM_DOMAIN_BASE_PATH), '/');
  assert.equal(withBasePath('/kundli', CUSTOM_DOMAIN_BASE_PATH), '/kundli');
  assert.equal(stripBasePath('/kundli/', CUSTOM_DOMAIN_BASE_PATH), '/kundli');
  assert.equal(
    resolveGitHubPagesRedirect('?p=%2Fkundli&q=ref%3Dshare', '#top', CUSTOM_DOMAIN_BASE_PATH),
    '/kundli?ref=share#top',
  );
});

test('SPA route parser handles /jyotishsetu/ prefixed and relative routes across all pages including Muhurat', () => {
  assert.equal(normalizePathname('/kundli/'), '/kundli');
  assert.equal(normalizePathname('/'), '/');

  assert.deepEqual(parseRoute('/jyotishsetu/'), { kind: 'home' });
  assert.deepEqual(parseRoute('/jyotishsetu/kundli'), { kind: 'kundli' });
  assert.deepEqual(parseRoute('/jyotishsetu/panchang'), { kind: 'panchang' });
  assert.deepEqual(parseRoute('/jyotishsetu/matching'), { kind: 'matching' });
  assert.deepEqual(parseRoute('/jyotishsetu/numerology'), { kind: 'numerology' });
  assert.deepEqual(parseRoute('/jyotishsetu/horoscope'), { kind: 'horoscope' });
  assert.deepEqual(parseRoute('/jyotishsetu/horoscope/simha'), { kind: 'horoscope', sign: 'simha' });
  assert.deepEqual(parseRoute('/jyotishsetu/horoscope/unknown-sign'), { kind: 'horoscope' });
  assert.deepEqual(parseRoute('/jyotishsetu/tools'), { kind: 'tools' });
  assert.deepEqual(parseRoute('/jyotishsetu/tools/sade-sati'), { kind: 'tools', toolSlug: 'sade-sati' });
  assert.deepEqual(parseRoute('/jyotishsetu/tools/mangal-dosha'), { kind: 'tools', toolSlug: 'mangal-dosha' });
  assert.deepEqual(parseRoute('/jyotishsetu/tools/nakshatra-finder'), {
    kind: 'tools',
    toolSlug: 'nakshatra-finder',
  });
  assert.deepEqual(parseRoute('/jyotishsetu/tools/muhurat'), { kind: 'tools', toolSlug: 'muhurat' });
  assert.deepEqual(parseRoute('/jyotishsetu/muhurat'), { kind: 'tools', toolSlug: 'muhurat' });
  assert.deepEqual(parseRoute('/jyotishsetu/blog'), { kind: 'blog' });
  assert.deepEqual(parseRoute('/jyotishsetu/blog/twenty-seven-nakshatras-lunar-mansions'), {
    kind: 'blog',
    slug: 'twenty-seven-nakshatras-lunar-mansions',
  });
  assert.deepEqual(parseRoute('/jyotishsetu/about'), { kind: 'about' });
  assert.deepEqual(parseRoute('/jyotishsetu/contact'), { kind: 'contact' });
  assert.deepEqual(parseRoute('/jyotishsetu/privacy'), { kind: 'privacy' });
  assert.deepEqual(parseRoute('/jyotishsetu/terms'), { kind: 'terms' });
  assert.deepEqual(parseRoute('/jyotishsetu/disclaimer'), { kind: 'disclaimer' });
  assert.deepEqual(parseRoute('/jyotishsetu/nonexistent-page'), { kind: 'home' });

  // Planned future custom-domain root route parsing
  assert.deepEqual(parseRoute('/tools/mangal-dosha', CUSTOM_DOMAIN_BASE_PATH), {
    kind: 'tools',
    toolSlug: 'mangal-dosha',
  });
  assert.deepEqual(parseRoute('/matching', CUSTOM_DOMAIN_BASE_PATH), { kind: 'matching' });

  assert.equal(getActiveNavKey({ kind: 'tools', toolSlug: 'muhurat' }), 'tools');
  assert.equal(getActiveNavKey({ kind: 'horoscope', sign: 'mesha' }), 'horoscope');
  assert.equal(getActiveNavKey({ kind: 'about' }), '');
});

test('email and contact form validation rejects empty/invalid inputs and accepts valid data', () => {
  assert.equal(validateEmail(''), 'emailRequired');
  assert.equal(validateEmail('not-an-email'), 'emailInvalid');
  assert.equal(validateEmail('seeker@jyotishsetu.in'), null);

  const invalid = validateContactForm({
    name: '   ',
    email: 'bad@email',
    subject: '',
    message: 'short',
  });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.errors.name, 'nameRequired');
  assert.equal(invalid.errors.email, 'emailInvalid');
  assert.equal(invalid.errors.subject, 'subjectRequired');
  assert.equal(invalid.errors.message, 'messageRequired');

  const valid = validateContactForm({
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    subject: 'Kundli Suggestion',
    message: 'Appreciate the Assamese and Hindi Lahiri Kundli calculators.',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('Panchang date formatter and city selector work accurately across all three languages', () => {
  const nov24 = new Date(2026, 10, 24, 12, 0, 0);

  const enDate = formatPanchangDate(nov24, 'en');
  assert.equal(enDate.formattedDate, 'Tuesday, 24 November 2026');
  assert.equal(enDate.weekdayVedic, 'Mangalavara');

  const hiDate = formatPanchangDate(nov24, 'hi');
  assert.equal(hiDate.formattedDate, 'मंगलवार, २४ नवम्बर २०२६');
  assert.equal(hiDate.weekdayVedic, 'मंगलवार');

  const asDate = formatPanchangDate(nov24, 'as');
  assert.equal(asDate.formattedDate, 'মঙলবাৰ, ২৪ নৱেম্বৰ ২০২৬');
  assert.equal(asDate.weekdayVedic, 'মঙলবাৰ');

  const storage = createMemoryStorage();
  assert.equal(loadSavedPanchangCity(storage), DEFAULT_PANCHANG_CITY_ID);

  savePanchangCity('guwahati', storage);
  assert.equal(storage.getItem(PANCHANG_CITY_STORAGE_KEY), 'guwahati');
  assert.equal(loadSavedPanchangCity(storage), 'guwahati');

  const guwahati = getPanchangCityById('guwahati');
  assert.equal(guwahati.names.en, 'Guwahati');
  assert.equal(guwahati.names.as, 'গুৱাহাটী');
  assert.equal(guwahati.regions.as, 'অসম');

  assert.ok(PANCHANG_CITIES.length >= 18);
  for (const city of PANCHANG_CITIES) {
    assert.ok(city.names.en && city.names.hi && city.names.as);
    assert.ok(city.regions.en && city.regions.hi && city.regions.as);
    assert.ok(Number.isFinite(city.lat) && Number.isFinite(city.lon));
  }
});

test('Vedic ephemeris computes accurate Lahiri Ayanamsha, Kundli, D-9, and 120-year Vimshottari Dasha', () => {
  const j2000 = new Date(Date.UTC(2000, 0, 1, 12, 0, 0));
  const ayJ2000 = getLahiriAyanamsha(j2000);
  assert.ok(ayJ2000 > 23.85 && ayJ2000 < 23.87, `J2000 Lahiri Ayanamsha unexpected: ${ayJ2000}`);

  const nov2026 = new Date(Date.UTC(2026, 10, 24, 6, 0, 0));
  const ay2026 = getLahiriAyanamsha(nov2026);
  assert.ok(ay2026 > 24.22 && ay2026 < 24.25, `2026 Lahiri Ayanamsha unexpected: ${ay2026}`);

  const kundli = computeKundli(
    {
      name: 'Test Seeker',
      dateStr: '1996-05-15',
      timeStr: '08:30',
      lat: 26.1445,
      lon: 91.7362,
      utcOffsetMinutes: 330,
    },
    nov2026,
  );

  assert.equal(kundli.planets.length, 9);
  assert.ok(kundli.ascendantRashiIndex >= 0 && kundli.ascendantRashiIndex <= 11);
  assert.ok(kundli.navamshaLagnaIndex >= 0 && kundli.navamshaLagnaIndex <= 11);
  for (const p of kundli.planets) {
    assert.ok(p.siderealLon >= 0 && p.siderealLon < 360);
    assert.ok(p.house >= 1 && p.house <= 12);
    assert.ok(p.nakshatraIndex >= 0 && p.nakshatraIndex <= 26);
    assert.ok(p.pada >= 1 && p.pada <= 4);
  }
  // Rahu and Ketu must be exactly 180 degrees apart
  const rahu = kundli.planets.find((p) => p.id === 'rahu')!;
  const ketu = kundli.planets.find((p) => p.id === 'ketu')!;
  const rkDiff = Math.abs(((ketu.siderealLon - rahu.siderealLon + 360) % 360) - 180);
  assert.ok(rkDiff < 0.001, `Rahu-Ketu opposition error: ${rkDiff}`);

  // Vimshottari Mahadasha sequence starts at birth and covers active period
  assert.ok(kundli.mahadashas.length >= 9);
  assert.ok(kundli.currentMahadasha !== null);
  assert.equal(kundli.currentAntardashas.length, 9);
});


test('Birth chart regression: Guwahati, 28 January 1981, 05:05 IST', () => {
  const kundli = computeKundli({
    name: 'Regression Test',
    dateStr: '1981-01-28',
    timeStr: '05:05',
    lat: 26.1445,
    lon: 91.7362,
    utcOffsetMinutes: 330,
  });

  const byId = Object.fromEntries(
    kundli.planets.map((planet) => [planet.id, planet]),
  );

  // UTC conversion: 05:05 IST = 23:35 UTC on the previous day.
  assert.equal(kundli.birthUtc.toISOString(), '1981-01-27T23:35:00.000Z');

  // Lahiri sidereal Ascendant: Sagittarius 25°59'39".
  assert.equal(kundli.ascendantRashiId, 'dhanu');
  assert.ok(
    Math.abs(kundli.ascendantDegree - 25.99423) < 0.002,
    `Unexpected Ascendant degree: ${kundli.ascendantDegree}`,
  );

  // Moon: Libra 12°14', Swati Pada 2.
  assert.ok(
    Math.abs(byId.moon.siderealLon - 192.23457) < 0.002,
    `Unexpected Moon longitude: ${byId.moon.siderealLon}`,
  );
  assert.equal(byId.moon.nakshatraIndex, 14);
  assert.equal(byId.moon.pada, 2);

  // Planetary longitude regression benchmarks.
  const expectedLongitudes: Record<string, number> = {
    sun: 284.37370,
    mars: 298.52437,
    mercury: 301.48135,
    jupiter: 166.78434,
    venus: 267.30727,
    saturn: 166.11648,
  };

  for (const [planetId, expected] of Object.entries(expectedLongitudes)) {
    assert.ok(
      Math.abs(byId[planetId].siderealLon - expected) < 0.002,
      `${planetId} longitude mismatch: ${byId[planetId].siderealLon}`,
    );
  }
});

test('Live Panchang computes distinct city-adjusted Sunrise/Sunset, valid Tithi/Nakshatra, and 16 Choghadiya slots', () => {
  const varanasi = getPanchangCityById('varanasi');
  const guwahati = getPanchangCityById('guwahati');

  const pVns = computeLivePanchang(2026, 11, 24, varanasi.lat, varanasi.lon, varanasi.utcOffsetMinutes);
  const pGhy = computeLivePanchang(2026, 11, 24, guwahati.lat, guwahati.lon, guwahati.utcOffsetMinutes);

  assert.ok(pVns.sunrise && pVns.sunset && pGhy.sunrise && pGhy.sunset);
  assert.ok(pVns.sunrise.getTime() < pVns.sunset.getTime());
  // Guwahati is ~8.76 degrees east of Varanasi -> Sunrise in Guwahati occurs ~35 minutes earlier!
  const diffMin = (pVns.sunrise.getTime() - pGhy.sunrise.getTime()) / 60_000;
  assert.ok(diffMin > 25 && diffMin < 45, `Expected Guwahati sunrise ~35 min earlier than Varanasi, got ${diffMin}`);

  assert.ok(pVns.tithiNumber >= 1 && pVns.tithiNumber <= 30);
  assert.ok(pVns.nakshatraIndex >= 0 && pVns.nakshatraIndex <= 26);
  assert.ok(pVns.yogaIndex >= 0 && pVns.yogaIndex <= 26);
  assert.equal(pVns.dayChoghadiya.length, 8);
  assert.equal(pVns.nightChoghadiya.length, 8);
  assert.ok(pVns.rahuKaal && pVns.abhijitMuhurat && pVns.brahmaMuhurat);

  // Check Assamese time formatter does not output AM/PM
  const asRise = formatLocalTime(pGhy.sunrise, guwahati.utcOffsetMinutes, 'as');
  assert.equal(asRise.includes('AM'), false);
  assert.equal(asRise.includes('PM'), false);
});

test('Ashtakoota 36-Guna Matching, Mangal Dosha, Sade Sati, Nakshatra, Numerology, and Transits compute valid results', () => {
  const inputA = {
    name: 'Aarav',
    dateStr: '1995-03-18',
    timeStr: '07:45',
    lat: 26.1445,
    lon: 91.7362,
    utcOffsetMinutes: 330,
  };
  const inputB = {
    name: 'Ananya',
    dateStr: '1997-11-04',
    timeStr: '18:20',
    lat: 25.3176,
    lon: 82.9739,
    utcOffsetMinutes: 330,
  };

  const match = computeAshtakoota(inputA, inputB);
  assert.equal(match.kootas.length, 8);
  assert.equal(match.maxScore, 36);
  assert.ok(match.totalScore >= 0 && match.totalScore <= 36);
  const sum = match.kootas.reduce((acc, k) => acc + k.score, 0);
  assert.ok(Math.abs(sum - match.totalScore) < 0.01);

  const mangal = computeMangalDosha(inputA);
  assert.ok(mangal.fromLagnaHouse >= 1 && mangal.fromLagnaHouse <= 12);
  assert.ok(mangal.fromMoonHouse >= 1 && mangal.fromMoonHouse <= 12);
  assert.ok(mangal.fromVenusHouse >= 1 && mangal.fromVenusHouse <= 12);

  const sadeSati = computeSadeSati(inputA, new Date(Date.UTC(2026, 10, 24, 6, 0, 0)));
  assert.ok(sadeSati.houseFromMoon >= 1 && sadeSati.houseFromMoon <= 12);
  assert.ok(sadeSati.windows.length >= 3);
  assert.ok(sadeSati.sadeSatiStartDate && sadeSati.sadeSatiEndDate);
  assert.ok(sadeSati.dhaiyaWindows.length >= 2);

  const nak = computeNakshatraDetails(inputA);
  assert.ok(nak.nakshatraIndex >= 0 && nak.nakshatraIndex <= 26);
  assert.ok(nak.pada >= 1 && nak.pada <= 4);

  const num = computeNumerology('Aarav Sharma', '1996-05-15');
  assert.equal(num.mulank, 6); // 1+5 = 6
  assert.equal(num.bhagyank, 9); // 1+9+9+6+0+5+1+5 = 36 -> 9
  assert.ok(num.namank !== null && num.namank >= 1 && num.namank <= 9);

   const transitDate = new Date(Date.UTC(2026, 10, 24, 6, 0, 0));
  const transits = computeCurrentTransits('mesha', transitDate);

  assert.equal(transits.planets.length, 9);
  assert.equal(new Set(transits.planets.map((planet) => planet.id)).size, 9);

  for (const planet of transits.planets) {
    assert.ok(planet.rashiIndex >= 0 && planet.rashiIndex <= 11);
    assert.ok(planet.degreeInSign >= 0 && planet.degreeInSign < 30);
    assert.equal(typeof planet.retrograde, 'boolean');
    assert.equal(planet.houseFromSelected, planet.rashiIndex + 1);
  }

  assert.equal(transits.date.getTime(), transitDate.getTime());
  assert.ok(transits.ayanamsha > 20 && transits.ayanamsha < 30);
  assert.ok(transits.weekMoonSigns.length >= 2);
  assert.ok(transits.monthSunSigns.length >= 1);

  const repeatedTransits = computeCurrentTransits('mesha', transitDate);
  assert.deepEqual(transits.planets, repeatedTransits.planets);
  assert.deepEqual(transits.weekMoonSigns, repeatedTransits.weekMoonSigns);
  assert.deepEqual(transits.monthSunSigns, repeatedTransits.monthSunSigns);
});

test('Assamese translations and Vedic labels maintain pure Assamese orthography without stray Bengali ra', () => {
  const asCorpus = JSON.stringify(TRANSLATIONS.as);
  const cityCorpus = JSON.stringify(
    PANCHANG_CITIES.map((c) => ({ name: c.names.as, region: c.regions.as })),
  );
  const labelsCorpus = JSON.stringify({
    rashi: RASHI_NAMES.as,
    planets: PLANET_NAMES.as,
    nakshatra: NAKSHATRA_NAMES.as,
    tithi: TITHI_NAMES.as,
    yoga: YOGA_NAMES.as,
    karana: KARANA_NAMES.as,
    choghadiya: CHOGHADIYA_LABELS.as,
    ui: CALC_UI.as,
    num: NUMEROLOGY_PROFILES.as,
  });
  const fullAssamese = `${asCorpus} ${cityCorpus} ${labelsCorpus}`;

  // Must not contain Bengali ra (U+09B0); Assamese uses U+09F0 (ৰ).
  assert.equal(fullAssamese.includes('\u09B0'), false, 'Found stray Bengali ra (U+09B0)');

  // Must not contain unnatural/incorrect phrases or orthography defects.
  for (const forbidden of [
    'পৰিকল্পনা চাওক',
    'চাৰে সাতি',
    'গোছৰ',
    'ডেক্স',
    'পশ্চিমবঙ্গ',
    'পঞ্চাঙ্গ',
    'মঙ্গল',
    ' ও ',
    ' AM',
    ' PM',
  ]) {
    assert.equal(
      fullAssamese.includes(forbidden),
      false,
      `Forbidden or inconsistent Assamese phrase still present: ${forbidden}`,
    );
  }

  for (const required of [
    'তিথি',
    'নক্ষত্ৰ',
    'যোগ',
    'কৰণ',
    'ৰাহু কাল',
    'লাহিড়ী অয়নাংশ',
    'বিংশোত্তৰী দশা',
    'সাঢ়েসাতী',
    'বিৱৰণ চাওক',
    'অস্বীকাৰ পত্ৰ',
  ]) {
    assert.ok(fullAssamese.includes(required), `Missing required Assamese term: ${required}`);
  }

  assert.ok(TRANSLATIONS.as.footer.phaseNotice.includes('লাহিড়ী অয়নাংশ'));
  assert.ok(TRANSLATIONS.as.footer.copyright.includes('জ্যোতিষসেতু'));
});

// ============================================================================
// TECHNICAL ACCURACY AUDIT: INDEPENDENT ASTRONOMICAL BENCHMARKS
// ============================================================================

test('Audit 1: True & Mean Lahiri (Chitrapaksha) Ayanamsha match Swiss Ephemeris SE_SIDM_LAHIRI across centuries', () => {
  // Swiss Ephemeris SE_SIDM_LAHIRI reference values (True Ayanamsha including nutation dpsi):
  // 2000-01-01 00:00 UT: 23° 51' 11.4" (23.85317°); Mean at J2000.0: 23° 51' 25.53" (23.85709°)
  const jan2000 = new Date(Date.UTC(2000, 0, 1, 0, 0, 0));
  const true2000 = getLahiriAyanamsha(jan2000);
  const mean2000 = getMeanLahiriAyanamsha(jan2000);
  assert.ok(Math.abs(true2000 - (23 + 51 / 60 + 11.4 / 3600)) < 0.001, `2000 True Lahiri drift: ${true2000}`);
  assert.ok(Math.abs(mean2000 - (23 + 51 / 60 + 25.4 / 3600)) < 0.001, `2000 Mean Lahiri drift: ${mean2000}`);
  // Nutation dpsi at 2000-01-01 is ~ -13.9" -> True < Mean by ~0.0039°
  assert.ok(mean2000 - true2000 > 0.003 && mean2000 - true2000 < 0.005);

  // 1947-08-15 00:00 IST (1947-08-14 18:30 UT): Swiss Ephemeris True Lahiri ≈ 23° 07' 23" (23.123°)
  const ind1947 = buildUtcDate('1947-08-15', '00:00', 330);
  const true1947 = getLahiriAyanamsha(ind1947);
  assert.ok(Math.abs(true1947 - 23.123) < 0.005, `1947 True Lahiri drift: ${true1947}`);

  // 2026-01-01 00:00 UT: Swiss Ephemeris True Lahiri ≈ 24° 13' 19" (24.2219°)
  const jan2026 = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
  const true2026 = getLahiriAyanamsha(jan2026);
  assert.ok(Math.abs(true2026 - (24 + 13 / 60 + 19 / 3600)) < 0.002, `2026 True Lahiri drift: ${true2026}`);
});

test('Audit 2, 5, 6 & 7: Independent Historical Benchmarks (India 1947, Mahatma Gandhi 1869, Swami Vivekananda 1863)', () => {
  // 1) India Independence Chart: 15 Aug 1947, 00:00 IST, New Delhi (28.6139°N, 77.2090°E)
  const india = computeKundli(
    {
      name: 'India Independence',
      dateStr: '1947-08-15',
      timeStr: '00:00',
      lat: 28.6139,
      lon: 77.209,
      utcOffsetMinutes: 330,
    },
    new Date(Date.UTC(1947, 7, 15, 0, 0, 0)),
  );

  // Taurus Lagna ~07°44' (Krittika Pada 4), Navamsha Lagna = Pisces (11)
  assert.equal(india.ascendantRashiId, 'vrishabha');
  assert.ok(Math.abs(india.ascendantDegree - (7 + 44 / 60)) < 0.1, `India Lagna deg: ${india.ascendantDegree}`);
  assert.equal(india.ascendantNakshatraIndex, 2); // Krittika
  assert.equal(india.ascendantPada, 4);
  assert.equal(india.navamshaLagnaIndex, 11); // Meena

  // 5-planet stellium in Cancer (House 3): Sun, Moon, Mercury, Venus, Saturn
  const byId = Object.fromEntries(india.planets.map((p) => [p.id, p]));
  for (const id of ['sun', 'moon', 'mercury', 'venus', 'saturn'] as const) {
    assert.equal(byId[id].rashiId, 'karka', `India ${id} expected in Karka`);
    assert.equal(byId[id].house, 3, `India ${id} expected in Whole-Sign House 3`);
  }
  // Moon in Pushya Pada 1 (~03°59' Karka)
  assert.equal(byId.moon.nakshatraIndex, 7); // Pushya
  assert.equal(byId.moon.pada, 1);
  assert.ok(Math.abs(byId.moon.degreeInSign - (3 + 59 / 60)) < 0.1, `India Moon deg: ${byId.moon.degreeInSign}`);

  // Mars in Gemini H2, Jupiter in Libra H6, Rahu in Taurus H1, Ketu in Scorpio H7
  assert.equal(byId.mars.rashiId, 'mithuna');
  assert.equal(byId.mars.house, 2);
  assert.equal(byId.jupiter.rashiId, 'tula');
  assert.equal(byId.jupiter.house, 6);
  assert.equal(byId.rahu.rashiId, 'vrishabha');
  assert.equal(byId.rahu.house, 1);
  assert.equal(byId.ketu.rashiId, 'vrishchika');
  assert.equal(byId.ketu.house, 7);

  // Exact Rahu-Ketu 180° opposition in D-1 and 6-sign opposition in D-9
  const rkDiffIndia = Math.abs(((byId.ketu.siderealLon - byId.rahu.siderealLon + 360) % 360) - 180);
  assert.ok(rkDiffIndia < 1e-9, `Rahu-Ketu opposition error: ${rkDiffIndia}`);
  assert.equal((byId.rahu.navamshaRashiIndex + 6) % 12, byId.ketu.navamshaRashiIndex);

  // Saturn Mahadasha at birth with ~18.08 years remaining (ending ~Sep 1965)
  assert.equal(india.mahadashas.length, 10); // 9 + completing Saturn tail balance
  assert.equal(india.mahadashas[0].lord, 'saturn');
  assert.ok(
    Math.abs(india.mahadashas[0].years - 18.08) < 0.1,
    `India Saturn balance unexpected: ${india.mahadashas[0].years}`,
  );
  assert.equal(india.mahadashas[0].endDate.getUTCFullYear(), 1965);
  assert.equal(india.mahadashas[9].lord, 'saturn');
  // Local date formatting for 1947-08-15 00:00 IST must display 15 August 1947 (not 14 August 1947 UTC)
  assert.equal(formatShortDate(india.mahadashas[0].startDate, 'en', 330), '15 August 1947');

  // 2) Mahatma Gandhi: 2 Oct 1869, 07:12 LMT, Porbandar (21.6417°N, 69.6293°E, LMT = +278.5 min)
  const gandhi = computeKundli({
    name: 'Mahatma Gandhi',
    dateStr: '1869-10-02',
    timeStr: '07:12',
    lat: 21.6417,
    lon: 69.6293,
    utcOffsetMinutes: 278.5,
  });
  const gById = Object.fromEntries(gandhi.planets.map((p) => [p.id, p]));
  assert.equal(gandhi.ascendantRashiId, 'tula');
  assert.ok(Math.abs(gandhi.ascendantDegree - (4 + 37 / 60)) < 0.25, `Gandhi Lagna deg: ${gandhi.ascendantDegree}`);
  assert.equal(gById.sun.rashiId, 'kanya');
  assert.equal(gById.sun.house, 12);
  assert.equal(gById.moon.rashiId, 'karka');
  assert.equal(gById.moon.nakshatraIndex, 8); // Ashlesha
  assert.equal(gById.moon.pada, 4);
  assert.equal(gById.mars.rashiId, 'tula');
  assert.equal(gById.mercury.rashiId, 'tula');
  assert.equal(gById.venus.rashiId, 'tula');
  assert.equal(gById.jupiter.rashiId, 'mesha');
  assert.equal(gById.jupiter.retrograde, true);
  assert.equal(gById.saturn.rashiId, 'vrishchika');
  assert.equal(gById.rahu.rashiId, 'karka');
  assert.equal(gById.ketu.rashiId, 'makara');

  // 3) Swami Vivekananda: 12 Jan 1863, 06:33 LMT, Kolkata (22.5726°N, 88.3639°E, LMT = +353.45 min)
  const vivek = computeKundli({
    name: 'Swami Vivekananda',
    dateStr: '1863-01-12',
    timeStr: '06:33',
    lat: 22.5726,
    lon: 88.3639,
    utcOffsetMinutes: 353.45,
  });
  const vById = Object.fromEntries(vivek.planets.map((p) => [p.id, p]));
  assert.equal(vivek.ascendantRashiId, 'dhanu');
  assert.ok(Math.abs(vivek.ascendantDegree - (26 + 2 / 60)) < 0.25, `Vivekananda Lagna deg: ${vivek.ascendantDegree}`);
  assert.equal(vById.sun.rashiId, 'dhanu');
  assert.equal(vById.moon.rashiId, 'kanya');
  assert.equal(vById.moon.nakshatraIndex, 12); // Hasta
  assert.equal(vById.moon.pada, 3);
  assert.equal(vById.mars.rashiId, 'mesha');
  assert.equal(vById.mars.house, 5);
  assert.equal(vById.jupiter.rashiId, 'tula');
  assert.equal(vById.jupiter.house, 11);
  assert.equal(vById.saturn.rashiId, 'kanya');
  assert.equal(vById.saturn.house, 10);

  // Whole-sign house invariant across all three charts
  for (const chart of [india, gandhi, vivek]) {
    for (const p of chart.planets) {
      assert.equal(p.house, ((p.rashiIndex - chart.ascendantRashiIndex + 12) % 12) + 1);
    }
  }
});

test('Audit 3: Sidereal Ascendant matches independent 3D horizon-ecliptic intersection to < 1 arcsecond globally', () => {
  // Independent geometric solver: find ecliptic longitude lambda on the True Ecliptic of Date (ECT)
  // whose horizontal altitude = 0° on the Eastern horizon (azimuth near 90°).
  function independent3dSiderealAscendant(date: Date, lat: number, lon: number): number {
    const time = Astronomy.MakeTime(date);
    const observer = new Astronomy.Observer(lat, lon, 0);
    const rEctEqd = Astronomy.Rotation_ECT_EQD(time);
    const rEqdHor = Astronomy.Rotation_EQD_HOR(time, observer);

    const evalPoint = (lamDeg: number) => {
      const r = (lamDeg * Math.PI) / 180;
      const vEct = new Astronomy.Vector(Math.cos(r), Math.sin(r), 0, time);
      const vEqd = Astronomy.RotateVector(rEctEqd, vEct);
      const vHor = Astronomy.RotateVector(rEqdHor, vEqd);
      const sphere = Astronomy.SphereFromVector(vHor);
      return { alt: sphere.lat, az: sphere.lon };
    };

    let lo = 0;
    let hi = 0;
    let found = false;
    for (let deg = 0; deg < 360; deg += 1) {
      const a = evalPoint(deg);
      const b = evalPoint((deg + 1) % 360);
      // In Astronomy Engine HOR frame (+x=N, +y=W, +z=Up), East has sphere.lon in (180°, 360°),
      // and as ecliptic longitude increases eastward, points cross from above horizon (>=0) to below (<0).
      if (a.alt >= 0 && b.alt < 0 && a.az > 180 && a.az < 360) {
        lo = deg;
        hi = deg + 1;
        found = true;
        break;
      }
    }
    assert.ok(found, 'Failed to bracket eastern ecliptic horizon intersection');
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (evalPoint(mid).alt >= 0) lo = mid;
      else hi = mid;
    }
    const tropAsc = (lo + hi) / 2;
    const ayan = getLahiriAyanamsha(date);
    return (((tropAsc - ayan) % 360) + 360) % 360;
  }

  const cases: Array<{ label: string; date: Date; lat: number; lon: number }> = [
    { label: 'New Delhi 1947', date: buildUtcDate('1947-08-15', '00:00', 330), lat: 28.6139, lon: 77.209 },
    { label: 'Guwahati 1996', date: buildUtcDate('1996-05-15', '08:30', 330), lat: 26.1445, lon: 91.7362 },
    { label: 'Quito Equator', date: new Date(Date.UTC(2024, 2, 20, 12, 0, 0)), lat: 0, lon: -78.4678 },
    { label: 'London Prime Meridian', date: new Date(Date.UTC(2025, 6, 15, 18, 30, 0)), lat: 51.5074, lon: 0 },
    { label: 'Sydney Southern Hem', date: new Date(Date.UTC(2024, 11, 21, 5, 15, 0)), lat: -33.8688, lon: 151.2093 },
    { label: 'Buenos Aires South-West', date: new Date(Date.UTC(2000, 0, 1, 3, 0, 0)), lat: -34.6037, lon: -58.3816 },
    { label: 'Reykjavik High North', date: new Date(Date.UTC(2026, 5, 21, 10, 0, 0)), lat: 64.1466, lon: -21.9426 },
    { label: 'Antarctic Rim High South', date: new Date(Date.UTC(2026, 1, 10, 14, 20, 0)), lat: -65.0, lon: 45.0 },
  ];

  for (const c of cases) {
    const engineAsc = getSiderealAscendant(c.date, c.lat, c.lon);
    const geomAsc = independent3dSiderealAscendant(c.date, c.lat, c.lon);
    let diff = Math.abs(engineAsc - geomAsc);
    if (diff > 180) diff = 360 - diff;
    // Must agree within 1 arcsecond (1/3600 deg ≈ 0.000278°)
    assert.ok(diff < 1 / 3600, `${c.label}: Ascendant mismatch ${(diff * 3600).toFixed(3)}"`);
  }
});

test('Audit 4: Navamsha (D-9), Nakshatra/Pada boundaries, and formatDMS avoid IEEE-754 boundary errors', () => {
  // Exact 10°00' and 20°00' inside Aries (Fire -> starts Mesha=0):
  // 0°..3°20'->0, 3°20'..6°40'->1, 6°40'..10°00'->2, 10°00'..13°20'->3, 20°00'..23°20'->6
  assert.equal(getNavamshaRashiIndex(0), 0);
  assert.equal(getNavamshaRashiIndex(10), 3); // Karka (was 2 before fix due to 10/(30/9)=2.9999999999999996!)
  assert.equal(getNavamshaRashiIndex(20), 6); // Tula
  // Earth sign (Vrishabha=1 -> starts Makara=9): 30° -> 9, 40° (10° Taurus) -> (9+3)%12 = 0 (Mesha)
  assert.equal(getNavamshaRashiIndex(30), 9);
  assert.equal(getNavamshaRashiIndex(40), 0);
  // Air sign (Mithuna=2 -> starts Tula=6): 60° -> 6, 70° -> 9
  assert.equal(getNavamshaRashiIndex(60), 6);
  assert.equal(getNavamshaRashiIndex(70), 9);
  // Water sign (Karka=3 -> starts Karka=3): 90° -> 3, 100° -> 6
  assert.equal(getNavamshaRashiIndex(90), 3);
  assert.equal(getNavamshaRashiIndex(100), 6);
  // End of zodiac 359.999° -> Meena (11)
  assert.equal(getNavamshaRashiIndex(359.999), 11);

  // Opposite longitudes (Rahu/Ketu) must ALWAYS be 6 signs apart in D-9
  for (const lon of [0, 7.5, 10, 29.99, 40, 80, 123.456, 179.999]) {
    const d9A = getNavamshaRashiIndex(lon);
    const d9B = getNavamshaRashiIndex((lon + 180) % 360);
    assert.equal((d9A + 6) % 12, d9B, `D-9 opposition failed at ${lon}°`);
  }

  // Exact Nakshatra/Pada boundaries (40° = Rohini Pada 1 [idx 3, pada 1], 80° = Punarvasu Pada 1 [idx 6, pada 1])
  assert.deepEqual(getNakshatraAndPada(0), { nakshatraIndex: 0, pada: 1 });
  assert.deepEqual(getNakshatraAndPada(40), { nakshatraIndex: 3, pada: 1 });
  assert.deepEqual(getNakshatraAndPada(80), { nakshatraIndex: 6, pada: 1 });
  assert.deepEqual(getNakshatraAndPada(120), { nakshatraIndex: 9, pada: 1 });
  assert.deepEqual(getNakshatraAndPada(359.999), { nakshatraIndex: 26, pada: 4 });

  // formatDMS must never round 29.996° inside a sign up to 30°00′
  assert.equal(formatDMS(29.996), '29°59′');
  assert.equal(formatDMS(0), '00°00′');
  assert.equal(formatDMS(15.5), '15°30′');
});

test('Audit 7: Vimshottari Mahadasha spans exactly 120.0000 years with continuous, clamped Antardashas', () => {
  const birth = new Date(Date.UTC(1990, 5, 15, 6, 0, 0));
  // Test mid-Nakshatra birth (Moon at 45° = 5° into Rohini, elapsed = 5 / 13.3333 = 37.5%, remaining = 62.5% of Moon 10y = 6.25y)
  const atBirth = computeVimshottariDasha(birth, 45, new Date(birth.getTime() + 86_400_000));
  assert.equal(atBirth.mahadashas.length, 10);
  assert.equal(atBirth.mahadashas[0].lord, 'moon');
  assert.ok(Math.abs(atBirth.mahadashas[0].years - 6.25) < 1e-9);
  assert.equal(atBirth.mahadashas[9].lord, 'moon');
  assert.ok(Math.abs(atBirth.mahadashas[9].years - 3.75) < 1e-9);

  // Total sum of Mahadasha years must equal 120.0000 years exactly
  const totalYears = atBirth.mahadashas.reduce((acc, m) => acc + m.years, 0);
  assert.ok(Math.abs(totalYears - 120) < 1e-9, `Total Mahadasha years: ${totalYears}`);

  // Antardashas of initial partial Mahadasha must start at birth, end at MD end, be contiguous, and sum to 6.25 yrs
  assert.ok(atBirth.currentAntardashas.length > 0 && atBirth.currentAntardashas.length <= 9);
  assert.equal(atBirth.currentAntardashas[0].startDate.getTime(), birth.getTime());
  assert.equal(
    atBirth.currentAntardashas[atBirth.currentAntardashas.length - 1].endDate.getTime(),
    atBirth.mahadashas[0].endDate.getTime(),
  );
  const adSumBirth = atBirth.currentAntardashas.reduce((acc, a) => acc + a.years, 0);
  assert.ok(Math.abs(adSumBirth - 6.25) < 1e-6, `Birth partial Antardasha sum: ${adSumBirth}`);
  for (let i = 1; i < atBirth.currentAntardashas.length; i++) {
    assert.equal(
      atBirth.currentAntardashas[i].startDate.getTime(),
      atBirth.currentAntardashas[i - 1].endDate.getTime(),
    );
  }

  // Tail balance Mahadasha (idx 9) Antardashas must anchor forward from tail startDate and sum to 3.75 yrs
  const tailMidRef = new Date(atBirth.mahadashas[9].startDate.getTime() + 365 * 86_400_000);
  const atTail = computeVimshottariDasha(birth, 45, tailMidRef);
  assert.equal(atTail.currentMahadasha?.lord, 'moon');
  assert.equal(atTail.currentAntardashas[0].startDate.getTime(), atTail.mahadashas[9].startDate.getTime());
  assert.equal(
    atTail.currentAntardashas[atTail.currentAntardashas.length - 1].endDate.getTime(),
    atTail.mahadashas[9].endDate.getTime(),
  );
  const adSumTail = atTail.currentAntardashas.reduce((acc, a) => acc + a.years, 0);
  assert.ok(Math.abs(adSumTail - 3.75) < 1e-6, `Tail partial Antardasha sum: ${adSumTail}`);
});

test('Audit 7C: Every Mahadasha generates continuous, correctly clamped Antardashas', () => {
  const birth = new Date(Date.UTC(1990, 5, 15, 6, 0, 0));
  const result = computeVimshottariDasha(
    birth,
    45,
    new Date(Date.UTC(2026, 0, 1)),
  );

  assert.equal(result.mahadashas.length, 10);

  result.mahadashas.forEach((mahadasha, index) => {
    const antardashas = computeAntardashasForMahadasha(
      result.mahadashas,
      index,
      new Date(Date.UTC(2026, 0, 1)),
    );

    assert.ok(antardashas.length > 0, `Mahadasha ${index} has Antardashas`);

    assert.equal(
      antardashas[0].startDate.getTime(),
      mahadasha.startDate.getTime(),
    );

    assert.equal(
      antardashas[antardashas.length - 1].endDate.getTime(),
      mahadasha.endDate.getTime(),
    );

    for (let i = 1; i < antardashas.length; i++) {
      assert.equal(
        antardashas[i].startDate.getTime(),
        antardashas[i - 1].endDate.getTime(),
        `Mahadasha ${index}, Antardasha ${i} is continuous`,
      );
    }

    const totalYears = antardashas.reduce((sum, period) => sum + period.years, 0);

    assert.ok(
      Math.abs(totalYears - mahadasha.years) < 1e-6,
      `Mahadasha ${index}: expected ${mahadasha.years}, got ${totalYears}`,
    );
  });
});

test('Audit 7B: Vimshottari returns no active Dasha outside the 120-year period', () => {
  const birth = new Date(Date.UTC(1990, 5, 15, 6, 0, 0));

  // Reference date before birth
  const beforeBirth = computeVimshottariDasha(
    birth,
    45,
    new Date(birth.getTime() - 86_400_000),
  );

  assert.equal(beforeBirth.currentMahadasha, null);
  assert.equal(beforeBirth.currentAntardashas.length, 0);

  // Reference date after the 120-year period
  const afterCycle = computeVimshottariDasha(
    birth,
    45,
    new Date(birth.getTime() + 120 * 365.2425 * 86_400_000 + 86_400_000),
  );

  assert.equal(afterCycle.currentMahadasha, null);
  assert.equal(afterCycle.currentAntardashas.length, 0);
});
test('Audit 8: Leap years, DST/historical time zones, zero coordinates, and historical date parsing', () => {
  // Gregorian leap-year rules
  assert.equal(isGregorianLeapYear(2000), true);
  assert.equal(isGregorianLeapYear(2024), true);
  assert.equal(isGregorianLeapYear(1900), false);
  assert.equal(isGregorianLeapYear(2100), false);
  assert.equal(isGregorianLeapYear(2023), false);
  assert.equal(daysInGregorianMonth(2024, 2), 29);
  assert.equal(daysInGregorianMonth(1900, 2), 28);

  // buildUtcDate: leap day, seconds, non-leap clamping, negative offsets, historical 2-digit year
  const leapUtc = buildUtcDate('2024-02-29', '23:45:30', 330);
  assert.equal(leapUtc.toISOString(), '2024-02-29T18:15:30.000Z');

  // 1900 was NOT a leap year -> 1900-02-29 must clamp to 1900-02-28 (no silent March 1 rollover)
  const nonLeapClamped = buildUtcDate('1900-02-29', '12:00', 0);
  assert.equal(nonLeapClamped.toISOString(), '1900-02-28T12:00:00.000Z');

  // Historical 2-digit year 0050 must NOT become 1950
  const year50 = buildUtcDate('0050-06-15', '06:00', 0);
  assert.equal(year50.getUTCFullYear(), 50);

  // DST & historical timezone resolution
  const london = getPanchangCityById('london');
  const newYork = getPanchangCityById('new-york');
  const newDelhi = getPanchangCityById('new-delhi');
  const kolkata = getPanchangCityById('kolkata');

  assert.equal(getCityUtcOffsetMinutesForDate(london, '2024-01-15', '12:00'), 0); // GMT
  assert.equal(getCityUtcOffsetMinutesForDate(london, '2024-07-15', '12:00'), 60); // BST
  assert.equal(getCityUtcOffsetMinutesForDate(newYork, '2024-01-15', '12:00'), -300); // EST
  assert.equal(getCityUtcOffsetMinutesForDate(newYork, '2024-07-15', '12:00'), -240); // EDT
  assert.equal(getCityUtcOffsetMinutesForDate(newDelhi, '1947-08-15', '00:00'), 330); // IST
  assert.equal(getCityUtcOffsetMinutesForDate(newDelhi, '1943-08-15', '12:00'), 390); // India War Time
  assert.equal(getCityUtcOffsetMinutesForDate(kolkata, '1863-01-12', '06:33'), Math.round(kolkata.lon * 4)); // Pre-1906 LMT (+353)

  // Regression test for falsy-zero bug in BirthDetailsForm: custom lat=0, lon=0, UTC+0 must NOT fall back to Guwahati IST
  const zeroForm = createDefaultBirthFormState({
    cityId: 'guwahati',
    useCustomCoords: true,
    customLat: '0',
    customLon: '0',
    customUtcHours: '0',
    dateStr: '2024-03-20',
    timeStr: '12:00',
  });
  const zeroBirth = formStateToBirthInput(zeroForm);
  assert.equal(zeroBirth.lat, 0);
  assert.equal(zeroBirth.lon, 0);
  assert.equal(zeroBirth.utcOffsetMinutes, 0);

  // Verify Rahu/Ketu exact opposition across 1860-2040
  for (const iso of ['1863-01-12T00:40:00Z', '1947-08-14T18:30:00Z', '2000-01-01T00:00:00Z', '2035-09-21T12:00:00Z']) {
    const dt = new Date(iso);
    const r = getSiderealLongitude('rahu', dt);
    const k = getSiderealLongitude('ketu', dt);
    const sep = Math.abs(((k - r + 360) % 360) - 180);
    assert.ok(sep < 1e-9, `Rahu-Ketu opposition failed at ${iso}: ${sep}`);
  }
});

// ============================================================================
// SADE SATI & SHANI DHAIYA AUDIT: 2020–2028 SATURN TRANSITS & RETROGRADE LOOPS
// ============================================================================

test('Sade Sati Audit 1: 2020–2028 Lahiri sidereal Saturn sign ingresses & retrograde re-entries match astronomical references', () => {
  const transits = computeSaturnTransits(
    new Date(Date.UTC(2019, 0, 1)),
    new Date(Date.UTC(2031, 0, 1)),
  );

  // Extract IST civil dates for every computed transit interval in 2020–2028
  const summaryIst = transits
    .filter((iv) => iv.startDate.getUTCFullYear() >= 2020 && iv.startDate.getUTCFullYear() <= 2028)
    .map((iv) => ({
      sign: iv.rashiId,
      startIst: getTimeZoneDateIso(iv.startDate, 'Asia/Kolkata', 330),
      endIst: getTimeZoneDateIso(iv.endDate, 'Asia/Kolkata', 330),
      retroEntry: iv.isRetrogradeEntry,
      retroExit: iv.isRetrogradeExit,
    }));

  // Independent astronomical reference milestones (IST):
  // 1) Capricorn: 2020-01-24 -> 2022-04-29
  // 2) Early Aquarius: 2022-04-29 -> 2022-07-12 (retrograde exit back to Capricorn)
  // 3) Retrograde return to Capricorn: 2022-07-12 -> 2023-01-17
  // 4) Aquarius re-entry: 2023-01-17 -> 2025-03-29
  // 5) Pisces: 2025-03-29 -> 2027-06-03
  // 6) Aries: 2027-06-03 -> 2027-10-20 (retrograde exit back to Pisces)
  // 7) Retrograde return to Pisces: 2027-10-20 -> 2028-02-23
  // 8) Final entry into Aries: 2028-02-23 -> 2029-08-08
  assert.deepEqual(summaryIst, [
    { sign: 'makara', startIst: '2020-01-24', endIst: '2022-04-29', retroEntry: false, retroExit: false },
    { sign: 'kumbha', startIst: '2022-04-29', endIst: '2022-07-12', retroEntry: false, retroExit: true },
    { sign: 'makara', startIst: '2022-07-12', endIst: '2023-01-17', retroEntry: true, retroExit: false },
    { sign: 'kumbha', startIst: '2023-01-17', endIst: '2025-03-29', retroEntry: false, retroExit: false },
    { sign: 'meena', startIst: '2025-03-29', endIst: '2027-06-03', retroEntry: false, retroExit: false },
    { sign: 'mesha', startIst: '2027-06-03', endIst: '2027-10-20', retroEntry: false, retroExit: true },
    { sign: 'meena', startIst: '2027-10-20', endIst: '2028-02-23', retroEntry: true, retroExit: false },
    { sign: 'mesha', startIst: '2028-02-23', endIst: '2029-08-08', retroEntry: false, retroExit: false },
  ]);
});
test('Saturn Transit: exact end-date crossing is included', () => {
  const start = new Date(Date.UTC(2019, 0, 1));
  const fullRange = computeSaturnTransits(
    start,
    new Date(Date.UTC(2031, 0, 1)),
  );

  assert.ok(fullRange.length > 0);

  const expectedEnd = fullRange[0].endDate;

  const limitedRange = computeSaturnTransits(start, expectedEnd);

  assert.ok(limitedRange.length > 0);
  assert.ok(
  Math.abs(
    limitedRange[limitedRange.length - 1].endDate.getTime() -
      expectedEnd.getTime(),
  ) < 1000,
  'End-date crossing should be detected within one second',
);
});
test('Sade Sati Audit 2: Rising, Peak, Setting intervals, retrograde returns, and ending dates for affected Moon signs', () => {
  const mkBirth = (dateStr: string) => ({
    name: '',
    dateStr,
    timeStr: '10:15',
    lat: 26.1445,
    lon: 91.7362,
    utcOffsetMinutes: 330,
  });
  const toIst = (d: Date | null) => (d ? getTimeZoneDateIso(d, 'Asia/Kolkata', 330) : null);
  const nov2026 = new Date(Date.UTC(2026, 10, 24, 6, 0, 0));

  // 1) Aquarius Moon (Kumbha): Active Setting phase in Nov 2026; 6 separate intervals incl. 2022 & 2027-2028 retrogrades
  const kumbha = computeSadeSati(mkBirth('1994-08-22'), nov2026);
  assert.equal(kumbha.natalMoonRashiId, 'kumbha');
  assert.equal(kumbha.status, 'setting');
  assert.equal(toIst(kumbha.sadeSatiStartDate), '2020-01-24');
  assert.equal(toIst(kumbha.sadeSatiEndDate), '2028-02-23');
  assert.deepEqual(
    kumbha.windows.map((w) => ({
      phase: w.phase,
      start: toIst(w.startDate),
      end: toIst(w.endDate),
      retro: w.isRetrogradeEntry,
      reentry: w.isReentry,
    })),
    [
      { phase: 'rising', start: '2020-01-24', end: '2022-04-29', retro: false, reentry: false },
      { phase: 'peak', start: '2022-04-29', end: '2022-07-12', retro: false, reentry: false },
      { phase: 'rising', start: '2022-07-12', end: '2023-01-17', retro: true, reentry: true },
      { phase: 'peak', start: '2023-01-17', end: '2025-03-29', retro: false, reentry: true },
      { phase: 'setting', start: '2025-03-29', end: '2027-06-03', retro: false, reentry: false },
      { phase: 'setting', start: '2027-10-20', end: '2028-02-23', retro: true, reentry: true },
    ],
  );

  // 2) Pisces Moon (Meena): Active Peak phase in Nov 2026; starts 29 Apr 2022, ends 17 Apr 2030
  const meena = computeSadeSati(mkBirth('1994-08-24'), nov2026);
  assert.equal(meena.natalMoonRashiId, 'meena');
  assert.equal(meena.status, 'peak');
  assert.equal(toIst(meena.sadeSatiStartDate), '2022-04-29');
  assert.equal(toIst(meena.sadeSatiEndDate), '2030-04-17');
  // Must show separate Peak (2025-03-29..2027-06-03), Setting (2027-06-03..2027-10-20), Retrograde Peak (2027-10-20..2028-02-23), Setting re-entry (2028-02-23..)
  assert.ok(meena.windows.some((w) => w.phase === 'peak' && toIst(w.startDate) === '2027-10-20' && toIst(w.endDate) === '2028-02-23' && w.isRetrogradeEntry));
  assert.ok(meena.windows.some((w) => w.phase === 'setting' && toIst(w.startDate) === '2028-02-23' && w.isReentry));

  // 3) Aries Moon (Mesha): Active Rising phase in Nov 2026; starts 29 Mar 2025
  const mesha = computeSadeSati(mkBirth('1994-08-26'), nov2026);
  assert.equal(mesha.natalMoonRashiId, 'mesha');
  assert.equal(mesha.status, 'rising');
  assert.equal(toIst(mesha.sadeSatiStartDate), '2025-03-29');
  assert.ok(mesha.windows.some((w) => w.phase === 'rising' && toIst(w.startDate) === '2025-03-29' && toIst(w.endDate) === '2027-06-03'));
  assert.ok(mesha.windows.some((w) => w.phase === 'peak' && toIst(w.startDate) === '2027-06-03' && toIst(w.endDate) === '2027-10-20'));
  assert.ok(mesha.windows.some((w) => w.phase === 'rising' && toIst(w.startDate) === '2027-10-20' && toIst(w.endDate) === '2028-02-23' && w.isRetrogradeEntry));
  assert.ok(mesha.windows.some((w) => w.phase === 'peak' && toIst(w.startDate) === '2028-02-23' && w.isReentry));

  // 4) Capricorn Moon (Makara) during active Setting phase (Jun 2024): ends 29 Mar 2025
  const makara = computeSadeSati(mkBirth('1994-08-19'), new Date(Date.UTC(2024, 5, 15, 6, 0, 0)));
  assert.equal(makara.natalMoonRashiId, 'makara');
  assert.equal(makara.status, 'setting');
  assert.equal(toIst(makara.sadeSatiEndDate), '2025-03-29');

  // 5) Sagittarius Moon (Dhanu) during active Setting phase (Jun 2021): ends 17 Jan 2023 after 2022 Capricorn retro return
  const dhanu2021 = computeSadeSati(mkBirth('1994-08-17'), new Date(Date.UTC(2021, 5, 15, 6, 0, 0)));
  assert.equal(dhanu2021.natalMoonRashiId, 'dhanu');
  assert.equal(dhanu2021.status, 'setting');
  assert.equal(toIst(dhanu2021.sadeSatiEndDate), '2023-01-17');
  assert.ok(dhanu2021.windows.some((w) => w.phase === 'setting' && toIst(w.startDate) === '2022-07-12' && toIst(w.endDate) === '2023-01-17' && w.isRetrogradeEntry));
});

test('Sade Sati Audit 3: Shani Dhaiya periods & birthplace timezone date formatting', () => {
  const mkBirth = (dateStr: string) => ({
    name: '',
    dateStr,
    timeStr: '10:15',
    lat: 26.1445,
    lon: 91.7362,
    utcOffsetMinutes: 330,
  });
  const toIst = (d: Date) => getTimeZoneDateIso(d, 'Asia/Kolkata', 330);
  const nov2026 = new Date(Date.UTC(2026, 10, 24, 6, 0, 0));

  // Sagittarius Moon -> 4th House Dhaiya (Kantaka Shani) when Saturn is in Pisces (2025-03-29..2027-06-03 & 2027-10-20..2028-02-23)
  const dhanu = computeSadeSati(mkBirth('1994-08-17'), nov2026);
  assert.equal(dhanu.status, 'dhaiya_4');
  const dhanuD4 = dhanu.dhaiyaWindows.filter((w) => w.type === 'dhaiya_4');
  assert.deepEqual(
    dhanuD4.map((w) => ({ start: toIst(w.startDate), end: toIst(w.endDate), retro: w.isRetrogradeEntry })),
    [
      { start: '2025-03-29', end: '2027-06-03', retro: false },
      { start: '2027-10-20', end: '2028-02-23', retro: true },
    ],
  );

  // Leo Moon -> 8th House Dhaiya (Ashtama Shani) when Saturn is in Pisces (exact same intervals)
  const simha = computeSadeSati(mkBirth('1994-08-08'), nov2026);
  assert.equal(simha.status, 'dhaiya_8');
  const simhaD8 = simha.dhaiyaWindows.filter((w) => w.type === 'dhaiya_8');
  assert.deepEqual(
    simhaD8.map((w) => ({ start: toIst(w.startDate), end: toIst(w.endDate), retro: w.isRetrogradeEntry })),
    [
      { start: '2025-03-29', end: '2027-06-03', retro: false },
      { start: '2027-10-20', end: '2028-02-23', retro: true },
    ],
  );

  // Cancer Moon in Jun 2024 -> 8th House Dhaiya in Aquarius (29 Apr–12 Jul 2022 & 17 Jan 2023–29 Mar 2025)
  const karka = computeSadeSati(mkBirth('1994-08-06'), new Date(Date.UTC(2024, 5, 15, 6, 0, 0)));
  assert.equal(karka.status, 'dhaiya_8');
  const karkaD8 = karka.dhaiyaWindows.filter((w) => w.type === 'dhaiya_8');
  assert.deepEqual(
    karkaD8.map((w) => ({ start: toIst(w.startDate), end: toIst(w.endDate), reentry: w.isReentry })),
    [
      { start: '2022-04-29', end: '2022-07-12', reentry: false },
      { start: '2023-01-17', end: '2025-03-29', reentry: true },
    ],
  );

  // Birthplace timezone date shift verification (IST vs New York EDT/EST)
  const kumbha = computeSadeSati(mkBirth('1994-08-22'), nov2026);
  const ariesIngress = kumbha.windows.find((w) => w.phase === 'setting' && !w.isReentry)!.endDate; // 2027-06-03T00:33Z
  const piscesRetroReturn = kumbha.windows.find((w) => w.phase === 'setting' && w.isRetrogradeEntry)!.startDate; // 2027-10-20T00:48Z
  const capricornIngress = kumbha.sadeSatiStartDate!; // 2020-01-24T04:33Z

  assert.equal(formatDateInTimeZone(ariesIngress, 'en', 'Asia/Kolkata', 330), '3 June 2027');
  assert.equal(formatDateInTimeZone(ariesIngress, 'en', 'America/New_York', -300), '2 June 2027');
  assert.equal(formatDateInTimeZone(piscesRetroReturn, 'en', 'Asia/Kolkata', 330), '20 October 2027');
  assert.equal(formatDateInTimeZone(piscesRetroReturn, 'en', 'America/New_York', -300), '19 October 2027');
  assert.equal(formatDateInTimeZone(capricornIngress, 'en', 'Asia/Kolkata', 330), '24 January 2020');
  assert.equal(formatDateInTimeZone(capricornIngress, 'en', 'America/New_York', -300), '23 January 2020');
});

test('Full Audit 1: Night Choghadiya 7-day classical sequence matches Drik Panchang (+5 mod 7)', () => {
  const varanasi = getPanchangCityById('varanasi');
  // 2026-11-22 (Sun) .. 2026-11-28 (Sat)
  const expectedNightByWeekday: Record<number, string[]> = {
    0: ['shubh', 'amrit', 'char', 'rog', 'kaal', 'labh', 'udveg', 'shubh'],
    1: ['char', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'char'],
    2: ['kaal', 'labh', 'udveg', 'shubh', 'amrit', 'char', 'rog', 'kaal'],
    3: ['udveg', 'shubh', 'amrit', 'char', 'rog', 'kaal', 'labh', 'udveg'],
    4: ['amrit', 'char', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit'],
    5: ['rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'char', 'rog'],
    6: ['labh', 'udveg', 'shubh', 'amrit', 'char', 'rog', 'kaal', 'labh'],
  };

  for (let offset = 0; offset < 7; offset++) {
    const p = computeLivePanchang(2026, 11, 22 + offset, varanasi.lat, varanasi.lon, 330);
    assert.equal(p.weekdayIndex, offset);
    assert.deepEqual(
      p.nightChoghadiya.map((s) => s.type),
      expectedNightByWeekday[offset],
      `Night Choghadiya mismatch for weekday ${offset}`,
    );
  }
});

test('Full Audit 2: DST-aware Panchang & Muhurat sunrise/sunset times for London BST and New York EDT', () => {
  const london = getPanchangCityById('london');
  const newYork = getPanchangCityById('new-york');

  // 15 July 2026: London is on BST (+60), New York is on EDT (-240)
  const lonOffset = getCityUtcOffsetMinutesForDate(london, '2026-07-15', '12:00');
  const nyOffset = getCityUtcOffsetMinutesForDate(newYork, '2026-07-15', '12:00');
  assert.equal(lonOffset, 60);
  assert.equal(nyOffset, -240);

  const pLondon = computeLivePanchang(2026, 7, 15, london.lat, london.lon, lonOffset);
  const pNewYork = computeLivePanchang(2026, 7, 15, newYork.lat, newYork.lon, nyOffset);
  assert.ok(pLondon.sunrise && pLondon.sunset);
  assert.ok(pNewYork.sunrise && pNewYork.sunset);

  // London sunrise on 15 Jul 2026 is ~05:00 AM BST (not 04:00 AM GMT); New York is ~05:37 AM EDT (not 04:37 AM EST)
  assert.ok(formatLocalTime(pLondon.sunrise, lonOffset, 'en').startsWith('05:0'));
  assert.ok(formatLocalTime(pNewYork.sunrise, nyOffset, 'en').startsWith('05:3'));
});

test('Full Audit 3: Astronomical Vikram Samvat transitions across 2020-2030 (including 2026 Kshaya Pratipada & 2029 Adhika Chaitra)', () => {
  const delhi = getPanchangCityById('new-delhi');
  const expectedNewYear: Record<number, [number, number]> = {
    2020: [3, 25],
    2021: [4, 13],
    2022: [4, 2],
    2023: [3, 22],
    2024: [4, 9],
    2025: [3, 30],
    2026: [3, 19],
    2027: [4, 7],
    2028: [3, 27],
    2029: [4, 14],
    2030: [4, 3],
  };

  for (const [yStr, [m, d]] of Object.entries(expectedNewYear)) {
    const y = Number(yStr);
    const prev = new Date(Date.UTC(y, m - 1, d - 1));
    const pBefore = computeLivePanchang(
      prev.getUTCFullYear(),
      prev.getUTCMonth() + 1,
      prev.getUTCDate(),
      delhi.lat,
      delhi.lon,
      330,
    );
    const pOnDay = computeLivePanchang(y, m, d, delhi.lat, delhi.lon, 330);
    assert.equal(pBefore.vikramSamvat, y + 56, `Day before Chaitra Pratipada ${y}`);
    assert.equal(pOnDay.vikramSamvat, y + 57, `Chaitra Pratipada ${y}-${m}-${d}`);
  }
});

test('Full Audit 4: Ashtakoota Varna, Gana, and uncancelled partial Mangal Dosha compatibility', () => {
  const mk = (dateStr: string, timeStr: string) => ({
    name: '',
    dateStr,
    timeStr,
    lat: 28.6139,
    lon: 77.209,
    utcOffsetMinutes: 330,
  });

  // Find clean charts by sign/gana:
  // 1994-08-06 10:15 IST -> Moon in Karka (Brahmin=3, Pushya=Deva)
  // 1994-08-02 10:15 IST -> Moon in Vrishabha (Vaishya=1, Rohini=Manushya)
  // 1994-08-04 10:15 IST -> Moon in Mithuna (Shudra=0, Ardra=Manushya)
  const karkaDeva = mk('1994-08-06', '10:15');
  const vrishabhaManushya = mk('1994-08-02', '10:15');
  const mithunaManushya = mk('1994-08-04', '10:15');

  const kKarka = computeKundli(karkaDeva);
  const kVrishabha = computeKundli(vrishabhaManushya);
  const kMithuna = computeKundli(mithunaManushya);
  assert.equal(kKarka.moonRashiId, 'karka');
  assert.equal(kVrishabha.moonRashiId, 'vrishabha');
  assert.equal(kMithuna.moonRashiId, 'mithuna');

  // Brahmin Groom (3) + Vaishya Bride (1) => Varna = 1; Deva(A) + Manushya(B) => Gana = 6
  const match1 = computeAshtakoota(karkaDeva, vrishabhaManushya);
  assert.equal(match1.kootas.find((k) => k.key === 'varna')?.score, 1);
  assert.equal(match1.kootas.find((k) => k.key === 'gana')?.score, 6);

  // Vaishya Groom (1) + Brahmin Bride (3) => Varna = 0; Manushya(A) + Deva(B) => Gana = 5
  const match2 = computeAshtakoota(vrishabhaManushya, karkaDeva);
  assert.equal(match2.kootas.find((k) => k.key === 'varna')?.score, 0);
  assert.equal(match2.kootas.find((k) => k.key === 'gana')?.score, 5);

  // Shudra Groom (0) + Vaishya Bride (1) => Varna = 0 (old Math.abs===1 bug wrongly gave 1!)
  const match3 = computeAshtakoota(mithunaManushya, vrishabhaManushya);
  assert.equal(match3.kootas.find((k) => k.key === 'varna')?.score, 0);

  // Uncancelled partial Mangal Dosha (1994-12-15 00:30: Mars in Simha 12th from Lagna, no Jupiter aspect)
  // matched with non-Manglik (1994-12-15 06:30: Mars 10th from Lagna) must NOT be marked mangalCompatible
  const partialInput = mk('1994-12-15', '00:30');
  const noneInput = mk('1994-12-15', '06:30');
  const mangalMismatch = computeAshtakoota(partialInput, noneInput);
  assert.equal(mangalMismatch.mangalA.severity, 'partial');
  assert.equal(mangalMismatch.mangalB.severity, 'none');
  assert.equal(mangalMismatch.mangalCompatible, false);
});

test('Full Audit 5: Shani Paya (Murti Nirnaya) computed from Transit Moon at Saturn sign ingress', () => {
  const mkBirth = (dateStr: string) => ({
    name: '',
    dateStr,
    timeStr: '10:15',
    lat: 26.1445,
    lon: 91.7362,
    utcOffsetMinutes: 330,
  });
  const nov2026 = new Date(Date.UTC(2026, 10, 24, 6, 0, 0));

  // Saturn entered Meena (11) on 29 Mar 2025 when Transit Moon was also in Meena (11).
  // House from Natal Moon to Transit Moon (Meena=11):
  // Meena (11) -> 1st -> Gold; Kumbha (10) -> 2nd -> Silver; Makara (9) -> 3rd -> Copper; Dhanu (8) -> 4th -> Iron.
  assert.equal(computeSadeSati(mkBirth('1994-08-24'), nov2026).paya, 'gold');
  assert.equal(computeSadeSati(mkBirth('1994-08-22'), nov2026).paya, 'silver');
  assert.equal(computeSadeSati(mkBirth('1994-08-19'), nov2026).paya, 'copper');
  assert.equal(computeSadeSati(mkBirth('1994-08-17'), nov2026).paya, 'iron');
});

test('Full Audit 6: Numerology non-Latin name handling, leap-day clamping, Nakshatra syllable parity & in-sign DMS', () => {
  const nonLatin = computeNumerology('आरव शर्मा', '1996-05-15');
  assert.equal(nonLatin.hasValidName, false);
  assert.equal(nonLatin.namankCompound, 0);
  assert.equal(nonLatin.namank, null);
  assert.equal(nonLatin.namankPlanet, null);
  assert.equal(nonLatin.mulank, 6);

  const validName = computeNumerology('Aarav Sharma', '1996-05-15');
  assert.equal(validName.hasValidName, true);
  assert.ok(validName.namank !== null && validName.namank >= 1 && validName.namank <= 9);
  assert.ok(validName.namankPlanet !== null);

  // Non-leap century year 1900-02-29 must clamp to 1900-02-28
  const clamped = computeNumerology('Test User', '1900-02-29');
  assert.equal(clamped.birthDateStr, '1900-02-28');
  assert.equal(clamped.mulank, 1); // 2 + 8 = 10 -> 1
  assert.equal(clamped.bhagyank, 4); // 1+9+0+0+0+2+2+8 = 22 -> 4

  // Uttara Bhadrapada (index 25) Pada 4 syllable parity across en / hi / as
  assert.equal(NAKSHATRA_PADA_SYLLABLES.en[25][3], 'Jna');
  assert.equal(NAKSHATRA_PADA_SYLLABLES.hi[25][3], 'ञ');
  assert.equal(NAKSHATRA_PADA_SYLLABLES.as[25][3], 'ঞ');

  // In-sign DMS boundary safety
  assert.equal(formatDMS(29.996), '29°59′');
});

test('Trust, disclaimer transparency, and trilingual orthography checks', () => {
  for (const code of ['en', 'hi', 'as'] as const) {
    const dict = getDictionary(code);
    assert.ok(dict.trustNotice.title.length > 0, `${code}: trustNotice title`);
    assert.deepEqual(
      dict.trustNotice.cards.map((c) => c.id),
      ['belief', 'methodology', 'privacy'],
      `${code}: trustNotice card ids`,
    );
    for (const card of dict.trustNotice.cards) {
      assert.ok(card.title.length > 0 && card.body.length > 40, `${code}: ${card.id} content`);
    }
    assert.ok(dict.infoPages.disclaimer.sections.length >= 4, `${code}: disclaimer sections`);
  }

  // English trust & disclaimer explicitly cover traditional belief, non-scientific nature,
  // no medical/financial/legal substitute, geocentric + Mean Node + birthplace Ascendant,
  // and no false Swiss Ephemeris certification claim.
  const enTrustText = JSON.stringify(TRANSLATIONS.en.trustNotice).toLowerCase();
  const enDisclaimerText = JSON.stringify(TRANSLATIONS.en.infoPages.disclaimer).toLowerCase();
  assert.ok(enTrustText.includes('traditional') && enTrustText.includes('not scientifically established'));
  assert.ok(
    enTrustText.includes('medical') &&
      enTrustText.includes('financial') &&
      enTrustText.includes('legal'),
  );
  assert.ok(
    enTrustText.includes('geocentric') &&
      enTrustText.includes('mean node') &&
      enTrustText.includes('birthplace coordinates'),
  );
  assert.ok(
    enDisclaimerText.includes('not independently certified against swiss ephemeris'),
    'Disclaimer must not falsely claim Swiss Ephemeris verification',
  );

  // Pure Assamese orthography check: zero Bengali ra (U+09B0 'র') in Assamese translations
  const asSerialized = JSON.stringify(TRANSLATIONS.as);
  assert.equal(
    asSerialized.includes('\u09B0'),
    false,
    'Assamese dictionary must use Assamese ৰ (U+09F0), never Bengali র (U+09B0)',
  );
});

// ============================================================================
// UNIVERSAL BIRTHPLACE SELECTOR TESTS
// ============================================================================

test('Birthplace 1: Searchable preset selector preserves all 18 cities and matches Guwahati & Dibrugarh across languages', () => {
  assert.equal(PANCHANG_CITIES.length, 18);
  assert.equal(searchPresetCities('').length, 18);

  const ghyEn = searchPresetCities('Guwahati');
  assert.equal(ghyEn.length, 1);
  assert.equal(ghyEn[0].id, 'guwahati');

  const dbrEn = searchPresetCities('Dibrugarh');
  assert.equal(dbrEn.length, 1);
  assert.equal(dbrEn[0].id, 'dibrugarh');

  const assamMatches = searchPresetCities('Assam').map((c) => c.id);
  assert.ok(assamMatches.includes('guwahati'));
  assert.ok(assamMatches.includes('dibrugarh'));

  // Hindi and Assamese native script searches
  assert.ok(searchPresetCities('গুৱাহাটী').some((c) => c.id === 'guwahati'));
  assert.ok(searchPresetCities('डिब्रूगढ़').some((c) => c.id === 'dibrugarh'));

  // Guwahati vs Dibrugarh produce distinct sidereal Ascendants and Sunrise/Sunset times
  const ghyForm = createDefaultBirthFormState({
    dateStr: '1996-05-15',
    timeStr: '08:30',
    cityId: 'guwahati',
  });
  const dbrForm = createDefaultBirthFormState({
    dateStr: '1996-05-15',
    timeStr: '08:30',
    cityId: 'dibrugarh',
  });
  const ghyInput = formStateToBirthInput(ghyForm);
  const dbrInput = formStateToBirthInput(dbrForm);
  const ghyKundli = computeKundli(ghyInput);
  const dbrKundli = computeKundli(dbrInput);
  assert.ok(
    Math.abs(ghyKundli.ascendantLon - dbrKundli.ascendantLon) > 2.0,
    'Dibrugarh (~3.18° east of Guwahati) must produce a meaningfully distinct Ascendant',
  );

  const ghyP = computeLivePanchang(2026, 5, 15, ghyInput.lat, ghyInput.lon, 330);
  const dbrP = computeLivePanchang(2026, 5, 15, dbrInput.lat, dbrInput.lon, 330);
  assert.ok(ghyP.sunrise && dbrP.sunrise);
  // Dibrugarh is further east & north -> sunrise is earlier than Guwahati by > 10 minutes
  assert.ok(ghyP.sunrise.getTime() - dbrP.sunrise.getTime() > 10 * 60 * 1000);
});

test('Birthplace 2: Custom village (Majuli) resolves exact coordinates without falling back to Guwahati', () => {
  const majuliSelection = createCustomBirthplace({
    placeName: 'Majuli',
    district: 'Majuli',
    state: 'Assam',
    country: 'India',
    latValue: '26.9500',
    latDir: 'N',
    lonValue: '94.1667',
    lonDir: 'E',
    ianaTimeZone: 'Asia/Kolkata',
  });

  const validation = validateBirthplaceSelection(majuliSelection, '1996-05-15', '08:30', 'en');
  assert.equal(validation.valid, true);
  assert.ok(validation.resolved);
  assert.equal(validation.resolved.mode, 'custom');
  // Deduplicates identical village & district names cleanly
  assert.equal(validation.resolved.displayName, 'Majuli, Assam, India');
  assert.equal(validation.resolved.lat, 26.95);
  assert.equal(validation.resolved.lon, 94.1667);
  assert.equal(validation.resolved.utcOffsetMinutes, 330);
  assert.equal(validation.resolved.coordinatesLabel, '26.9500° N, 94.1667° E');

  const majuliForm = createDefaultBirthFormState({
    dateStr: '1996-05-15',
    timeStr: '08:30',
    birthplace: majuliSelection,
  });
  const guwahatiForm = createDefaultBirthFormState({
    dateStr: '1996-05-15',
    timeStr: '08:30',
    cityId: 'guwahati',
  });

  const majuliInput = formStateToBirthInput(majuliForm);
  const majuliKundli = computeKundli(majuliInput);
  const guwahatiKundli = computeKundli(formStateToBirthInput(guwahatiForm));

  assert.equal(majuliInput.lat, 26.95);
  assert.equal(majuliInput.lon, 94.1667);
  assert.ok(
    Math.abs(majuliKundli.ascendantLon - guwahatiKundli.ascendantLon) > 1.5,
    'Custom Majuli village must compute Ascendant from Majuli coordinates, never Guwahati',
  );
});

test('Birthplace 3: Missing or out-of-range custom coordinates are rejected with zero silent fallback to Guwahati', () => {
  const emptyCustom = createCustomBirthplace(createEmptyCustomBirthplace({ placeName: 'Majuli' }));
  const emptyCheck = validateBirthplaceSelection(emptyCustom, '1996-05-15', '08:30', 'en');
  assert.equal(emptyCheck.valid, false);
  assert.equal(emptyCheck.resolved, null);
  assert.equal(emptyCheck.errors.latMissing, true);
  assert.equal(emptyCheck.errors.lonMissing, true);

  const emptyForm = createDefaultBirthFormState({
    dateStr: '1996-05-15',
    timeStr: '08:30',
    birthplace: emptyCustom,
  });
  assert.equal(validateBirthFormState(emptyForm, 'en').valid, false);
  assert.equal(formStateToBirthInputOrNull(emptyForm), null);
  assert.throws(() => formStateToBirthInput(emptyForm));

  // Missing longitude only
  const missingLon = createCustomBirthplace({
    placeName: 'Barpeta',
    latValue: '26.3229',
    latDir: 'N',
    lonValue: '',
    lonDir: 'E',
    ianaTimeZone: 'Asia/Kolkata',
  });
  const missingLonCheck = validateBirthplaceSelection(missingLon, '1996-05-15', '08:30', 'en');
  assert.equal(missingLonCheck.valid, false);
  assert.equal(missingLonCheck.resolved, null);
  assert.equal(missingLonCheck.errors.latMissing, undefined);
  assert.equal(missingLonCheck.errors.lonMissing, true);

  // Out-of-range latitude (95° N) and longitude (185° E)
  const outOfRange = createCustomBirthplace({
    placeName: 'Invalid Coords Place',
    latValue: '95',
    latDir: 'N',
    lonValue: '185',
    lonDir: 'E',
    ianaTimeZone: 'UTC',
  });
  const rangeCheck = validateBirthplaceSelection(outOfRange, '1996-05-15', '08:30', 'en');
  assert.equal(rangeCheck.valid, false);
  assert.equal(rangeCheck.resolved, null);
  assert.equal(rangeCheck.errors.latInvalid, true);
  assert.equal(rangeCheck.errors.lonInvalid, true);

  // Invalid IANA timezone string
  const badTz = createCustomBirthplace({
    placeName: 'Test Town',
    latValue: '26.0',
    latDir: 'N',
    lonValue: '91.0',
    lonDir: 'E',
    ianaTimeZone: 'Mars/Olympus_Mons',
  });
  const badTzCheck = validateBirthplaceSelection(badTz, '1996-05-15', '08:30', 'en');
  assert.equal(badTzCheck.valid, false);
  assert.equal(badTzCheck.resolved, null);
  assert.equal(badTzCheck.errors.timezoneInvalid, true);
});

test('Birthplace 4: Southern and Western hemisphere coordinates & signed/hemisphere parsing', () => {
  // Signed inputs with matching hemisphere must NOT double-negate
  assert.equal(parseSignedCoordinate('34.6037', 'S'), -34.6037);
  assert.equal(parseSignedCoordinate('-34.6037', 'S'), -34.6037);
  assert.equal(parseSignedCoordinate('58.3816', 'W'), -58.3816);
  assert.equal(parseSignedCoordinate('-58.3816', 'W'), -58.3816);
  assert.equal(parseSignedCoordinate('0', 'N'), 0);
  assert.equal(parseSignedCoordinate('', 'N'), null);

  // Sydney, Australia (Southern + Eastern hemisphere, Southern Hemisphere DST)
  const sydney = createCustomBirthplace({
    placeName: 'Sydney',
    state: 'New South Wales',
    country: 'Australia',
    latValue: '33.8688',
    latDir: 'S',
    lonValue: '151.2093',
    lonDir: 'E',
    ianaTimeZone: 'Australia/Sydney',
  });
  const sydneySummer = validateBirthplaceSelection(sydney, '1995-01-15', '10:00', 'en');
  const sydneyWinter = validateBirthplaceSelection(sydney, '1995-07-15', '10:00', 'en');
  assert.equal(sydneySummer.valid, true);
  assert.equal(sydneyWinter.valid, true);
  assert.equal(sydneySummer.resolved!.lat, -33.8688);
  assert.equal(sydneySummer.resolved!.lon, 151.2093);
  assert.equal(sydneySummer.resolved!.utcOffsetMinutes, 660); // AEDT UTC+11:00
  assert.equal(sydneyWinter.resolved!.utcOffsetMinutes, 600); // AEST UTC+10:00
  assert.equal(sydneySummer.resolved!.coordinatesLabel, '33.8688° S, 151.2093° E');

  // Verify Kundli & Panchang compute cleanly for Sydney
  const sydneyKundli = computeKundli(
    formStateToBirthInput(
      createDefaultBirthFormState({ dateStr: '1995-01-15', timeStr: '10:00', birthplace: sydney }),
    ),
  );
  assert.ok(sydneyKundli.ascendantLon >= 0 && sydneyKundli.ascendantLon < 360);
  const sydneyPanchang = computeLivePanchang(2026, 1, 15, -33.8688, 151.2093, 660);
  assert.ok(sydneyPanchang.sunrise && sydneyPanchang.sunset);

  // Buenos Aires, Argentina (Southern + Western hemisphere)
  const buenosAires = createCustomBirthplace({
    placeName: 'Buenos Aires',
    country: 'Argentina',
    latValue: '34.6037',
    latDir: 'S',
    lonValue: '58.3816',
    lonDir: 'W',
    ianaTimeZone: 'America/Argentina/Buenos_Aires',
  });
  const baRes = validateBirthplaceSelection(buenosAires, '1998-06-21', '14:30', 'en');
  assert.equal(baRes.valid, true);
  assert.equal(baRes.resolved!.lat, -34.6037);
  assert.equal(baRes.resolved!.lon, -58.3816);
  assert.equal(baRes.resolved!.utcOffsetMinutes, -180); // UTC-03:00
  assert.equal(baRes.resolved!.coordinatesLabel, '34.6037° S, 58.3816° W');

  const baKundli = computeKundli(
    formStateToBirthInput(
      createDefaultBirthFormState({
        dateStr: '1998-06-21',
        timeStr: '14:30',
        birthplace: buenosAires,
      }),
    ),
  );
  assert.ok(baKundli.ascendantLon >= 0 && baKundli.ascendantLon < 360);
});

test('Birthplace 5: Historical timezone rules (pre-1906 India LMT, 1943 War Time, UK BST, US EDT) and pure Assamese UI', () => {
  // Pre-1906 India Local Mean Time for a custom village (Majuli: 94.1667° E -> +377 min)
  const pre1906 = resolveIanaUtcOffsetMinutes('Asia/Kolkata', '1863-01-12', '06:30', 94.1667);
  assert.equal(pre1906.isHistoricalLmt, true);
  assert.equal(pre1906.offsetMinutes, Math.round(94.1667 * 4)); // +377 min

  // 1943 India War Time (UTC+06:30 = +390 min)
  const warTime = resolveIanaUtcOffsetMinutes('Asia/Kolkata', '1943-08-15', '12:00', 91.7362);
  assert.equal(warTime.isHistoricalLmt, false);
  assert.equal(warTime.offsetMinutes, 390);

  // 1990 London BST (+60) vs GMT (0)
  assert.equal(resolveIanaUtcOffsetMinutes('Europe/London', '1990-07-15', '12:00', -0.1276).offsetMinutes, 60);
  assert.equal(resolveIanaUtcOffsetMinutes('Europe/London', '1990-01-15', '12:00', -0.1276).offsetMinutes, 0);

  // 1996 New York EDT (-240) vs EST (-300)
  assert.equal(resolveIanaUtcOffsetMinutes('America/New_York', '1996-07-15', '12:00', -74.006).offsetMinutes, -240);
  assert.equal(resolveIanaUtcOffsetMinutes('America/New_York', '1996-01-15', '12:00', -74.006).offsetMinutes, -300);

  // Preset wrapper also resolves date-specific offsets cleanly
  const presetLondonSummer = validateBirthplaceSelection(
    createPresetBirthplace('london'),
    '1990-07-15',
    '12:00',
    'en',
  );
  assert.equal(presetLondonSummer.valid, true);
  assert.equal(presetLondonSummer.resolved!.utcOffsetMinutes, 60);

  // Global IANA timezone list is populated
  const tzList = getAvailableIanaTimeZones();
  assert.ok(tzList.length >= 50);
  assert.ok(tzList.some((tz) => tz.iana === 'Asia/Kolkata'));
  assert.ok(tzList.some((tz) => tz.iana === 'Australia/Sydney'));
  assert.ok(tzList.some((tz) => tz.iana === 'America/Argentina/Buenos_Aires'));

  // Pure Assamese orthography check on BIRTHPLACE_UI.as: zero Bengali ra (U+09B0 'র')
  const asBpSerialized = JSON.stringify(BIRTHPLACE_UI.as);
  assert.equal(
    asBpSerialized.includes('\u09B0'),
    false,
    'BIRTHPLACE_UI.as must use pure Assamese ৰ (U+09F0), never Bengali র (U+09B0)',
  );
});

test('Birthplace Regression 1: Switching from preset Guwahati to custom Sivasagar without coordinates immediately clears stale results and blocks calculation', () => {
  const guwahatiForm = createDefaultBirthFormState({
    dateStr: '1996-05-15',
    timeStr: '08:30',
    cityId: 'guwahati',
  });

  // Initial state: Guwahati preset is valid and computed
  const initialPayload = buildValidatedCalculationPayload(guwahatiForm, 'en');
  assert.ok(initialPayload);
  assert.equal(initialPayload.resolved.mode, 'preset');
  assert.equal(initialPayload.resolved.presetCityId, 'guwahati');
  assert.equal(initialPayload.resolved.displayName, 'Guwahati, Assam');
  assert.equal(initialPayload.input.lat, 26.1445);
  assert.equal(initialPayload.input.lon, 91.7362);

  // User selects "My birthplace is not listed" and types "Sivasagar, Assam, India" without coordinates
  const sivasagarIncomplete = {
    ...guwahatiForm,
    birthplace: createCustomBirthplace(
      {
        placeName: 'Sivasagar',
        state: 'Assam',
        country: 'India',
        latValue: '',
        latDir: 'N',
        lonValue: '',
        lonDir: 'E',
        ianaTimeZone: 'Asia/Kolkata',
      },
      'guwahati',
    ),
  };

  assert.equal(hasBirthplaceChanged(guwahatiForm.birthplace, sivasagarIncomplete.birthplace), true);

  // 1) Immediately clears previously calculated Guwahati result
  const submittedAfterChange = reconcileSubmittedFormOnChange(
    guwahatiForm,
    sivasagarIncomplete,
    guwahatiForm,
  );
  assert.equal(
    submittedAfterChange,
    null,
    'Switching from preset Guwahati to custom Sivasagar must immediately clear submittedForm',
  );

  // 2) Blocks calculation until valid latitude & longitude are supplied (zero fallback to Guwahati)
  const blockedPayload = buildValidatedCalculationPayload(sivasagarIncomplete, 'en');
  assert.equal(
    blockedPayload,
    null,
    'Incomplete custom birthplace must never resolve or fall back to Guwahati',
  );
  assert.equal(buildValidatedCalculationPayload(submittedAfterChange, 'en'), null);

  // 3) Once user supplies valid Sivasagar coordinates, calculation succeeds with exact Sivasagar metadata
  const sivasagarValid = {
    ...sivasagarIncomplete,
    birthplace: createCustomBirthplace(
      {
        placeName: 'Sivasagar',
        state: 'Assam',
        country: 'India',
        latValue: '26.9826',
        latDir: 'N',
        lonValue: '94.6425',
        lonDir: 'E',
        ianaTimeZone: 'Asia/Kolkata',
      },
      'guwahati',
    ),
  };

  const validPayload = buildValidatedCalculationPayload(sivasagarValid, 'en');
  assert.ok(validPayload);
  assert.equal(validPayload.selection, sivasagarValid.birthplace);
  assert.equal(validPayload.resolved.mode, 'custom');
  assert.equal(validPayload.resolved.presetCityId, null);
  assert.equal(validPayload.resolved.displayName, 'Sivasagar, Assam, India');
  assert.equal(validPayload.resolved.coordinatesLabel, '26.9826° N, 94.6425° E');
  assert.equal(validPayload.input.lat, 26.9826);
  assert.equal(validPayload.input.lon, 94.6425);
  assert.equal(validPayload.input.utcOffsetMinutes, 330);
  assert.equal(
    assertBirthplaceMatchesCalculation(
      validPayload.selection,
      validPayload.resolved,
      validPayload.input,
    ),
    true,
  );

  // Verify Mangal Dosha, Kundli, Sade Sati, and Nakshatra calculators all accept the validated Sivasagar payload
  const mangal = computeMangalDosha(validPayload.input);
  const kundli = computeKundli(validPayload.input);
  const sadeSati = computeSadeSati(validPayload.input);
  const nakshatra = computeNakshatraDetails(validPayload.input);
  assert.ok(mangal.fromLagnaHouse >= 1 && mangal.fromLagnaHouse <= 12);
  assert.ok(kundli.ascendantLon >= 0 && kundli.ascendantLon < 360);
  assert.ok(sadeSati.houseFromMoon >= 1 && sadeSati.houseFromMoon <= 12);
  assert.ok(nakshatra.nakshatraIndex >= 0 && nakshatra.nakshatraIndex < 27);
  // Sivasagar is ~2.9° east of Guwahati -> distinct sidereal Ascendant
  const guwahatiKundli = computeKundli(initialPayload.input);
  assert.ok(
    Math.abs(kundli.ascendantLon - guwahatiKundli.ascendantLon) > 2.0,
    'Sivasagar calculation must use Sivasagar coordinates, not Guwahati',
  );
});

test('Birthplace Regression 2: Any preset or custom birthplace change clears results & coordinate-match assertion rejects fallbacks', () => {
  const guwahatiForm = createDefaultBirthFormState({ cityId: 'guwahati' });
  const dibrugarhForm = createDefaultBirthFormState({ cityId: 'dibrugarh' });

  // Changing preset city clears previously submitted result immediately
  assert.equal(
    reconcileSubmittedFormOnChange(guwahatiForm, dibrugarhForm, guwahatiForm),
    null,
  );

  // Editing an unrelated field (name) without changing birthplace preserves the submitted form
  const renamedGuwahati = { ...guwahatiForm, name: 'Aarav' };
  assert.equal(
    areBirthplaceSelectionsEqual(guwahatiForm.birthplace, renamedGuwahati.birthplace),
    true,
  );
  assert.equal(
    reconcileSubmittedFormOnChange(guwahatiForm, renamedGuwahati, guwahatiForm),
    guwahatiForm,
  );

  // Editing a custom location's longitude clears previously submitted custom result immediately
  const customA = createDefaultBirthFormState({
    birthplace: createCustomBirthplace({
      placeName: 'Sivasagar',
      latValue: '26.9826',
      latDir: 'N',
      lonValue: '94.6425',
      lonDir: 'E',
      ianaTimeZone: 'Asia/Kolkata',
    }),
  });
  const customB = createDefaultBirthFormState({
    birthplace: createCustomBirthplace({
      placeName: 'Sivasagar',
      latValue: '26.9826',
      latDir: 'N',
      lonValue: '94.6500',
      lonDir: 'E',
      ianaTimeZone: 'Asia/Kolkata',
    }),
  });
  assert.equal(reconcileSubmittedFormOnChange(customA, customB, customA), null);

  // assertBirthplaceMatchesCalculation rejects mismatched preset/custom fallback or altered coordinates
  const ghyPayload = buildValidatedCalculationPayload(guwahatiForm, 'en')!;
  assert.equal(
    assertBirthplaceMatchesCalculation(customA.birthplace, ghyPayload.resolved, ghyPayload.input),
    false,
    'Custom selection must never pass assertion with preset Guwahati resolved metadata',
  );
  const customPayload = buildValidatedCalculationPayload(customA, 'en')!;
  assert.equal(
    assertBirthplaceMatchesCalculation(customPayload.selection, customPayload.resolved, {
      lat: 26.1445,
      lon: 91.7362,
      utcOffsetMinutes: 330,
    }),
    false,
    'Custom Sivasagar selection must reject Guwahati coordinates passed into calculation',
  );
  assert.equal(
    assertBirthplaceMatchesCalculation(customPayload.selection, customPayload.resolved, {
      lat: customPayload.resolved.lat,
      lon: customPayload.resolved.lon,
      utcOffsetMinutes: 0,
    }),
    false,
    'Mismatched UTC offset must fail assertion',
  );
});
test('Kundli Regression: Changing birth date or birth time clears stale results', () => {
  const original = createDefaultBirthFormState({
    dateStr: '1996-05-15',
    timeStr: '08:30',
    cityId: 'guwahati',
  });

  const changedDate = {
    ...original,
    dateStr: '1996-05-16',
  };

  assert.equal(
    reconcileSubmittedFormOnChange(original, changedDate, original),
    null,
    'Changing birth date must clear previous Kundli results',
  );

  const changedTime = {
    ...original,
    timeStr: '09:30',
  };

  assert.equal(
    reconcileSubmittedFormOnChange(original, changedTime, original),
    null,
    'Changing birth time must clear previous Kundli results',
  );
});
test('Birthplace Regression 3: Kundli Matching clears stale pair results when either Partner A or Partner B changes birthplace', () => {
  const partnerA = createDefaultBirthFormState({
    dateStr: '1994-08-21',
    timeStr: '07:15',
    cityId: 'varanasi',
  });
  const partnerB = createDefaultBirthFormState({
    dateStr: '1996-11-04',
    timeStr: '14:40',
    cityId: 'guwahati',
  });
  const initialPair = { a: partnerA, b: partnerB };

  // Partner B switches to custom "Sivasagar, Assam, India" without coordinates
  const partnerBIncomplete = {
    ...partnerB,
    birthplace: createCustomBirthplace({
      placeName: 'Sivasagar',
      state: 'Assam',
      country: 'India',
      latValue: '',
      latDir: 'N',
      lonValue: '',
      lonDir: 'E',
      ianaTimeZone: 'Asia/Kolkata',
    }),
  };

  assert.equal(
    reconcileSubmittedPairOnChange(partnerA, partnerA, partnerB, partnerBIncomplete, initialPair),
    null,
    'Changing Partner B birthplace must immediately clear Kundli Matching results',
  );
  assert.equal(buildValidatedCalculationPayload(partnerBIncomplete, 'en'), null);

  // Partner A switches to custom "Tezpur, Assam, India" without coordinates
  const partnerAIncomplete = {
    ...partnerA,
    birthplace: createCustomBirthplace({
      placeName: 'Tezpur',
      state: 'Assam',
      country: 'India',
      latValue: '',
      latDir: 'N',
      lonValue: '',
      lonDir: 'E',
      ianaTimeZone: 'Asia/Kolkata',
    }),
  };
  assert.equal(
    reconcileSubmittedPairOnChange(partnerA, partnerAIncomplete, partnerB, partnerB, initialPair),
    null,
    'Changing Partner A birthplace must immediately clear Kundli Matching results',
  );
  assert.equal(buildValidatedCalculationPayload(partnerAIncomplete, 'en'), null);

  // Once Partner B completes valid Sivasagar coordinates, both partners validate and compute cleanly
  const partnerBValid = {
    ...partnerB,
    birthplace: createCustomBirthplace({
      placeName: 'Sivasagar',
      state: 'Assam',
      country: 'India',
      latValue: '26.9826',
      latDir: 'N',
      lonValue: '94.6425',
      lonDir: 'E',
      ianaTimeZone: 'Asia/Kolkata',
    }),
  };
  const payloadA = buildValidatedCalculationPayload(partnerA, 'en');
  const payloadB = buildValidatedCalculationPayload(partnerBValid, 'en');
  assert.ok(payloadA && payloadB);
  assert.equal(payloadA.resolved.presetCityId, 'varanasi');
  assert.equal(payloadB.resolved.mode, 'custom');
  assert.equal(payloadB.resolved.presetCityId, null);
  assert.equal(payloadB.resolved.displayName, 'Sivasagar, Assam, India');
  const match = computeAshtakoota(payloadA.input, payloadB.input);
  assert.ok(match.totalScore >= 0 && match.totalScore <= 36);
});

test('Birthplace Regression 4: Custom coordinates with N/S/E/W suffixes, numeric storage, and IANA timezone normalization (Nalbari & Barpeta Kundli Matching)', () => {
  // Exact reproduction reported for Partner A (Nalbari) & Partner B (Barpeta)
  const partnerASelection = createCustomBirthplace(
    {
      placeName: 'Nalbari',
      state: 'Assam',
      country: 'India',
      latValue: '26.4429 N',
      latDir: 'N',
      lonValue: '91.4410 E',
      lonDir: 'E',
      ianaTimeZone: 'kolkata',
    },
    'varanasi',
  );

  // Normalized custom fields: clean text, numeric decimal degrees, canonical Asia/Kolkata timezone
  assert.equal(partnerASelection.custom.latValue, '26.4429');
  assert.equal(partnerASelection.custom.latDir, 'N');
  assert.equal(partnerASelection.custom.latitude, 26.4429);
  assert.equal(partnerASelection.custom.lonValue, '91.4410');
  assert.equal(partnerASelection.custom.lonDir, 'E');
  assert.equal(partnerASelection.custom.longitude, 91.441);
  assert.equal(partnerASelection.custom.ianaTimeZone, 'Asia/Kolkata');

  const partnerBSelection = createCustomBirthplace(
    {
      placeName: 'Barpeta',
      state: 'Assam',
      country: 'India',
      latValue: ' 26.330421° N ',
      latDir: 'S', // deliberate opposite default to verify explicit N overrides it
      lonValue: ' 91.004051 E ',
      lonDir: 'W', // deliberate opposite default to verify explicit E overrides it
      ianaTimeZone: 'Kolkata',
    },
    'guwahati',
  );

  assert.equal(partnerBSelection.custom.latValue, '26.330421');
  assert.equal(partnerBSelection.custom.latDir, 'N');
  assert.equal(partnerBSelection.custom.latitude, 26.330421);
  assert.equal(partnerBSelection.custom.lonValue, '91.004051');
  assert.equal(partnerBSelection.custom.lonDir, 'E');
  assert.equal(partnerBSelection.custom.longitude, 91.004051);
  assert.equal(partnerBSelection.custom.ianaTimeZone, 'Asia/Kolkata');

  // Also test raw un-normalized state (e.g., pasted directly before field cleanup) passes validator
  const rawPartnerA = {
    mode: 'custom' as const,
    presetCityId: 'varanasi' as const,
    custom: {
      placeName: 'Nalbari',
      district: '',
      state: 'Assam',
      country: 'India',
      latValue: '26.4429 N',
      latDir: 'N' as const,
      lonValue: '91.4410 E',
      lonDir: 'E' as const,
      ianaTimeZone: 'Asia/Kolkata',
    },
  };
  const rawValA = validateBirthplaceSelection(rawPartnerA, '1994-08-21', '07:15', 'en');
  assert.equal(rawValA.valid, true);
  assert.deepEqual(rawValA.errors, {});
  assert.ok(rawValA.resolved);
  assert.equal(rawValA.resolved.mode, 'custom');
  assert.equal(rawValA.resolved.presetCityId, null);
  assert.equal(rawValA.resolved.displayName, 'Nalbari, Assam, India');
  assert.equal(rawValA.resolved.lat, 26.4429);
  assert.equal(rawValA.resolved.lon, 91.441);
  assert.equal(rawValA.resolved.ianaTimeZone, 'Asia/Kolkata');
  assert.equal(rawValA.resolved.utcOffsetMinutes, 330);
  assert.equal(rawValA.resolved.coordinatesLabel, '26.4429° N, 91.4410° E');

  const formA = createDefaultBirthFormState({
    name: 'Partner A',
    dateStr: '1994-08-21',
    timeStr: '07:15',
    birthplace: partnerASelection,
  });
  const formB = createDefaultBirthFormState({
    name: 'Partner B',
    dateStr: '1996-11-04',
    timeStr: '14:40',
    birthplace: partnerBSelection,
  });

  const payloadA = buildValidatedCalculationPayload(formA, 'en');
  const payloadB = buildValidatedCalculationPayload(formB, 'en');
  assert.ok(payloadA, 'Partner A (Nalbari) must produce a valid calculation payload');
  assert.ok(payloadB, 'Partner B (Barpeta) must produce a valid calculation payload');

  assert.equal(payloadA.resolved.mode, 'custom');
  assert.equal(payloadA.resolved.presetCityId, null);
  assert.equal(payloadA.resolved.displayName, 'Nalbari, Assam, India');
  assert.equal(payloadA.resolved.ianaTimeZone, 'Asia/Kolkata');
  assert.equal(payloadA.input.lat, 26.4429);
  assert.equal(payloadA.input.lon, 91.441);
  assert.equal(payloadA.input.utcOffsetMinutes, 330);
  assert.equal(
    assertBirthplaceMatchesCalculation(payloadA.selection, payloadA.resolved, payloadA.input),
    true,
  );

  assert.equal(payloadB.resolved.mode, 'custom');
  assert.equal(payloadB.resolved.presetCityId, null);
  assert.equal(payloadB.resolved.displayName, 'Barpeta, Assam, India');
  assert.equal(payloadB.resolved.ianaTimeZone, 'Asia/Kolkata');
  assert.equal(payloadB.input.lat, 26.330421);
  assert.equal(payloadB.input.lon, 91.004051);
  assert.equal(payloadB.input.utcOffsetMinutes, 330);
  assert.equal(
    assertBirthplaceMatchesCalculation(payloadB.selection, payloadB.resolved, payloadB.input),
    true,
  );

  // Full Ashtakoota matching succeeds with exact custom partner coordinates
  const match = computeAshtakoota(payloadA.input, payloadB.input);
  assert.equal(match.kootas.length, 8);
  assert.ok(match.totalScore >= 0 && match.totalScore <= 36);

  // Hemisphere sign rules: N/E positive, S/W negative
  assert.equal(parseSignedCoordinate('26.4429 N', 'S', 'lat'), 26.4429);
  assert.equal(parseSignedCoordinate('91.4410 E', 'W', 'lon'), 91.441);
  assert.equal(parseSignedCoordinate('33.8688 S', 'N', 'lat'), -33.8688);
  assert.equal(parseSignedCoordinate('58.3816 W', 'E', 'lon'), -58.3816);
  assert.equal(parseSignedCoordinate('-33.8688', 'N', 'lat'), -33.8688);
  assert.equal(parseSignedCoordinate('−58.3816', 'E', 'lon'), -58.3816);
  assert.equal(parseSignedCoordinate('-33.8688 S', 'S', 'lat'), -33.8688);

  // Wrong-axis hemisphere letters & contradictory signs must be rejected cleanly
  assert.equal(parseCoordinateInput('26.4429 E', 'N', 'lat'), null);
  assert.equal(parseCoordinateInput('91.4410 N', 'E', 'lon'), null);
  assert.equal(parseCoordinateInput('-26.4429 N', 'N', 'lat'), null);
  assert.equal(parseCoordinateInput('+33.8688 S', 'S', 'lat'), null);

  // Timezone normalization to canonical IANA identifiers (never storing Kolkata/kolkata)
  assert.equal(normalizeIanaTimeZone('kolkata'), 'Asia/Kolkata');
  assert.equal(normalizeIanaTimeZone('Kolkata'), 'Asia/Kolkata');
  assert.equal(normalizeIanaTimeZone('asia/kolkata'), 'Asia/Kolkata');
  assert.equal(normalizeIanaTimeZone('Asia/Calcutta'), 'Asia/Kolkata');
  assert.equal(normalizeIanaTimeZone('IST'), 'Asia/Kolkata');
  assert.equal(normalizeIanaTimeZone('London'), 'Europe/London');
  assert.equal(normalizeIanaTimeZone('Sydney'), 'Australia/Sydney');
  assert.equal(normalizeIanaTimeZone('Mars/Olympus_Mons'), 'Mars/Olympus_Mons');

  // Invalid timezone still rejected and never falls back to Guwahati
  const invalidTzSel = createCustomBirthplace({
    placeName: 'Nalbari',
    latValue: '26.4429 N',
    lonValue: '91.4410 E',
    ianaTimeZone: 'Mars/Olympus_Mons',
  });
  const invalidTzRes = validateBirthplaceSelection(invalidTzSel, '1994-08-21', '07:15', 'en');
  assert.equal(invalidTzRes.valid, false);
  assert.equal(invalidTzRes.errors.timezoneInvalid, true);
  assert.equal(invalidTzRes.resolved, null);
});




test('Mangal Dosha: Jupiter conjunction cancels Dosha', () => {
  const kundli = {
    planets: [
      { id: 'mars', house: 1, rashiIndex: 0, rashiId: 'mesha', degreeInSign: 10 },
      { id: 'moon', rashiIndex: 11 },
      { id: 'venus', rashiIndex: 11 },
      { id: 'jupiter', rashiIndex: 0 },
    ],
  } as any;

  const result = evaluateMangalDoshaFromKundli(kundli);

  assert.ok(result.cancellations.includes('jupiter_conjunction_or_aspect'));
  assert.equal(result.severity, 'cancelled');
});

test('Mangal Dosha: classical sign-house exception cancels Dosha', () => {
  const kundli = {
    planets: [
      { id: 'mars', house: 2, rashiIndex: 2, rashiId: 'mithuna', degreeInSign: 10 },
      { id: 'moon', rashiIndex: 0 },
      { id: 'venus', rashiIndex: 0 },
      { id: 'jupiter', rashiIndex: 1 },
    ],
  } as any;

  const result = evaluateMangalDoshaFromKundli(kundli);

  assert.ok(result.cancellations.includes('classical_sign_exception'));
  assert.equal(result.severity, 'cancelled');
});


test('Panchang: Day and night Choghadiya sequences are correct for all seven weekdays', () => {
  const expectedDay = [
    ['udveg', 'char', 'labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg'],
    ['amrit', 'kaal', 'shubh', 'rog', 'udveg', 'char', 'labh', 'amrit'],
    ['rog', 'udveg', 'char', 'labh', 'amrit', 'kaal', 'shubh', 'rog'],
    ['labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg', 'char', 'labh'],
    ['shubh', 'rog', 'udveg', 'char', 'labh', 'amrit', 'kaal', 'shubh'],
    ['char', 'labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg', 'char'],
    ['kaal', 'shubh', 'rog', 'udveg', 'char', 'labh', 'amrit', 'kaal'],
  ];

  const expectedNight = [
    ['shubh', 'amrit', 'char', 'rog', 'kaal', 'labh', 'udveg', 'shubh'],
    ['char', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'char'],
    ['kaal', 'labh', 'udveg', 'shubh', 'amrit', 'char', 'rog', 'kaal'],
    ['udveg', 'shubh', 'amrit', 'char', 'rog', 'kaal', 'labh', 'udveg'],
    ['amrit', 'char', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit'],
    ['rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'char', 'rog'],
    ['labh', 'udveg', 'shubh', 'amrit', 'char', 'rog', 'kaal', 'labh'],
  ];

  for (let weekday = 0; weekday < 7; weekday++) {
    const result = computeLivePanchang(
      2026, 12, 6 + weekday,
      26.1445, 91.7362, 330,
    );

    assert.equal(result.weekdayIndex, weekday);
    assert.deepEqual(result.dayChoghadiya.map(s => s.type), expectedDay[weekday]);
    assert.deepEqual(result.nightChoghadiya.map(s => s.type), expectedNight[weekday]);
  }
});


test('Panchang: Rahu Kaal, Yamaganda and Gulika use correct weekday slots', () => {
  const expectedRahu = [7, 1, 6, 4, 5, 3, 2];
  const expectedYamaganda = [4, 3, 2, 1, 0, 6, 5];
  const expectedGulika = [6, 5, 4, 3, 2, 1, 0];

  for (let weekday = 0; weekday < 7; weekday++) {
    const result = computeLivePanchang(
      2026, 12, 6 + weekday,
      26.1445, 91.7362, 330,
    );

    assert.ok(result.sunrise && result.sunset);
    const dayEighth = (result.sunset.getTime() - result.sunrise.getTime()) / 8;

    const getSlot = (period: { start: Date; end: Date } | null) => {
      assert.ok(period, 'Expected period to exist');
      return Math.round(
        (period.start.getTime() - result.sunrise!.getTime()) / dayEighth,
      );
    };

    assert.equal(result.weekdayIndex, weekday);
    assert.equal(getSlot(result.rahuKaal), expectedRahu[weekday]);
    assert.equal(getSlot(result.yamaganda), expectedYamaganda[weekday]);
    assert.equal(getSlot(result.gulikaKaal), expectedGulika[weekday]);
  }
});
test('Gajakesari Yoga is detected when Jupiter is in a Kendra from Moon', () => {
  const kundli = {
    ascendantRashiIndex: 2,
    planets: [
      {
        id: 'moon',
        rashiIndex: 0,
        house: 1,
        dignity: 'own',
      },
      {
        id: 'jupiter',
        rashiIndex: 3,
        house: 4,
        dignity: 'friendly',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'gajakesari'),
    'Expected Gajakesari Yoga to be detected',
  );
});
test('Ruchaka Yoga is detected when Mars is strong in a Kendra', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'mars',
        rashiIndex: 0,
        house: 1,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'ruchaka'),
    'Expected Ruchaka Yoga to be detected',
  );
});

test('Bhadra Yoga is detected when Mercury is strong in a Kendra', () => {
  const kundli = {
    ascendantRashiIndex: 5,
    planets: [
      {
        id: 'mercury',
        rashiIndex: 2,
        house: 1,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'bhadra'),
    'Expected Bhadra Yoga to be detected',
  );
});
test('Hamsa Yoga is detected when Jupiter is strong in a Kendra', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'jupiter',
        rashiIndex: 8,
        house: 4,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'hamsa'),
    'Expected Hamsa Yoga to be detected',
  );
});
test('Malavya Yoga is detected when Venus is strong in a Kendra', () => {
  const kundli = {
    ascendantRashiIndex: 1,
    planets: [
      {
        id: 'venus',
        rashiIndex: 1,
        house: 1,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'malavya'),
    'Expected Malavya Yoga to be detected',
  );
});
test('Shasha Yoga is detected when Saturn is strong in a Kendra', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'saturn',
        rashiIndex: 9,
        house: 10,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'shasha'),
    'Expected Shasha Yoga to be detected',
  );
});
test('Dhana Yoga is detected when wealth and trinal lords occupy the same sign', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'venus',
        rashiIndex: 2,
        house: 3,
        dignity: 'neutral',
      },
      {
        id: 'sun',
        rashiIndex: 2,
        house: 3,
        dignity: 'neutral',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id.startsWith('dhana-')),
    'Expected Dhana Yoga to be detected',
  );
});
test('Dhana Yoga is detected when wealth and trinal lords mutually aspect', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'venus',
        rashiIndex: 0,
        house: 1,
        dignity: 'neutral',
      },
      {
        id: 'sun',
        rashiIndex: 6,
        house: 7,
        dignity: 'neutral',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'dhana-sun-venus'),
    'Expected Dhana Yoga through mutual planetary aspects',
  );
});
test('Raja Yoga is detected when Kendra and Trikona lords occupy the same sign', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'saturn',
        rashiIndex: 8,
        house: 9,
        dignity: 'neutral',
      },
      {
        id: 'jupiter',
        rashiIndex: 8,
        house: 9,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id.startsWith('raja-')),
    'Expected Raja Yoga to be detected',
  );
});
test('Raja Yoga is detected when Kendra and Trikona lords mutually aspect', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'saturn',
        rashiIndex: 8,
        house: 9,
        dignity: 'neutral',
      },
      {
        id: 'jupiter',
        rashiIndex: 2,
        house: 3,
        dignity: 'neutral',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'raja-jupiter-saturn'),
    'Expected Raja Yoga through mutual planetary aspects',
  );
});

test('Harsha Yoga is detected when the 6th lord occupies another Dusthana house', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'mercury',
        rashiIndex: 7,
        house: 8,
        dignity: 'neutral',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'vipareeta-6'),
    'Expected Harsha Yoga to be detected',
  );
});
test('Harsha Yoga is not detected when the 6th lord remains in the 6th house', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'mercury',
        rashiIndex: 5,
        house: 6,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.equal(
    yogas.some((yoga) => yoga.id === 'vipareeta-6'),
    false,
    'Harsha Yoga should not be detected in this test',
  );
});
test('Sarala Yoga is detected when the 8th lord occupies another Dusthana house', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'mars',
        rashiIndex: 11,
        house: 12,
        dignity: 'neutral',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'vipareeta-8'),
    'Expected Sarala Yoga to be detected',
  );
});
test('Vimala Yoga is detected when the 12th lord occupies another Dusthana house', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'jupiter',
        rashiIndex: 5,
        house: 6,
        dignity: 'neutral',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.ok(
    yogas.some((yoga) => yoga.id === 'vipareeta-12'),
    'Expected Vimala Yoga to be detected',
  );
});
test('Sarala Yoga is not detected when the 8th lord remains in the 8th house', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'mars',
        rashiIndex: 7,
        house: 8,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.equal(
    yogas.some((yoga) => yoga.id === 'vipareeta-8'),
    false,
  );
});

test('Vimala Yoga is not detected when the 12th lord remains in the 12th house', () => {
  const kundli = {
    ascendantRashiIndex: 0,
    planets: [
      {
        id: 'jupiter',
        rashiIndex: 11,
        house: 12,
        dignity: 'own',
      },
    ],
  } as any;

  const yogas = evaluateVedicYogas(kundli);

  assert.equal(
    yogas.some((yoga) => yoga.id === 'vipareeta-12'),
    false,
  );
});