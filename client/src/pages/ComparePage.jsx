import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GitCompare, Swords, User } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { ATTRIBUTE_GROUPS } from '../utils/ovrEngine.js';
import { RadarChart6Axis } from '../components/RadarChart6Axis.jsx';
import { CustomSelect } from '../components/CustomSelect.jsx';

const COMPARE_MODES = [
  'all',
  'all_internal',
  'all_friendlies',
  '1v1',
  '2v2',
  '3v3',
  'kotc',
  '2v2_individual',
  'friendly_5v5',
  'friendly_4v4',
  'friendly_3v3',
];

const STAT_COMPARE_METRICS = [
  { key: 'gp', labelKey: 'gp' },
  { key: 'winPct', labelKey: 'winPct', suffix: '%' },
  { key: 'pts', labelKey: 'pts' },
  { key: 'reb', labelKey: 'reb' },
  { key: 'ast', labelKey: 'ast' },
  { key: 'stl', labelKey: 'stl' },
  { key: 'blk', labelKey: 'blk' },
  { key: 'fgPct', labelKey: 'fgPct', suffix: '%' },
  { key: 'efgPct', labelKey: 'efgPct', suffix: '%' },
  { key: 'tsPct', labelKey: 'tsPct', suffix: '%' },
  { key: 'plusMinus', labelKey: 'plusMinus' },
  { key: 'gmSc', labelKey: 'gmSc' },
];

export function ComparePage() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [players, setPlayers] = useState([]);
  const [compareData, setCompareData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statMode, setStatMode] = useState('all');
  const [statView, setStatView] = useState('averages');

  const idA = searchParams.get('playerA') || '';
  const idB = searchParams.get('playerB') || '';

  useEffect(() => {
    apiFetch('/players')
      .then((res) => {
        setPlayers(res.players || []);
      })
      .catch(() => setPlayers([]));
  }, []);

  useEffect(() => {
    if (!idA || !idB) {
      setCompareData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch(`/stats/compare?playerA=${idA}&playerB=${idB}`)
      .then((res) => setCompareData(res))
      .catch(() => setCompareData(null))
      .finally(() => setLoading(false));
  }, [idA, idB]);

  const playerOptionsFor = (otherSelectedId) =>
    players.map((p) => ({
      value: p._id,
      disabled: Boolean(otherSelectedId && p._id === otherSelectedId),
      label: `${p.jerseyNumber != null ? `#${p.jerseyNumber} ` : ''}${p.fullName}${
        p.primaryPosition ? ` (${p.primaryPosition})` : ''
      } — ${p.isEvaluated && p.ovr !== null ? `${p.ovr} OVR` : t('common.tbe')}`,
    }));

  const optionsA = useMemo(() => playerOptionsFor(idB), [players, idB, t]);
  const optionsB = useMemo(() => playerOptionsFor(idA), [players, idA, t]);

  const handleSelect = (slot, value) => {
    const next = new URLSearchParams(searchParams);
    next.set(slot, value);
    setSearchParams(next);
  };

  const pA = compareData?.playerA;
  const pB = compareData?.playerB;
  const evalA = Boolean(pA?.isEvaluated && typeof pA?.ovr === 'number');
  const evalB = Boolean(pB?.isEvaluated && typeof pB?.ovr === 'number');

  const rowA = compareData?.matrixA?.[statMode]?.[statView];
  const rowB = compareData?.matrixB?.[statMode]?.[statView];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <GitCompare className="w-6 h-6 text-amber-500" />
        <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
          {t('compare.title')}
        </h1>
      </div>

      {/* Player Selectors (CustomSelect matching Roster dropdowns, no pre-selected defaults) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-2xl border-2 border-amber-500/40 bg-white dark:bg-[#141821] p-4">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-500 mb-2">
            {t('compare.selectA')}
          </label>
          <CustomSelect
            value={idA}
            onChange={(val) => handleSelect('playerA', val)}
            options={optionsA}
            icon={User}
            placeholder={t('compare.choosePlaceholder')}
            accent="amber"
          />
        </div>

        <div className="rounded-2xl border-2 border-cyan-500/40 bg-white dark:bg-[#141821] p-4">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-cyan-500 mb-2">
            {t('compare.selectB')}
          </label>
          <CustomSelect
            value={idB}
            onChange={(val) => handleSelect('playerB', val)}
            options={optionsB}
            icon={User}
            placeholder={t('compare.choosePlaceholder')}
            accent="cyan"
          />
        </div>
      </div>

      {!idA || !idB ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#141821]/70 p-10 sm:p-14 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-4">
            <GitCompare className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide mb-2">
            {t('compare.emptyPromptTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
            {t('compare.emptyPromptDesc')}
          </p>
        </div>
      ) : loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>
      ) : pA && pB ? (
        <>
          {/* Overlapping 6-Axis Radar Chart */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="text-left">
                <p className="font-bold text-sm text-amber-500">{pA.nickname || pA.fullName}</p>
                <p className="font-display text-2xl font-bold">
                  {evalA ? `${pA.ovr} OVR` : t('common.tbe')}
                </p>
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold uppercase tracking-wide text-center">
                {t('compare.radarSection')}
              </h2>
              <div className="text-right">
                <p className="font-bold text-sm text-cyan-500">{pB.nickname || pB.fullName}</p>
                <p className="font-display text-2xl font-bold">
                  {evalB ? `${pB.ovr} OVR` : t('common.tbe')}
                </p>
              </div>
            </div>

            <RadarChart6Axis
              axesA={pA.radarAxes || []}
              axesB={pB.radarAxes || []}
              nameA={pA.nickname || pA.fullName}
              nameB={pB.nickname || pB.fullName}
              isEvaluatedA={evalA}
              isEvaluatedB={evalB}
            />
          </section>

          {/* Direct Head-to-Head Summary */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5">
            <h2 className="font-display text-base sm:text-lg font-bold uppercase tracking-wide flex items-center gap-2 mb-4">
              <Swords className="w-4 h-4 text-amber-500" />
              {t('compare.h2hSection')}
            </h2>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25">
                <div className="text-xs font-bold text-amber-500 truncate">
                  {pA.nickname || pA.fullName} {t('compare.wins')}
                </div>
                <div className="font-display text-3xl font-bold mt-1">
                  {compareData.h2h?.aWins ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-[#0B0D12]">
                <div className="text-xs font-bold text-slate-500">{t('compare.meetings')}</div>
                <div className="font-display text-3xl font-bold mt-1">
                  {compareData.h2h?.totalMeetings ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/25">
                <div className="text-xs font-bold text-cyan-500 truncate">
                  {pB.nickname || pB.fullName} {t('compare.wins')}
                </div>
                <div className="font-display text-3xl font-bold mt-1">
                  {compareData.h2h?.bWins ?? 0}
                </div>
              </div>
            </div>
          </section>

          {/* Mode-by-Mode Real Match Stats Comparison */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold uppercase tracking-wide">
                {t('compare.statsSection')}
              </h2>
              <div className="inline-flex rounded-xl p-1 border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0D12]">
                <button
                  type="button"
                  onClick={() => setStatView('averages')}
                  className={`min-h-8 px-3 rounded-lg text-xs font-bold ${
                    statView === 'averages' ? 'bg-amber-500 text-slate-950' : 'text-slate-500'
                  }`}
                >
                  {t('stats.averages')}
                </button>
                <button
                  type="button"
                  onClick={() => setStatView('totals')}
                  className={`min-h-8 px-3 rounded-lg text-xs font-bold ${
                    statView === 'totals' ? 'bg-amber-500 text-slate-950' : 'text-slate-500'
                  }`}
                >
                  {t('stats.totals')}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {COMPARE_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setStatMode(m)}
                  className={`min-h-9 px-3 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                    statMode === m
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-100 dark:bg-[#0B0D12] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t(`modes.${m}`)}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {STAT_COMPARE_METRICS.map(({ key, labelKey, suffix = '' }) => {
                const vA = rowA?.[key] ?? null;
                const vB = rowB?.[key] ?? null;
                const winA = vA !== null && vB !== null && vA > vB;
                const winB = vA !== null && vB !== null && vB > vA;
                return (
                  <div
                    key={key}
                    className="py-2.5 grid grid-cols-3 items-center text-xs sm:text-sm"
                  >
                    <div
                      className={`font-bold text-left ${
                        winA ? 'text-amber-500' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {vA !== null ? `${vA}${suffix}` : '—'}
                    </div>
                    <div className="text-center text-xs font-bold uppercase text-slate-400">
                      {t(`statCols.${labelKey}`)}
                    </div>
                    <div
                      className={`font-bold text-right ${
                        winB ? 'text-cyan-400' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {vB !== null ? `${vB}${suffix}` : '—'}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Symmetric Left–Right 37 NBA 2K Attributes Comparison */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-5">
            <h2 className="font-display text-base sm:text-lg font-bold uppercase tracking-wide">
              {t('compare.attrSection')}
            </h2>

            {Object.entries(ATTRIBUTE_GROUPS).map(([groupKey, attrKeys]) => (
              <div key={groupKey} className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-500 border-b border-slate-200 dark:border-slate-800 pb-1.5">
                  {t(`attrGroups.${groupKey}`)}
                </h3>

                {attrKeys.map((attrKey) => {
                  const valA = evalA ? pA.attributes?.[groupKey]?.[attrKey] ?? null : null;
                  const valB = evalB ? pB.attributes?.[groupKey]?.[attrKey] ?? null : null;
                  const leadA = valA !== null && (valB === null || valA > valB);
                  const leadB = valB !== null && (valA === null || valB > valA);

                  return (
                    <div key={attrKey} className="space-y-1">
                      <div className="grid grid-cols-3 items-center text-xs">
                        <span
                          className={`font-extrabold text-left ${
                            leadA ? 'text-amber-500' : 'text-slate-500'
                          }`}
                        >
                          {valA !== null ? valA : t('common.tbe')}
                        </span>
                        <span className="text-center text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                          {t(`attrs.${attrKey}`)}
                        </span>
                        <span
                          className={`font-extrabold text-right ${
                            leadB ? 'text-cyan-400' : 'text-slate-500'
                          }`}
                        >
                          {valB !== null ? valB : t('common.tbe')}
                        </span>
                      </div>

                      {/* Symmetric Dual Progress Bar (Left grows RTL from center, Right grows LTR from center) */}
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="h-2 rounded-l-full bg-slate-200 dark:bg-slate-800 flex justify-end overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-l-full transition-all"
                            style={{
                              width: valA !== null ? `${valA}%` : '100%',
                              opacity: valA !== null ? 1 : 0.18,
                            }}
                          />
                        </div>
                        <div className="h-2 rounded-r-full bg-slate-200 dark:bg-slate-800 flex justify-start overflow-hidden">
                          <div
                            className="h-full bg-cyan-500 rounded-r-full transition-all"
                            style={{
                              width: valB !== null ? `${valB}%` : '100%',
                              opacity: valB !== null ? 1 : 0.18,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </section>
        </>
      ) : null}
    </div>
  );
}
