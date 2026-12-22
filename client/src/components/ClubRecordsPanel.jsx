import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Crown,
  Download,
  Flame,
  Snowflake,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { exportClubRecordsPng } from '../utils/shareCardGenerator.js';

function FormPill({ item }) {
  const styles =
    item.result === 'W'
      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
      : item.result === 'L'
      ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/40'
      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700';

  return (
    <Link
      to={`/matches/${item.source}/${item.matchId}`}
      title={`${item.label || item.format} (${item.scoreLabel})`}
      className={`w-7 h-7 rounded-lg border text-[11px] font-extrabold inline-flex items-center justify-center hover:scale-110 transition-transform ${styles}`}
    >
      {item.result}
    </Link>
  );
}

export function ClubRecordsPanel() {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiFetch('/stats/records')
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const sg = data?.singleGameRecords || {};
  const ms = data?.clubMilestones || {};
  const hotStreaks = data?.hotStreaks || [];

  const handleDownloadRecords = async () => {
    setExporting(true);
    try {
      await exportClubRecordsPng({
        singleGameRecords: sg,
        clubMilestones: ms,
        t,
      });
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>;
  }

  const singleGameCards = [
    { key: 'mostPts', label: t('records.mostPts'), rec: sg.mostPts, unit: 'PTS' },
    { key: 'mostReb', label: t('records.mostReb'), rec: sg.mostReb, unit: 'REB' },
    { key: 'mostAst', label: t('records.mostAst'), rec: sg.mostAst, unit: 'AST' },
    { key: 'most3pm', label: t('records.most3pm'), rec: sg.most3pm, unit: '3PM' },
    { key: 'mostStl', label: t('records.mostStl'), rec: sg.mostStl, unit: 'STL' },
    { key: 'mostBlk', label: t('records.mostBlk'), rec: sg.mostBlk, unit: 'BLK' },
    { key: 'bestGmSc', label: t('records.bestGmSc'), rec: sg.bestGmSc, unit: 'GmSc' },
    { key: 'bestPlusMinus', label: t('records.bestPlusMinus'), rec: sg.bestPlusMinus, unit: '+/-', signed: true },
    { key: 'kotcMaxStreak', label: t('records.kotcMaxStreak'), rec: sg.kotcMaxStreak, unit: 'KOTC' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner + Share Records PNG */}
      <section className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-slate-900 via-[#17161B] to-[#0B0D12] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6 text-slate-950 stroke-[2.3]" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
              {t('records.title')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 max-w-2xl">
              {t('records.subtitle')}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={handleDownloadRecords}
          className="min-h-11 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
        >
          <Download className="w-4 h-4" />
          {exporting ? t('share.exporting') : t('share.downloadRecords')}
        </button>
      </section>

      {/* SECTION 1: CURRENT HOT STREAKS & SQUAD FORM */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-4">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          {t('records.hotStreaksTitle')}
        </h3>

        {hotStreaks.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4">{t('records.noStreaks')}</p>
        ) : (
          <div className="overflow-x-auto thin-scrollbar rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[11px] font-bold">
                <tr>
                  <th className="sticky left-0 bg-slate-100 dark:bg-[#0B0D12] px-3 py-2.5 border-r border-slate-200 dark:border-slate-800">
                    {t('stats.player')}
                  </th>
                  <th className="px-3 py-2.5">{t('records.last5Col')}</th>
                  <th className="px-3 py-2.5 text-center">{t('records.currentStreakCol')}</th>
                  <th className="px-3 py-2.5 text-right">{t('records.bestStreakCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {hotStreaks.map((p) => {
                  const isWinStreak = p.currentStreak?.type === 'W' && p.currentStreak.count > 0;
                  const isLossStreak = p.currentStreak?.type === 'L' && p.currentStreak.count > 0;

                  return (
                    <tr key={p.playerId} className="hover:bg-amber-500/5 transition-colors">
                      <td className="sticky left-0 bg-white dark:bg-[#141821] px-3 py-2.5 border-r border-slate-200 dark:border-slate-800">
                        <Link
                          to={`/players/${p.playerId}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-amber-500 transition-colors"
                        >
                          {p.nickname || p.fullName}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          {(p.recentForm || []).map((item, idx) => (
                            <FormPill key={`${item.matchId}-${idx}`} item={item} />
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {isWinStreak ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35">
                            <Flame className="w-3.5 h-3.5 text-amber-500" />
                            {t('records.winStreakBadge', { count: p.currentStreak.count })}
                          </span>
                        ) : isLossStreak ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-500/15 text-rose-500 border border-rose-500/35">
                            <Snowflake className="w-3.5 h-3.5" />
                            {t('records.lossStreakBadge', { count: p.currentStreak.count })}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-display text-sm font-bold text-amber-500">
                        {p.longestWinStreak > 0 ? `${p.longestWinStreak}W` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SECTION 2: SINGLE-GAME CLUB RECORDS (9 ICONIC RECORDS) */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500" />
          {t('records.singleGameTitle')}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {singleGameCards.map((card) => {
            const rec = card.rec;
            const valText = rec
              ? `${card.signed && rec.value > 0 ? '+' : ''}${rec.value}`
              : '—';

            return (
              <div
                key={card.key}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                  rec
                    ? 'border-amber-500/35 bg-white dark:bg-[#141821] hover:border-amber-400'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#141821]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    {card.label}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-[#0B0D12] text-slate-500">
                    {card.unit}
                  </span>
                </div>

                {rec ? (
                  <>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-display text-4xl font-bold text-slate-900 dark:text-white leading-none">
                        {valText}
                      </span>
                      <Link
                        to={`/players/${rec.player?.playerId}`}
                        className="text-sm font-bold text-amber-600 dark:text-amber-400 hover:underline truncate"
                      >
                        {rec.player?.nickname || rec.player?.fullName}
                      </Link>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {t(`modes.${rec.format}`)} • {rec.scoreLabel}
                      </span>
                      <Link
                        to={`/matches/${rec.source}/${rec.matchId}`}
                        className="font-bold text-amber-500 inline-flex items-center gap-0.5 shrink-0 hover:underline"
                      >
                        {t('records.openMatch')}
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-400 py-3">{t('common.noData')}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: TEAM & STREAK MILESTONES */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide flex items-center gap-2">
          <Award className="w-4 h-4 text-orange-500" />
          {t('records.milestonesTitle')}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {/* Longest Personal Win Streak */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              {t('records.longestWinStreak')}
            </div>
            {ms.longestWinStreak ? (
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-3xl font-bold">{ms.longestWinStreak.value}W</span>
                <Link
                  to={`/players/${ms.longestWinStreak.player?.playerId}`}
                  className="text-sm font-bold text-amber-500 hover:underline truncate"
                >
                  {ms.longestWinStreak.player?.nickname || ms.longestWinStreak.player?.fullName}
                </Link>
              </div>
            ) : (
              <p className="text-xs text-slate-400">{t('common.noData')}</p>
            )}
          </div>

          {/* Most Championship Titles */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              {t('records.mostTitles')}
            </div>
            {ms.mostTitles ? (
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-3xl font-bold">×{ms.mostTitles.value}</span>
                <Link
                  to={`/players/${ms.mostTitles.player?.playerId}`}
                  className="text-sm font-bold text-amber-500 hover:underline truncate"
                >
                  {ms.mostTitles.player?.nickname || ms.mostTitles.player?.fullName}
                </Link>
              </div>
            ) : (
              <p className="text-xs text-slate-400">{t('common.noData')}</p>
            )}
          </div>

          {/* Biggest Friendly Win */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-500 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5" />
              {t('records.biggestFriendlyWin')}
            </div>
            {ms.biggestFriendlyWin ? (
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-3xl font-bold text-emerald-500">
                    +{ms.biggestFriendlyWin.margin}
                  </span>
                  <Link
                    to={`/matches/friendly/${ms.biggestFriendlyWin.matchId}`}
                    className="text-xs font-bold text-orange-500 hover:underline"
                  >
                    {ms.biggestFriendlyWin.ourScore}–{ms.biggestFriendlyWin.oppScore} vs{' '}
                    {ms.biggestFriendlyWin.opponentName}
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">{t('common.noData')}</p>
            )}
          </div>

          {/* Highest Friendly Team Score */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-500 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              {t('records.highestTeamScore')}
            </div>
            {ms.highestFriendlyTeamScore ? (
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-3xl font-bold">
                  {ms.highestFriendlyTeamScore.score} PTS
                </span>
                <Link
                  to={`/matches/friendly/${ms.highestFriendlyTeamScore.matchId}`}
                  className="text-xs font-bold text-cyan-500 hover:underline truncate"
                >
                  vs {ms.highestFriendlyTeamScore.opponentName}
                </Link>
              </div>
            ) : (
              <p className="text-xs text-slate-400">{t('common.noData')}</p>
            )}
          </div>

          {/* Most Double-Doubles */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-purple-400">
              {t('records.mostDd2')}
            </div>
            {ms.mostDoubleDoubles ? (
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-3xl font-bold">{ms.mostDoubleDoubles.value}</span>
                <Link
                  to={`/players/${ms.mostDoubleDoubles.player?.playerId}`}
                  className="text-sm font-bold text-amber-500 hover:underline truncate"
                >
                  {ms.mostDoubleDoubles.player?.nickname || ms.mostDoubleDoubles.player?.fullName}
                </Link>
              </div>
            ) : (
              <p className="text-xs text-slate-400">{t('common.noData')}</p>
            )}
          </div>

          {/* First Triple-Double */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
              {t('records.firstTd3')}
            </div>
            {ms.firstTripleDouble ? (
              <div>
                <Link
                  to={`/players/${ms.firstTripleDouble.player?.playerId}`}
                  className="text-sm font-bold text-amber-500 hover:underline"
                >
                  {ms.firstTripleDouble.player?.nickname || ms.firstTripleDouble.player?.fullName}
                </Link>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                  {ms.firstTripleDouble.line}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">{t('common.noData')}</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
