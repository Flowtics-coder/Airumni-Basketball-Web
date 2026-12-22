import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Crown,
  Filter,
  Flame,
  Info,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { FormulaTooltip } from '../components/FormulaTooltip.jsx';
import { ClubRecordsPanel } from '../components/ClubRecordsPanel.jsx';

const MODE_TABS = [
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

const CATEGORIES = ['traditional', 'shooting', 'advanced', 'hustle'];

function formatCell(val, suffix = '') {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return `${val}${suffix}`;
}

export function StatsPage({ defaultSection = 'leaderboard' }) {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const sectionParam = searchParams.get('tab');
  const activeSection =
    sectionParam === 'records' || sectionParam === 'leaderboard' ? sectionParam : defaultSection;

  // Synchronized URL Query Params: ?tab=leaderboard|records&view=totals|averages&rate=...&mode=...&cat=...
  const view = searchParams.get('view') === 'totals' ? 'totals' : 'averages';
  const rate = searchParams.get('rate') || 'per_game';
  const mode = MODE_TABS.includes(searchParams.get('mode')) ? searchParams.get('mode') : 'all';
  const cat = CATEGORIES.includes(searchParams.get('cat')) ? searchParams.get('cat') : 'traditional';

  const [includeUnofficial, setIncludeUnofficial] = useState(true);
  const [includeRetired, setIncludeRetired] = useState(true);
  const [includeGuests, setIncludeGuests] = useState(false);
  const [minGames, setMinGames] = useState(0);
  const [minFga, setMinFga] = useState(0);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [rows, setRows] = useState([]);
  const [hasTimedMinutes, setHasTimedMinutes] = useState(false);
  const [loading, setLoading] = useState(true);

  const [sortCol, setSortCol] = useState('pts');
  const [sortDir, setSortDir] = useState('desc');

  // Expandable Player All-Modes Drawer
  const [drawerPlayer, setDrawerPlayer] = useState(null);
  const [drawerMatrix, setDrawerMatrix] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const updateParam = (updates) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === undefined || v === '') next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    const tiers = ['core', 'official'];
    if (includeUnofficial) tiers.push('unofficial');
    if (includeRetired) tiers.push('retired');

    const qs = new URLSearchParams({
      view,
      rate: view === 'averages' ? rate : 'per_game',
      mode,
      tiers: tiers.join(','),
      includeGuests: String(includeGuests),
      minGames: String(minGames || 0),
      minFga: String(minFga || 0),
    });
    if (dateFrom) qs.set('dateFrom', dateFrom);
    if (dateTo) qs.set('dateTo', dateTo);

    setLoading(true);
    apiFetch(`/stats/leaderboard?${qs.toString()}`)
      .then((res) => {
        setRows(res.rows || []);
        setHasTimedMinutes(Boolean(res.hasTimedMinutes));
      })
      .catch(() => {
        setRows([]);
        setHasTimedMinutes(false);
      })
      .finally(() => setLoading(false));
  }, [
    view,
    rate,
    mode,
    includeUnofficial,
    includeRetired,
    includeGuests,
    minGames,
    minFga,
    dateFrom,
    dateTo,
  ]);

  const columns = useMemo(() => {
    if (cat === 'shooting') {
      return [
        { key: 'gp', label: t('statCols.gp') },
        { key: 'fgPct', label: t('statCols.fgPct'), suffix: '%' },
        { key: 'insidePct', label: t('statCols.insidePct'), suffix: '%' },
        { key: 'outsidePct', label: t('statCols.outsidePct'), suffix: '%' },
        { key: 'ftPct', label: t('statCols.ftPct'), suffix: '%' },
        { key: 'efgPct', label: t('statCols.efgPct'), suffix: '%', formula: 'efgPct' },
        { key: 'tsPct', label: t('statCols.tsPct'), suffix: '%', formula: 'tsPct', highlight: true },
        { key: 'threePar', label: t('statCols.threePar'), formula: 'threePar' },
        { key: 'ftr', label: t('statCols.ftr'), formula: 'ftr' },
      ];
    }

    if (cat === 'advanced') {
      return [
        { key: 'gp', label: t('statCols.gp') },
        { key: 'plusMinus', label: t('statCols.plusMinus'), formula: 'plusMinus', signed: true, highlight: true },
        { key: 'gmSc', label: t('statCols.gmSc'), formula: 'gmSc' },
        { key: 'eff', label: t('statCols.eff'), formula: 'eff' },
        { key: 'astTo', label: t('statCols.astTo'), formula: 'astTo' },
        { key: 'stlTo', label: t('statCols.stlTo'), formula: 'stlTo' },
        { key: 'tovPct', label: t('statCols.tovPct'), suffix: '%', formula: 'tovPct' },
        { key: 'usgPct', label: t('statCols.usgPct'), suffix: '%', formula: 'usgPct' },
        { key: 'astPct', label: t('statCols.astPct'), suffix: '%', formula: 'astPct' },
        { key: 'orebPct', label: t('statCols.orebPct'), suffix: '%', formula: 'orebPct' },
        { key: 'drebPct', label: t('statCols.drebPct'), suffix: '%', formula: 'drebPct' },
        { key: 'trbPct', label: t('statCols.trbPct'), suffix: '%', formula: 'trbPct' },
        { key: 'stlPct', label: t('statCols.stlPct'), suffix: '%', formula: 'stlPct' },
        { key: 'blkPct', label: t('statCols.blkPct'), suffix: '%', formula: 'blkPct' },
        { key: 'ortg', label: t('statCols.ortg'), formula: 'ortg' },
        { key: 'drtg', label: t('statCols.drtg'), formula: 'drtg' },
        { key: 'netRtg', label: t('statCols.netRtg'), formula: 'netRtg', signed: true },
        { key: 'pie', label: t('statCols.pie'), suffix: '%', formula: 'pie' },
        { key: 'dd2', label: t('statCols.dd2'), formula: 'dd2' },
        { key: 'td3', label: t('statCols.td3'), formula: 'td3' },
      ];
    }

    if (cat === 'hustle') {
      return [
        { key: 'gp', label: t('statCols.gp') },
        { key: 'deflections', label: t('statCols.deflections') },
        { key: 'looseBallsRecovered', label: t('statCols.looseBalls') },
        { key: 'chargesDrawn', label: t('statCols.charges') },
        { key: 'screenAssists', label: t('statCols.screenAst') },
        { key: 'contestedShots2pt', label: t('statCols.cont2pt') },
        { key: 'contestedShots3pt', label: t('statCols.cont3pt') },
        { key: 'boxOuts', label: t('statCols.boxOuts') },
        { key: 'ptsFastBreak', label: t('statCols.fbPts') },
        { key: 'ptsOffTurnovers', label: t('statCols.tovPts') },
        { key: 'ptsInPaint', label: t('statCols.paintPts') },
        { key: 'ptsSecondChance', label: t('statCols.secondPts') },
      ];
    }

    // Traditional
    const trad = [
      { key: 'gp', label: t('statCols.gp') },
      { key: 'w', label: t('statCols.w') },
      { key: 'l', label: t('statCols.l') },
      { key: 'winPct', label: t('statCols.winPct'), suffix: '%' },
      { key: 'min', label: t('statCols.min') },
      { key: 'pts', label: t('statCols.pts'), highlight: true },
    ];

    if (mode === '2v2_individual') {
      trad.push(
        { key: 'teamAssignedPF', label: t('statCols.assignedPf') },
        { key: 'teamAssignedPA', label: t('statCols.assignedPa') },
        { key: 'teamAssignedDiff', label: t('statCols.assignedDiff'), signed: true }
      );
    }

    if (mode === 'kotc') {
      trad.push(
        { key: 'kotcMaxStreak', label: t('statCols.kotcStreak') },
        { key: 'kotcRebounds', label: t('statCols.kotcReb') },
        { key: 'kotcTurnsPlayed', label: t('statCols.kotcTurns') }
      );
    }

    trad.push(
      { key: 'fgm', label: t('statCols.fgmFga'), pairWith: 'fga' },
      { key: 'insideFgm', label: t('statCols.inMInA'), pairWith: 'insideFga' },
      { key: 'outsideFgm', label: t('statCols.outMOutA'), pairWith: 'outsideFga' },
      { key: 'ftm', label: t('statCols.ftmFta'), pairWith: 'fta' },
      { key: 'oreb', label: t('statCols.oreb') },
      { key: 'dreb', label: t('statCols.dreb') },
      { key: 'reb', label: t('statCols.reb') }
    );

    if (mode !== '1v1') {
      trad.push({ key: 'ast', label: t('statCols.ast') });
    }

    trad.push(
      { key: 'stl', label: t('statCols.stl') },
      { key: 'blk', label: t('statCols.blk') },
      { key: 'blka', label: t('statCols.blka') },
      { key: 'tov', label: t('statCols.tov') },
      { key: 'pf', label: t('statCols.pf') },
      { key: 'fd', label: t('statCols.fd') }
    );

    return trad;
  }, [cat, mode, t]);

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      const vA = a[sortCol];
      const vB = b[sortCol];
      const aNull = vA === null || vA === undefined;
      const bNull = vB === null || vB === undefined;
      if (aNull && bNull) return (b.gp || 0) - (a.gp || 0);
      if (aNull) return 1;
      if (bNull) return -1;
      return sortDir === 'desc' ? vB - vA : vA - vB;
    });
  }, [rows, sortCol, sortDir]);

  // Dynamic Top 3 Leaders Strip for active View + Mode
  const topLeaders = useMemo(() => {
    const pick = (key) =>
      [...rows]
        .filter((r) => r[key] !== null && r[key] !== undefined && r.gp > 0)
        .sort((a, b) => b[key] - a[key])[0] || null;
    return {
      pts: pick('pts'),
      ts: pick('tsPct'),
      pm: pick(mode === '2v2_individual' ? 'teamAssignedDiff' : 'plusMinus'),
    };
  }, [rows, mode]);

  const handleSort = (colKey) => {
    if (sortCol === colKey) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortCol(colKey);
      setSortDir('desc');
    }
  };

  const openPlayerDrawer = async (row) => {
    if (row.isGuest) return;
    setDrawerPlayer(row);
    setDrawerMatrix(null);
    setDrawerLoading(true);
    try {
      const res = await apiFetch(`/stats/player/${row.playerId}/modes`);
      setDrawerMatrix(res.matrix || {});
    } catch {
      setDrawerMatrix({});
    } finally {
      setDrawerLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Primary Totals / Averages Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-amber-500" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
            {t('stats.title')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Primary Section Switch: Leaderboard vs Club Records & Hot Streaks */}
          <div className="inline-flex rounded-xl p-1 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821]">
            <button
              type="button"
              onClick={() => updateParam({ tab: 'leaderboard' })}
              className={`min-h-10 px-3.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                activeSection === 'leaderboard'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              {t('stats.tabLeaderboard')}
            </button>
            <button
              type="button"
              onClick={() => updateParam({ tab: 'records' })}
              className={`min-h-10 px-3.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                activeSection === 'records'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              {t('stats.tabRecords')}
            </button>
          </div>

          {activeSection === 'leaderboard' && (
            <>
              {/* Primary Totals vs Averages */}
              <div className="inline-flex rounded-xl p-1 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821]">
                <button
                  type="button"
                  onClick={() => updateParam({ view: 'totals', rate: null })}
                  className={`min-h-10 px-4 rounded-lg text-xs font-extrabold transition-colors ${
                    view === 'totals'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t('stats.totals')}
                </button>
                <button
                  type="button"
                  onClick={() => updateParam({ view: 'averages' })}
                  className={`min-h-10 px-4 rounded-lg text-xs font-extrabold transition-colors ${
                    view === 'averages'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t('stats.averages')}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowFilters((p) => !p)}
                className={`min-h-10 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                  showFilters
                    ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821]'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                {t('stats.filters')}
              </button>
            </>
          )}
        </div>
      </div>

      {activeSection === 'records' ? (
        <ClubRecordsPanel />
      ) : (
        <>

      {/* Sub-rate Switcher under Averages (Per Game | Per 36 Min | Per 100 Poss) */}
      {view === 'averages' && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'per_game', label: t('stats.perGame'), requiresMin: false },
            { id: 'per_36', label: t('stats.per36'), requiresMin: true },
            { id: 'per_100_poss', label: t('stats.per100'), requiresMin: false },
          ].map((opt) => {
            const disabled = opt.requiresMin && !hasTimedMinutes;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                title={disabled ? t('stats.noTimedTooltip') : ''}
                onClick={() => updateParam({ rate: opt.id })}
                className={`min-h-9 px-3 rounded-lg text-xs font-bold border transition-colors ${
                  disabled
                    ? 'opacity-45 cursor-not-allowed border-slate-200 dark:border-slate-800 text-slate-400'
                    : rate === opt.id
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] text-slate-600 dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
          {!hasTimedMinutes && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-amber-500" />
              {t('stats.noTimedTooltip')}
            </span>
          )}
        </div>
      )}

      {/* Horizontally Scrollable Mode Pills (applies inside BOTH Totals and Averages!) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {MODE_TABS.map((mKey) => (
          <button
            key={mKey}
            type="button"
            onClick={() => updateParam({ mode: mKey })}
            className={`min-h-10 px-3.5 rounded-xl text-xs font-bold shrink-0 border transition-all ${
              mode === mKey
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 border-amber-400 shadow-sm'
                : 'bg-white dark:bg-[#141821] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-500/40'
            }`}
          >
            {t(`modes.${mKey}`)}
          </button>
        ))}
      </div>

      {/* Collapsible Smart Filters Panel */}
      {showFilters && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={includeUnofficial}
                onChange={(e) => setIncludeUnofficial(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              {t('stats.includeUnofficial')}
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={includeRetired}
                onChange={(e) => setIncludeRetired(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              {t('stats.includeRetired')}
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={includeGuests}
                onChange={(e) => setIncludeGuests(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              {t('stats.includeGuests')}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                {t('stats.minGames')}
              </label>
              <input
                type="number"
                min={0}
                value={minGames}
                onChange={(e) => setMinGames(Number(e.target.value || 0))}
                className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                {t('stats.minFga')}
              </label>
              <input
                type="number"
                min={0}
                value={minFga}
                onChange={(e) => setMinFga(Number(e.target.value || 0))}
                className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              {t('stats.dateFrom')}
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              {t('stats.dateTo')}
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
            />
          </div>
        </div>
      )}

      {/* Dynamic Top 3 Mode Leaders Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            label: `${t(`modes.${mode}`)} • ${t('stats.leaderPts')}`,
            leader: topLeaders.pts,
            val: topLeaders.pts?.pts,
            suffix: view === 'averages' ? ' PPG' : ' PTS',
          },
          {
            label: `${t(`modes.${mode}`)} • ${t('stats.leaderTs')}`,
            leader: topLeaders.ts,
            val: topLeaders.ts?.tsPct,
            suffix: '%',
          },
          {
            label: `${t(`modes.${mode}`)} • ${t('stats.leaderPm')}`,
            leader: topLeaders.pm,
            val:
              mode === '2v2_individual'
                ? topLeaders.pm?.teamAssignedDiff
                : topLeaders.pm?.plusMinus,
            signed: true,
            suffix: '',
          },
        ].map((card, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-3.5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-500 truncate">
                {card.label}
              </div>
              {card.leader ? (
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                  #{card.leader.jerseyNumber ?? '—'} {card.leader.nickname || card.leader.fullName}
                </p>
              ) : (
                <p className="text-xs text-slate-400 mt-0.5">{t('common.noData')}</p>
              )}
            </div>
            <div className="text-right shrink-0 flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-amber-500/60" />
              <span className="font-display text-xl font-bold text-amber-500">
                {card.val !== null && card.val !== undefined
                  ? `${card.signed && card.val > 0 ? '+' : ''}${card.val}${card.suffix}`
                  : '—'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Category Tabs: Traditional | Shooting Splits | Advanced | Hustle & Misc */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'traditional', label: t('stats.catTraditional') },
            { id: 'shooting', label: t('stats.catShooting') },
            { id: 'advanced', label: t('stats.catAdvanced') },
            { id: 'hustle', label: t('stats.catHustle') },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => updateParam({ cat: c.id })}
              className={`min-h-10 px-3.5 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                cat === c.id
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                  : 'bg-white dark:bg-[#141821] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {t('stats.clickRowHint')}
        </span>
      </div>

      {mode === '2v2_individual' && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300">
          {t('stats.assignedNote')}
        </div>
      )}

      {/* Main Sticky-Left Horizontal Scrollable Stats Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>
        ) : (
          <div className="overflow-x-auto thin-scrollbar">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 dark:text-slate-400 uppercase text-[11px] font-bold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="sticky left-0 z-20 bg-slate-100 dark:bg-[#0B0D12] px-3 py-3 border-r border-slate-200 dark:border-slate-800 min-w-[165px] sm:min-w-[200px]">
                    {t('stats.rank')} & {t('stats.player')}
                  </th>
                  {columns.map((col) => {
                    const active = sortCol === col.key;
                    return (
                      <th
                        key={col.key}
                        onClick={() => handleSort(col.key)}
                        className={`px-3 py-3 text-right cursor-pointer select-none hover:text-amber-500 transition-colors ${
                          active ? 'text-amber-600 dark:text-amber-400' : ''
                        }`}
                      >
                        <span className="inline-flex items-center justify-end gap-0.5">
                          {col.label}
                          {col.formula && <FormulaTooltip formulaKey={col.formula} />}
                          {active &&
                            (sortDir === 'desc' ? (
                              <ArrowDown className="w-3 h-3 ml-0.5" />
                            ) : (
                              <ArrowUp className="w-3 h-3 ml-0.5" />
                            ))}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {sortedRows.map((row, idx) => (
                  <tr
                    key={row.playerId}
                    onClick={() => openPlayerDrawer(row)}
                    className="hover:bg-amber-500/5 cursor-pointer transition-colors"
                  >
                    <td className="sticky left-0 z-10 bg-white dark:bg-[#141821] px-3 py-2.5 border-r border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                            idx === 0
                              ? 'bg-amber-500 text-slate-950'
                              : idx === 1
                              ? 'bg-slate-300 text-slate-900'
                              : idx === 2
                              ? 'bg-amber-700 text-white'
                              : 'text-slate-400'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate max-w-[120px] sm:max-w-[150px]">
                            {row.nickname || row.fullName}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {[
                              row.jerseyNumber != null ? `#${row.jerseyNumber}` : null,
                              row.primaryPosition || null,
                              row.isGuest ? t('common.guest') : null,
                            ]
                              .filter(Boolean)
                              .join(' • ') || t(`tiers.${row.memberTier}`)}
                          </div>
                        </div>
                      </div>
                    </td>

                    {columns.map((col) => {
                      if (col.pairWith) {
                        const mVal = row[col.key];
                        const aVal = row[col.pairWith];
                        const display =
                          mVal === null || aVal === null ? '—' : `${mVal}/${aVal}`;
                        return (
                          <td key={col.key} className="px-3 py-2.5 text-right font-medium">
                            {display}
                          </td>
                        );
                      }

                      const raw = row[col.key];
                      let formatted = formatCell(raw, col.suffix || '');
                      if (col.signed && typeof raw === 'number' && raw > 0) {
                        formatted = `+${raw}${col.suffix || ''}`;
                      }

                      return (
                        <td
                          key={col.key}
                          className={`px-3 py-2.5 text-right ${
                            col.highlight
                              ? 'font-extrabold text-amber-600 dark:text-amber-400'
                              : 'font-medium text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Expandable Player All-Modes Comparison Drawer */}
      {drawerPlayer && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-3xl max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-500">
                  {t('stats.drawerTitle')} ({view === 'totals' ? t('stats.totals') : t('stats.averages')})
                </span>
                <h3 className="font-display text-xl font-bold uppercase">
                  #{drawerPlayer.jerseyNumber ?? '—'} {drawerPlayer.fullName}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/players/${drawerPlayer.playerId}`}
                  className="min-h-10 px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold inline-flex items-center"
                >
                  Profile →
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerPlayer(null)}
                  className="min-h-10 min-w-10 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {drawerLoading ? (
              <div className="py-10 text-center text-sm text-slate-500">{t('common.loading')}</div>
            ) : (
              <div className="overflow-x-auto thin-scrollbar rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs text-left whitespace-nowrap">
                  <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[11px] font-bold">
                    <tr>
                      <th className="px-3 py-2.5">Mode</th>
                      <th className="px-2.5 py-2.5 text-right">GP</th>
                      <th className="px-2.5 py-2.5 text-right">W–L</th>
                      <th className="px-2.5 py-2.5 text-right text-amber-500">PTS</th>
                      <th className="px-2.5 py-2.5 text-right">REB</th>
                      <th className="px-2.5 py-2.5 text-right">AST</th>
                      <th className="px-2.5 py-2.5 text-right">TS%</th>
                      <th className="px-2.5 py-2.5 text-right">+/-</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {MODE_TABS.map((mKey) => {
                      const r = drawerMatrix?.[mKey]?.[view];
                      return (
                        <tr key={mKey}>
                          <td className="px-3 py-2 font-bold">{t(`modes.${mKey}`)}</td>
                          <td className="px-2.5 py-2 text-right">{r?.gp ?? 0}</td>
                          <td className="px-2.5 py-2 text-right">
                            {r?.w ?? 0}–{r?.l ?? 0}
                          </td>
                          <td className="px-2.5 py-2 text-right font-bold text-amber-500">
                            {formatCell(r?.pts)}
                          </td>
                          <td className="px-2.5 py-2 text-right">{formatCell(r?.reb)}</td>
                          <td className="px-2.5 py-2 text-right">{formatCell(r?.ast)}</td>
                          <td className="px-2.5 py-2 text-right">{formatCell(r?.tsPct, '%')}</td>
                          <td className="px-2.5 py-2 text-right">
                            {r?.plusMinus > 0 ? `+${r.plusMinus}` : formatCell(r?.plusMinus)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
