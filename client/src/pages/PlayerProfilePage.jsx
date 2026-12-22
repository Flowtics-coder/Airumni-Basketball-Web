import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Flame,
  GitCompare,
  Snowflake,
  Sparkles,
  Swords,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  ATTRIBUTE_GROUPS,
  getAttributeColorClasses,
  getOvrTierTheme,
} from '../utils/ovrEngine.js';
import { RadarChart6Axis } from '../components/RadarChart6Axis.jsx';
import { FormulaTooltip } from '../components/FormulaTooltip.jsx';
import { exportPlayerCardPng } from '../utils/shareCardGenerator.js';

const BADGE_TIER_STYLES = {
  bronze: 'bg-amber-800/20 text-amber-600 dark:text-amber-400 border-amber-700/40',
  silver: 'bg-slate-400/20 text-slate-700 dark:text-slate-200 border-slate-400/40',
  gold: 'bg-amber-400/20 text-amber-600 dark:text-amber-300 border-amber-400/50',
  hof: 'bg-purple-500/20 text-purple-600 dark:text-purple-300 border-purple-500/50',
};

const CAREER_MODE_ROWS = [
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

function fmtVal(val, suffix = '') {
  if (val === null || val === undefined) return '—';
  return `${val}${suffix}`;
}

export function PlayerProfilePage() {
  const { id } = useParams();
  const { t } = useLanguage();
  const { isAdmin } = useAuth();

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exportingCard, setExportingCard] = useState(false);
  const [matrixView, setMatrixView] = useState('averages'); // 'averages' | 'totals'
  const [openGroups, setOpenGroups] = useState({
    insideScoring: true,
    outsideScoring: true,
    playmaking: false,
    defense: false,
    rebounding: false,
    athleticism: false,
    intangiblesMental: false,
  });

  useEffect(() => {
    setLoading(true);
    apiFetch(`/players/${id}`)
      .then((res) => setPayload(res))
      .catch(() => setPayload(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="py-14 text-center text-sm text-slate-500">{t('common.loading')}</div>;
  }

  if (!payload?.player) {
    return <div className="py-14 text-center text-sm text-rose-500">Player not found.</div>;
  }

  const {
    player,
    careerMatrix = {},
    duoChemistry = [],
    headToHead = [],
    recentForm = [],
    currentStreak = { type: null, count: 0 },
    longestWinStreak = 0,
    careerHighs = {},
  } = payload;
  const isEval = Boolean(player.isEvaluated && typeof player.ovr === 'number');
  const theme = getOvrTierTheme(player.ovr, isEval, player.memberTier);

  const handleDownloadPlayerCard = async () => {
    setExportingCard(true);
    try {
      await exportPlayerCardPng(player, t);
    } finally {
      setExportingCard(false);
    }
  };

  const toggleGroup = (gKey) => {
    setOpenGroups((prev) => ({ ...prev, [gKey]: !prev[gKey] }));
  };

  const setAllGroups = (open) => {
    const next = {};
    for (const k of Object.keys(ATTRIBUTE_GROUPS)) next[k] = open;
    setOpenGroups(next);
  };

  const historyData = (player.ratingHistory || []).map((h) => ({
    date: new Date(h.date).toLocaleDateString(),
    ovr: h.ovr,
    note: h.note,
  }));

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/roster"
          className="min-h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] inline-flex items-center gap-2 text-xs font-bold hover:border-amber-500/50"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('nav.roster')}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exportingCard}
            onClick={handleDownloadPlayerCard}
            className="min-h-11 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 inline-flex items-center gap-1.5 text-xs font-bold disabled:opacity-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            {exportingCard ? t('share.exporting') : t('share.downloadCard')}
          </button>
          <Link
            to={`/compare?playerA=${player._id}`}
            className="min-h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] hover:border-amber-500/50 inline-flex items-center gap-1.5 text-xs font-bold"
          >
            <GitCompare className="w-4 h-4 text-amber-500" />
            {t('nav.compare')}
          </Link>
          {isAdmin && (
            <Link
              to={`/admin?editPlayer=${player._id}`}
              className="min-h-11 px-3.5 rounded-xl bg-amber-500 text-slate-950 inline-flex items-center gap-1.5 text-xs font-bold"
            >
              <Edit3 className="w-4 h-4" />
              {t('common.edit')}
            </Link>
          )}
        </div>
      </div>

      {/* Desktop 2-Column Layout (Left Sticky 2K Card + Radar + Badges; Right 37 Attributes + Career Matrix + H2H) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (Sticky on >= 1024px) */}
        <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          {/* 2K Player Card Header */}
          <div
            className={`rounded-3xl border-2 bg-white dark:bg-[#141821] p-5 ${theme.border}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {player.avatarUrl && (
                  <img
                    src={player.avatarUrl}
                    alt={player.fullName}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  {((player.jerseyNumber !== null && player.jerseyNumber !== undefined) ||
                    player.primaryPosition) && (
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500">
                      {player.jerseyNumber !== null && player.jerseyNumber !== undefined
                        ? `#${player.jerseyNumber}`
                        : ''}
                      {player.jerseyNumber !== null &&
                      player.jerseyNumber !== undefined &&
                      player.primaryPosition
                        ? ' • '
                        : ''}
                      {player.primaryPosition || ''}
                      {player.secondaryPosition ? `/${player.secondaryPosition}` : ''}
                    </span>
                  )}
                  <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide mt-0.5 truncate">
                    {player.fullName}
                  </h1>
                  {player.nickname && (
                    <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                      &ldquo;{player.nickname}&rdquo;
                    </p>
                  )}
                </div>
              </div>

              <div
                className={`min-w-[64px] px-3 py-2 rounded-2xl text-center font-display font-bold shadow-md ${theme.badgeBg}`}
              >
                <div className="text-2xl sm:text-3xl leading-none">
                  {isEval ? player.ovr : t('common.tbe')}
                </div>
                <div className="text-[10px] uppercase tracking-widest mt-1 opacity-85">
                  OVR
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800">
                {t(`tiers.${player.memberTier}`)}
              </span>
              {player.archetype && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                  {player.archetype}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400">
                <Sparkles className="w-3 h-3 text-amber-500" />
                {t('common.claimSoon')}
              </span>
            </div>

            {/* Physicals */}
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#0B0D12]">
                <div className="text-[10px] uppercase text-slate-500">{t('roster.height')}</div>
                <div className="text-sm font-bold mt-0.5">
                  {player.heightCm ? `${player.heightCm} cm` : '—'}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#0B0D12]">
                <div className="text-[10px] uppercase text-slate-500">{t('roster.weight')}</div>
                <div className="text-sm font-bold mt-0.5">
                  {player.weightKg ? `${player.weightKg} kg` : '—'}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#0B0D12]">
                <div className="text-[10px] uppercase text-slate-500">{t('roster.wingspan')}</div>
                <div className="text-sm font-bold mt-0.5">
                  {player.wingspanCm ? `${player.wingspanCm} cm` : '—'}
                </div>
              </div>
            </div>

            {player.bio && (
              <p className="mt-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {player.bio}
              </p>
            )}
          </div>

          {/* 6-Axis Radar Chart */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider mb-2">
              {t('profile.radarTitle')}
            </h2>
            <RadarChart6Axis
              axesA={player.radarAxes || []}
              nameA={player.nickname || player.fullName}
              isEvaluatedA={isEval}
            />
          </div>

          {/* Badges */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-amber-500" />
              {t('profile.badgesTitle')} ({player.badges?.length || 0})
            </h2>
            {!player.badges?.length ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('profile.noBadges')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {player.badges.map((b, idx) => (
                  <span
                    key={`${b.name}-${idx}`}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold border ${
                      BADGE_TIER_STYLES[b.tier] || BADGE_TIER_STYLES.bronze
                    }`}
                  >
                    {b.name} • {b.tier.toUpperCase()}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* OVR Rating History Line Chart */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-amber-500" />
              {t('profile.ratingHistoryTitle')}
            </h2>
            {historyData.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('profile.noRatingHistory')}
              </p>
            ) : (
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <YAxis domain={[40, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B0D12',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="ovr"
                      stroke="#F59E0B"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#F59E0B' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: 37 NBA 2K Attributes Accordion + Career Stats Matrix + Chemistry & H2H */}
        <div className="lg:col-span-8 space-y-6">
          {/* 37 NBA 2K Attributes (7 Collapsible Accordion Groups on Mobile) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-lg font-bold uppercase tracking-wide">
                {t('profile.attributesTitle')}
              </h2>
              <div className="flex items-center gap-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setAllGroups(true)}
                  className="text-amber-600 dark:text-amber-400 hover:underline"
                >
                  {t('profile.expandAll')}
                </button>
                <span className="text-slate-400">/</span>
                <button
                  type="button"
                  onClick={() => setAllGroups(false)}
                  className="text-slate-500 hover:underline"
                >
                  {t('profile.collapseAll')}
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {Object.entries(ATTRIBUTE_GROUPS).map(([groupKey, attrKeys]) => {
                const groupObj = player.attributes?.[groupKey] || {};
                const numericVals = attrKeys
                  .map((k) => groupObj[k])
                  .filter((v) => typeof v === 'number' && !Number.isNaN(v));
                const avg =
                  isEval && numericVals.length > 0
                    ? Math.round(numericVals.reduce((s, v) => s + v, 0) / numericVals.length)
                    : null;
                const isOpen = Boolean(openGroups[groupKey]);

                return (
                  <div
                    key={groupKey}
                    className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-slate-50/50 dark:bg-[#0B0D12]/60 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGroup(groupKey)}
                      className="w-full min-h-12 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {t(`attrGroups.${groupKey}`)}
                        </span>
                        <span className="text-[11px] text-slate-400">({attrKeys.length})</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-extrabold ${
                            avg !== null
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {avg !== null ? avg : t('common.tbe')}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-3.5 pb-3.5 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 border-t border-slate-200/70 dark:border-slate-800/70">
                        {attrKeys.map((attrKey) => {
                          const rawVal = isEval ? groupObj[attrKey] : null;
                          const val = typeof rawVal === 'number' ? rawVal : null;
                          const colors = getAttributeColorClasses(val);

                          return (
                            <div key={attrKey} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-600 dark:text-slate-300 font-medium">
                                  {t(`attrs.${attrKey}`)}
                                </span>
                                <span className={`font-extrabold ${colors.text}`}>
                                  {val !== null ? val : t('common.tbe')}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800/90 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${colors.bar}`}
                                  style={{ width: val !== null ? `${val}%` : '100%', opacity: val !== null ? 1 : 0.25 }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* CAREER STATS MATRIX (All 10 Mode Rows with Totals / Averages switch) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold uppercase tracking-wide">
                {t('profile.careerMatrixTitle')}
              </h2>

              <div className="inline-flex rounded-xl p-1 border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0D12]">
                <button
                  type="button"
                  onClick={() => setMatrixView('averages')}
                  className={`min-h-9 px-3 rounded-lg text-xs font-bold transition-colors ${
                    matrixView === 'averages'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t('stats.averages')}
                </button>
                <button
                  type="button"
                  onClick={() => setMatrixView('totals')}
                  className={`min-h-9 px-3 rounded-lg text-xs font-bold transition-colors ${
                    matrixView === 'totals'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t('stats.totals')}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto thin-scrollbar rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 dark:text-slate-400 uppercase text-[11px] font-bold">
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-100 dark:bg-[#0B0D12] px-3 py-2.5 border-r border-slate-200 dark:border-slate-800">
                      Mode
                    </th>
                    <th className="px-2.5 py-2.5 text-right">{t('statCols.gp')}</th>
                    <th className="px-2.5 py-2.5 text-right">W–L</th>
                    <th className="px-2.5 py-2.5 text-right">{t('statCols.winPct')}</th>
                    <th className="px-2.5 py-2.5 text-right text-amber-600 dark:text-amber-400">
                      {t('statCols.pts')}
                    </th>
                    <th className="px-2.5 py-2.5 text-right">{t('statCols.reb')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('statCols.ast')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('statCols.stl')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('statCols.blk')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('statCols.fgPct')}</th>
                    <th className="px-2.5 py-2.5 text-right">
                      {t('statCols.efgPct')}
                      <FormulaTooltip formulaKey="efgPct" />
                    </th>
                    <th className="px-2.5 py-2.5 text-right">
                      {t('statCols.tsPct')}
                      <FormulaTooltip formulaKey="tsPct" />
                    </th>
                    <th className="px-2.5 py-2.5 text-right">
                      {t('statCols.plusMinus')}
                      <FormulaTooltip formulaKey="plusMinus" />
                    </th>
                    <th className="px-2.5 py-2.5 text-right">
                      {t('statCols.gmSc')}
                      <FormulaTooltip formulaKey="gmSc" />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                  {CAREER_MODE_ROWS.map((modeKey) => {
                    const row = careerMatrix?.[modeKey]?.[matrixView];
                    const isHighlight = modeKey === 'all';
                    return (
                      <tr
                        key={modeKey}
                        className={
                          isHighlight
                            ? 'bg-amber-500/5 font-semibold'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                        }
                      >
                        <td className="sticky left-0 z-10 bg-white dark:bg-[#141821] px-3 py-2.5 font-bold border-r border-slate-200 dark:border-slate-800">
                          {t(`modes.${modeKey}`)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">{row?.gp ?? 0}</td>
                        <td className="px-2.5 py-2.5 text-right">
                          {row?.w ?? 0}–{row?.l ?? 0}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">{fmtVal(row?.winPct, '%')}</td>
                        <td className="px-2.5 py-2.5 text-right font-bold text-amber-600 dark:text-amber-400">
                          {fmtVal(row?.pts)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">{fmtVal(row?.reb)}</td>
                        <td className="px-2.5 py-2.5 text-right">
                          {modeKey === '1v1' ? '—' : fmtVal(row?.ast)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">{fmtVal(row?.stl)}</td>
                        <td className="px-2.5 py-2.5 text-right">{fmtVal(row?.blk)}</td>
                        <td className="px-2.5 py-2.5 text-right">{fmtVal(row?.fgPct, '%')}</td>
                        <td className="px-2.5 py-2.5 text-right">{fmtVal(row?.efgPct, '%')}</td>
                        <td className="px-2.5 py-2.5 text-right font-semibold">
                          {fmtVal(row?.tsPct, '%')}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          {row?.plusMinus > 0 ? `+${row.plusMinus}` : fmtVal(row?.plusMinus)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">{fmtVal(row?.gmSc)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* RECENT 5-GAME FORM, STREAKS & SINGLE-GAME CAREER HIGHS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold uppercase tracking-wide flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-500" />
                  {t('profile.recentFormTitle')}
                </h3>
                {longestWinStreak > 0 && (
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {t('profile.bestWinStreak', { count: longestWinStreak })}
                  </span>
                )}
              </div>

              {recentForm.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('profile.noFormData')}
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    {recentForm.map((f, idx) => (
                      <Link
                        key={`${f.matchId}-${idx}`}
                        to={`/matches/${f.source}/${f.matchId}`}
                        title={`${f.label || f.format} (${f.scoreLabel})`}
                        className={`w-9 h-9 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center hover:scale-105 transition-transform ${
                          f.result === 'W'
                            ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
                            : f.result === 'L'
                            ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/40'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {f.result}
                      </Link>
                    ))}
                  </div>

                  {currentStreak?.count > 0 && (
                    <div className="flex items-center gap-2">
                      {currentStreak.type === 'W' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35">
                          <Flame className="w-3.5 h-3.5 text-amber-500" />
                          {t('profile.currentWinStreak', { count: currentStreak.count })}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-500/15 text-rose-500 border border-rose-500/35">
                          <Snowflake className="w-3.5 h-3.5" />
                          {t('profile.currentLossStreak', { count: currentStreak.count })}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-3">
              <h3 className="font-display text-base font-bold uppercase tracking-wide flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                {t('profile.careerHighsTitle')}
              </h3>

              {(() => {
                const highItems = [
                  { key: 'pts', label: 'PTS', val: careerHighs.pts },
                  { key: 'reb', label: 'REB', val: careerHighs.reb },
                  { key: 'ast', label: 'AST', val: careerHighs.ast },
                  { key: 'outsideFgm', label: '3PM', val: careerHighs.outsideFgm },
                  { key: 'stl', label: 'STL', val: careerHighs.stl },
                  { key: 'blk', label: 'BLK', val: careerHighs.blk },
                  { key: 'gmSc', label: 'GmSc', val: careerHighs.gmSc },
                ].filter((x) => x.val !== null && x.val !== undefined);

                if (highItems.length === 0) {
                  return (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t('profile.noCareerHighs')}
                    </p>
                  );
                }

                return (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {highItems.map((item) => (
                      <Link
                        key={item.key}
                        to={`/matches/${item.val.source}/${item.val.matchId}`}
                        title={`${item.val.contextLabel || ''} (${item.val.scoreLabel || ''})`}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 bg-slate-50 dark:bg-[#0B0D12] text-center transition-colors"
                      >
                        <div className="text-[10px] font-bold uppercase text-slate-500">
                          {item.label}
                        </div>
                        <div className="font-display text-xl font-bold text-amber-500 leading-tight mt-0.5">
                          {item.val.value}
                        </div>
                      </Link>
                    ))}
                  </div>
                );
              })()}
            </section>
          </div>

          {/* DUO CHEMISTRY & HEAD-TO-HEAD */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
              <h3 className="font-display text-base font-bold uppercase tracking-wide flex items-center gap-2 mb-3">
                <Users className="w-4 h-4 text-amber-500" />
                {t('profile.duoChemistryTitle')}
              </h3>
              {duoChemistry.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('profile.noDuoData')}</p>
              ) : (
                <div className="space-y-2">
                  {duoChemistry.slice(0, 5).map((d) => (
                    <Link
                      key={d.partnerId}
                      to={`/players/${d.partnerId}`}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12]/60 hover:border-amber-500/40 border border-transparent text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          {d.nickname || d.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {d.w}W – {d.l}L ({d.winPct}%)
                        </p>
                      </div>
                      <span
                        className={`font-display text-sm font-bold ${
                          d.diff >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      >
                        {d.diff >= 0 ? `+${d.diff}` : d.diff}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
              <h3 className="font-display text-base font-bold uppercase tracking-wide flex items-center gap-2 mb-3">
                <Swords className="w-4 h-4 text-orange-500" />
                {t('profile.h2hTitle')}
              </h3>
              {headToHead.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('profile.noH2hData')}</p>
              ) : (
                <div className="space-y-2">
                  {headToHead.slice(0, 5).map((h) => (
                    <Link
                      key={h.opponentId}
                      to={`/compare?playerA=${player._id}&playerB=${h.opponentId}`}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12]/60 hover:border-orange-500/40 border border-transparent text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          vs {h.nickname || h.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {h.w}W – {h.l}L ({h.winPct}%)
                          {h.oneVOneGp > 0 ? ` • 1v1: ${h.oneVOneW}–${h.oneVOneL}` : ''}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold text-amber-500">H2H →</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
