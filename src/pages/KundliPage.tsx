import React, { useState, useMemo, useEffect } from 'react';
import { Printer, Sparkles, Compass, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  BirthDetailsForm,
  buildValidatedCalculationPayload,
  createDefaultBirthFormState,
  reconcileSubmittedFormOnChange,
  validateBirthFormState,
  type BirthFormState,
} from '../components/BirthDetailsForm';
import { BirthplaceResultGuard } from '../components/BirthplaceResultGuard';
import { KundliChartSvg, type ChartStyle, type ChartType } from '../components/KundliChartSvg';
import {
  CALC_UI,
  DIGNITY_LABELS,
  NAKSHATRA_NAMES,
  PLANET_NAMES,
  RASHI_NAMES,
} from '../i18n/vedicLabels';
import { BIRTHPLACE_UI } from '../utils/birthplace';
import { formatShortDate, localizeDigits } from '../utils/panchang';
import {
  computeKundli,
  computeAntardashasForMahadasha,
  formatDMS,
} from '../utils/vedicAstrology';
import type { PlanetPosition } from '../utils/vedicAstrology';
import { evaluateVedicYogas } from '../utils/yogas';
import type {
  VedicYogaResult,
  YogaEvidence,
} from '../utils/yogas';
type YogaNameKey =
  | 'gajakesari'
  | 'ruchaka'
  | 'bhadra'
  | 'hamsa'
  | 'malavya'
  | 'shasha'
  | 'raja'
  | 'dhana'
  | 'harsha'
  | 'sarala'
  | 'vimala';

type YogaFormationKey =
  | 'panchMahapurush'
  | 'sameSign'
  | 'signExchange'
  | 'mutualAspect'
  | 'vipareeta'
  | 'gajakesari';

function getYogaNameKey(yoga: VedicYogaResult): YogaNameKey {
  if (yoga.id.startsWith('vipareeta-')) {
    const house = yoga.id.split('-')[1];

    if (house === '6') return 'harsha';
    if (house === '8') return 'sarala';
    return 'vimala';
  }

  if (yoga.id.startsWith('raja-')) return 'raja';
  if (yoga.id.startsWith('dhana-')) return 'dhana';

  return yoga.id as YogaNameKey;
}

function getYogaFormationKey(
  formationType: VedicYogaResult['formationType'],
): YogaFormationKey {
  const keys: Record<VedicYogaResult['formationType'], YogaFormationKey> = {
    'panch-mahapurush': 'panchMahapurush',
    'same-sign': 'sameSign',
    'sign-exchange': 'signExchange',
    'mutual-aspect': 'mutualAspect',
    vipareeta: 'vipareeta',
    gajakesari: 'gajakesari',
  };

  return keys[formationType];
}
export function KundliPage() {
  const { language, t } = useLanguage();
    const yogaUi = t.vedicYogas;
    const renderYogaEvidence = (evidence: YogaEvidence): string => {
  const template = yogaUi.evidence[evidence.type];
  const values: Record<string, string | number> = {};

  switch (evidence.type) {
    case 'kendraPlacement':
    case 'kendraLord':
    case 'trikonaLord':
    case 'dusthanaLord':
    case 'dusthanaPlacement':
      values.planet = yogaUi.planets[evidence.planet];
      values.house = evidence.house;
      break;

    case 'ownSign':
    case 'exaltationSign':
      values.planet = yogaUi.planets[evidence.planet];
      break;

    case 'sameSign':
    case 'signExchange':
    case 'mutualAspect':
      break;

    case 'dhanaAssociation':
      values.wealthHouse = evidence.wealthHouse;
      values.wealthPlanet = yogaUi.planets[evidence.wealthPlanet];
      values.trinalHouse = evidence.trinalHouse;
      values.trinalPlanet = yogaUi.planets[evidence.trinalPlanet];
      break;

    case 'gajakesariPosition': {
      const positions = {
        en: {
          '1st': '1st',
          '4th': '4th',
          '7th': '7th',
          '10th': '10th',
        },
        hi: {
          '1st': 'पहली',
          '4th': 'चौथी',
          '7th': 'सातवीं',
          '10th': 'दसवीं',
        },
        as: {
          '1st': '১ম',
          '4th': '৪ৰ্থ',
          '7th': '৭ম',
          '10th': '১০ম',
        },
      };

      values.position = positions[language][evidence.position];
      break;
    }
  }

  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(values[key] ?? ''),
  );
};
  const ui = CALC_UI[language];
  const bpUi = BIRTHPLACE_UI[language];
  const spec = t.comingSoonPages.kundli;

  const [formState, setFormState] = useState<BirthFormState>(() =>
  createDefaultBirthFormState({ name: '', dateStr: '', timeStr: '', cityId: 'guwahati' }),
);
 const [submittedState, setSubmittedState] = useState<BirthFormState | null>(null);
 const [showBirthplaceGuard, setShowBirthplaceGuard] = useState(false);
  const [chartStyle, setChartStyle] = useState<ChartStyle>('north');
  const [chartType, setChartType] = useState<ChartType>('lagna');
const [selectedMahadashaIdx, setSelectedMahadashaIdx] = useState<number | null>(null);
  
  const handleFormChange = (next: BirthFormState) => {

    const reconciled = reconcileSubmittedFormOnChange(
      formState,
      next,
      submittedState,
    );

    if (submittedState !== null && reconciled === null) {
      setShowBirthplaceGuard(true);
    }

    setFormState(next);
    setSubmittedState(reconciled);
  };

  const handleFormSubmit = () => {
    const payload = buildValidatedCalculationPayload(formState, language);
    setSubmittedState(payload ? formState : null);

    if (payload) {
      setShowBirthplaceGuard(false);
    }
  };


  const draftValidation = useMemo(
    () => validateBirthFormState(formState, language),
    [formState, language],
  );

  const calcPayload = useMemo(
    () => buildValidatedCalculationPayload(submittedState, language),
    [submittedState, language],
  );

  const kundli = useMemo(
    () => (calcPayload ? computeKundli(calcPayload.input) : null),
    [calcPayload],
  );
    const vedicYogas = useMemo(
    () => (kundli ? evaluateVedicYogas(kundli) : []),
    [kundli],
  );
useEffect(() => {
  setSelectedMahadashaIdx(null);
}, [kundli]);
const activeMahadashaIdx = kundli
  ? kundli.mahadashas.findIndex((d) => d.isCurrent)
  : -1;

const effectiveMahadashaIdx =
  selectedMahadashaIdx ?? activeMahadashaIdx;

const selectedMahadasha =
  kundli && effectiveMahadashaIdx >= 0
    ? kundli.mahadashas[effectiveMahadashaIdx]
    : null;

const selectedAntardashas =
  kundli && effectiveMahadashaIdx >= 0
    ? computeAntardashasForMahadasha(
        kundli.mahadashas,
        effectiveMahadashaIdx,
      )
    : [];
  const activeLagnaIdx = kundli
    ? chartType === 'navamsha'
      ? kundli.navamshaLagnaIndex
      : chartType === 'chandra'
        ? kundli.moonRashiIndex
        : kundli.ascendantRashiIndex
    : 0;
const getPlanetHouse = (p: PlanetPosition) => {
  const planetSign =
    chartType === 'navamsha' ? p.navamshaRashiIndex : p.rashiIndex;

  const referenceSign =
    chartType === 'navamsha'
      ? kundli?.navamshaLagnaIndex ?? 0
      : chartType === 'chandra'
        ? kundli?.moonRashiIndex ?? 0
        : kundli?.ascendantRashiIndex ?? 0;

  return ((planetSign - referenceSign + 12) % 12) + 1;
};
  const chartTitle =
    chartType === 'navamsha'
      ? ui.navamshaTab
      : chartType === 'chandra'
        ? ui.chandraTab
        : ui.lagnaTab;

  return (
    <div className="bg-[#F8F0E3]">
      {/* Page Banner */}
      <section className="bg-[#351016] text-[#F8F0E3] border-b border-[#D8AD59]/30 py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium tracking-[0.12em]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#24090E] border border-[#D8AD59]/60 text-[#EBD08D] font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#E99A32]" aria-hidden="true" />
              <span>{ui.liveEngineBadge}</span>
            </span>
            <span className="text-[#EBD08D]/85">{spec.kicker}</span>
          </div>

          <h1 className="mt-4 font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#F8F0E3] leading-[1.15]">
            {spec.title}
          </h1>
          <p className="mt-3 text-base text-[#F8F0E3]/82 leading-relaxed max-w-3xl">
            {spec.subtitle}
          </p>
          <p className="mt-4 pt-3 border-t border-[#D8AD59]/20 text-xs text-[#EBD08D]/85">
            {ui.methodologyBadge}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Birth Details Input Form */}
          <div className="lg:col-span-4 print:hidden">
            <BirthDetailsForm
              idPrefix="kundli"
              value={formState}
              onChange={handleFormChange}
              onSubmit={handleFormSubmit}
              submitLabel={ui.calculateBtn}
            />
          </div>

          {/* Chart & Summary Cards */}
          <div className="lg:col-span-8 space-y-6" data-testid="kundli-results">
            {!calcPayload || !kundli ? (
  !draftValidation.valid || showBirthplaceGuard ? (
    <BirthplaceResultGuard
      entries={[{ selection: formState.birthplace, validation: draftValidation }]}
    />
  ) : null
) : (
              <>
            {/* Key Natal Summary Strip */}
            <div className="p-6 rounded-lg bg-[#351016] text-[#F8F0E3] border border-[#D8AD59]/40">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D8AD59]/25">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <Compass className="w-5 h-5 text-[#E99A32] shrink-0" aria-hidden="true" />
                    <h2 className="font-display text-xl font-semibold text-[#F8F0E3]">
                      {calcPayload.form.name.trim() || spec.title}
                    </h2>
                  </div>
                  <p
                    data-testid="kundli-result-birthplace"
                    className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#EBD08D]/90"
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#24090E] border border-[#D8AD59]/45 text-[#F5DC9B]">
                      {calcPayload.resolved.mode === 'custom' ? bpUi.customBadge : bpUi.presetBadge}
                    </span>
                    <span className="font-medium text-[#F8F0E3]">
                      {calcPayload.resolved.displayName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[11px]">
                      {calcPayload.resolved.coordinatesLabel} · {calcPayload.resolved.timezoneLabel}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="print:hidden inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[#D8AD59]/50 bg-[#24090E] text-xs font-medium text-[#EBD08D] hover:bg-[#4A1820] transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{ui.printBtn}</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
                <div>
                  <p className="text-[#D8AD59]">{ui.ascendantLabel}</p>
                  <p className="mt-1 font-display text-sm font-semibold text-[#F8F0E3]">
                    {RASHI_NAMES[language][kundli.ascendantRashiIndex]}
                  </p>
                  <p className="text-[11px] text-[#F8F0E3]/70 font-mono tabular-nums">
                    {localizeDigits(formatDMS(kundli.ascendantDegree), language)}
                  </p>
                </div>
                <div>
                  <p className="text-[#D8AD59]">{ui.moonSignLabel}</p>
                  <p className="mt-1 font-display text-sm font-semibold text-[#F8F0E3]">
                    {RASHI_NAMES[language][kundli.moonRashiIndex]}
                  </p>
                </div>
                <div>
                  <p className="text-[#D8AD59]">{ui.sunSignLabel}</p>
                  <p className="mt-1 font-display text-sm font-semibold text-[#F8F0E3]">
                    {RASHI_NAMES[language][kundli.sunRashiIndex]}
                  </p>
                </div>
                <div>
                  <p className="text-[#D8AD59]">{ui.birthNakshatraLabel}</p>
                  <p className="mt-1 font-display text-sm font-semibold text-[#F8F0E3]">
                    {NAKSHATRA_NAMES[language][kundli.moonNakshatraIndex]}
                  </p>
                  <p className="text-[11px] text-[#F8F0E3]/70">
                    {language === 'en' ? 'Pada' : language === 'hi' ? 'पाद' : 'পাদ'}{' '}
                    {localizeDigits(kundli.moonPada, language)}
                  </p>
                </div>
                <div>
                  <p className="text-[#D8AD59]">{ui.ayanamshaLabel}</p>
                  <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-[#F8F0E3]">
                    {localizeDigits(formatDMS(kundli.ayanamsha), language)}
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive Chart Viewer (North / South Indian + Lagna / Navamsha / Chandra) */}
            <div className="p-6 rounded-lg bg-[#FDF9F2] border border-[#D8AD59]/40">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div className="inline-flex rounded-md bg-[#EFE3CE] p-1 border border-[#D8AD59]/40">
                  {(
                    [
                      { id: 'lagna', label: ui.lagnaTab },
                      { id: 'navamsha', label: ui.navamshaTab },
                      { id: 'chandra', label: ui.chandraTab },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setChartType(tab.id)}
                      aria-pressed={chartType === tab.id}
                      className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                        chartType === tab.id
                          ? 'bg-[#351016] text-[#F8F0E3]'
                          : 'text-[#542D24] hover:text-[#351016]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex rounded-md bg-[#EFE3CE] p-1 border border-[#D8AD59]/40">
                  <button
                    type="button"
                    onClick={() => setChartStyle('north')}
                    aria-pressed={chartStyle === 'north'}
                    className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                      chartStyle === 'north'
                        ? 'bg-[#351016] text-[#F8F0E3]'
                        : 'text-[#542D24] hover:text-[#351016]'
                    }`}
                  >
                    {ui.northChart}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartStyle('south')}
                    aria-pressed={chartStyle === 'south'}
                    className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                      chartStyle === 'south'
                        ? 'bg-[#351016] text-[#F8F0E3]'
                        : 'text-[#542D24] hover:text-[#351016]'
                    }`}
                  >
                    {ui.southChart}
                  </button>
                </div>
              </div>

              <KundliChartSvg
                style={chartStyle}
                chartType={chartType}
                lagnaRashiIndex={activeLagnaIdx}
                planets={kundli.planets}
                language={language}
                title={chartTitle}
              />
            </div>
              </>
            )}
          </div>
        </div>

        {/* Full Navagraha Planetary Table & Vimshottari Dasha (shown only for active validated calculation) */}
        {calcPayload && kundli && (
          <>
        <div className="rounded-lg bg-[#FDF9F2] border border-[#D8AD59]/40 overflow-hidden">
          <div className="px-6 py-4 bg-[#351016] text-[#F8F0E3] border-b border-[#D8AD59]/30">
            <h2 className="font-display text-xl font-semibold">{spec.highlights[1]?.title}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#EFE3CE]/80 text-[#351016] text-xs font-semibold border-b border-[#D8AD59]/35">
                  <th className="py-3 px-4">{ui.planetCol}</th>
                  <th className="py-3 px-4">{ui.signCol}</th>
                  <th className="py-3 px-4">{ui.degreeCol}</th>
                  <th className="py-3 px-4">{ui.nakshatraCol}</th>
                  <th className="py-3 px-4">{ui.houseCol}</th>
                  <th className="py-3 px-4">{ui.dignityCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8AD59]/20">
                {kundli.planets.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8F0E3]/60">
                    <td className="py-3 px-4 font-semibold text-[#351016] whitespace-nowrap">
                      {PLANET_NAMES[language][p.id]}
                    </td>
                    <td className="py-3 px-4 text-[#542D24] whitespace-nowrap">
                      {RASHI_NAMES[language][chartType === 'navamsha' ? p.navamshaRashiIndex : p.rashiIndex]}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#542D24] whitespace-nowrap">
                      {localizeDigits(
  formatDMS(
    chartType === 'navamsha'
      ? (p.degreeInSign * 9) % 30
      : p.degreeInSign
  ),
  language
)}
                    </td>
                    <td className="py-3 px-4 text-[#542D24] whitespace-nowrap">
                      {NAKSHATRA_NAMES[language][p.nakshatraIndex]} ({localizeDigits(p.pada, language)})
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#351016] font-medium">
                      {localizeDigits(getPlanetHouse(p), language)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#542D24]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-[#EFE3CE] border border-[#D8AD59]/40 text-[#351016] font-medium">
                          {DIGNITY_LABELS[language][p.dignity]}
                        </span>
                        {p.retrograde && p.id !== 'rahu' && p.id !== 'ketu' && (
                          <span className="px-2 py-0.5 rounded bg-[#F5E4CA] border border-[#B85D19]/40 text-[#7C2D12] font-medium">
                            {ui.retrogradeTag}
                          </span>
                        )}
                        {p.combust && (
                          <span className="px-2 py-0.5 rounded bg-[#351016]/10 text-[#7A2029] font-medium">
                            {ui.combustTag}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 120-Year Vimshottari Mahadasha & Active Antardasha */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 rounded-lg bg-[#FDF9F2] border border-[#D8AD59]/40 overflow-hidden">
            <div className="px-6 py-4 bg-[#351016] text-[#F8F0E3] border-b border-[#D8AD59]/30">
              <h2 className="font-display text-lg font-semibold">{ui.dashaTitle}</h2>
            </div>
            <div className="divide-y divide-[#D8AD59]/20">
              
{kundli.mahadashas.map((d, index) => (
  <button
    type="button"
    key={`${d.lord}-${d.startDate.toISOString()}`}
    onClick={() => setSelectedMahadashaIdx(index)}
    aria-pressed={effectiveMahadashaIdx === index}
    className={`w-full text-left px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8B5E24] ${
      effectiveMahadashaIdx === index
        ? 'bg-[#F5E4CA] ring-1 ring-inset ring-[#A66B28]'
        : d.isCurrent
          ? 'bg-[#F5E4CA]/60'
          : 'hover:bg-[#F5E4CA]/40'
    }`}
  >
    <div className="flex items-center gap-2">
      <span className="font-semibold text-[#351016]">
        {PLANET_NAMES[language][d.lord]}
      </span>
      {d.isCurrent && (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-[#351016] text-[#EBD08D]">
          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
          <span>{ui.currentTag}</span>
        </span>
      )}
    </div>
    <span className="font-mono tabular-nums text-xs text-[#542D24]">
      {formatShortDate(d.startDate, language, calcPayload.input.utcOffsetMinutes)} –{' '}
      {formatShortDate(d.endDate, language, calcPayload.input.utcOffsetMinutes)}
    </span>
  </button>
))}

            </div>
          </div>

          <div className="lg:col-span-5 rounded-lg bg-[#FDF9F2] border border-[#D8AD59]/40 overflow-hidden">
            <div className="px-6 py-4 bg-[#351016] text-[#F8F0E3] border-b border-[#D8AD59]/30">
              <h2 className="font-display text-lg font-semibold">
                {ui.antardashaTitle}
{selectedMahadasha
  ? ` (${PLANET_NAMES[language][selectedMahadasha.lord]})`
  : ''}
              </h2>
            </div>
            <div className="divide-y divide-[#D8AD59]/20">
              {selectedAntardashas.map((ad) => (
                <div
                  key={`${ad.lord}-${ad.startDate.toISOString()}`}
                  className={`px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm ${
                    ad.isCurrent ? 'bg-[#F5E4CA]/85 font-semibold' : ''
                  }`}
                >
                  <span className="text-[#351016]">
                    {PLANET_NAMES[language][ad.lord]}
                    {ad.isCurrent ? ` · ${ui.currentTag}` : ''}
                  </span>
                  <span className="font-mono tabular-nums text-xs text-[#542D24]">
                    {formatShortDate(ad.startDate, language, calcPayload.input.utcOffsetMinutes)} –{' '}
                    {formatShortDate(ad.endDate, language, calcPayload.input.utcOffsetMinutes)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
                {/* Advanced Vedic Yogas */}
        <div className="mt-8 rounded-lg bg-[#FDF9F2] border border-[#D8AD59]/40 overflow-hidden">
          <div className="px-6 py-5 bg-[#351016] text-[#F8F0E3] border-b border-[#D8AD59]/30">
            <p className="text-xs uppercase tracking-widest text-[#EBD08D]">
              {yogaUi.kicker}
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold">
              {yogaUi.title}
            </h2>
            <p className="mt-2 text-sm text-[#F8F0E3]/80">
              {yogaUi.subtitle}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <h3 className="font-semibold text-[#351016]">
              {yogaUi.detectedTitle} ({vedicYogas.length})
            </h3>

            {vedicYogas.length === 0 ? (
              <div className="mt-4 rounded-lg bg-[#EFE3CE]/60 p-5">
                <h4 className="font-semibold text-[#351016]">
                  {yogaUi.noYogaTitle}
                </h4>
                <p className="mt-2 text-sm text-[#542D24]">
                  {yogaUi.noYogaDescription}
                </p>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
                {vedicYogas.map((yoga) => (
                  <article
                    key={yoga.id}
                    className="rounded-lg border border-[#D8AD59]/40 bg-white/70 p-5"
                  >
                    <h4 className="font-display text-lg font-semibold text-[#351016]">
                      {yogaUi.names[getYogaNameKey(yoga)]}
                    </h4>

                    <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[#8B5E24]">
                      {yogaUi.categories[yoga.category]}
                    </p>

                    <div className="mt-4 space-y-3 text-sm">
                      <div>
                        <p className="font-semibold text-[#351016]">
                          {yogaUi.formationTitle}
                        </p>
                        <p className="mt-1 text-[#542D24]">
                          {yogaUi.formations[getYogaFormationKey(yoga.formationType)]}
                        </p>
                                            </div>

                      <div>
                        <p className="font-semibold text-[#351016]">
                          {yogaUi.formationEvidenceTitle}
                        </p>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-[#542D24]">
                          {yoga.evidence.map((item, index) => (
                            <li key={`${yoga.id}-evidence-${index}`}>
                              {renderYogaEvidence(item)}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <p className="font-semibold text-[#351016]">
                          {yogaUi.planetsTitle}
                        </p>
                        <p className="mt-1 text-[#542D24]">
                          {yoga.planets.map((planet) => yogaUi.planets[planet]).join(', ')}
                        </p>
                      </div>

                      <div>
                        <p className="font-semibold text-[#351016]">
                          {yogaUi.housesTitle}
                        </p>
                        <p className="mt-1 text-[#542D24]">
                          {yoga.houses.join(', ')}
                        </p>
                      </div>

                      <div>
                        <p className="font-semibold text-[#351016]">
                          {yogaUi.explanationTitle}
                        </p>
                        <p className="mt-1 text-[#542D24]">
                          {yogaUi.interpretations[getYogaNameKey(yoga)]}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="mt-6 rounded-lg bg-[#EFE3CE]/60 p-5">
              <h4 className="font-semibold text-[#351016]">
                {yogaUi.limitationsTitle}
              </h4>
              <ul className="mt-2 list-disc pl-5 space-y-2 text-sm text-[#542D24]">
                {yogaUi.commonConsiderations.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>

            <p className="mt-5 text-xs leading-relaxed text-[#6B5142]">
              {yogaUi.disclaimer}
            </p>
          </div>
        </div>
          </>
        )}

        {/* Classical Methodology Note */}
        <div className="p-6 rounded-lg bg-[#EFE3CE]/75 border border-[#D8AD59]/40">
          <h3 className="font-display text-lg font-semibold text-[#351016]">
            {spec.methodologyTitle}
          </h3>
          <p className="mt-1.5 text-sm text-[#542D24] leading-relaxed">{spec.methodologyBody}</p>
        </div>
      </section>
    </div>
  );
}
