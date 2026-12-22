import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Crown,
  Flame,
  GitCompare,
  Layers,
  Shield,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';

const INTERNAL_MODES = ['1v1', '2v2', '3v3', 'kotc', '2v2_individual'];

function LeaderboardMiniCard({ title, rows = [], valueKey, suffix = '', emptyNotice }) {
  const { t } = useLanguage();

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#141821] p-4 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            {title}
          </h3>
          <Crown className="w-4 h-4 text-amber-500/70" />
        </div>

        {rows.length === 0 ? (
          <div className="py-5 text-center">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 mb-1.5">
              {emptyNotice ? t('common.tbe') : t('common.none')}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {emptyNotice || t('common.noData')}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {rows.map((r, idx) => (
              <Link
                key={r.playerId}
                to={String(r.playerId).startsWith('guest:') ? '/stats' : `/players/${r.playerId}`}
                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-[#0B0D12]/60 hover:border-amber-500/40 border border-transparent transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                      idx === 0
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {r.nickname || r.fullName}
                    </p>
                    {(r.jerseyNumber != null || r.primaryPosition) && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {[
                          r.jerseyNumber != null ? `#${r.jerseyNumber}` : null,
                          r.primaryPosition || null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    )}
                  </div>
                </div>
                <span className="font-display text-base font-bold text-amber-600 dark:text-amber-400 shrink-0">
                  {r[valueKey] > 0 && valueKey === 'plusMinusTotal' ? `+${r[valueKey]}` : r[valueKey]}
                  {suffix}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function HomePage() {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/stats/dashboard')
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const featuredT = data?.featuredTournament;
  const latestF = data?.latestFriendly;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* HERO BANNER — Strictly displays ONLY "Airumni" as the brand heading (no tagline/slogan) */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-amber-500/25 bg-gradient-to-br from-slate-900 via-[#121622] to-[#0B0D12] text-white p-5 sm:p-8 shadow-xl">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-16 w-56 h-56 rounded-full bg-orange-600/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-5 xl:gap-6 items-center">
          <div className="xl:col-span-7 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0">
                <Flame className="w-7 h-7 sm:w-8 sm:h-8 text-slate-950 stroke-[2.4]" />
              </div>
              <h1 className="font-display text-4xl sm:text-6xl font-bold uppercase tracking-wider text-white">
                {t('brand.name')}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/roster"
                className="min-h-11 px-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
              >
                <Users className="w-4 h-4 shrink-0" />
                {t('nav.roster')} ({data?.rosterCounts?.total ?? 8})
              </Link>
              <Link
                to="/cards"
                className="min-h-11 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
              >
                <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                {t('nav.cards')}
              </Link>
              <Link
                to="/stats"
                className="min-h-11 px-3.5 rounded-xl border border-slate-700 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
              >
                <BarChart3 className="w-4 h-4 text-amber-400 shrink-0" />
                {t('nav.stats')}
              </Link>
              <Link
                to="/compare"
                className="min-h-11 px-3.5 rounded-xl border border-slate-700 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
              >
                <GitCompare className="w-4 h-4 text-cyan-400 shrink-0" />
                {t('nav.compare')}
              </Link>
            </div>
          </div>

          {/* Featured Active Tournament OR Latest Friendly Highlight */}
          <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-[#141821]/90 p-4 flex flex-col justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-2">
                  <Trophy className="w-3.5 h-3.5" />
                  {t('home.featuredTournament')}
                </span>
                {featuredT ? (
                  <>
                    <h2 className="font-bold text-base text-white line-clamp-1">
                      {featuredT.name}
                    </h2>
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-400">
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-bold">
                        {t(`modes.${featuredT.format}`)}
                      </span>
                      <span>•</span>
                      <span>{t(`common.${featuredT.status}`)}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-400 mt-1">{t('home.noActiveEvent')}</p>
                )}
              </div>
              <Link
                to={featuredT ? `/internal/${featuredT._id}` : '/internal'}
                className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300"
              >
                {featuredT ? t('common.viewDetails') : t('home.createFirstEvent')}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#141821]/90 p-4 flex flex-col justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-400 mb-2">
                  <Swords className="w-3.5 h-3.5" />
                  {t('home.latestFriendly')}
                </span>
                {latestF ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">
                        {t('brand.name')} vs {latestF.opponent?.name}
                      </span>
                      {latestF.result && (
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-extrabold ${
                            latestF.result === 'W'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : latestF.result === 'L'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {latestF.result}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-display text-xl font-bold text-amber-400">
                      {latestF.ourTeam?.score ?? 0} – {latestF.opponent?.score ?? 0}{' '}
                      <span className="text-xs font-sans text-slate-400 font-normal">
                        ({latestF.format})
                      </span>
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-slate-400 mt-1">{t('common.noData')}</p>
                )}
              </div>
              <Link
                to="/friendlies"
                className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-orange-400 hover:text-orange-300"
              >
                {t('nav.friendlies')}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* QUICK ACCESS TO ALL 5 INTERNAL MODES + FRIENDLIES + STATS */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide">
            {t('home.quickModesTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {INTERNAL_MODES.map((mKey) => (
            <Link
              key={mKey}
              to={`/internal?format=${mKey}`}
              className="min-h-16 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] hover:border-amber-500/60 p-3 flex flex-col justify-between transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white group-hover:text-amber-500">
                  {t(`modes.${mKey}`)}
                </span>
                <Trophy className="w-3.5 h-3.5 text-amber-500/70" />
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                {data?.formatCounts?.[mKey] ?? 0} {t('nav.internal').toLowerCase()}
              </span>
            </Link>
          ))}

          <Link
            to="/friendlies"
            className="min-h-16 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] hover:border-orange-500/60 p-3 flex flex-col justify-between transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white group-hover:text-orange-500">
                {t('nav.friendlies')}
              </span>
              <Swords className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              5v5, 4v4 & 3v3 ({data?.formatCounts?.friendlies ?? 0})
            </span>
          </Link>

          <Link
            to="/stats"
            className="min-h-16 rounded-2xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 p-3 flex flex-col justify-between transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                {t('nav.stats')}
              </span>
              <BarChart3 className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <span className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-2">
              NBA Splits & TS%
            </span>
          </Link>

          <Link
            to="/champions"
            className="min-h-16 rounded-2xl border border-amber-400/45 bg-gradient-to-br from-amber-500/15 to-orange-500/10 hover:border-amber-400 p-3 flex flex-col justify-between transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                {t('champions.title')}
              </span>
              <Crown className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <span className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-2">
              {t('champions.totalTitles', { count: data?.formatCounts?.champions ?? 0 })}
            </span>
          </Link>
        </div>
      </section>

      {/* TOP LEADERBOARDS (All-Time PTS, 2v2 PPG, TS%, +/-, OVR with clean TBE state) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide">
            {t('home.leaderboardsTitle')}
          </h2>
          <div className="flex items-center gap-3">
            <Link
              to="/records"
              className="text-xs font-bold text-orange-500 hover:underline inline-flex items-center gap-1"
            >
              <Flame className="w-3.5 h-3.5" />
              {t('stats.tabRecords')}
            </Link>
            <Link
              to="/stats"
              className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
            >
              {t('nav.stats')}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="text-sm text-slate-500 py-6">{t('common.loading')}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <LeaderboardMiniCard
              title={t('home.lbAllTimePts')}
              rows={data?.leaderboards?.allTimePts || []}
              valueKey="pts"
            />
            <LeaderboardMiniCard
              title={t('home.lb2v2Ppg')}
              rows={data?.leaderboards?.twoVTwoPpg || []}
              valueKey="pts"
            />
            <LeaderboardMiniCard
              title={t('home.lbTsPct')}
              rows={data?.leaderboards?.tsPct || []}
              valueKey="tsPct"
              suffix="%"
            />
            <LeaderboardMiniCard
              title={t('home.lbPlusMinus')}
              rows={data?.leaderboards?.plusMinus || []}
              valueKey="plusMinusTotal"
            />
            <LeaderboardMiniCard
              title={t('home.lbOvr')}
              rows={data?.leaderboards?.ovr || []}
              valueKey="ovr"
              emptyNotice={t('home.allTbeNotice')}
            />
          </div>
        )}
      </section>

      {/* RECENT RESULTS (Internal + Friendlies) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="font-display text-base font-bold uppercase tracking-wide flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-500" />
              {t('home.recentInternal')}
            </h3>
            <Link to="/internal" className="text-xs font-semibold text-amber-500 hover:underline">
              {t('common.all')}
            </Link>
          </div>

          {!data?.recentInternalMatches?.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">{t('common.noData')}</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentInternalMatches.map((m) => (
                <Link
                  key={m._id}
                  to={`/matches/internal/${m._id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0B0D12]/60 hover:border-amber-500/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-amber-600 dark:text-amber-400">
                        {t(`modes.${m.format}`)}
                      </span>
                      {m.tournamentId?.name && (
                        <span className="truncate">• {m.tournamentId.name}</span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                      {m.format === 'kotc'
                        ? m.roundLabel || 'KOTC Session'
                        : `${m.sideA?.name || 'Side A'} vs ${m.sideB?.name || 'Side B'}`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {m.format === 'kotc' ? (
                      <span className="text-xs font-bold text-amber-500">KOTC</span>
                    ) : (
                      <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {m.sideA?.score ?? 0} – {m.sideB?.score ?? 0}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="font-display text-base font-bold uppercase tracking-wide flex items-center gap-2">
              <Swords className="w-4 h-4 text-orange-500" />
              {t('home.recentFriendlies')}
            </h3>
            <Link to="/friendlies" className="text-xs font-semibold text-orange-500 hover:underline">
              {t('common.all')}
            </Link>
          </div>

          {!data?.recentFriendlies?.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">{t('common.noData')}</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentFriendlies.map((fm) => (
                <Link
                  key={fm._id}
                  to={`/matches/friendly/${fm._id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0B0D12]/60 hover:border-orange-500/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-orange-500">{fm.format}</span>
                      {fm.location && <span className="truncate">• {fm.location}</span>}
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                      {t('brand.name')} vs {fm.opponent?.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {fm.ourTeam?.score ?? 0} – {fm.opponent?.score ?? 0}
                    </span>
                    {fm.result && (
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                          fm.result === 'W'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : fm.result === 'L'
                            ? 'bg-rose-500/15 text-rose-500'
                            : 'bg-slate-500/15 text-slate-400'
                        }`}
                      >
                        {fm.result}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
