import React, { useMemo, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { WasteTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { WASTE_TYPE_OPTIONS, getWasteTypeMeta } from '../data/seedData';
import { WasteType } from '../types';

interface LookupItem {
  item: string;
  wasteType: WasteType;
  tip: string;
}

const SEGREGATION_LOOKUP_ITEMS: LookupItem[] = [
  { item: 'Vegetable peels & kitchen leftovers', wasteType: 'WET', tip: 'Drain excess water before placing into green compost bin.' },
  { item: 'Tea leaves, coffee grounds, spoiled food', wasteType: 'WET', tip: 'Keep separate from plastic carry bags.' },
  { item: 'Plastic bottles, wrappers & milk pouches', wasteType: 'DRY', tip: 'Rinse dry and clean before placing in blue dry bin.' },
  { item: 'Cardboard boxes, newspapers & glass jars', wasteType: 'DRY', tip: 'Flatten cartons to save space in collection tippers.' },
  { item: 'Old mobile phones, chargers & lithium batteries', wasteType: 'E_WASTE', tip: 'Never throw batteries into wet/dry bins; drop off weekly.' },
  { item: 'Broken laptops, LED bulbs & circuit boards', wasteType: 'E_WASTE', tip: 'Keep intact for weekly municipal e-waste collection.' },
  { item: 'Used syringes, bandages & medicine strips', wasteType: 'HOSPITAL', tip: 'Seal in bio-hazard container; book special authorized pickup.' },
  { item: 'Fallen leaves, pruned branches & lawn grass', wasteType: 'GREEN', tip: 'Tie small garden bundles separately on weekly green pickup day.' },
  { item: 'Broken bricks, concrete chunks & bathroom tiles', wasteType: 'CD_WASTE', tip: 'Do not mix rubble with household garbage; request on-demand tipper.' },
];

interface QuizQuestion {
  prompt: string;
  options: { label: string; wasteType: WasteType }[];
  correct: WasteType;
  explanation: string;
}

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    prompt: '1. Where should used lithium phone batteries and frayed USB chargers be placed?',
    options: [
      { label: 'Wet Waste (Organic)', wasteType: 'WET' },
      { label: 'Dry Waste', wasteType: 'DRY' },
      { label: 'E-Waste', wasteType: 'E_WASTE' },
      { label: 'Construction & Demolition Waste', wasteType: 'CD_WASTE' },
    ],
    correct: 'E_WASTE',
    explanation: 'Batteries and chargers contain toxic heavy metals and are collected once a week as E-Waste.',
  },
  {
    prompt: '2. Leftover cooked rice, vegetable peels, and fruit skins belong to:',
    options: [
      { label: 'Wet Waste (Organic)', wasteType: 'WET' },
      { label: 'Dry Waste', wasteType: 'DRY' },
      { label: 'Green Waste', wasteType: 'GREEN' },
      { label: 'Biomedical/Hospital Waste', wasteType: 'HOSPITAL' },
    ],
    correct: 'WET',
    explanation: 'Food scraps and fruit peels are Wet Waste (Organic) collected daily for composting.',
  },
  {
    prompt: '3. Pruned tree branches, dry garden leaves, and grass clippings go into:',
    options: [
      { label: 'Dry Waste', wasteType: 'DRY' },
      { label: 'Green Waste', wasteType: 'GREEN' },
      { label: 'Wet Waste (Organic)', wasteType: 'WET' },
      { label: 'E-Waste', wasteType: 'E_WASTE' },
    ],
    correct: 'GREEN',
    explanation: 'Garden trimmings, leaves, and branches are collected once a week as Green Waste.',
  },
  {
    prompt: '4. Discarded syringes, soiled dressings, and contaminated clinic swabs require:',
    options: [
      { label: 'Biomedical/Hospital Waste', wasteType: 'HOSPITAL' },
      { label: 'Dry Waste', wasteType: 'DRY' },
      { label: 'Wet Waste (Organic)', wasteType: 'WET' },
      { label: 'Construction & Demolition Waste', wasteType: 'CD_WASTE' },
    ],
    correct: 'HOSPITAL',
    explanation: 'Medical and infectious items must only go via Special authorized Biomedical/Hospital Waste collection.',
  },
  {
    prompt: '5. Broken bricks, cement concrete pieces, and shattered ceramic tiles during renovation are:',
    options: [
      { label: 'Dry Waste', wasteType: 'DRY' },
      { label: 'Green Waste', wasteType: 'GREEN' },
      { label: 'Construction & Demolition Waste', wasteType: 'CD_WASTE' },
      { label: 'E-Waste', wasteType: 'E_WASTE' },
    ],
    correct: 'CD_WASTE',
    explanation: 'Bricks, concrete, tiles, and debris are Construction & Demolition Waste collected on demand.',
  },
];

export const CitizenAwarenessScreen: React.FC = () => {
  const { navigate, t } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [answers, setAnswers] = useState<Record<number, WasteType>>({});

  const filteredLookup = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return SEGREGATION_LOOKUP_ITEMS;
    return SEGREGATION_LOOKUP_ITEMS.filter((entry) => {
      const meta = getWasteTypeMeta(entry.wasteType);
      return (
        entry.item.toLowerCase().includes(q) ||
        meta.label.toLowerCase().includes(q) ||
        meta.examples.toLowerCase().includes(q)
      );
    });
  }, [searchTerm]);

  const answeredCount = Object.keys(answers).length;
  const correctCount = QUIZ_QUESTIONS.filter((q, idx) => answers[idx] === q.correct).length;

  return (
    <MobilePortalShell
      portal="citizen"
      title={t('awareTitle')}
      subtitle={t('awareSubtitle')}
      backRoute="citizen-dashboard"
      backLabel={t('navHome')}
      activeTab="awareness"
    >
      {/* Hero Banner */}
      <section className="rounded bg-navy text-on-navy p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-label text-label-sm text-light-primary-container uppercase tracking-wider">
            {t('awareBannerTag')}
          </p>
          <h2 className="font-headline text-headline-sm text-on-navy mt-1">
            {t('awareBannerTitle')}
          </h2>
          <p className="text-body-sm text-on-navy-container mt-1">{t('awareBannerBody')}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('citizen-track')}
          className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap shrink-0"
        >
          {t('checkPickupSchedule')}
        </button>
      </section>

      {/* Official 6-Category Segregation Matrix Table & Cards */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div>
          <h2 className="font-title text-title-lg text-navy">{t('awareTableHeading')}</h2>
          <p className="text-body-sm text-light-on-surface-variant">{t('awareTableSub')}</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant text-label-sm font-label text-light-outline uppercase tracking-wider">
                <th className="py-2.5 pr-3">{t('awareColNo')}</th>
                <th className="py-2.5 pr-4">{t('awareColType')}</th>
                <th className="py-2.5 pr-4">{t('awareColExamples')}</th>
                <th className="py-2.5 pr-4">{t('awareColFreq')}</th>
                <th className="py-2.5">{t('awareColHandling')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/60 text-body-sm">
              {WASTE_TYPE_OPTIONS.map((wt) => (
                <tr key={wt.value} className="align-top">
                  <td className="py-3 pr-3 font-mono text-navy tabular-nums">{wt.no}</td>
                  <td className="py-3 pr-4">
                    <WasteTypeBadge wasteType={wt.value} />
                  </td>
                  <td className="py-3 pr-4 text-navy">{t(`wt_${wt.value}_desc`)}</td>
                  <td className="py-3 pr-4 font-label text-navy whitespace-nowrap">
                    {t(`wt_${wt.value}_freq`)}
                  </td>
                  <td className="py-3 text-light-on-surface-variant">{wt.binLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive "Where Does It Go?" Lookup */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-title text-title-lg text-navy">{t('awareLookupHeading')}</h2>
            <p className="text-body-sm text-light-on-surface-variant">{t('awareLookupSub')}</p>
          </div>
          <div className="relative w-full sm:w-72">
            <span
              className="material-symbols-outlined text-title-md text-light-outline absolute left-3 top-2.5"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('awareSearchPlaceholder')}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-low pl-10 pr-3 py-2 text-body-sm text-navy focus:outline-none focus:border-light-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredLookup.map((entry) => {
            const meta = getWasteTypeMeta(entry.wasteType);
            return (
              <div
                key={entry.item}
                className="rounded border border-light-outline-variant bg-light-surface-container-low p-3.5 flex flex-col justify-between gap-2"
              >
                <div className="flex flex-col gap-1.5">
                  <WasteTypeBadge wasteType={entry.wasteType} />
                  <p className="font-title text-title-sm text-navy">{entry.item}</p>
                  <p className="text-body-sm text-light-on-surface-variant">{entry.tip}</p>
                </div>
                <p className="font-mono text-[11px] text-light-primary pt-1 border-t border-light-outline-variant/60">
                  {t('awareColFreq')}: {t(`wt_${meta.value}_freq`)} · {meta.binLabel}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Segregation Knowledge Check */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-title text-title-lg text-navy">{t('awareQuizHeading')}</h2>
            <p className="text-body-sm text-light-on-surface-variant">{t('awareQuizSub')}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-mono-sm text-navy tabular-nums">
              {t('awareScoreLabel')}: {correctCount}/{QUIZ_QUESTIONS.length}
            </span>
            {answeredCount > 0 && (
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-label-sm text-navy hover:bg-light-surface-container-low"
              >
                {t('resetRoute')}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {QUIZ_QUESTIONS.map((q, idx) => {
            const chosen = answers[idx];
            const isCorrect = chosen === q.correct;
            return (
              <div
                key={q.prompt}
                className="rounded border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3"
              >
                <p className="font-title text-title-sm text-navy">{q.prompt}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt) => {
                    const selected = chosen === opt.wasteType;
                    let cls =
                      'border-light-outline-variant bg-light-surface-container-lowest text-navy hover:border-light-primary';
                    if (chosen) {
                      if (opt.wasteType === q.correct) {
                        cls = 'border-success bg-success-container text-on-success-container';
                      } else if (selected) {
                        cls = 'border-light-error bg-light-error-container text-light-on-error-container';
                      }
                    }
                    return (
                      <button
                        key={opt.wasteType}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [idx]: opt.wasteType }))}
                        className={`text-left px-3 py-2 rounded border font-label text-label-sm transition-colors ${cls}`}
                      >
                        {t(`wt_${opt.wasteType}`)}
                      </button>
                    );
                  })}
                </div>
                {chosen && (
                  <p
                    className={`text-body-sm font-medium ${
                      isCorrect ? 'text-success' : 'text-light-error'
                    }`}
                  >
                    {isCorrect ? t('awareCorrect') : t('awareIncorrect')} — {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </MobilePortalShell>
  );
};
