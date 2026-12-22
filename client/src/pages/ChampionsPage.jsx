import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Crown, Download, Medal, Trophy } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { exportPodiumGraphicPng } from '../utils/shareCardGenerator.js';

const FORMAT_CATEGORIES = ['1v1', '2v2', '3v3', 'kotc', '2v2_individual'];

function getInitials(name = 'A') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase();
}

function ChampionPlaqueCard({ item, t }) {
  const [exporting, setExporting] = useState(false);
  const players = item.championPlayers || [];
  const podium = item.podium || [];
  const crownedDate = item.endDate || item.startDate;

  const handleDownload = async () => {
    setExporting(true);
    try {
      await exportPodiumGraphicPng({
        tournament: { name: item.name, format: item.format, endDate: crownedDate },
        podium,
        t,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="group relative overflow-hidden rounded-2xl border-2 border-amber-500/35 bg-white dark:bg-[#141821] hover:border-amber-400 transition-all shadow-sm hover:shadow-lg hover:shadow-amber-500/10 flex flex-col justify-between">
      {/* Top Metallic Gold Accent Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-amber-300 via-amber-500 to-orange-600" />

      <div className="p-4 sm:p-5 space-y-4 flex-1">
        {/* Tournament Meta */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400">
                {t(`modes.${item.format}`)}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(`tournamentModes.${item.mode}`)}
              </span>
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide text-slate-900 dark:text-white line-clamp-1">
              {item.name}
            </h3>
          </div>
          {crownedDate && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 shrink-0">
              <Calendar className="w-3 h-3" />
              {new Date(crownedDate).toLocaleDateString()}
            </span>
          )}
        </div>

        {/* Champion Spotlight Box */}
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/12 via-amber-500/5 to-transparent p-3.5 flex items-center gap-3.5">
          {/* Avatars */}
          <div className="flex items-center -space-x-2 shrink-0">
            {players.length > 0 ? (
              players.slice(0, 3).map((p) => (
                <Link
                  key={p._id}
                  to={`/players/${p._id}`}
                  title={p.fullName}
                  className="hover:scale-105 hover:z-10 transition-transform"
                >
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.fullName}
                      className="w-11 h-11 rounded-full object-cover border-2 border-amber-400 bg-slate-900"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full border-2 border-amber-400 bg-slate-900 text-amber-300 flex items-center justify-center font-display text-sm font-bold">
                      {getInitials(p.nickname || p.fullName)}
                    </div>
                  )}
                </Link>
              ))
            ) : (
              <div className="w-11 h-11 rounded-full border-2 border-amber-400 bg-slate-900 text-amber-300 flex items-center justify-center">
                <Trophy className="w-5 h-5" />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Crown className="w-3 h-3" />
              {t('podium.firstPlace')}
            </div>
            <p className="font-bold text-base text-slate-900 dark:text-white truncate">
              {item.championName}
            </p>
            {item.championRecord && (
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {item.championRecord}
              </p>
            )}
          </div>
        </div>

        {/* Mini Podium Summary (2 steps if 2 teams, 3 steps if 3+) */}
        {podium.length > 1 && (
          <div className="space-y-1.5 pt-1">
            {podium
              .filter((s) => s.rank >= 2)
              .map((slot) => (
                <div
                  key={slot.rank}
                  className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12]/80 border border-slate-200/70 dark:border-slate-800/80"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                        slot.rank === 2
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          : 'bg-amber-800/20 text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      <Medal className="w-2.5 h-2.5" />#{slot.rank}
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {slot.name}
                    </span>
                  </div>
                  {slot.recordLabel && (
                    <span className="text-[11px] text-slate-500 shrink-0">{slot.recordLabel}</span>
                  )}
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Footer Link + Share Podium PNG */}
      <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={exporting || podium.length === 0}
          onClick={handleDownload}
          className="text-xs font-bold text-slate-500 hover:text-amber-500 inline-flex items-center gap-1 disabled:opacity-40 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          {exporting ? t('share.exporting') : 'PNG'}
        </button>

        <Link
          to={`/internal/${item._id}`}
          className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
        >
          {t('champions.viewTournamentHistory')}
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

export function ChampionsPage() {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all'); // 'all' | '1v1' | '2v2' | '3v3' | 'kotc' | '2v2_individual'

  useEffect(() => {
    setLoading(true);
    apiFetch('/tournaments/champions')
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const totalChampionships = data?.totalChampionships ?? 0;
  const byFormat = data?.byFormat || {
    '1v1': [],
    '2v2': [],
    '3v3': [],
    kotc: [],
    '2v2_individual': [],
  };
  const playerTitles = data?.playerTitles || [];

  return (
    <div className="space-y-6">
      {/* Hall of Champions Hero Header */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-br from-slate-900 via-[#191510] to-[#0B0D12] text-white p-5 sm:p-7 shadow-xl">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-amber-500/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0">
              <Crown className="w-7 h-7 text-slate-950 stroke-[2.3]" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold uppercase tracking-wider text-white">
                {t('champions.title')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                {t('champions.subtitle')}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/15 text-amber-300 font-display text-lg font-bold tracking-wide shrink-0 self-start sm:self-center">
            <Trophy className="w-5 h-5 text-amber-400" />
            {t('champions.totalTitles', { count: totalChampionships })}
          </div>
        </div>
      </section>

      {/* Championship Ring Leaders (when at least 1 champion exists) */}
      {playerTitles.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-3">
          <h2 className="font-display text-base sm:text-lg font-bold uppercase tracking-wide flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            {t('champions.ringLeadersTitle')}
          </h2>

          <div className="flex items-center gap-2.5 overflow-x-auto thin-scrollbar pb-1">
            {playerTitles.map((p, idx) => (
              <Link
                key={p.playerId}
                to={`/players/${p.playerId}`}
                className="min-w-[205px] p-3 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-amber-500/60 bg-slate-50/70 dark:bg-[#0B0D12]/80 flex items-center justify-between gap-3 shrink-0 transition-all"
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
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.fullName}
                      className="w-9 h-9 rounded-full object-cover border border-amber-500/40 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 text-amber-500 flex items-center justify-center font-display text-xs font-bold shrink-0">
                      {getInitials(p.nickname || p.fullName)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {p.nickname || p.fullName}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {Object.entries(p.byFormat)
                        .map(([fmt, cnt]) => `${t(`modes.${fmt}`)} ×${cnt}`)
                        .join(' • ')}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 font-display text-sm font-bold shrink-0">
                  <Trophy className="w-3.5 h-3.5" />×{p.totalTitles}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Category Filter Tabs (All + 5 Formats) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {['all', ...FORMAT_CATEGORIES].map((cat) => {
          const count = cat === 'all' ? totalChampionships : (byFormat[cat] || []).length;
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`min-h-10 px-3.5 rounded-xl text-xs font-extrabold border shrink-0 inline-flex items-center gap-1.5 transition-all ${
                active
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 border-amber-400 shadow-sm'
                  : 'bg-white dark:bg-[#141821] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-500/40'
              }`}
            >
              <span>{cat === 'all' ? t('common.all') : t(`modes.${cat}`)}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                  active
                    ? 'bg-slate-950/15 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Champions Display Grouped by Category */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>
      ) : activeCategory === 'all' ? (
        totalChampionships === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#141821]/70 p-10 sm:p-14 text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-4">
              <Crown className="w-7 h-7" />
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide mb-2">
              {t('champions.emptyAllTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
              {t('champions.emptyAllDesc')}
            </p>
            <Link
              to="/internal"
              className="min-h-11 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 transition-colors"
            >
              <Trophy className="w-4 h-4" />
              {t('nav.internal')}
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {FORMAT_CATEGORIES.map((fmt) => {
              const list = byFormat[fmt] || [];
              return (
                <section key={fmt} className="space-y-3.5">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                    <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wider flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      <span>{t(`modes.${fmt}`)}</span>
                      <span className="text-xs font-sans font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        {list.length}
                      </span>
                    </h2>
                    <Link
                      to={`/internal?format=${fmt}`}
                      className="text-xs font-bold text-slate-500 hover:text-amber-500 inline-flex items-center gap-1"
                    >
                      {t('champions.goToFormat', { format: t(`modes.${fmt}`) })}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {list.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#141821]/40 px-4 py-5 text-xs text-slate-500 dark:text-slate-400">
                      {t('champions.emptyCategory')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {list.map((item) => (
                        <ChampionPlaqueCard key={item._id} item={item} t={t} />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )
      ) : (byFormat[activeCategory] || []).length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#141821]/70 p-10 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-3">
            <Trophy className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 mb-4">
            {t('champions.emptyCategory')}
          </p>
          <Link
            to={`/internal?format=${activeCategory}`}
            className="min-h-11 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 transition-colors"
          >
            {t('champions.goToFormat', { format: t(`modes.${activeCategory}`) })}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(byFormat[activeCategory] || []).map((item) => (
            <ChampionPlaqueCard key={item._id} item={item} t={t} />
          ))}
        </div>
      )}
    </div>
  );
}
