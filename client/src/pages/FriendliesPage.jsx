import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Play, Plus, Swords } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function FriendliesPage() {
  const { t } = useLanguage();
  const { isAdmin, openLogin } = useAuth();
  const navigate = useNavigate();

  const [formatFilter, setFormatFilter] = useState('all'); // 'all' | '5v5' | '4v4' | '3v3'
  const [opponentFilter, setOpponentFilter] = useState('all');
  const [matches, setMatches] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (formatFilter !== 'all') qs.set('format', formatFilter);
    if (opponentFilter !== 'all') qs.set('opponent', opponentFilter);

    apiFetch(`/friendlies?${qs.toString()}`)
      .then((res) => {
        setMatches(res.matches || []);
        setSummary(res.summary || null);
      })
      .catch(() => {
        setMatches([]);
      })
      .finally(() => setLoading(false));
  }, [formatFilter, opponentFilter]);

  const handleCreateFriendly = () => {
    if (isAdmin) {
      navigate('/admin?tab=friendlies&newFriendly=1');
    } else {
      openLogin();
    }
  };

  const ov = summary?.overall || { w: 0, l: 0, d: 0, winPct: 0, avgPf: 0, avgPa: 0 };
  const s5 = summary?.by5v5 || { w: 0, l: 0, d: 0, winPct: 0 };
  const s4 = summary?.by4v4 || { w: 0, l: 0, d: 0, winPct: 0 };
  const s3 = summary?.by3v3 || { w: 0, l: 0, d: 0, winPct: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Swords className="w-6 h-6 text-orange-500" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
            {t('friendlies.title')}
          </h1>
        </div>

        <button
          type="button"
          onClick={handleCreateFriendly}
          className="min-h-11 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-all"
        >
          <Plus className="w-4 h-4" />
          {t('friendlies.addFriendly')}
        </button>
      </div>

      {/* Team Record Summary Cards — balanced across Mobile (2+2+1), Tablet 768px (2+3), Desktop (5) */}
      <div className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-5 gap-3">
        <div className="sm:col-span-3 lg:col-span-1 sm:order-1 lg:order-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
          <span className="text-[11px] font-extrabold uppercase text-orange-500">
            {t('friendlies.overallRecord')}
          </span>
          <div className="font-display text-2xl sm:text-3xl font-bold mt-1">
            {ov.w}W – {ov.l}L{ov.d > 0 ? ` – ${ov.d}D` : ''}
          </div>
          <span className="text-xs text-slate-500">{ov.winPct}% Win</span>
        </div>

        <div className="sm:col-span-2 lg:col-span-1 sm:order-3 lg:order-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
          <span className="text-[11px] font-extrabold uppercase text-amber-500">
            {t('friendlies.record5v5')}
          </span>
          <div className="font-display text-2xl sm:text-3xl font-bold mt-1">
            {s5.w}W – {s5.l}L{s5.d > 0 ? ` – ${s5.d}D` : ''}
          </div>
          <span className="text-xs text-slate-500">{s5.winPct}% Win</span>
        </div>

        <div className="sm:col-span-2 lg:col-span-1 sm:order-4 lg:order-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
          <span className="text-[11px] font-extrabold uppercase text-purple-400">
            {t('friendlies.record4v4')}
          </span>
          <div className="font-display text-2xl sm:text-3xl font-bold mt-1">
            {s4.w}W – {s4.l}L{s4.d > 0 ? ` – ${s4.d}D` : ''}
          </div>
          <span className="text-xs text-slate-500">{s4.winPct}% Win</span>
        </div>

        <div className="sm:col-span-2 lg:col-span-1 sm:order-5 lg:order-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
          <span className="text-[11px] font-extrabold uppercase text-cyan-500">
            {t('friendlies.record3v3')}
          </span>
          <div className="font-display text-2xl sm:text-3xl font-bold mt-1">
            {s3.w}W – {s3.l}L{s3.d > 0 ? ` – ${s3.d}D` : ''}
          </div>
          <span className="text-xs text-slate-500">{s3.winPct}% Win</span>
        </div>

        <div className="col-span-2 sm:col-span-3 lg:col-span-1 sm:order-2 lg:order-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4">
          <span className="text-[11px] font-extrabold uppercase text-emerald-500">
            {t('friendlies.avgScore')}
          </span>
          <div className="font-display text-2xl sm:text-3xl font-bold mt-1">
            {ov.avgPf} / {ov.avgPa}
          </div>
          <span className="text-xs text-slate-500">PF / PA</span>
        </div>
      </div>

      {/* Opponent Head-to-Head History */}
      {summary?.opponentHistory?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-3">
          <h2 className="font-display text-base font-bold uppercase tracking-wide">
            {t('friendlies.opponentsTitle')}
          </h2>
          <div className="flex items-center gap-2.5 overflow-x-auto thin-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setOpponentFilter('all')}
              className={`min-h-11 px-3.5 rounded-xl border text-xs font-bold shrink-0 ${
                opponentFilter === 'all'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {t('friendlies.filterOpponent')}
            </button>
            {summary.opponentHistory.map((opp) => (
              <button
                key={opp.normalizedName}
                type="button"
                onClick={() =>
                  setOpponentFilter((prev) =>
                    prev === opp.normalizedName ? 'all' : opp.normalizedName
                  )
                }
                className={`min-h-11 px-3.5 rounded-xl border text-left shrink-0 transition-colors ${
                  opponentFilter === opp.normalizedName
                    ? 'border-orange-500 bg-orange-500/15'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12]'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: opp.colorHex || '#EF4444' }}
                  />
                  {opp.name}
                </div>
                <div className="text-[10px] text-slate-500">
                  {opp.w}W – {opp.l}L{opp.d > 0 ? ` – ${opp.d}D` : ''} (PF {opp.pf} / PA {opp.pa})
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Format Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {['all', '5v5', '4v4', '3v3'].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFormatFilter(f)}
            className={`min-h-10 px-4 rounded-xl text-xs font-extrabold transition-colors ${
              formatFilter === f
                ? 'bg-orange-500 text-white'
                : 'bg-white dark:bg-[#141821] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {f === 'all' ? t('common.all') : f}
          </button>
        ))}
      </div>

      {/* Friendly Matches List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>
      ) : matches.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-800 p-10 text-center">
          <p className="text-sm text-slate-500 mb-4">{t('common.noData')}</p>
          <button
            type="button"
            onClick={handleCreateFriendly}
            className="min-h-11 px-5 rounded-xl bg-orange-500 text-white font-bold text-sm inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {t('friendlies.addFriendly')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((fm) => (
            <Link
              key={fm._id}
              to={`/matches/friendly/${fm._id}`}
              className="block rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] hover:border-orange-500/60 p-4 sm:p-5 transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded font-extrabold bg-orange-500/15 text-orange-500">
                      {fm.format}
                    </span>
                    <span className="text-slate-500">
                      {new Date(fm.playedAt).toLocaleDateString()}
                    </span>
                    {fm.location && (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <MapPin className="w-3 h-3" />
                        {fm.location}
                      </span>
                    )}
                    {fm.ourTeam?.guestPlayers?.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-500">
                        +{fm.ourTeam.guestPlayers.length} {t('common.guest')}
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-base sm:text-lg">
                    {t('brand.name')}{' '}
                    <span className="text-slate-400 font-normal mx-1">vs</span>{' '}
                    <span style={{ color: fm.opponent?.colorHex || undefined }}>
                      {fm.opponent?.name}
                    </span>
                  </h3>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <div className="font-display text-2xl sm:text-3xl font-bold">
                    {fm.ourTeam?.score ?? 0} – {fm.opponent?.score ?? 0}
                  </div>
                  {fm.result && (
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold ${
                        fm.result === 'W'
                          ? 'bg-emerald-500/20 text-emerald-500'
                          : fm.result === 'L'
                          ? 'bg-rose-500/20 text-rose-500'
                          : 'bg-slate-500/20 text-slate-400'
                      }`}
                    >
                      {fm.result}
                    </span>
                  )}
                  <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-amber-500">
                    <Play className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
