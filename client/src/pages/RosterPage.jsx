import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArrowUpDown,
  GitCompare,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { PlayerCard2K } from '../components/PlayerCard2K.jsx';
import { CustomSelect } from '../components/CustomSelect.jsx';

const POSITIONS = ['all', 'PG', 'SG', 'SF', 'PF', 'C'];
// Merged display sections: Official (includes Core pinned first + Official), Unofficial, Retired
const DISPLAY_SECTIONS = ['official', 'unofficial', 'retired'];

export function RosterPage() {
  const { t } = useLanguage();
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all'); // 'all' | 'official' | 'core' | 'unofficial' | 'retired'
  const [posFilter, setPosFilter] = useState('all');
  const [sortBy, setSortBy] = useState('tier'); // 'tier' | 'ovr' | 'jersey' | 'name'

  useEffect(() => {
    apiFetch('/players')
      .then((res) => setPlayers(res.players || []))
      .catch(() => setPlayers([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => {
        if (tierFilter === 'official') {
          if (p.memberTier !== 'core' && p.memberTier !== 'official') return false;
        } else if (tierFilter !== 'all' && p.memberTier !== tierFilter) {
          return false;
        }
        if (
          posFilter !== 'all' &&
          p.primaryPosition !== posFilter &&
          p.secondaryPosition !== posFilter
        ) {
          return false;
        }
        if (q) {
          const hay = `${p.fullName} ${p.nickname || ''} ${p.jerseyNumber ?? ''} ${p.archetype || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'ovr') {
          const ovrA = a.isEvaluated && typeof a.ovr === 'number' ? a.ovr : -1;
          const ovrB = b.isEvaluated && typeof b.ovr === 'number' ? b.ovr : -1;
          if (ovrB !== ovrA) return ovrB - ovrA;
        } else if (sortBy === 'jersey') {
          return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999);
        } else if (sortBy === 'name') {
          return a.fullName.localeCompare(b.fullName, 'vi');
        }
        return 0;
      });
  }, [players, search, tierFilter, posFilter, sortBy]);

  const groupedSections = useMemo(() => {
    return {
      // Core players pinned first inside Official section, followed by non-core Official players
      official: [
        ...filtered.filter((p) => p.memberTier === 'core'),
        ...filtered.filter((p) => p.memberTier === 'official'),
      ],
      unofficial: filtered.filter((p) => p.memberTier === 'unofficial'),
      retired: filtered.filter((p) => p.memberTier === 'retired'),
    };
  }, [filtered]);

  return (
    <div className="space-y-6">
      {/* Header + Prominent Compare Players CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
            {t('roster.title')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('roster.playerCount', { count: players.length })}
          </p>
        </div>

        <Link
          to="/compare"
          className="min-h-11 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 transition-all"
        >
          <GitCompare className="w-4 h-4" />
          {t('roster.compareCta')}
        </Link>
      </div>

      {/* Sleek Redesigned Filter & Sort Toolbar */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#141821] p-3.5 sm:p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {/* Search Input */}
          <div className="relative sm:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('common.search')}
              className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B0D12] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all"
            />
          </div>

          {/* Custom Sleek Tier Dropdown */}
          <div className="sm:col-span-4">
            <CustomSelect
              value={tierFilter}
              onChange={setTierFilter}
              icon={SlidersHorizontal}
              prefixLabel={t('roster.filterTier')}
              options={[
                { value: 'all', label: t('common.all') },
                { value: 'official', label: t('tiers.official') },
                { value: 'unofficial', label: t('tiers.unofficial') },
                { value: 'retired', label: t('tiers.retired') },
              ]}
            />
          </div>

          {/* Custom Sleek Sort Dropdown */}
          <div className="sm:col-span-3">
            <CustomSelect
              value={sortBy}
              onChange={setSortBy}
              icon={ArrowUpDown}
              prefixLabel={t('roster.sortBy')}
              options={[
                { value: 'tier', label: t('roster.sortTier') },
                { value: 'ovr', label: t('roster.sortOvr') },
                { value: 'jersey', label: t('roster.sortJersey') },
                { value: 'name', label: t('roster.sortName') },
              ]}
            />
          </div>
        </div>

        {/* Position Segmented Pill Track */}
        <div className="flex items-center gap-1.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1.5 shrink-0">
            {t('roster.filterPos')}
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-[#0B0D12] border border-slate-200/70 dark:border-slate-800/80">
            {POSITIONS.map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosFilter(pos)}
                className={`min-h-8 px-2.5 sm:px-3.5 rounded-lg text-xs font-bold shrink-0 transition-all ${
                  posFilter === pos
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {pos === 'all' ? t('common.all') : pos}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Roster Grid (Base: 2 cols -> md: 3 cols -> lg: 4 cols) */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('common.noData')}
        </div>
      ) : sortBy !== 'tier' || tierFilter !== 'all' ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filtered.map((p) => (
            <PlayerCard2K key={p._id} player={p} showCompareShortcut />
          ))}
        </div>
      ) : (
        <div className="space-y-7">
          {DISPLAY_SECTIONS.map((secKey) => {
            const list = groupedSections[secKey] || [];
            if (list.length === 0) return null;
            const isRetired = secKey === 'retired';

            return (
              <section key={secKey} className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                  <h2 className="font-display text-lg font-bold uppercase tracking-wider flex items-center gap-2">
                    {isRetired && <Archive className="w-4 h-4 text-slate-400" />}
                    <span className={isRetired ? 'text-slate-500 dark:text-slate-400' : ''}>
                      {t(`tiers.${secKey}`)}
                    </span>
                    <span className="text-xs font-sans font-semibold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {list.length}
                    </span>
                  </h2>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {list.map((p) => (
                    <PlayerCard2K key={p._id} player={p} showCompareShortcut />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
