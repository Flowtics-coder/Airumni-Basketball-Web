import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Calendar, Crown, Plus, Trophy } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// ALL 5 internal formats are ALWAYS visible immediately from Day 1
const INTERNAL_FORMATS = ['1v1', '2v2', '3v3', 'kotc', '2v2_individual'];

export function InternalPage() {
  const { t } = useLanguage();
  const { isAdmin, openLogin } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeFormat = INTERNAL_FORMATS.includes(searchParams.get('format'))
    ? searchParams.get('format')
    : '2v2';

  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/tournaments?format=${activeFormat}`)
      .then((res) => setTournaments(res.tournaments || []))
      .catch(() => setTournaments([]))
      .finally(() => setLoading(false));
  }, [activeFormat]);

  const handleCreateClick = () => {
    if (isAdmin) {
      navigate(`/admin?tab=tournaments&newFormat=${activeFormat}`);
    } else {
      openLogin();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-6 h-6 text-amber-500" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
            {t('internal.title')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/champions"
            className="min-h-11 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Crown className="w-4 h-4" />
            {t('internal.viewHallOfChampions')}
          </Link>

          <button
            type="button"
            onClick={handleCreateClick}
            className="min-h-11 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t('internal.createTournament')} ({t(`modes.${activeFormat}`)})
          </button>
        </div>
      </div>

      {/* All 5 Internal Format Tabs Always Visible */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
        {INTERNAL_FORMATS.map((fKey) => {
          const isActive = activeFormat === fKey;
          return (
            <button
              key={fKey}
              type="button"
              onClick={() => setSearchParams({ format: fKey }, { replace: true })}
              className={`min-h-12 px-2 sm:px-4 rounded-xl text-xs sm:text-sm font-extrabold border transition-all ${
                isActive
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20'
                  : 'bg-white dark:bg-[#141821] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-500/40'
              }`}
            >
              {t(`modes.${fKey}`)}
            </button>
          );
        })}
      </div>

      {/* Tournament Cards or Clean Empty State (e.g. for 3v3) */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>
      ) : tournaments.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#141821]/70 p-8 sm:p-12 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-4">
            <Trophy className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide mb-2">
            {t('internal.emptyFormatTitle', { format: t(`modes.${activeFormat}`) })}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
            {t('internal.emptyFormatDesc', { format: t(`modes.${activeFormat}`) })}
          </p>
          <button
            type="button"
            onClick={handleCreateClick}
            className="min-h-11 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t('internal.createTournament')} ({t(`modes.${activeFormat}`)})
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tournaments.map((tr) => (
            <Link
              key={tr._id}
              to={`/internal/${tr._id}`}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] hover:border-amber-500/60 p-5 flex flex-col justify-between gap-4 transition-all group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      {t(`modes.${tr.format}`)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {t(`tournamentModes.${tr.mode}`)}
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      tr.status === 'ongoing'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : tr.status === 'completed'
                        ? 'bg-slate-500/15 text-slate-400'
                        : 'bg-sky-500/15 text-sky-400'
                    }`}
                  >
                    {t(`common.${tr.status}`)}
                  </span>
                </div>

                <h2 className="font-display text-xl font-bold uppercase group-hover:text-amber-500 transition-colors">
                  {tr.name}
                </h2>
                {tr.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {tr.description}
                  </p>
                )}

                {tr.status === 'completed' &&
                  (tr.awards?.championName || tr.awards?.championPlayerIds?.length > 0) && (
                    <div className="mt-3 px-3 py-2 rounded-xl border border-amber-500/35 bg-amber-500/10 flex items-center gap-2 text-xs">
                      <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="font-bold text-amber-600 dark:text-amber-400 shrink-0">
                        {t('internal.champion')}:
                      </span>
                      <span className="font-extrabold text-slate-900 dark:text-white truncate">
                        {tr.awards.championName ||
                          tr.awards.championPlayerIds
                            .map((p) => p.nickname || p.fullName)
                            .join(' & ')}
                      </span>
                    </div>
                  )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(tr.startDate).toLocaleDateString()}
                  </span>
                  <span>•</span>
                  <span>
                    {tr.scoringConfig?.pointSystem === '2_3'
                      ? t('common.sys23')
                      : t('common.sys12')}
                  </span>
                  <span>•</span>
                  <span>
                    {tr.matchSummary?.completedMatches ?? 0}/{tr.matchSummary?.totalMatches ?? 0} GP
                  </span>
                </div>

                <span className="font-bold text-amber-500 inline-flex items-center gap-1">
                  {t('common.viewDetails')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
