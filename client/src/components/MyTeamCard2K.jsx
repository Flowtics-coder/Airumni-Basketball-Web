import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download, ExternalLink, Flame, RotateCw } from 'lucide-react';
import {
  ATTRIBUTE_GROUPS,
  getAttributeColorClasses,
  getOvrTier,
} from '../utils/ovrEngine.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { exportPlayerCardPng } from '../utils/shareCardGenerator.js';

function getSmartInitials(fullName, nickname) {
  const source = (nickname || fullName || 'A').trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function get2KCardShell(ovr, isEvaluated, memberTier) {
  const tier = getOvrTier(ovr, isEvaluated);

  if (tier === 'galaxy') {
    return {
      frameGradient: 'from-cyan-400 via-fuchsia-500 to-indigo-500',
      innerBg: 'from-[#0D1426] via-[#17122B] to-[#0A0D14]',
      spotlight: 'rgba(6, 182, 212, 0.35)',
      ovrText: 'text-transparent bg-clip-text bg-gradient-to-b from-cyan-200 via-white to-fuchsia-300',
      ribbonBorder: 'border-cyan-400/50',
      shadow: 'shadow-[0_12px_36px_-10px_rgba(6,182,212,0.5)]',
    };
  }
  if (tier === 'purple') {
    return {
      frameGradient: 'from-purple-400 via-fuchsia-500 to-violet-700',
      innerBg: 'from-[#181026] via-[#1C122D] to-[#0B0D14]',
      spotlight: 'rgba(168, 85, 247, 0.34)',
      ovrText: 'text-purple-200',
      ribbonBorder: 'border-purple-400/50',
      shadow: 'shadow-[0_12px_34px_-10px_rgba(168,85,247,0.45)]',
    };
  }
  if (tier === 'gold') {
    return {
      frameGradient: 'from-amber-200 via-amber-500 to-orange-600',
      innerBg: 'from-[#1F180D] via-[#1B1612] to-[#0B0D12]',
      spotlight: 'rgba(245, 158, 11, 0.32)',
      ovrText: 'text-amber-300',
      ribbonBorder: 'border-amber-400/50',
      shadow: 'shadow-[0_12px_34px_-10px_rgba(245,158,11,0.4)]',
    };
  }
  if (tier === 'silver') {
    return {
      frameGradient: 'from-slate-200 via-slate-400 to-slate-600',
      innerBg: 'from-[#171B24] via-[#141821] to-[#0B0D12]',
      spotlight: 'rgba(148, 163, 184, 0.25)',
      ovrText: 'text-slate-100',
      ribbonBorder: 'border-slate-300/40',
      shadow: 'shadow-[0_10px_28px_-10px_rgba(148,163,184,0.3)]',
    };
  }
  if (tier === 'bronze') {
    return {
      frameGradient: 'from-amber-700 via-orange-800 to-amber-950',
      innerBg: 'from-[#1D1510] via-[#171311] to-[#0B0D12]',
      spotlight: 'rgba(194, 65, 12, 0.28)',
      ovrText: 'text-amber-300',
      ribbonBorder: 'border-orange-600/40',
      shadow: 'shadow-[0_10px_28px_-10px_rgba(194,65,12,0.35)]',
    };
  }

  // TBE states differentiated cleanly by memberTier
  if (memberTier === 'retired') {
    return {
      frameGradient: 'from-slate-500 via-slate-600 to-slate-800',
      innerBg: 'from-[#141720] via-[#11141B] to-[#0A0C10]',
      spotlight: 'rgba(148, 163, 184, 0.14)',
      ovrText: 'text-slate-300',
      ribbonBorder: 'border-slate-600/50',
      shadow: 'shadow-lg shadow-black/30',
    };
  }

  if (memberTier === 'core' || memberTier === 'official') {
    return {
      frameGradient: 'from-slate-300 via-slate-400 to-slate-600',
      innerBg: 'from-[#161B26] via-[#121621] to-[#090B10]',
      spotlight:
        memberTier === 'core' ? 'rgba(245, 158, 11, 0.22)' : 'rgba(148, 163, 184, 0.2)',
      ovrText: 'text-amber-400',
      ribbonBorder:
        memberTier === 'core' ? 'border-amber-500/45' : 'border-slate-400/45',
      shadow: 'shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)]',
    };
  }

  // Unofficial TBE
  return {
    frameGradient: 'from-slate-600 via-slate-700 to-slate-800',
    innerBg: 'from-[#141822] via-[#10141C] to-[#090B10]',
    spotlight: 'rgba(100, 116, 139, 0.16)',
    ovrText: 'text-slate-300',
    ribbonBorder: 'border-slate-700/60',
    shadow: 'shadow-lg shadow-black/35',
  };
}

const BADGE_PILL_MAP = {
  bronze: 'bg-amber-800/30 text-amber-300 border-amber-700/50',
  silver: 'bg-slate-400/20 text-slate-200 border-slate-400/40',
  gold: 'bg-amber-400/20 text-amber-300 border-amber-400/50',
  hof: 'bg-purple-500/25 text-purple-200 border-purple-400/50',
};

export function MyTeamCard2K({ player, flipped = false, onToggleFlip }) {
  const { t } = useLanguage();
  const [exporting, setExporting] = useState(false);
  const isEval = Boolean(player.isEvaluated && typeof player.ovr === 'number');

  const handleDownloadPng = async (e) => {
    e.stopPropagation();
    if (exporting) return;
    setExporting(true);
    try {
      await exportPlayerCardPng(player, t);
    } finally {
      setExporting(false);
    }
  };
  const isCore = player.memberTier === 'core';
  const isRetired = player.memberTier === 'retired';
  const shell = get2KCardShell(player.ovr, isEval, player.memberTier);

  const initials = getSmartInitials(player.fullName, player.nickname);
  const hasJersey = player.jerseyNumber !== null && player.jerseyNumber !== undefined;

  const miniStats = [
    { axis: 'Inside', label: t('cards.miniIns') },
    { axis: 'Outside', label: t('cards.miniOut') },
    { axis: 'Playmaking', label: t('cards.miniPly') },
    { axis: 'Defense', label: t('cards.miniDef') },
    { axis: 'Rebounding', label: t('cards.miniReb') },
    { axis: 'Athleticism', label: t('cards.miniAth') },
  ].map((item) => {
    const found = (player.radarAxes || []).find((a) => a.axis === item.axis);
    return {
      ...item,
      val: isEval && found && !found.isTbe ? found.value : null,
    };
  });

  return (
    <div className="card-3d-scene w-full h-[440px] sm:h-[460px] select-none">
      <div className={`card-3d-inner ${flipped ? 'is-flipped' : ''}`}>
        {/* ================= FRONT FACE: NBA 2K MYTEAM COLLECTIBLE CARD ================= */}
        <div
          onClick={onToggleFlip}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleFlip();
            }
          }}
          className={`card-3d-face card-3d-front group cursor-pointer rounded-[24px] p-[3px] bg-gradient-to-br ${shell.frameGradient} ${shell.shadow} transition-transform duration-300 hover:-translate-y-1`}
        >
          <div
            className={`relative w-full h-full rounded-[21px] bg-gradient-to-b ${shell.innerBg} overflow-hidden flex flex-col justify-between p-4 text-white`}
          >
            {/* Dynamic Radial Spotlight + Geometric Court Arcs */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 50% 38%, ${shell.spotlight} 0%, transparent 65%)`,
              }}
            />
            <svg
              viewBox="0 0 300 420"
              className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
              preserveAspectRatio="none"
            >
              <circle cx="150" cy="175" r="95" fill="none" stroke="white" strokeWidth="2" />
              <circle cx="150" cy="175" r="145" fill="none" stroke="white" strokeWidth="1.2" strokeDasharray="6 6" />
              <line x1="0" y1="275" x2="300" y2="275" stroke="white" strokeWidth="1.5" />
            </svg>

            {/* Holographic Diagonal Sheen on Hover */}
            <div className="card-2k-sheen absolute inset-0 pointer-events-none" />

            {/* TOP STRIP: NBA 2K Vertical Rating Banner (Left) + Core Crest / Jersey (Right) */}
            <div className="relative z-10 flex items-start justify-between">
              <div className="flex flex-col items-center bg-black/45 backdrop-blur-sm border border-white/15 rounded-2xl px-2.5 py-2 min-w-[60px]">
                <span
                  className={`font-display text-3xl font-bold leading-none tracking-tight ${shell.ovrText}`}
                >
                  {isEval ? player.ovr : t('common.tbe')}
                </span>
                <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-slate-400 mt-0.5">
                  OVR
                </span>
                {player.primaryPosition && (
                  <>
                    <div className="w-7 h-[1px] bg-white/15 my-1.5" />
                    <span className="text-xs font-extrabold tracking-wider text-white">
                      {player.primaryPosition}
                    </span>
                  </>
                )}
                <div className="mt-1.5 w-5 h-5 rounded-md bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                  <Flame className="w-3 h-3 text-slate-950 stroke-[2.5]" />
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                {hasJersey && (
                  <span className="font-display text-3xl font-bold text-white/30 leading-none">
                    #{player.jerseyNumber}
                  </span>
                )}
                {isCore && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-widest bg-amber-500/20 text-amber-300 border border-amber-400/50 shadow-sm">
                    CORE
                  </span>
                )}
              </div>
            </div>

            {/* CENTER PORTRAIT */}
            <div className="relative z-10 flex flex-col items-center justify-center my-auto py-2">
              <div
                className={`p-1 rounded-full bg-gradient-to-br ${shell.frameGradient} shadow-xl`}
              >
                {player.avatarUrl ? (
                  <img
                    src={player.avatarUrl}
                    alt={player.fullName}
                    className="w-28 h-28 sm:w-32 sm:h-32 rounded-full object-cover bg-[#0B0D12]"
                  />
                ) : (
                  <div
                    className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full flex items-center justify-center font-display text-4xl font-bold tracking-wider ${
                      isRetired
                        ? 'bg-[#141720] text-slate-400'
                        : 'bg-[#0E121B] text-amber-400'
                    }`}
                  >
                    {initials}
                  </div>
                )}
              </div>
            </div>

            {/* BOTTOM NBA 2K NAMEPLATE + 6-AXIS MINI STAT BAR */}
            <div className="relative z-10 space-y-2.5">
              <div
                className={`rounded-xl bg-black/55 backdrop-blur-md border ${shell.ribbonBorder} px-3 py-2.5 text-center`}
              >
                <h3 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wider text-white leading-tight line-clamp-1">
                  {player.fullName}
                </h3>
                {(player.nickname || player.archetype) && (
                  <p className="text-[11px] font-semibold text-amber-400/90 truncate mt-0.5">
                    {player.nickname ? `“${player.nickname}”` : ''}
                    {player.nickname && player.archetype ? ' • ' : ''}
                    {player.archetype || ''}
                  </p>
                )}
              </div>

              {/* 6-Category Mini Stat Strip */}
              <div className="grid grid-cols-6 gap-1 rounded-xl bg-black/45 border border-white/10 p-1.5 text-center">
                {miniStats.map((st) => (
                  <div key={st.axis} className="flex flex-col items-center">
                    <span className="text-[8px] font-bold uppercase tracking-tight text-slate-400 truncate max-w-full">
                      {st.label}
                    </span>
                    <span
                      className={`font-display text-xs font-bold mt-0.5 ${
                        st.val !== null ? 'text-white' : 'text-slate-500'
                      }`}
                    >
                      {st.val !== null ? st.val : '—'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                <div className="flex items-center gap-2">
                  <span>AIRUMNI</span>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleDownloadPng}
                    title={t('share.downloadCard')}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-amber-500 hover:text-slate-950 text-slate-200 inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                  >
                    <Download className="w-3 h-3" />
                    <span>PNG</span>
                  </button>
                </div>
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <RotateCw className="w-3 h-3" />
                  {t('cards.flipToBack')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ================= BACK FACE: DETAILED 37-ATTRIBUTE EVALUATION ================= */}
        <div
          onClick={onToggleFlip}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleFlip();
            }
          }}
          className={`card-3d-face card-3d-back cursor-pointer rounded-[24px] p-[3px] bg-gradient-to-br ${shell.frameGradient} ${shell.shadow}`}
        >
          <div className="w-full h-full rounded-[21px] bg-[#0E121B] text-white overflow-hidden flex flex-col">
            {/* Back Header (Click to flip back) */}
            <div className="px-3.5 py-3 bg-black/50 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h4 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide truncate text-white">
                  {player.fullName}
                </h4>
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                  <span className={shell.ovrText}>
                    {isEval ? `${player.ovr} OVR` : t('common.tbe')}
                  </span>
                  {player.primaryPosition && <span>• {player.primaryPosition}</span>}
                  {hasJersey && <span>• #{player.jerseyNumber}</span>}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Link
                  to={`/players/${player._id}`}
                  onClick={(e) => e.stopPropagation()}
                  title={t('cards.fullProfile')}
                  className="h-8 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 text-[10px] font-extrabold inline-flex items-center gap-1 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                </Link>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFlip();
                  }}
                  className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-extrabold inline-flex items-center gap-1 transition-colors"
                >
                  <RotateCw className="w-3 h-3" />
                  {t('cards.flipToFront')}
                </button>
              </div>
            </div>

            {/* Scrollable 7 Groups / 37 NBA 2K Attributes Breakdown */}
            <div className="flex-1 overflow-y-auto thin-scrollbar p-3.5 space-y-3.5">
              {!isEval && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-center text-[11px] font-semibold text-amber-300">
                  {t('cards.awaitingEval')}
                </div>
              )}

              {Object.entries(ATTRIBUTE_GROUPS).map(([groupKey, attrKeys]) => {
                const groupObj = player.attributes?.[groupKey] || {};
                const numericVals = attrKeys
                  .map((k) => groupObj[k])
                  .filter((v) => typeof v === 'number' && !Number.isNaN(v));
                const groupAvg =
                  isEval && numericVals.length > 0
                    ? Math.round(numericVals.reduce((s, v) => s + v, 0) / numericVals.length)
                    : null;

                return (
                  <div key={groupKey} className="space-y-1.5">
                    <div className="flex items-center justify-between border-b border-white/10 pb-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                        {t(`attrGroups.${groupKey}`)}
                      </span>
                      <span className="text-[10px] font-extrabold text-slate-300">
                        {groupAvg !== null ? groupAvg : t('common.tbe')}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {attrKeys.map((attrKey) => {
                        const rawVal = isEval ? groupObj[attrKey] : null;
                        const val = typeof rawVal === 'number' ? rawVal : null;
                        const colors = getAttributeColorClasses(val);

                        return (
                          <div key={attrKey} className="space-y-0.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-300 truncate pr-2">
                                {t(`attrs.${attrKey}`)}
                              </span>
                              <span className={`font-extrabold shrink-0 ${colors.text}`}>
                                {val !== null ? val : t('common.tbe')}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${colors.bar}`}
                                style={{
                                  width: val !== null ? `${val}%` : '100%',
                                  opacity: val !== null ? 1 : 0.22,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Badges Section on Back of Card */}
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  {t('profile.badgesTitle')} ({player.badges?.length || 0})
                </div>
                {player.badges?.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {player.badges.map((b, i) => (
                      <span
                        key={i}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          BADGE_PILL_MAP[b.tier] || BADGE_PILL_MAP.bronze
                        }`}
                      >
                        {b.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">{t('profile.noBadges')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
