import React, { useEffect, useMemo, useState } from 'react';
import { Layers, RotateCw } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { MyTeamCard2K } from '../components/MyTeamCard2K.jsx';

const FILTER_TABS = ['all', 'official', 'unofficial', 'retired'];

export function PlayerCardsPage() {
  const { t } = useLanguage();
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tierFilter, setTierFilter] = useState('all');
  const [flippedMap, setFlippedMap] = useState({});

  useEffect(() => {
    apiFetch('/players')
      .then((res) => setPlayers(res.players || []))
      .catch(() => setPlayers([]))
      .finally(() => setLoading(false));
  }, []);

  const visiblePlayers = useMemo(() => {
    const ordered = [
      ...players.filter((p) => p.memberTier === 'core'),
      ...players.filter((p) => p.memberTier === 'official'),
      ...players.filter((p) => p.memberTier === 'unofficial'),
      ...players.filter((p) => p.memberTier === 'retired'),
    ];
    if (tierFilter === 'all') return ordered;
    if (tierFilter === 'official') {
      return ordered.filter((p) => p.memberTier === 'core' || p.memberTier === 'official');
    }
    return ordered.filter((p) => p.memberTier === tierFilter);
  }, [players, tierFilter]);

  const anyFlipped = visiblePlayers.some((p) => flippedMap[p._id]);

  const handleToggleOne = (id) => {
    setFlippedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleFlipAllToggle = () => {
    const target = !anyFlipped;
    const next = {};
    for (const p of visiblePlayers) {
      next[p._id] = target;
    }
    setFlippedMap(next);
  };

  return (
    <div className="space-y-6">
      {/* Header + Flip All Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <Layers className="w-6 h-6 text-amber-500" />
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
              {t('cards.title')}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t('cards.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={handleFlipAllToggle}
          className="min-h-11 px-4 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors shrink-0"
        >
          <RotateCw className="w-4 h-4" />
          {anyFlipped ? t('cards.resetAll') : t('cards.flipAll')}
        </button>
      </div>

      {/* Tier Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {FILTER_TABS.map((tier) => (
          <button
            key={tier}
            type="button"
            onClick={() => setTierFilter(tier)}
            className={`min-h-10 px-4 rounded-xl text-xs font-extrabold border shrink-0 transition-all ${
              tierFilter === tier
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 border-amber-400 shadow-sm'
                : 'bg-white dark:bg-[#141821] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-500/40'
            }`}
          >
            {tier === 'all' ? t('common.all') : t(`tiers.${tier}`)}
          </button>
        ))}
      </div>

      {/* Collectible 3D Card Gallery */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>
      ) : visiblePlayers.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">{t('common.noData')}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
          {visiblePlayers.map((player) => (
            <MyTeamCard2K
              key={player._id}
              player={player}
              flipped={Boolean(flippedMap[player._id])}
              onToggleFlip={() => handleToggleOne(player._id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
