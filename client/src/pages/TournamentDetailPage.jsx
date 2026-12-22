import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Play,
  Plus,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ChampionPodium } from '../components/ChampionPodium.jsx';

export function TournamentDetailPage() {
  const { id } = useParams();
  const { t } = useLanguage();
  const { isAdmin } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadTournament = useCallback(() => {
    setLoading(true);
    apiFetch(`/tournaments/${id}`)
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadTournament();
  }, [loadTournament]);

  const tournament = data?.tournament;
  const matches = data?.matches || [];
  const standings = data?.standings || [];
  const podium = data?.podium || [];

  const roundsGrouped = useMemo(() => {
    const map = new Map();
    for (const m of matches) {
      const rKey = m.roundLabel || `Round ${m.round || 1}`;
      if (!map.has(rKey)) map.set(rKey, []);
      map.get(rKey).push(m);
    }
    return [...map.entries()];
  }, [matches]);

  const handleAutoSchedule = async () => {
    setErrorMsg('');
    setGenerating(true);
    try {
      await apiFetch(`/tournaments/${id}/generate-schedule`, {
        method: 'POST',
        body: JSON.stringify({ replaceExisting: matches.length === 0 }),
      });
      loadTournament();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTournamentStatus = async () => {
    if (!tournament) return;
    setErrorMsg('');
    try {
      const nextStatus = tournament.status === 'completed' ? 'ongoing' : 'completed';
      await apiFetch(`/tournaments/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      loadTournament();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>;
  }

  if (!tournament) {
    return <div className="py-12 text-center text-sm text-rose-500">Tournament not found.</div>;
  }

  const isKotc = tournament.format === 'kotc';
  const is2v2Ind = tournament.format === '2v2_individual';

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/internal?format=${tournament.format}`}
          className="min-h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] inline-flex items-center gap-2 text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('nav.internal')} ({t(`modes.${tournament.format}`)})
        </Link>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {(matches.length === 0 || isKotc) && (
              <button
                type="button"
                disabled={generating}
                onClick={handleAutoSchedule}
                className="min-h-11 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5"
              >
                {isKotc ? <Plus className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
                {isKotc ? t('internal.addSession') : t('internal.autoGenerate')}
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleTournamentStatus}
              className={`min-h-11 px-4 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 ${
                tournament.status === 'completed'
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {tournament.status === 'completed'
                ? t('internal.reopenTournament')
                : t('internal.completeTournament')}
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Tournament Banner */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-md text-xs font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-400">
            {t(`modes.${tournament.format}`)}
          </span>
          <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-[#0B0D12] text-slate-600 dark:text-slate-300">
            {t(`tournamentModes.${tournament.mode}`)}
          </span>
          <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-[#0B0D12] text-slate-600 dark:text-slate-300">
            {tournament.scoringConfig?.pointSystem === '2_3'
              ? t('common.sys23')
              : t('common.sys12')}
            {tournament.scoringConfig?.targetScore
              ? ` • ${t('common.targetScore')}: ${tournament.scoringConfig.targetScore}`
              : ''}
          </span>
          {isKotc && tournament.kotcConfig && (
            <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-orange-500/15 text-orange-500">
              {tournament.kotcConfig.variant === '1v1_queue'
                ? t('internal.kotcVariantQueue')
                : t('internal.kotcVariantCutthroat')}
            </span>
          )}
        </div>

        <h1 className="font-display text-2xl sm:text-4xl font-bold uppercase tracking-wide">
          {tournament.name}
        </h1>
        {tournament.description && (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {tournament.description}
          </p>
        )}

        {/* Awards Bar if populated */}
        {(tournament.awards?.mvpPlayerId ||
          tournament.awards?.topScorerPlayerId ||
          tournament.awards?.championPlayerIds?.length > 0) && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-4 text-xs">
            {tournament.awards.championPlayerIds?.length > 0 && (
              <div className="inline-flex items-center gap-1.5 font-bold text-amber-500">
                <Trophy className="w-4 h-4" />
                {t('internal.champion')}:{' '}
                {tournament.awards.championPlayerIds
                  .map((p) => p.nickname || p.fullName)
                  .join(' & ')}
              </div>
            )}
            {tournament.awards.mvpPlayerId && (
              <div className="inline-flex items-center gap-1.5 font-bold text-purple-400">
                <Award className="w-4 h-4" />
                {t('internal.mvp')}:{' '}
                {tournament.awards.mvpPlayerId.nickname || tournament.awards.mvpPlayerId.fullName}
              </div>
            )}
          </div>
        )}
      </section>

      {/* CHAMPION & PODIUM (2-step if 2 teams/players, 3-step if 3+ — shown once tournament completes) */}
      {tournament.status === 'completed' && podium.length > 0 && (
        <ChampionPodium podium={podium} tournament={tournament} />
      )}

      {/* STANDINGS TABLE */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold uppercase tracking-wide">
            {t('internal.standingsTitle')}
          </h2>
          {is2v2Ind && (
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              {t('internal.tieBreak2v2Ind')}
            </span>
          )}
        </div>

        <div className="overflow-x-auto thin-scrollbar rounded-xl border border-slate-200 dark:border-slate-800">
          {isKotc ? (
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[11px] font-bold">
                <tr>
                  <th className="sticky left-0 bg-slate-100 dark:bg-[#0B0D12] px-3 py-2.5"># & Player</th>
                  <th className="px-3 py-2.5 text-right">OVR</th>
                  <th className="px-3 py-2.5 text-right">Sessions</th>
                  <th className="px-3 py-2.5 text-right">Wins</th>
                  <th className="px-3 py-2.5 text-right text-amber-500">Total PTS</th>
                  <th className="px-3 py-2.5 text-right">REB</th>
                  <th className="px-3 py-2.5 text-right">Max Streak</th>
                  <th className="px-3 py-2.5 text-right">Turns</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {standings.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="sticky left-0 bg-white dark:bg-[#141821] px-3 py-2.5 font-bold">
                      {idx + 1}. {row.nickname || row.name}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {row.ovr !== null ? row.ovr : t('common.tbe')}
                    </td>
                    <td className="px-3 py-2.5 text-right">{row.sessions}</td>
                    <td className="px-3 py-2.5 text-right font-bold">{row.wins}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-amber-500">
                      {row.points}
                    </td>
                    <td className="px-3 py-2.5 text-right">{row.rebounds}</td>
                    <td className="px-3 py-2.5 text-right">{row.maxStreak}</td>
                    <td className="px-3 py-2.5 text-right">{row.turnsPlayed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[11px] font-bold">
                <tr>
                  <th className="sticky left-0 bg-slate-100 dark:bg-[#0B0D12] px-3 py-2.5"># & Team / Player</th>
                  <th className="px-3 py-2.5 text-right">
                    {is2v2Ind ? t('internal.ovrCol') : t('internal.avgOvr')}
                  </th>
                  <th className="px-3 py-2.5 text-right">GP</th>
                  <th className="px-3 py-2.5 text-right">W</th>
                  <th className="px-3 py-2.5 text-right">L</th>
                  <th className="px-3 py-2.5 text-right text-amber-500">Win%</th>
                  <th className="px-3 py-2.5 text-right">PF</th>
                  <th className="px-3 py-2.5 text-right">PA</th>
                  <th className="px-3 py-2.5 text-right">PF − PA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {standings.map((row, idx) => {
                  const ovrVal = is2v2Ind ? row.ovr : row.avgOvr;
                  return (
                    <tr key={row.id}>
                      <td className="sticky left-0 bg-white dark:bg-[#141821] px-3 py-2.5 font-bold">
                        {idx + 1}. {row.nickname || row.name}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {ovrVal !== null && ovrVal !== undefined ? ovrVal : t('common.tbe')}
                      </td>
                      <td className="px-3 py-2.5 text-right">{row.gp}</td>
                      <td className="px-3 py-2.5 text-right font-semibold">{row.w}</td>
                      <td className="px-3 py-2.5 text-right">{row.l}</td>
                      <td className="px-3 py-2.5 text-right font-extrabold text-amber-500">
                        {row.winPct}%
                      </td>
                      <td className="px-3 py-2.5 text-right">{row.pf}</td>
                      <td className="px-3 py-2.5 text-right">{row.pa}</td>
                      <td
                        className={`px-3 py-2.5 text-right font-bold ${
                          row.diff >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      >
                        {row.diff > 0 ? `+${row.diff}` : row.diff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* SCHEDULE & BRACKET VIEW */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold uppercase tracking-wide">
          {t('internal.scheduleTitle')} ({matches.length})
        </h2>

        {matches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
            {t('common.noData')}
          </div>
        ) : tournament.mode === 'single_elim' ? (
          /* Desktop Visual Bracket Columns */
          <div className="flex flex-col lg:flex-row gap-4 overflow-x-auto thin-scrollbar pb-2">
            {roundsGrouped.map(([roundTitle, rMatches]) => (
              <div key={roundTitle} className="min-w-[270px] flex-1 space-y-3">
                <div className="px-3 py-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 text-xs font-extrabold uppercase tracking-wider text-center">
                  {roundTitle}
                </div>
                <div className="space-y-3 flex flex-col justify-around">
                  {rMatches.map((m) => (
                    <Link
                      key={m._id}
                      to={`/matches/internal/${m._id}`}
                      className="block rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] hover:border-amber-500/60 p-3.5 transition-all"
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400 mb-2">
                        <span>Match #{m.matchOrder}</span>
                        <span
                          className={
                            m.status === 'live'
                              ? 'text-rose-500 animate-pulse'
                              : m.status === 'completed'
                              ? 'text-emerald-500'
                              : ''
                          }
                        >
                          {t(`common.${m.status}`)}
                        </span>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between font-bold">
                          <span className="truncate">{m.sideA?.name || 'TBD'}</span>
                          <span className="font-display text-base">{m.sideA?.score ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between font-bold">
                          <span className="truncate">{m.sideB?.name || 'TBD'}</span>
                          <span className="font-display text-base">{m.sideB?.score ?? 0}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Standard Round / Session List */
          <div className="space-y-4">
            {roundsGrouped.map(([roundTitle, rMatches]) => (
              <div key={roundTitle} className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-500">
                  {roundTitle}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {rMatches.map((m) => (
                    <Link
                      key={m._id}
                      to={`/matches/internal/${m._id}`}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] hover:border-amber-500/60 p-4 flex items-center justify-between gap-3 transition-all"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] mb-1">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              m.status === 'live'
                                ? 'bg-rose-500/20 text-rose-500'
                                : m.status === 'completed'
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {t(`common.${m.status}`)}
                          </span>
                          <span className="text-slate-400">
                            {m.scoringConfig?.pointSystem === '2_3'
                              ? t('common.sys23')
                              : t('common.sys12')}
                          </span>
                        </div>

                        {m.format === 'kotc' ? (
                          <p className="font-bold text-sm">
                            {m.roundLabel || 'KOTC Session'} ({m.kotcStandings?.length || 0} players)
                          </p>
                        ) : (
                          <p className="font-bold text-sm truncate">
                            {m.sideA?.name} <span className="text-slate-400 mx-1">vs</span>{' '}
                            {m.sideB?.name}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {m.format !== 'kotc' && (
                          <span className="font-display text-2xl font-bold">
                            {m.sideA?.score ?? 0} – {m.sideB?.score ?? 0}
                          </span>
                        )}
                        <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                          <Play className="w-4 h-4" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ENTRIES / ROSTER LIST */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-3">
        <h2 className="font-display text-base font-bold uppercase tracking-wide flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-500" />
          {t('internal.entriesTitle')}
        </h2>

        {tournament.entries?.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tournament.entries.map((entry) => {
              const evalOvrs = (entry.playerIds || [])
                .filter((p) => p.isEvaluated && typeof p.ovr === 'number')
                .map((p) => p.ovr);
              const avg =
                evalOvrs.length > 0
                  ? Math.round(evalOvrs.reduce((s, v) => s + v, 0) / evalOvrs.length)
                  : null;
              return (
                <div
                  key={entry._id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12]/60 flex items-center justify-between"
                >
                  <div>
                    <p className="font-bold text-sm">{entry.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {(entry.playerIds || [])
                        .map((p) => `#${p.jerseyNumber ?? '—'} ${p.nickname || p.fullName}`)
                        .join(', ')}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-500/15 text-amber-500">
                    {avg !== null ? `${avg} OVR` : t('common.tbe')}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {(tournament.rosterPlayerIds || []).map((p) => (
              <Link
                key={p._id}
                to={`/players/${p._id}`}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs font-bold"
              >
                #{p.jerseyNumber ?? '—'} {p.nickname || p.fullName} (
                {p.isEvaluated && p.ovr !== null ? p.ovr : t('common.tbe')})
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
