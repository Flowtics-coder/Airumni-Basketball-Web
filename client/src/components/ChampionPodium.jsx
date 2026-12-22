import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Crown, Download, Medal, Trophy } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { exportPodiumGraphicPng } from '../utils/shareCardGenerator.js';

function getInitials(name = 'A') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase();
}

function AvatarStack({ players = [], fallbackName = 'A', size = 'md', ringClass = '' }) {
  const dim = size === 'lg' ? 'w-12 h-12 sm:w-14 sm:h-14 text-base' : 'w-9 h-9 sm:w-11 sm:h-11 text-xs';

  if (!players || players.length === 0) {
    return (
      <div
        className={`${dim} rounded-full flex items-center justify-center font-display font-bold border-2 bg-slate-900 text-amber-400 ${ringClass}`}
      >
        {getInitials(fallbackName)}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center -space-x-2.5">
      {players.slice(0, 3).map((p) => {
        const key = String(p._id || p.fullName);
        const content = p.avatarUrl ? (
          <img
            src={p.avatarUrl}
            alt={p.fullName}
            className={`${dim} rounded-full object-cover border-2 bg-slate-900 ${ringClass}`}
          />
        ) : (
          <div
            className={`${dim} rounded-full flex items-center justify-center font-display font-bold border-2 bg-slate-900 text-amber-300 ${ringClass}`}
          >
            {getInitials(p.nickname || p.fullName)}
          </div>
        );

        return p._id ? (
          <Link
            key={key}
            to={`/players/${p._id}`}
            title={p.fullName}
            className="hover:scale-105 hover:z-10 transition-transform"
          >
            {content}
          </Link>
        ) : (
          <div key={key}>{content}</div>
        );
      })}
    </div>
  );
}

const RANK_THEME = {
  1: {
    pedestalHeight: 'h-24 sm:h-28',
    pedestalBg: 'from-amber-400 via-amber-500 to-orange-600 text-slate-950 shadow-lg shadow-amber-500/25',
    cardBorder: 'border-amber-400/60 bg-gradient-to-b from-amber-500/15 to-amber-500/5',
    ring: 'border-amber-400',
    badge: 'bg-amber-500 text-slate-950',
    labelKey: 'podium.firstPlace',
  },
  2: {
    pedestalHeight: 'h-16 sm:h-20',
    pedestalBg: 'from-slate-200 via-slate-300 to-slate-400 dark:from-slate-400 dark:via-slate-500 dark:to-slate-600 text-slate-950 dark:text-white',
    cardBorder: 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0E121B]',
    ring: 'border-slate-300 dark:border-slate-400',
    badge: 'bg-slate-300 dark:bg-slate-600 text-slate-900 dark:text-white',
    labelKey: 'podium.secondPlace',
  },
  3: {
    pedestalHeight: 'h-12 sm:h-14',
    pedestalBg: 'from-amber-700 via-orange-800 to-amber-900 text-amber-100',
    cardBorder: 'border-amber-800/40 bg-amber-950/5 dark:bg-[#131110]',
    ring: 'border-amber-700',
    badge: 'bg-amber-800 text-amber-100',
    labelKey: 'podium.thirdPlace',
  },
};

export function ChampionPodium({ podium = [], tournament = null }) {
  const { t } = useLanguage();
  const [exporting, setExporting] = useState(false);

  if (!Array.isArray(podium) || podium.length === 0) return null;

  const handleDownloadPodium = async () => {
    setExporting(true);
    try {
      await exportPodiumGraphicPng({ tournament, podium, t });
    } finally {
      setExporting(false);
    }
  };

  const first = podium.find((s) => s.rank === 1) || podium[0];
  const second = podium.find((s) => s.rank === 2) || null;
  const third = podium.find((s) => s.rank === 3) || null;

  // Strictly 2-step podium when only 2 teams/participants; classic 2-1-3 order when 3+
  const isTwoStep = podium.length <= 2;
  const orderedSlots = isTwoStep
    ? [first, second].filter(Boolean)
    : [second, first, third].filter(Boolean);

  return (
    <section className="relative overflow-hidden rounded-3xl border-2 border-amber-500/45 bg-gradient-to-br from-white via-amber-50/40 to-white dark:from-[#171411] dark:via-[#141821] dark:to-[#0D1017] p-5 sm:p-7 shadow-xl shadow-amber-500/5 space-y-6">
      {/* Subtle Spotlight Glow */}
      <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-72 h-40 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />

      {/* Top Champion Crown Header */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-amber-500/20 pb-5">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0">
            <Trophy className="w-6 h-6 sm:w-7 sm:h-7 text-slate-950 stroke-[2.3]" />
          </div>
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400">
              <Crown className="w-3.5 h-3.5" />
              {t('podium.championCrown')}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-slate-900 dark:text-white truncate">
              {first.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {first.recordLabel && (
                <span className="font-bold text-amber-600 dark:text-amber-400">
                  {first.recordLabel}
                </span>
              )}
              {tournament?.endDate && (
                <span>
                  • {t('podium.crownedOn')} {new Date(tournament.endDate).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPodium}
            className="min-h-10 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? t('share.exporting') : t('share.downloadPodium')}
          </button>
          <Link
            to="/champions"
            className="min-h-10 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Crown className="w-3.5 h-3.5" />
            {t('podium.viewAllChampions')}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Dynamic 2-Step or 3-Step Championship Podium */}
      <div className="relative z-10">
        <div className="text-center mb-4">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            {t('podium.title')}
          </span>
        </div>

        <div
          className={`grid items-end gap-2.5 sm:gap-4 mx-auto ${
            isTwoStep ? 'grid-cols-2 max-w-lg' : 'grid-cols-3 max-w-2xl'
          }`}
        >
          {orderedSlots.map((slot) => {
            const theme = RANK_THEME[slot.rank] || RANK_THEME[3];
            const isChampion = slot.rank === 1;
            const players = slot.players || [];

            return (
              <div key={slot.rank} className="flex flex-col items-center">
                {/* Participant Card floating above pedestal */}
                <div
                  className={`w-full rounded-2xl border p-2.5 sm:p-3.5 text-center space-y-2 mb-2 transition-transform ${
                    theme.cardBorder
                  } ${isChampion ? 'shadow-md shadow-amber-500/15' : ''}`}
                >
                  <div className="flex justify-center">
                    <AvatarStack
                      players={players}
                      fallbackName={slot.name}
                      size={isChampion ? 'lg' : 'md'}
                      ringClass={theme.ring}
                    />
                  </div>

                  <div className="min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider ${theme.badge}`}
                    >
                      {isChampion ? (
                        <Crown className="w-2.5 h-2.5" />
                      ) : (
                        <Medal className="w-2.5 h-2.5" />
                      )}
                      {t(theme.labelKey)}
                    </span>

                    <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white mt-1.5 line-clamp-2 leading-snug">
                      {players.length === 1 && players[0]._id ? (
                        <Link to={`/players/${players[0]._id}`} className="hover:text-amber-500">
                          {slot.name}
                        </Link>
                      ) : (
                        slot.name
                      )}
                    </p>

                    {slot.recordLabel && (
                      <p className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {slot.recordLabel}
                      </p>
                    )}
                  </div>
                </div>

                {/* Stepped Pedestal Block */}
                <div
                  className={`w-full ${theme.pedestalHeight} rounded-t-2xl bg-gradient-to-b ${theme.pedestalBg} flex flex-col items-center justify-center px-2`}
                >
                  <span className="font-display text-3xl sm:text-4xl font-bold leading-none">
                    #{slot.rank}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
