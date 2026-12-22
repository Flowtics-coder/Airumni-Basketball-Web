import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Pause,
  Play,
  RotateCcw,
  Save,
  SkipForward,
  Undo2,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchTimer } from '../hooks/useMatchTimer.js';
import { PointSystemSwitch } from '../components/PointSystemSwitch.jsx';
import { ProgressiveBoxScoreEditor } from '../components/ProgressiveBoxScoreEditor.jsx';
import { exportMatchRecapPng } from '../utils/shareCardGenerator.js';

export function MatchDetailAndLivePage() {
  const { source, id } = useParams(); // source: 'internal' | 'friendly'
  const isFriendly = source === 'friendly';
  const apiBase = isFriendly ? `/friendlies/${id}` : `/matches/${id}`;

  const { t } = useLanguage();
  const { isAdmin } = useAuth();

  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');
  const [scoreInputA, setScoreInputA] = useState('0');
  const [scoreInputB, setScoreInputB] = useState('0');

  const syncScoreInputs = useCallback(
    (m) => {
      if (!m) return;
      const a = isFriendly ? m.ourTeam?.score ?? 0 : m.sideA?.score ?? 0;
      const b = isFriendly ? m.opponent?.score ?? 0 : m.sideB?.score ?? 0;
      setScoreInputA(String(a));
      setScoreInputB(String(b));
    },
    [isFriendly]
  );

  const loadMatch = useCallback(() => {
    setLoading(true);
    apiFetch(apiBase)
      .then((res) => {
        setMatch(res.match);
        syncScoreInputs(res.match);
      })
      .catch(() => setMatch(null))
      .finally(() => setLoading(false));
  }, [apiBase, syncScoreInputs]);

  useEffect(() => {
    loadMatch();
  }, [loadMatch]);

  const timer = useMatchTimer(match?.timerConfig, match?.timerState);

  const pointSystem = match?.scoringConfig?.pointSystem || (isFriendly ? '2_3' : '1_2');
  const insidePts = pointSystem === '2_3' ? 2 : 1;
  const outsidePts = pointSystem === '2_3' ? 3 : 2;
  const isKotc = !isFriendly && (match?.format === 'kotc' || match?.matchType === 'kotc_session');

  const participants = useMemo(() => {
    if (!match) return [];
    if (isFriendly) {
      const rosterList = (match.ourTeam?.playerIds || []).map((p) => ({
        playerId: String(p._id || p),
        guestTempId: null,
        side: 'our',
        label: `#${p.jerseyNumber ?? '—'} ${p.nickname || p.fullName || 'Player'}`,
      }));
      const guests = (match.ourTeam?.guestPlayers || []).map((g) => ({
        playerId: null,
        guestTempId: g.tempId,
        side: 'our',
        label: `#${g.jerseyNumber ?? 'G'} ${g.name} (${t('common.guest')})`,
      }));
      return [...rosterList, ...guests];
    }

    if (isKotc) {
      return (match.kotcStandings || []).map((s) => {
        const p = s.playerId;
        return {
          playerId: String(p?._id || p),
          guestTempId: null,
          side: 'A',
          label: `#${p?.jerseyNumber ?? '—'} ${p?.nickname || p?.fullName || 'Player'}`,
        };
      });
    }

    const listA = (match.sideA?.playerIds || []).map((p) => ({
      playerId: String(p._id || p),
      guestTempId: null,
      side: 'A',
      label: `[A] #${p.jerseyNumber ?? '—'} ${p.nickname || p.fullName || 'Player'}`,
    }));
    const listB = (match.sideB?.playerIds || []).map((p) => ({
      playerId: String(p._id || p),
      guestTempId: null,
      side: 'B',
      label: `[B] #${p.jerseyNumber ?? '—'} ${p.nickname || p.fullName || 'Player'}`,
    }));
    return [...listA, ...listB];
  }, [match, isFriendly, isKotc, t]);

  const persistMatchUpdates = async (patch, options = {}) => {
    const { silent = false, mergeKeys = null } = options;
    setSaving(true);
    if (!silent) setStatusBanner('');
    try {
      const res = await apiFetch(apiBase, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      if (Array.isArray(mergeKeys) && mergeKeys.length > 0) {
        setMatch((prev) => {
          if (!prev) return res.match;
          const merged = { ...prev };
          for (const k of mergeKeys) {
            if (res.match[k] !== undefined) merged[k] = res.match[k];
          }
          return merged;
        });
        if (mergeKeys.includes('sideA') || mergeKeys.includes('ourTeam')) {
          const a = isFriendly ? res.match.ourTeam?.score ?? 0 : res.match.sideA?.score ?? 0;
          setScoreInputA(String(a));
        }
        if (mergeKeys.includes('sideB') || mergeKeys.includes('opponent')) {
          const b = isFriendly ? res.match.opponent?.score ?? 0 : res.match.sideB?.score ?? 0;
          setScoreInputB(String(b));
        }
      } else {
        setMatch(res.match);
        syncScoreInputs(res.match);
      }
      if (!silent) {
        setStatusBanner(t('live.savedSuccess'));
        setTimeout(() => setStatusBanner(''), 2000);
      }
    } catch (err) {
      setStatusBanner(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTimerCmd = async (action, extra = {}) => {
    try {
      const res = await apiFetch(`${apiBase}/timer`, {
        method: 'POST',
        body: JSON.stringify({ action, ...extra }),
      });
      // Preserve unsaved local Box Score / guest edits while updating live clock & status
      setMatch((prev) =>
        prev
          ? {
              ...prev,
              timerState: res.match.timerState,
              timerConfig: res.match.timerConfig,
              status: res.match.status,
            }
          : res.match
      );
    } catch (err) {
      setStatusBanner(err.message);
    }
  };

  const handleKotcCmd = async (payload) => {
    try {
      const res = await apiFetch(`${apiBase}/kotc-action`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMatch(res.match);
      if (res.targetReachedBy) {
        setStatusBanner(t('live.targetReachedAlert'));
      }
    } catch (err) {
      setStatusBanner(err.message);
    }
  };

  const handlePointSystemToggle = (nextSys) => {
    const updatedConfig = {
      ...(match.scoringConfig || {}),
      pointSystem: nextSys,
    };
    setMatch((prev) => ({ ...prev, scoringConfig: updatedConfig }));
    if (isAdmin) {
      persistMatchUpdates(
        { scoringConfig: updatedConfig },
        { silent: true, mergeKeys: ['scoringConfig'] }
      );
    }
  };

  const setTeamScoreDirect = (which, targetScore) => {
    const cleanScore = Math.max(0, Number.isNaN(Number(targetScore)) ? 0 : Math.floor(Number(targetScore)));
    if (which === 'A') setScoreInputA(String(cleanScore));
    else setScoreInputB(String(cleanScore));

    if (isFriendly) {
      if (which === 'A') {
        const nextOur = {
          ...match.ourTeam,
          playerIds: (match.ourTeam?.playerIds || []).map((p) => p._id || p),
          score: cleanScore,
        };
        setMatch((prev) => ({ ...prev, ourTeam: { ...prev.ourTeam, score: cleanScore } }));
        persistMatchUpdates(
          {
            ourTeam: nextOur,
            status: match.status === 'scheduled' ? 'live' : match.status,
          },
          { silent: true, mergeKeys: ['ourTeam', 'status', 'result'] }
        );
      } else {
        const nextOpp = { ...match.opponent, score: cleanScore };
        setMatch((prev) => ({ ...prev, opponent: nextOpp }));
        persistMatchUpdates(
          {
            opponent: nextOpp,
            status: match.status === 'scheduled' ? 'live' : match.status,
          },
          { silent: true, mergeKeys: ['opponent', 'status', 'result'] }
        );
      }
    } else {
      const key = which === 'A' ? 'sideA' : 'sideB';
      const curSide = match[key] || {};
      const cleanSide = {
        ...curSide,
        playerIds: (curSide.playerIds || []).map((p) => p._id || p),
        score: cleanScore,
      };
      setMatch((prev) => ({ ...prev, [key]: { ...prev[key], score: cleanScore } }));
      persistMatchUpdates(
        {
          [key]: cleanSide,
          status: match.status === 'scheduled' ? 'live' : match.status,
        },
        { silent: true, mergeKeys: [key, 'status', 'winnerSide', 'winnerEntryId'] }
      );
    }
  };

  const adjustTeamScore = (which, delta) => {
    const current =
      which === 'A'
        ? isFriendly
          ? Number(match.ourTeam?.score || 0)
          : Number(match.sideA?.score || 0)
        : isFriendly
        ? Number(match.opponent?.score || 0)
        : Number(match.sideB?.score || 0);
    setTeamScoreDirect(which, Math.max(0, current + delta));
  };

  const handleScoreInputChange = (which, rawVal) => {
    const digitsOnly = rawVal.replace(/[^\d]/g, '');
    const normalized = digitsOnly.replace(/^0+(\d)/, '$1');
    const numeric = normalized === '' ? 0 : Math.min(999, Number(normalized));

    if (which === 'A') {
      setScoreInputA(normalized);
      if (isFriendly) {
        setMatch((prev) => ({ ...prev, ourTeam: { ...prev.ourTeam, score: numeric } }));
      } else {
        setMatch((prev) => ({ ...prev, sideA: { ...prev.sideA, score: numeric } }));
      }
    } else {
      setScoreInputB(normalized);
      if (isFriendly) {
        setMatch((prev) => ({ ...prev, opponent: { ...prev.opponent, score: numeric } }));
      } else {
        setMatch((prev) => ({ ...prev, sideB: { ...prev.sideB, score: numeric } }));
      }
    }
  };

  const commitScoreInput = (which) => {
    const raw = which === 'A' ? scoreInputA : scoreInputB;
    const numeric = raw === '' ? 0 : Math.min(999, Math.max(0, parseInt(raw, 10) || 0));
    if (which === 'A') setScoreInputA(String(numeric));
    else setScoreInputB(String(numeric));
    setTeamScoreDirect(which, numeric);
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>;
  }

  if (!match) {
    return <div className="py-12 text-center text-sm text-rose-500">Match not found.</div>;
  }

  const sideAName = isFriendly ? t('brand.name') : match.sideA?.name || 'Side A';
  const sideBName = isFriendly ? match.opponent?.name || 'Opponent' : match.sideB?.name || 'Side B';
  const scoreA = isFriendly ? match.ourTeam?.score ?? 0 : match.sideA?.score ?? 0;
  const scoreB = isFriendly ? match.opponent?.score ?? 0 : match.sideB?.score ?? 0;

  // Helper to resolve KOTC player display name
  const kotcPlayerMap = new Map();
  for (const st of match.kotcStandings || []) {
    const p = st.playerId;
    if (p && typeof p === 'object') {
      kotcPlayerMap.set(String(p._id), p.nickname || p.fullName);
    }
  }
  const nameOfKotc = (pOrId) => {
    if (!pOrId) return '—';
    if (typeof pOrId === 'object') return pOrId.nickname || pOrId.fullName || 'Player';
    return kotcPlayerMap.get(String(pOrId)) || 'Player';
  };
  const idOf = (pOrId) => (typeof pOrId === 'object' ? String(pOrId?._id) : String(pOrId));

  const buildFullSavePayload = (extraPatch = {}) => {
    const payload = {
      scoringConfig: match.scoringConfig,
      boxScore: (match.boxScore || []).map((b) => ({
        ...b,
        playerId: b.playerId?._id || b.playerId || null,
      })),
      ...extraPatch,
    };
    if (isFriendly) {
      payload.ourTeam = {
        ...match.ourTeam,
        playerIds: (match.ourTeam?.playerIds || []).map((p) => p._id || p),
      };
      payload.opponent = match.opponent;
    } else if (isKotc) {
      payload.kotcStandings = (match.kotcStandings || []).map((s) => ({
        ...s,
        playerId: idOf(s.playerId),
      }));
    } else {
      payload.sideA = {
        ...match.sideA,
        playerIds: (match.sideA?.playerIds || []).map((p) => p._id || p),
      };
      payload.sideB = {
        ...match.sideB,
        playerIds: (match.sideB?.playerIds || []).map((p) => p._id || p),
      };
    }
    return payload;
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={
            isFriendly
              ? '/friendlies'
              : match.tournamentId
              ? `/internal/${match.tournamentId._id || match.tournamentId}`
              : '/internal'
          }
          className="min-h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] inline-flex items-center gap-2 text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('common.back')}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {/* Share / Download Match Graphic PNG */}
          <button
            type="button"
            disabled={exportingPng}
            onClick={async () => {
              setExportingPng(true);
              try {
                await exportMatchRecapPng(match, { isFriendly, t });
              } finally {
                setExportingPng(false);
              }
            }}
            className="min-h-11 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{exportingPng ? t('share.exporting') : t('share.downloadMatch')}</span>
          </button>

          {/* 1-Tap Point System Switch (1-2 <-> 2-3) */}
          <PointSystemSwitch
            value={pointSystem}
            onChange={handlePointSystemToggle}
            disabled={!isAdmin}
          />

          {isAdmin && (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                persistMatchUpdates(
                  buildFullSavePayload({
                    status: match.status === 'completed' ? 'live' : 'completed',
                  })
                )
              }
              className={`min-h-11 px-4 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-50 ${
                match.status === 'completed'
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {match.status === 'completed' ? t('live.reopenMatch') : t('live.finishMatch')}
            </button>
          )}
        </div>
      </div>

      {statusBanner && (
        <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-bold text-amber-600 dark:text-amber-300">
          {statusBanner}
        </div>
      )}

      {/* TIMESTAMP GAME CLOCK & SHOT CLOCK PANEL (if timed) */}
      {match.timerConfig?.isTimed && (
        <section className="rounded-3xl border border-slate-200 dark:border-amber-500/30 bg-slate-900 text-white p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center justify-center sm:justify-start gap-1.5">
                <Clock className="w-4 h-4" />
                {match.timerState?.overtimeCount > 0
                  ? `${t('live.overtime')} ${match.timerState.overtimeCount}`
                  : `${t('live.period')} ${match.timerState?.currentPeriod || 1} / ${
                      match.timerConfig?.periods || 1
                    }`}
              </div>
              <div className="font-display text-5xl sm:text-6xl font-bold tracking-wider mt-1">
                {timer.formattedClock}
              </div>
            </div>

            {timer.formattedShotClock !== null && (
              <div className="px-5 py-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-center">
                <div className="text-[10px] font-bold uppercase text-rose-300">
                  {t('live.shotClock')}
                </div>
                <div className="font-display text-3xl font-bold text-rose-400">
                  {timer.formattedShotClock}s
                </div>
              </div>
            )}

            {isAdmin && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {match.timerState?.isRunning ? (
                  <button
                    type="button"
                    onClick={() => handleTimerCmd('pause')}
                    className="min-h-11 min-w-11 px-4 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <Pause className="w-4 h-4" />
                    {t('live.pause')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleTimerCmd('start')}
                    className="min-h-11 min-w-11 px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <Play className="w-4 h-4" />
                    {t('live.start')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleTimerCmd('reset_period')}
                  className="min-h-11 min-w-11 px-3 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t('live.resetPeriod')}
                </button>

                <button
                  type="button"
                  onClick={() => handleTimerCmd('next_period')}
                  className="min-h-11 min-w-11 px-3 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold inline-flex items-center gap-1"
                >
                  <SkipForward className="w-4 h-4" />
                  {t('live.nextPeriod')}
                </button>

                <button
                  type="button"
                  onClick={() => handleTimerCmd('start_ot')}
                  className="min-h-11 px-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs font-bold"
                >
                  {t('live.addOt')}
                </button>

                {match.timerConfig?.shotClockSec && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleTimerCmd('reset_shot_clock', { shotClockSec: 24 })}
                      className="min-h-11 min-w-11 px-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-extrabold"
                    >
                      24s
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTimerCmd('reset_shot_clock', { shotClockSec: 14 })}
                      className="min-h-11 min-w-11 px-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-extrabold"
                    >
                      14s
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* KOTC LIVE COURT CONTROLLER OR STANDARD TEAM SCOREBOARD */}
      {isKotc ? (
        <section className="space-y-4">
          <div className="rounded-3xl border-2 border-amber-500/40 bg-white dark:bg-[#141821] p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500">
                  {t('live.kotcCourt')} •{' '}
                  {match.kotcConfig?.variant === '1v1_queue'
                    ? t('internal.kotcVariantQueue')
                    : t('internal.kotcVariantCutthroat')}
                </span>
                <h1 className="font-display text-2xl font-bold uppercase mt-0.5">
                  {match.roundLabel || 'KOTC Session'}
                </h1>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  disabled={!match.kotcEventLog?.length}
                  onClick={() => handleKotcCmd({ type: 'undo' })}
                  className="min-h-11 min-w-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#0B0D12] font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Undo2 className="w-4 h-4 text-amber-500" />
                  {t('live.undoBtn')} ({match.kotcEventLog?.length || 0})
                </button>
              )}
            </div>

            {/* Active Court Visual: OFFENSE | DEFENSE | NEXT UP */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* OFFENSE */}
              <div className="rounded-2xl border-2 border-amber-500 bg-amber-500/10 p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-500">
                  {t('live.offense')}
                </div>
                <div className="font-display text-2xl font-bold mt-1">
                  {nameOfKotc(match.kotcState?.offensePlayerId)}
                </div>
              </div>

              {/* DEFENSE */}
              <div className="rounded-2xl border border-sky-500/40 bg-sky-500/10 p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
                  {t('live.defense')}
                </div>
                <div className="font-bold text-base mt-1.5 space-y-1">
                  {(match.kotcState?.defenderPlayerIds || []).map((d) => (
                    <div key={idOf(d)}>{nameOfKotc(d)}</div>
                  ))}
                </div>
              </div>

              {/* NEXT UP & FIFO QUEUE */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-500">
                  {t('live.nextUp')}
                </div>
                <div className="font-bold text-base mt-1">
                  {match.kotcState?.queuePlayerIds?.length > 0
                    ? nameOfKotc(match.kotcState.queuePlayerIds[0])
                    : 'On-Court 3-Player Rotation'}
                </div>
                {match.kotcState?.queuePlayerIds?.length > 1 && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    {t('live.waitingQueue')}:{' '}
                    {match.kotcState.queuePlayerIds
                      .slice(1)
                      .map((q) => nameOfKotc(q))
                      .join(' → ')}
                  </p>
                )}
              </div>
            </div>

            {/* KOTC Mobile-First Thumb Action Pad (>= 44x44px) */}
            {isAdmin && match.status !== 'completed' && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleKotcCmd({ type: 'score', shotKind: 'inside' })}
                    className="min-h-14 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-extrabold text-sm shadow-md"
                  >
                    +{insidePts} • {t('live.scoreInside')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKotcCmd({ type: 'score', shotKind: 'outside' })}
                    className="min-h-14 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 text-white font-extrabold text-sm shadow-md"
                  >
                    +{outsidePts} • {t('live.scoreOutside')}
                  </button>
                </div>

                {/* Rebound Buttons (Select who grabbed rebound -> +1 REB & immediately becomes OFFENSE) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    match.kotcState?.offensePlayerId,
                    ...(match.kotcState?.defenderPlayerIds || []),
                  ]
                    .filter(Boolean)
                    .map((pRef) => {
                      const pid = idOf(pRef);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => handleKotcCmd({ type: 'rebound', actorPlayerId: pid })}
                          className="min-h-12 px-3 rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-xs font-bold text-sky-600 dark:text-sky-300"
                        >
                          REB: {nameOfKotc(pRef)} → {t('live.offense')}
                        </button>
                      );
                    })}
                </div>

                <button
                  type="button"
                  onClick={() => handleKotcCmd({ type: 'oob_stop' })}
                  className="w-full min-h-12 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#0B0D12] text-xs font-extrabold uppercase tracking-wider"
                >
                  {t('live.oobStopBtn')}
                </button>
              </div>
            )}
          </div>

          {/* KOTC Standings Table (+ Admin inline quick summary edit) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5">
            <h2 className="font-display text-base font-bold uppercase tracking-wide mb-3">
              KOTC {t('internal.standingsTitle')}
            </h2>
            <div className="overflow-x-auto thin-scrollbar">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[11px] font-bold">
                  <tr>
                    <th className="px-3 py-2">Player</th>
                    <th className="px-3 py-2 text-right text-amber-500">PTS</th>
                    <th className="px-3 py-2 text-right">REB</th>
                    <th className="px-3 py-2 text-right">OOB/TO</th>
                    <th className="px-3 py-2 text-right">Streak</th>
                    <th className="px-3 py-2 text-right">Max Streak</th>
                    <th className="px-3 py-2 text-right">Turns</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {[...(match.kotcStandings || [])]
                    .sort((a, b) => b.points - a.points)
                    .map((st) => (
                      <tr key={idOf(st.playerId)}>
                        <td className="px-3 py-2.5 font-bold">{nameOfKotc(st.playerId)}</td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-amber-500">
                          {isAdmin ? (
                            <input
                              type="number"
                              value={st.points}
                              onChange={(e) => {
                                const val = Number(e.target.value || 0);
                                const targetId = idOf(st.playerId);
                                setMatch((prev) => ({
                                  ...prev,
                                  kotcStandings: (prev.kotcStandings || []).map((item) =>
                                    idOf(item.playerId) === targetId
                                      ? { ...item, points: val }
                                      : item
                                  ),
                                }));
                              }}
                              className="w-16 min-h-9 px-2 text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12]"
                            />
                          ) : (
                            st.points
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">{st.rebounds}</td>
                        <td className="px-3 py-2.5 text-right">{st.turnoversOrOob}</td>
                        <td className="px-3 py-2.5 text-right">{st.currentStreak}</td>
                        <td className="px-3 py-2.5 text-right">{st.maxStreak}</td>
                        <td className="px-3 py-2.5 text-right">{st.turnsPlayed}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : (
        /* STANDARD SCOREBOARD (1v1, 2v2, 3v3, 2v2_individual, Friendly 5v5 / 3v3) */
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-5 sm:p-7">
          <div className="text-center mb-4">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase bg-amber-500/15 text-amber-500">
              {isFriendly ? `Friendly ${match.format}` : t(`modes.${match.format}`)} •{' '}
              {t(`common.${match.status}`)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-6">
            {/* Side A / Airumni */}
            <div className="text-center space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold uppercase">{sideAName}</h2>
              {isAdmin && match.status !== 'completed' ? (
                <div className="flex justify-center">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`${sideAName} score`}
                    value={scoreInputA}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleScoreInputChange('A', e.target.value)}
                    onBlur={() => commitScoreInput('A')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-28 sm:w-32 py-1 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B0D12] hover:border-amber-500/60 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none text-center font-display text-5xl sm:text-6xl font-bold text-amber-500 transition-all"
                  />
                </div>
              ) : (
                <div className="font-display text-5xl sm:text-6xl font-bold text-amber-500">
                  {scoreA}
                </div>
              )}
              {isAdmin && match.status !== 'completed' && (
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => adjustTeamScore('A', insidePts)}
                    className="min-h-11 min-w-12 px-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm disabled:opacity-50"
                  >
                    +{insidePts}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => adjustTeamScore('A', outsidePts)}
                    className="min-h-11 min-w-12 px-3 rounded-xl bg-orange-500 text-white font-extrabold text-sm disabled:opacity-50"
                  >
                    +{outsidePts}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => adjustTeamScore('A', -1)}
                    className="min-h-11 min-w-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-50"
                  >
                    -1
                  </button>
                </div>
              )}
            </div>

            <div className="text-center font-display text-2xl font-bold text-slate-400">
              {t('common.vs')}
              {match.scoringConfig?.targetScore && (
                <div className="text-xs font-sans font-semibold text-slate-500 mt-1">
                  {t('common.targetScore')}: {match.scoringConfig.targetScore}
                </div>
              )}
              {isAdmin && match.status !== 'completed' && (
                <div className="text-[11px] font-sans font-medium text-slate-400 dark:text-slate-500 mt-1.5">
                  {t('live.quickScoreHint')}
                </div>
              )}
            </div>

            {/* Side B / Opponent */}
            <div className="text-center space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold uppercase">{sideBName}</h2>
              {isAdmin && match.status !== 'completed' ? (
                <div className="flex justify-center">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`${sideBName} score`}
                    value={scoreInputB}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleScoreInputChange('B', e.target.value)}
                    onBlur={() => commitScoreInput('B')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-28 sm:w-32 py-1 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B0D12] hover:border-cyan-500/60 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 focus:outline-none text-center font-display text-5xl sm:text-6xl font-bold text-cyan-400 transition-all"
                  />
                </div>
              ) : (
                <div className="font-display text-5xl sm:text-6xl font-bold text-cyan-400">
                  {scoreB}
                </div>
              )}
              {isAdmin && match.status !== 'completed' && (
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => adjustTeamScore('B', insidePts)}
                    className="min-h-11 min-w-12 px-3 rounded-xl bg-cyan-500 text-slate-950 font-extrabold text-sm disabled:opacity-50"
                  >
                    +{insidePts}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => adjustTeamScore('B', outsidePts)}
                    className="min-h-11 min-w-12 px-3 rounded-xl bg-sky-600 text-white font-extrabold text-sm disabled:opacity-50"
                  >
                    +{outsidePts}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => adjustTeamScore('B', -1)}
                    className="min-h-11 min-w-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-50"
                  >
                    -1
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ADMIN PROGRESSIVE BOX SCORE EDITOR OR PUBLIC READ-ONLY BOX SCORE */}
      {isAdmin ? (
        <div className="space-y-4">
          <ProgressiveBoxScoreEditor
            participants={participants}
            boxScore={match.boxScore || []}
            onChangeBoxScore={(nextRows) =>
              setMatch((prev) => ({ ...prev, boxScore: nextRows }))
            }
            pointSystem={pointSystem}
            isTimed={Boolean(match.timerConfig?.isTimed)}
            format={match.format}
            sideAScore={scoreA}
            sideBScore={scoreB}
            isFriendly={isFriendly}
            guestPlayers={match.ourTeam?.guestPlayers || []}
            onAddGuest={(newGuest) => {
              const nextGuests = [...(match.ourTeam?.guestPlayers || []), newGuest];
              const nextOur = {
                ...match.ourTeam,
                playerIds: (match.ourTeam?.playerIds || []).map((p) => p._id || p),
                guestPlayers: nextGuests,
              };
              setMatch((prev) => ({
                ...prev,
                ourTeam: {
                  ...prev.ourTeam,
                  guestPlayers: nextGuests,
                },
              }));
              persistMatchUpdates({ ourTeam: nextOur });
            }}
          />

          <button
            type="button"
            disabled={saving}
            onClick={() => persistMatchUpdates(buildFullSavePayload())}
            className="w-full min-h-12 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg"
          >
            <Save className="w-4 h-4" />
            {saving ? t('common.loading') : t('live.saveMatch')}
          </button>
        </div>
      ) : (
        /* Public Read-Only Box Score View (only shown when match has recorded individual stats) */
        match.boxScore?.some(
          (b) =>
            Number(b.pts || 0) > 0 ||
            Number(b.insideFga || 0) > 0 ||
            Number(b.outsideFga || 0) > 0 ||
            Number(b.fta || 0) > 0 ||
            Number(b.reb || 0) > 0 ||
            Number(b.ast || 0) > 0 ||
            Number(b.stl || 0) > 0 ||
            Number(b.blk || 0) > 0 ||
            Number(b.tov || 0) > 0 ||
            Number(b.pf || 0) > 0
        ) && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5">
            <h3 className="font-display text-base font-bold uppercase tracking-wide mb-3">
              Box Score
            </h3>
            <div className="overflow-x-auto thin-scrollbar">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[11px] font-bold">
                  <tr>
                    <th className="sticky left-0 bg-slate-100 dark:bg-[#0B0D12] px-3 py-2">Player</th>
                    <th className="px-2.5 py-2 text-right text-amber-500">PTS</th>
                    <th className="px-2.5 py-2 text-right">REB</th>
                    {match.format !== '1v1' && <th className="px-2.5 py-2 text-right">AST</th>}
                    <th className="px-2.5 py-2 text-right">STL</th>
                    <th className="px-2.5 py-2 text-right">BLK</th>
                    <th className="px-2.5 py-2 text-right">TOV</th>
                    <th className="px-2.5 py-2 text-right">+/-</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {match.boxScore.map((b, idx) => {
                    const guest = isFriendly
                      ? match.ourTeam?.guestPlayers?.find((g) => g.tempId === b.guestTempId)
                      : null;
                    const pName = b.playerId
                      ? b.playerId.nickname || b.playerId.fullName
                      : guest?.name || 'Guest';
                    return (
                      <tr key={idx}>
                        <td className="sticky left-0 bg-white dark:bg-[#141821] px-3 py-2 font-bold">
                          {pName}
                        </td>
                        <td className="px-2.5 py-2 text-right font-extrabold text-amber-500">
                          {b.pts ?? 0}
                        </td>
                        <td className="px-2.5 py-2 text-right">{b.reb ?? 0}</td>
                        {match.format !== '1v1' && (
                          <td className="px-2.5 py-2 text-right">{b.ast ?? 0}</td>
                        )}
                        <td className="px-2.5 py-2 text-right">{b.stl ?? 0}</td>
                        <td className="px-2.5 py-2 text-right">{b.blk ?? 0}</td>
                        <td className="px-2.5 py-2 text-right">{b.tov ?? 0}</td>
                        <td className="px-2.5 py-2 text-right">
                          {b.plusMinus > 0 ? `+${b.plusMinus}` : b.plusMinus ?? '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )
      )}
    </div>
  );
}
