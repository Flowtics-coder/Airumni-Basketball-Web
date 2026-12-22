import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Award,
  Image as ImageIcon,
  Link2,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  ATTRIBUTE_GROUPS,
  buildBaselineAttributes,
  buildEmptyAttributes,
  calculateOvr,
} from '../utils/ovrEngine.js';
import { NBA_2K_ARCHETYPES, NBA_2K_BADGES } from '../utils/nba2kCatalog.js';
import { PointSystemSwitch } from '../components/PointSystemSwitch.jsx';
import { CustomSelect } from '../components/CustomSelect.jsx';

const EMPTY_PLAYER_FORM = {
  _id: null,
  fullName: '',
  nickname: '',
  jerseyNumber: '',
  memberTier: 'official',
  primaryPosition: '',
  secondaryPosition: '',
  heightCm: '',
  weightKg: '',
  wingspanCm: '',
  archetype: '',
  avatarUrl: '',
  bio: '',
  isEvaluated: false,
  evaluationMode: 'manual',
  attributes: buildEmptyAttributes(),
  badges: [],
  ratingNote: '',
};

function getDefaultModeForFormat(fmt) {
  if (fmt === 'kotc') return 'kotc_session';
  if (fmt === '2v2_individual') return 'rotating_pairs';
  return 'round_robin';
}

export function AdminPage() {
  const { t } = useLanguage();
  const { isAdmin, openLogin } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || 'players'; // 'players' | 'tournaments' | 'friendlies'

  const [players, setPlayers] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [friendlies, setFriendlies] = useState([]);
  const [feedback, setFeedback] = useState('');

  // Player Editor State
  const [playerForm, setPlayerForm] = useState(EMPTY_PLAYER_FORM);
  const [activeAttrGroup, setActiveAttrGroup] = useState('insideScoring');
  const [newBadgeName, setNewBadgeName] = useState('');
  const [newBadgeTier, setNewBadgeTier] = useState('gold');
  const [stubMsg, setStubMsg] = useState('');

  // Tournament Creator State
  const initialNewFmt = searchParams.get('newFormat') || '2v2';
  const [tForm, setTForm] = useState({
    name: '',
    description: '',
    format: initialNewFmt,
    mode: getDefaultModeForFormat(initialNewFmt),
    pointSystem: '1_2',
    targetScore: 11,
    winByTwo: false,
    isTimed: false,
    periods: 1,
    periodDurationMin: 10,
    clockType: 'stop',
    shotClockSec: '',
    useTargetWithTimer: false,
    kotcVariant: '1v2_cutthroat',
    kotcOnScoreAction: 'rotate_next',
    selectedPlayerIds: [],
    entries: [],
    autoGenerateSchedule: true,
  });
  const [entryName, setEntryName] = useState('');
  const [entryPlayers, setEntryPlayers] = useState([]);

  // Friendly Creator State
  const [fForm, setFForm] = useState({
    format: '5v5',
    opponentName: '',
    opponentColor: '#EF4444',
    location: '',
    pointSystem: '2_3',
    ourScore: 0,
    oppScore: 0,
    status: 'live',
    isTimed: true,
    periods: 4,
    periodDurationMin: 10,
    shotClockSec: '24',
    playerIds: [],
  });

  const loadAll = useCallback(async () => {
    try {
      const [pRes, tRes, fRes] = await Promise.all([
        apiFetch('/players'),
        apiFetch('/tournaments'),
        apiFetch('/friendlies'),
      ]);
      setPlayers(pRes.players || []);
      setTournaments(tRes.tournaments || []);
      setFriendlies(fRes.matches || []);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Sync format & canonical mode whenever ?newFormat=... query param changes
  useEffect(() => {
    const newFmt = searchParams.get('newFormat');
    if (newFmt && ['1v1', '2v2', '3v3', 'kotc', '2v2_individual'].includes(newFmt)) {
      setTForm((prev) =>
        prev.format === newFmt && prev.mode === getDefaultModeForFormat(newFmt)
          ? prev
          : {
              ...prev,
              format: newFmt,
              mode: getDefaultModeForFormat(newFmt),
              entries: [],
              selectedPlayerIds: [],
            }
      );
    }
  }, [searchParams]);

  // Auto-select player for editing if ?editPlayer=<id> is passed
  useEffect(() => {
    const editId = searchParams.get('editPlayer');
    if (editId && players.length > 0) {
      const found = players.find((p) => p._id === editId);
      if (found) selectPlayerToEdit(found);
    }
  }, [searchParams, players]);

  const selectPlayerToEdit = (p) => {
    const mergedAttrs = buildEmptyAttributes();
    for (const [g, keys] of Object.entries(ATTRIBUTE_GROUPS)) {
      for (const k of keys) {
        mergedAttrs[g][k] = p.attributes?.[g]?.[k] ?? null;
      }
    }
    setPlayerForm({
      _id: p._id,
      fullName: p.fullName || '',
      nickname: p.nickname || '',
      jerseyNumber: p.jerseyNumber ?? '',
      memberTier: p.memberTier || 'official',
      primaryPosition: p.primaryPosition || '',
      secondaryPosition: p.secondaryPosition || '',
      heightCm: p.heightCm ?? '',
      weightKg: p.weightKg ?? '',
      wingspanCm: p.wingspanCm ?? '',
      archetype: p.archetype || '',
      avatarUrl: p.avatarUrl || '',
      bio: p.bio || '',
      isEvaluated: Boolean(p.isEvaluated),
      evaluationMode: p.evaluationMode || 'manual',
      attributes: mergedAttrs,
      badges: p.badges || [],
      ratingNote: '',
    });
    setStubMsg('');
  };

  // Real-Time Live OVR Preview using shared ovrEngine.js!
  const previewOvr = useMemo(() => {
    return calculateOvr(
      playerForm.attributes,
      playerForm.primaryPosition,
      playerForm.secondaryPosition || null,
      { isEvaluated: playerForm.isEvaluated }
    );
  }, [
    playerForm.attributes,
    playerForm.primaryPosition,
    playerForm.secondaryPosition,
    playerForm.isEvaluated,
  ]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-bold uppercase">{t('admin.title')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('auth.publicHint')}</p>
        <button
          type="button"
          onClick={openLogin}
          className="min-h-11 px-6 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm"
        >
          {t('auth.adminLogin')}
        </button>
      </div>
    );
  }

  const handleSavePlayer = async (e) => {
    e.preventDefault();
    setFeedback('');
    const payload = {
      fullName: playerForm.fullName,
      nickname: playerForm.nickname,
      jerseyNumber: playerForm.jerseyNumber !== '' ? Number(playerForm.jerseyNumber) : null,
      memberTier: playerForm.memberTier,
      primaryPosition: playerForm.primaryPosition || null,
      secondaryPosition: playerForm.secondaryPosition || null,
      heightCm: playerForm.heightCm !== '' ? Number(playerForm.heightCm) : null,
      weightKg: playerForm.weightKg !== '' ? Number(playerForm.weightKg) : null,
      wingspanCm: playerForm.wingspanCm !== '' ? Number(playerForm.wingspanCm) : null,
      archetype: playerForm.archetype,
      avatarUrl: playerForm.avatarUrl || '',
      bio: playerForm.bio,
      isEvaluated: playerForm.isEvaluated,
      evaluationMode: playerForm.evaluationMode,
      attributes: playerForm.isEvaluated ? playerForm.attributes : buildEmptyAttributes(),
      badges: playerForm.badges,
      ratingNote: playerForm.ratingNote || undefined,
    };

    try {
      if (playerForm._id) {
        await apiFetch(`/players/${playerForm._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/players', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setFeedback('Player saved successfully!');
      setPlayerForm(EMPTY_PLAYER_FORM);
      loadAll();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleAvatarFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback('Please select a valid image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const size = 400;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setPlayerForm((prev) => ({ ...prev, avatarUrl: dataUrl }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDeletePlayer = async (player) => {
    if (!window.confirm(t('admin.confirmDeletePlayer', { name: player.fullName }))) return;
    try {
      await apiFetch(`/players/${player._id}`, { method: 'DELETE' });
      if (playerForm._id === player._id) setPlayerForm(EMPTY_PLAYER_FORM);
      loadAll();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleSuggestOvrStub = async () => {
    if (!playerForm._id) {
      setStubMsg('Save player first to inspect stats-assisted OVR stub.');
      return;
    }
    try {
      const res = await apiFetch(`/players/${playerForm._id}/suggest-ovr`, {
        method: 'POST',
      });
      setStubMsg(res.message);
    } catch (err) {
      setStubMsg(err.message);
    }
  };

  const handleFormatChangeForTournament = (fmt) => {
    let defaultMode = 'round_robin';
    if (fmt === 'kotc') defaultMode = 'kotc_session';
    else if (fmt === '2v2_individual') defaultMode = 'rotating_pairs';

    setTForm((prev) => ({
      ...prev,
      format: fmt,
      mode: defaultMode,
      entries: [],
      selectedPlayerIds: [],
    }));
  };

  const handleAddEntry = () => {
    if (entryPlayers.length === 0) return;
    const autoName =
      entryName.trim() ||
      entryPlayers
        .map((id) => {
          const p = players.find((x) => x._id === id);
          return p?.nickname || p?.fullName || 'P';
        })
        .join(' & ');

    setTForm((prev) => ({
      ...prev,
      entries: [...prev.entries, { name: autoName, playerIds: entryPlayers }],
    }));
    setEntryName('');
    setEntryPlayers([]);
  };

  const handleCreateTournament = async (e) => {
    e.preventDefault();
    setFeedback('');

    // Client-side validation before submitting so Admin gets clear feedback
    if (tForm.format === '2v2_individual' && tForm.selectedPlayerIds.length !== 4) {
      setFeedback(t('admin.err2v2Ind4'));
      return;
    }
    if (tForm.format === 'kotc') {
      const minKotc = tForm.kotcVariant === '1v1_queue' ? 2 : 3;
      if (tForm.selectedPlayerIds.length < minKotc) {
        setFeedback(t('admin.errKotcMin', { min: minKotc }));
        return;
      }
    }
    if (tForm.format === '1v1' && tForm.entries.length === 0 && tForm.selectedPlayerIds.length < 2) {
      setFeedback(t('admin.err1v1Min'));
      return;
    }
    if (['2v2', '3v3'].includes(tForm.format) && tForm.entries.length < 2) {
      setFeedback(t('admin.errTeamsMin'));
      return;
    }

    try {
      let entries = tForm.entries;
      // For 1v1, if Admin picked selectedPlayerIds directly, auto-convert each player into a 1v1 entry
      if (tForm.format === '1v1' && entries.length === 0 && tForm.selectedPlayerIds.length >= 2) {
        entries = tForm.selectedPlayerIds.map((pid) => {
          const p = players.find((x) => x._id === pid);
          return { name: p?.nickname || p?.fullName || 'Player', playerIds: [pid] };
        });
      }

      const canonicalMode =
        tForm.format === 'kotc'
          ? 'kotc_session'
          : tForm.format === '2v2_individual'
          ? 'rotating_pairs'
          : tForm.mode;

      const payload = {
        name: tForm.name,
        description: tForm.description,
        format: tForm.format,
        mode: canonicalMode,
        status: 'ongoing',
        scoringConfig: {
          pointSystem: tForm.pointSystem,
          targetScore: tForm.targetScore ? Number(tForm.targetScore) : null,
          winByTwo: tForm.winByTwo,
        },
        timerConfig: {
          isTimed: tForm.isTimed,
          periods: Number(tForm.periods || 1),
          periodDurationSec: Number(tForm.periodDurationMin || 10) * 60,
          clockType: tForm.clockType,
          shotClockSec: tForm.shotClockSec ? Number(tForm.shotClockSec) : null,
          useTargetWithTimer: tForm.useTargetWithTimer,
        },
        kotcConfig:
          tForm.format === 'kotc'
            ? {
                variant: tForm.kotcVariant,
                onScoreAction: tForm.kotcOnScoreAction,
                winCondition: 'target_score',
                initialQueuePlayerIds: tForm.selectedPlayerIds,
              }
            : null,
        rosterPlayerIds: tForm.selectedPlayerIds,
        entries,
        autoGenerateSchedule: tForm.autoGenerateSchedule,
      };

      const res = await apiFetch('/tournaments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      navigate(`/internal/${res.tournament._id}`);
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleCreateFriendly = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      const res = await apiFetch('/friendlies', {
        method: 'POST',
        body: JSON.stringify({
          format: fForm.format,
          status: fForm.status,
          location: fForm.location,
          scoringConfig: {
            pointSystem: fForm.pointSystem,
            targetScore: fForm.format === '3v3' || fForm.format === '4v4' ? 21 : null,
            winByTwo: false,
          },
          timerConfig: {
            isTimed: fForm.isTimed,
            periods: Number(fForm.periods || 4),
            periodDurationSec: Number(fForm.periodDurationMin || 10) * 60,
            clockType: 'stop',
            shotClockSec: fForm.shotClockSec ? Number(fForm.shotClockSec) : null,
            useTargetWithTimer: false,
          },
          ourTeam: {
            score: Number(fForm.ourScore || 0),
            playerIds: fForm.playerIds,
            guestPlayers: [],
          },
          opponent: {
            name: fForm.opponentName,
            colorHex: fForm.opponentColor,
            score: Number(fForm.oppScore || 0),
          },
        }),
      });
      navigate(`/matches/friendly/${res.match._id}`);
    } catch (err) {
      setFeedback(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-amber-500" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
            {t('admin.title')}
          </h1>
        </div>

        {/* Admin Section Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'players', label: t('admin.tabPlayers'), icon: Users },
            { id: 'tournaments', label: t('admin.tabTournaments'), icon: Trophy },
            { id: 'friendlies', label: t('admin.tabFriendlies'), icon: Swords },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSearchParams({ tab: tab.id })}
                className={`min-h-10 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                  activeTab === tab.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white dark:bg-[#141821] border border-slate-200 dark:border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-bold text-amber-600 dark:text-amber-300">
          {feedback}
        </div>
      )}

      {/* TAB 1: PLAYERS & 37 NBA 2K ATTRIBUTES EDITOR */}
      {activeTab === 'players' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Roster List */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold uppercase">
                {t('nav.roster')} ({players.length})
              </h2>
              <button
                type="button"
                onClick={() => setPlayerForm(EMPTY_PLAYER_FORM)}
                className="min-h-9 px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {t('admin.addPlayer')}
              </button>
            </div>

            <div className="space-y-2 max-h-[65dvh] overflow-y-auto thin-scrollbar pr-1">
              {players.map((p) => (
                <div
                  key={p._id}
                  onClick={() => selectPlayerToEdit(p)}
                  className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                    playerForm._id === p._id
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0D12]/60 hover:border-amber-500/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {p.avatarUrl ? (
                      <img
                        src={p.avatarUrl}
                        alt={p.fullName}
                        className="w-8 h-8 rounded-full object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-[11px] font-bold text-amber-500 shrink-0">
                        {p.fullName?.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {p.jerseyNumber != null ? `#${p.jerseyNumber} ` : ''}
                        {p.fullName}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {[p.primaryPosition, p.memberTier.toUpperCase()].filter(Boolean).join(' • ')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded text-xs font-extrabold bg-slate-200 dark:bg-slate-800 text-amber-500">
                      {p.isEvaluated && p.ovr !== null ? p.ovr : 'TBE'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePlayer(p);
                      }}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Player Form + 37 NBA 2K Attribute Sliders */}
          <form
            onSubmit={handleSavePlayer}
            className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold uppercase">
                  {playerForm._id ? t('admin.editPlayer') : t('admin.addPlayer')}
                </h2>
                {playerForm._id && (
                  <button
                    type="button"
                    onClick={() =>
                      setPlayerForm((prev) => ({
                        ...prev,
                        memberTier: prev.memberTier === 'retired' ? 'official' : 'retired',
                      }))
                    }
                    className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-500 hover:underline"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    {playerForm.memberTier === 'retired'
                      ? t('admin.reactivatePlayer')
                      : t('admin.retirePlayer')}
                  </button>
                )}
              </div>

              {/* Live OVR Preview Pill */}
              <div className="flex items-center gap-3">
                <div className="px-4 py-2 rounded-2xl bg-slate-900 text-white border border-amber-500/40 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    {t('admin.liveOvrPreview')}
                  </div>
                  <div className="font-display text-2xl font-bold text-amber-400">
                    {playerForm.isEvaluated && previewOvr !== null ? previewOvr : t('common.tbe')}
                  </div>
                </div>
              </div>
            </div>

            {/* Avatar Picker (Upload Image OR Paste Image URL) */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0D12]/70 flex flex-col sm:flex-row items-center gap-4">
              <div className="relative shrink-0">
                {playerForm.avatarUrl ? (
                  <img
                    src={playerForm.avatarUrl}
                    alt={playerForm.fullName || 'Avatar'}
                    className="w-20 h-20 rounded-full object-cover border-2 border-amber-500/60 shadow-md"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-slate-200 dark:bg-[#141821] border-2 border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400">
                    <ImageIcon className="w-7 h-7" />
                  </div>
                )}
              </div>

              <div className="flex-1 w-full space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {t('admin.avatarLabel')}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="min-h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      {t('admin.avatarUpload')}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileUpload}
                        className="hidden"
                      />
                    </label>
                    {playerForm.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setPlayerForm((prev) => ({ ...prev, avatarUrl: '' }))}
                        className="min-h-9 px-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        {t('admin.avatarRemove')}
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={
                      playerForm.avatarUrl?.startsWith('data:image/')
                        ? ''
                        : playerForm.avatarUrl || ''
                    }
                    onChange={(e) =>
                      setPlayerForm((prev) => ({ ...prev, avatarUrl: e.target.value }))
                    }
                    placeholder={
                      playerForm.avatarUrl?.startsWith('data:image/')
                        ? 'Uploaded local image ready (paste a URL here to replace)'
                        : t('admin.avatarUrlPlaceholder')
                    }
                    className="w-full min-h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('admin.avatarHint')}
                </p>
              </div>
            </div>

            {/* Basic Vitals */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={playerForm.fullName}
                  onChange={(e) => setPlayerForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Nickname
                </label>
                <input
                  type="text"
                  value={playerForm.nickname}
                  onChange={(e) => setPlayerForm((p) => ({ ...p, nickname: e.target.value }))}
                  className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Jersey #
                </label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={playerForm.jerseyNumber}
                  onChange={(e) => setPlayerForm((p) => ({ ...p, jerseyNumber: e.target.value }))}
                  className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Member Tier
                </label>
                <CustomSelect
                  value={playerForm.memberTier}
                  onChange={(val) => setPlayerForm((p) => ({ ...p, memberTier: val }))}
                  size="sm"
                  options={['core', 'official', 'unofficial', 'retired'].map((tr) => ({
                    value: tr,
                    label: t(`tiers.${tr}`),
                  }))}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Primary Position
                </label>
                <CustomSelect
                  value={playerForm.primaryPosition}
                  onChange={(val) => setPlayerForm((p) => ({ ...p, primaryPosition: val }))}
                  size="sm"
                  placeholder="—"
                  options={[
                    { value: '', label: '—' },
                    ...['PG', 'SG', 'SF', 'PF', 'C'].map((pos) => ({
                      value: pos,
                      label: pos,
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Secondary Position
                </label>
                <CustomSelect
                  value={playerForm.secondaryPosition}
                  onChange={(val) => setPlayerForm((p) => ({ ...p, secondaryPosition: val }))}
                  size="sm"
                  placeholder="—"
                  options={[
                    { value: '', label: t('common.none') },
                    ...['PG', 'SG', 'SF', 'PF', 'C'].map((pos) => ({
                      value: pos,
                      label: pos,
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Height (cm)
                </label>
                <input
                  type="number"
                  value={playerForm.heightCm}
                  onChange={(e) => setPlayerForm((p) => ({ ...p, heightCm: e.target.value }))}
                  className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  value={playerForm.weightKg}
                  onChange={(e) => setPlayerForm((p) => ({ ...p, weightKg: e.target.value }))}
                  className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Archetype
                </label>
                <CustomSelect
                  value={playerForm.archetype}
                  onChange={(val) => setPlayerForm((p) => ({ ...p, archetype: val }))}
                  searchable
                  searchPlaceholder={t('admin.searchArchetype')}
                  placeholder={t('admin.selectArchetype')}
                  options={[
                    { value: '', label: t('admin.clearSelection') },
                    ...NBA_2K_ARCHETYPES.map((a) => ({
                      value: a.name,
                      label: a.name,
                      tag: a.category,
                    })),
                  ]}
                />
              </div>
            </div>

            {/* TBE vs Evaluated Switch + Stub Stats-Assisted Button */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextEval = !playerForm.isEvaluated;
                      setPlayerForm((prev) => ({
                        ...prev,
                        isEvaluated: nextEval,
                        attributes:
                          nextEval && previewOvr === null
                            ? buildBaselineAttributes(75)
                            : prev.attributes,
                      }));
                    }}
                    className={`min-h-10 px-4 rounded-xl text-xs font-extrabold transition-colors ${
                      playerForm.isEvaluated
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {playerForm.isEvaluated
                      ? t('admin.markAsTbe')
                      : t('admin.enableEvaluation')}
                  </button>

                  {playerForm.isEvaluated && (
                    <button
                      type="button"
                      onClick={() =>
                        setPlayerForm((prev) => ({
                          ...prev,
                          attributes: buildBaselineAttributes(75),
                        }))
                      }
                      className="min-h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-amber-500" />
                      {t('admin.fillBaseline75')}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSuggestOvrStub}
                  className="min-h-10 px-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t('admin.suggestOvrStub')}
                </button>
              </div>

              {stubMsg && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">{stubMsg}</p>
              )}

              {/* 7 Attribute Group Tabs + Sliders */}
              {playerForm.isEvaluated && (
                <div className="space-y-4 pt-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {Object.keys(ATTRIBUTE_GROUPS).map((gKey) => (
                      <button
                        key={gKey}
                        type="button"
                        onClick={() => setActiveAttrGroup(gKey)}
                        className={`min-h-9 px-3 rounded-lg text-xs font-bold shrink-0 ${
                          activeAttrGroup === gKey
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white dark:bg-[#141821] text-slate-500'
                        }`}
                      >
                        {t(`attrGroups.${gKey}`)}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {ATTRIBUTE_GROUPS[activeAttrGroup].map((attrKey) => {
                      const val = playerForm.attributes?.[activeAttrGroup]?.[attrKey] ?? 70;
                      return (
                        <div key={attrKey} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span>{t(`attrs.${attrKey}`)}</span>
                            <span className="font-extrabold text-amber-500">{val}</span>
                          </div>
                          <input
                            type="range"
                            min={25}
                            max={99}
                            value={val}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              setPlayerForm((prev) => ({
                                ...prev,
                                attributes: {
                                  ...prev.attributes,
                                  [activeAttrGroup]: {
                                    ...prev.attributes[activeAttrGroup],
                                    [attrKey]: num,
                                  },
                                },
                              }));
                            }}
                            className="w-full accent-amber-500 cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={playerForm.ratingNote}
                    onChange={(e) =>
                      setPlayerForm((prev) => ({ ...prev, ratingNote: e.target.value }))
                    }
                    placeholder={t('admin.ratingNotePlaceholder')}
                    className="w-full min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] text-xs"
                  />
                </div>
              )}
            </div>

            {/* Badges Manager */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-500" />
                {t('admin.badgesEditor')}
              </div>
              <div className="flex flex-wrap gap-2">
                {playerForm.badges.map((b, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {b.name} ({b.tier.toUpperCase()})
                    <button
                      type="button"
                      onClick={() =>
                        setPlayerForm((prev) => ({
                          ...prev,
                          badges: prev.badges.filter((_, idx) => idx !== i),
                        }))
                      }
                      className="text-rose-400 hover:text-rose-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                <div className="sm:col-span-6">
                  <CustomSelect
                    value={newBadgeName}
                    onChange={(val) => setNewBadgeName(val)}
                    icon={Award}
                    searchable
                    searchPlaceholder={t('admin.searchBadge')}
                    placeholder={t('admin.selectBadge')}
                    options={NBA_2K_BADGES.map((b) => ({
                      value: b.name,
                      label: b.name,
                      tag: b.category,
                    }))}
                  />
                </div>
                <div className="sm:col-span-3">
                  <CustomSelect
                    value={newBadgeTier}
                    onChange={(val) => setNewBadgeTier(val)}
                    options={[
                      { value: 'bronze', label: 'BRONZE' },
                      { value: 'silver', label: 'SILVER' },
                      { value: 'gold', label: 'GOLD' },
                      { value: 'hof', label: 'HOF' },
                    ]}
                  />
                </div>
                <button
                  type="button"
                  disabled={!newBadgeName}
                  onClick={() => {
                    if (!newBadgeName.trim()) return;
                    const foundMeta = NBA_2K_BADGES.find((b) => b.name === newBadgeName);
                    setPlayerForm((prev) => {
                      const filtered = prev.badges.filter((x) => x.name !== newBadgeName);
                      return {
                        ...prev,
                        badges: [
                          ...filtered,
                          {
                            name: newBadgeName.trim(),
                            tier: newBadgeTier,
                            category: foundMeta?.category || 'general',
                          },
                        ],
                      };
                    });
                    setNewBadgeName('');
                  }}
                  className="sm:col-span-3 h-11 px-3.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-bold disabled:opacity-40"
                >
                  + {t('admin.addBadge')}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              {t('common.save')}
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: INTERNAL TOURNAMENT CREATOR & LIST */}
      {activeTab === 'tournaments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateTournament}
            className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-5 space-y-4"
          >
            <h2 className="font-display text-xl font-bold uppercase">
              {t('internal.createTournament')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Tournament Name *
                </label>
                <input
                  type="text"
                  required
                  value={tForm.name}
                  onChange={(e) => setTForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Airumni 2v2 Showdown"
                  className="w-full min-h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Format (All 5 Supported)
                </label>
                <CustomSelect
                  value={tForm.format}
                  onChange={(val) => handleFormatChangeForTournament(val)}
                  options={['1v1', '2v2', '3v3', 'kotc', '2v2_individual'].map((f) => ({
                    value: f,
                    label: t(`modes.${f}`),
                  }))}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Competition Mode
                </label>
                <CustomSelect
                  value={tForm.mode}
                  onChange={(val) => setTForm((p) => ({ ...p, mode: val }))}
                  options={
                    tForm.format === 'kotc'
                      ? [{ value: 'kotc_session', label: t('tournamentModes.kotc_session') }]
                      : tForm.format === '2v2_individual'
                      ? [{ value: 'rotating_pairs', label: t('tournamentModes.rotating_pairs') }]
                      : [
                          { value: 'round_robin', label: t('tournamentModes.round_robin') },
                          { value: 'single_elim', label: t('tournamentModes.single_elim') },
                        ]
                  }
                />
              </div>
            </div>

            {/* Scoring System 1-2 <-> 2-3 + Target Score */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800">
              <PointSystemSwitch
                value={tForm.pointSystem}
                onChange={(val) => setTForm((p) => ({ ...p, pointSystem: val }))}
              />
              <div className="flex items-center gap-3">
                <label className="text-xs font-bold">
                  {t('common.targetScore')}:
                  <input
                    type="number"
                    value={tForm.targetScore}
                    onChange={(e) => setTForm((p) => ({ ...p, targetScore: e.target.value }))}
                    className="w-16 ml-2 min-h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141821]"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={tForm.winByTwo}
                    onChange={(e) => setTForm((p) => ({ ...p, winByTwo: e.target.checked }))}
                    className="accent-amber-500"
                  />
                  {t('common.winByTwo')}
                </label>
              </div>
            </div>

            {/* Timed / Untimed Config */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                <input
                  type="checkbox"
                  checked={tForm.isTimed}
                  onChange={(e) => setTForm((p) => ({ ...p, isTimed: e.target.checked }))}
                  className="accent-amber-500 w-4 h-4"
                />
                {t('common.timed')}
              </label>

              {tForm.isTimed && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">Periods</label>
                    <CustomSelect
                      value={tForm.periods}
                      onChange={(val) => setTForm((p) => ({ ...p, periods: Number(val) }))}
                      size="xs"
                      options={[
                        { value: 1, label: '1' },
                        { value: 2, label: '2' },
                        { value: 4, label: '4' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">Min / Period</label>
                    <input
                      type="number"
                      min={1}
                      value={tForm.periodDurationMin}
                      onChange={(e) =>
                        setTForm((p) => ({ ...p, periodDurationMin: e.target.value }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">Shot Clock</label>
                    <CustomSelect
                      value={tForm.shotClockSec}
                      onChange={(val) => setTForm((p) => ({ ...p, shotClockSec: val }))}
                      size="xs"
                      options={[
                        { value: '', label: t('admin.shotClockOff') },
                        { value: '12', label: '12s' },
                        { value: '14', label: '14s' },
                        { value: '24', label: '24s' },
                      ]}
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                      <input
                        type="checkbox"
                        checked={tForm.useTargetWithTimer}
                        onChange={(e) =>
                          setTForm((p) => ({ ...p, useTargetWithTimer: e.target.checked }))
                        }
                        className="accent-amber-500"
                      />
                      Target + Clock
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* KOTC Variant Config */}
            {tForm.format === 'kotc' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-orange-500/10 border border-orange-500/30">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-orange-500 mb-1">
                    KOTC Variant
                  </label>
                  <CustomSelect
                    value={tForm.kotcVariant}
                    onChange={(v) =>
                      setTForm((p) => ({
                        ...p,
                        kotcVariant: v,
                        kotcOnScoreAction:
                          v === '1v1_queue' ? 'stay_on_offense' : 'rotate_next',
                      }))
                    }
                    accent="orange"
                    size="sm"
                    options={[
                      { value: '1v2_cutthroat', label: t('internal.kotcVariantCutthroat') },
                      { value: '1v1_queue', label: t('internal.kotcVariantQueue') },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-orange-500 mb-1">
                    On Score Action
                  </label>
                  <CustomSelect
                    value={tForm.kotcOnScoreAction}
                    onChange={(val) =>
                      setTForm((p) => ({ ...p, kotcOnScoreAction: val }))
                    }
                    accent="orange"
                    size="sm"
                    options={[
                      { value: 'rotate_next', label: t('admin.kotcRotateNext') },
                      { value: 'stay_on_offense', label: t('admin.kotcStayOnOffense') },
                    ]}
                  />
                </div>
              </div>
            )}

            {/* Roster / Team Entry Selector */}
            {['kotc', '2v2_individual', '1v1'].includes(tForm.format) ? (
              <div className="space-y-2">
                <label className="block text-xs font-bold">
                  Select Players{' '}
                  {tForm.format === '2v2_individual'
                    ? '(Pick exactly 4 players for 3 rotating games)'
                    : `(${tForm.selectedPlayerIds.length} selected)`}
                </label>
                <div className="flex flex-wrap gap-2">
                  {players.map((p) => {
                    const checked = tForm.selectedPlayerIds.includes(p._id);
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() =>
                          setTForm((prev) => ({
                            ...prev,
                            selectedPlayerIds: checked
                              ? prev.selectedPlayerIds.filter((id) => id !== p._id)
                              : [...prev.selectedPlayerIds, p._id],
                          }))
                        }
                        className={`min-h-9 px-3 rounded-xl text-xs font-bold border ${
                          checked
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        #{p.jerseyNumber ?? '—'} {p.nickname || p.fullName}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* 2v2 / 3v3 Team Entry Builder */
              <div className="space-y-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="text-xs font-bold">
                  Build {tForm.format} Teams ({tForm.entries.length} added)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p) => {
                    const picked = entryPlayers.includes(p._id);
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() =>
                          setEntryPlayers((prev) =>
                            picked ? prev.filter((x) => x !== p._id) : [...prev, p._id]
                          )
                        }
                        className={`min-h-8 px-2.5 rounded-lg text-xs font-semibold border ${
                          picked
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {p.nickname || p.fullName}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={entryName}
                    onChange={(e) => setEntryName(e.target.value)}
                    placeholder="Optional team name..."
                    className="flex-1 min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddEntry}
                    className="min-h-10 px-4 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-bold"
                  >
                    + Add Team
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {tForm.entries.map((en, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      {en.name}
                      <button
                        type="button"
                        onClick={() =>
                          setTForm((prev) => ({
                            ...prev,
                            entries: prev.entries.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="text-rose-400 hover:text-rose-500 leading-none"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-12 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-sm"
            >
              {t('internal.createTournament')} & {t('internal.autoGenerate')}
            </button>
          </form>

          {/* Existing Tournaments Quick List */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-5 space-y-3">
            <h3 className="font-display text-base font-bold uppercase">
              Existing Tournaments ({tournaments.length})
            </h3>
            <div className="space-y-2">
              {tournaments.map((tr) => (
                <div
                  key={tr._id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div
                    onClick={() => navigate(`/internal/${tr._id}`)}
                    className="cursor-pointer min-w-0"
                  >
                    <p className="text-xs font-bold truncate">{tr.name}</p>
                    <p className="text-[10px] text-slate-500">
                      {tr.format.toUpperCase()} • {tr.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(t('admin.confirmDeleteTournament', { name: tr.name }))) {
                        return;
                      }
                      await apiFetch(`/tournaments/${tr._id}`, { method: 'DELETE' });
                      loadAll();
                    }}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FRIENDLY MATCHES LOGGER */}
      {activeTab === 'friendlies' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateFriendly}
            className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-5 space-y-4"
          >
            <h2 className="font-display text-xl font-bold uppercase">
              {t('friendlies.addFriendly')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Format
                </label>
                <CustomSelect
                  value={fForm.format}
                  onChange={(fmt) =>
                    setFForm((p) => ({
                      ...p,
                      format: fmt,
                      pointSystem: fmt === '5v5' ? '2_3' : '1_2',
                      isTimed: fmt === '5v5',
                    }))
                  }
                  accent="orange"
                  options={[
                    { value: '5v5', label: '5v5' },
                    { value: '4v4', label: '4v4' },
                    { value: '3v3', label: '3v3' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Opponent Team Name *
                </label>
                <input
                  type="text"
                  required
                  value={fForm.opponentName}
                  onChange={(e) => setFForm((p) => ({ ...p, opponentName: e.target.value }))}
                  placeholder="e.g. Saigon Ballers"
                  className="w-full min-h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  {t('friendlies.location')}
                </label>
                <input
                  type="text"
                  value={fForm.location}
                  onChange={(e) => setFForm((p) => ({ ...p, location: e.target.value }))}
                  placeholder="Court name..."
                  className="w-full min-h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Initial Status
                </label>
                <CustomSelect
                  value={fForm.status}
                  onChange={(val) => setFForm((p) => ({ ...p, status: val }))}
                  accent="orange"
                  options={[
                    { value: 'live', label: t('admin.friendlyStatusLive') },
                    { value: 'completed', label: t('admin.friendlyStatusCompleted') },
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0D12]">
              <PointSystemSwitch
                value={fForm.pointSystem}
                onChange={(val) => setFForm((p) => ({ ...p, pointSystem: val }))}
              />
              <div className="flex items-center gap-2 text-xs font-bold">
                <span>{t('brand.name')}:</span>
                <input
                  type="number"
                  min={0}
                  value={fForm.ourScore}
                  onChange={(e) => setFForm((p) => ({ ...p, ourScore: e.target.value }))}
                  className="w-16 min-h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141821]"
                />
                <span>vs</span>
                <input
                  type="number"
                  min={0}
                  value={fForm.oppScore}
                  onChange={(e) => setFForm((p) => ({ ...p, oppScore: e.target.value }))}
                  className="w-16 min-h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141821]"
                />
              </div>
            </div>

            {/* Timed / Untimed Config for Friendly Match */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                <input
                  type="checkbox"
                  checked={fForm.isTimed}
                  onChange={(e) => setFForm((p) => ({ ...p, isTimed: e.target.checked }))}
                  className="accent-orange-500 w-4 h-4"
                />
                {t('common.timed')}
              </label>

              {fForm.isTimed && (
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">Periods</label>
                    <CustomSelect
                      value={fForm.periods}
                      onChange={(val) => setFForm((p) => ({ ...p, periods: Number(val) }))}
                      size="xs"
                      accent="orange"
                      options={[
                        { value: 1, label: '1' },
                        { value: 2, label: '2' },
                        { value: 4, label: '4' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">Min / Period</label>
                    <input
                      type="number"
                      min={1}
                      value={fForm.periodDurationMin}
                      onChange={(e) =>
                        setFForm((p) => ({ ...p, periodDurationMin: e.target.value }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">Shot Clock</label>
                    <CustomSelect
                      value={fForm.shotClockSec}
                      onChange={(val) => setFForm((p) => ({ ...p, shotClockSec: val }))}
                      size="xs"
                      accent="orange"
                      options={[
                        { value: '', label: t('admin.shotClockOff') },
                        { value: '12', label: '12s' },
                        { value: '14', label: '14s' },
                        { value: '24', label: '24s' },
                      ]}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold">
                {t('friendlies.ourSquad')} ({fForm.playerIds.length})
              </label>
              <div className="flex flex-wrap gap-2">
                {players.map((p) => {
                  const picked = fForm.playerIds.includes(p._id);
                  return (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() =>
                        setFForm((prev) => ({
                          ...prev,
                          playerIds: picked
                            ? prev.playerIds.filter((x) => x !== p._id)
                            : [...prev.playerIds, p._id],
                        }))
                      }
                      className={`min-h-9 px-3 rounded-xl text-xs font-bold border ${
                        picked
                          ? 'bg-orange-500 text-white border-orange-400'
                          : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      #{p.jerseyNumber ?? '—'} {p.nickname || p.fullName}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 font-extrabold text-sm"
            >
              {t('common.create')} & Open Box Score / Live Controller →
            </button>
          </form>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-5 space-y-3">
            <h3 className="font-display text-base font-bold uppercase">
              Logged Friendlies ({friendlies.length})
            </h3>
            <div className="space-y-2">
              {friendlies.map((fm) => (
                <div
                  key={fm._id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div
                    onClick={() => navigate(`/matches/friendly/${fm._id}`)}
                    className="cursor-pointer min-w-0"
                  >
                    <p className="text-xs font-bold truncate">
                      {t('brand.name')} vs {fm.opponent?.name} ({fm.ourTeam?.score}–
                      {fm.opponent?.score})
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {fm.format} • {new Date(fm.playedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (
                        !window.confirm(
                          t('admin.confirmDeleteFriendly', { name: fm.opponent?.name || '' })
                        )
                      ) {
                        return;
                      }
                      await apiFetch(`/friendlies/${fm._id}`, { method: 'DELETE' });
                      loadAll();
                    }}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
