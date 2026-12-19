import React from 'react';
import { Link } from 'react-router-dom';
import { Award, GitCompare } from 'lucide-react';
import { getOvrTierTheme } from '../utils/ovrEngine.js';
import { useLanguage } from '../context/LanguageContext.jsx';

function getSmartInitials(fullName, nickname) {
  const source = (nickname || fullName || 'A').trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function PlayerCard2K({ player, compact = false, showCompareShortcut = false }) {
  const { t } = useLanguage();
  const isEval = Boolean(player.isEvaluated && typeof player.ovr === 'number');
  const isCore = player.memberTier === 'core';
  const isRetired = player.memberTier === 'retired';
  const theme = getOvrTierTheme(player.ovr, isEval, player.memberTier);

  const initials = getSmartInitials(player.fullName, player.nickname);
  const hasJersey = player.jerseyNumber !== null && player.jerseyNumber !== undefined;
  const hasPosition = Boolean(player.primaryPosition);
  const hasPhysicals =
    Boolean(player.heightCm) || Boolean(player.weightKg) || (player.badges?.length || 0) > 0;

  return (
    <div
      className={`group relative rounded-2xl border-2 transition-all duration-200 overflow-hidden flex flex-col justify-between ${
        isRetired
          ? 'bg-slate-100/90 dark:bg-[#12151D]'
          : 'bg-white dark:bg-[#141821]'
      } ${theme.border} ${theme.glow}`}
    >
      {/* Top Bar: OVR / TBE Badge + Jersey (if set) + CORE badge ONLY for core players */}
      <div className="p-3 sm:p-4 flex items-start justify-between gap-2">
        <div className="flex flex-col items-center">
          <div
            className={`min-w-[46px] sm:min-w-[54px] px-2 py-1 sm:py-1.5 rounded-xl text-center font-display font-bold shadow-sm ${theme.badgeBg}`}
          >
            <div className="text-lg sm:text-2xl leading-none tracking-tight">
              {isEval ? player.ovr : t('common.tbe')}
            </div>
            <div className="text-[9px] sm:text-[10px] uppercase tracking-widest opacity-85 mt-0.5">
              OVR
            </div>
          </div>
          {hasPosition && (
            <span className="mt-1.5 text-[11px] font-extrabold tracking-wider text-slate-600 dark:text-slate-300">
              {player.primaryPosition}
              {player.secondaryPosition ? `/${player.secondaryPosition}` : ''}
            </span>
          )}
        </div>

        <div className="flex flex-col items-end gap-1.5 min-h-[32px]">
          {hasJersey && (
            <span className="font-display text-2xl sm:text-3xl font-bold text-slate-300 dark:text-slate-700 leading-none">
              #{player.jerseyNumber}
            </span>
          )}
          {isCore && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider border bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/35">
              CORE
            </span>
          )}
        </div>
      </div>

      {/* Center Avatar / Identity */}
      <Link to={`/players/${player._id}`} className="block px-3 sm:px-4 pb-3 sm:pb-4 flex-1">
        <div className="flex flex-col items-center text-center">
          {player.avatarUrl ? (
            <img
              src={player.avatarUrl}
              alt={player.fullName}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700 mb-3"
            />
          ) : (
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center font-display text-xl sm:text-2xl font-bold mb-3 border ${
                isRetired
                  ? 'bg-slate-200/80 dark:bg-[#1A1F2B] border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  : 'bg-gradient-to-br from-slate-100 to-slate-200 dark:from-[#1D2331] dark:to-[#0B0D12] border-slate-200 dark:border-slate-800 text-amber-600 dark:text-amber-400'
              }`}
            >
              {initials}
            </div>
          )}

          <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors line-clamp-2">
            {player.fullName}
          </h3>

          {player.nickname && (
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 line-clamp-1 mt-0.5">
              &ldquo;{player.nickname}&rdquo;
            </p>
          )}

          {player.archetype && (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
              {player.archetype}
            </p>
          )}

          {!compact && hasPhysicals && (
            <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 w-full flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              {player.heightCm && <span>{player.heightCm} cm</span>}
              {player.heightCm && player.weightKg && <span>•</span>}
              {player.weightKg && <span>{player.weightKg} kg</span>}
              {player.badges?.length > 0 && (
                <>
                  {(player.heightCm || player.weightKg) && <span>•</span>}
                  <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold">
                    <Award className="w-3 h-3" />
                    {player.badges.length}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </Link>

      {showCompareShortcut && (
        <div className="px-3 sm:px-4 pb-3 flex justify-end">
          <Link
            to={`/compare?playerA=${player._id}`}
            title={t('roster.compareCta')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-amber-500 hover:text-slate-950 text-[10px] font-bold text-slate-500 dark:text-slate-400 transition-colors"
          >
            <GitCompare className="w-3 h-3" />
            <span>{t('nav.compare')}</span>
          </Link>
        </div>
      )}
    </div>
  );
}
