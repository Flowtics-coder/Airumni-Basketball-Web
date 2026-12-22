import React, { useState } from 'react';
import { ChevronDown, ChevronUp, UserPlus, Wand2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { CustomSelect } from './CustomSelect.jsx';

function numOrNull(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

export function ProgressiveBoxScoreEditor({
  participants = [], // [{ playerId, guestTempId, label, side }]
  boxScore = [],
  onChangeBoxScore,
  pointSystem = '1_2',
  isTimed = false,
  format = '5v5',
  sideAScore = 0,
  sideBScore = 0,
  isFriendly = false,
  guestPlayers = [],
  onAddGuest = null,
}) {
  const { t } = useLanguage();
  const [showTrad, setShowTrad] = useState(false);
  const [showShooting, setShowShooting] = useState(false);
  const [showHustle, setShowHustle] = useState(false);

  const [guestName, setGuestName] = useState('');
  const [guestJersey, setGuestJersey] = useState('');
  const [guestPos, setGuestPos] = useState('SF');

  const insideW = pointSystem === '2_3' ? 2 : 1;
  const outsideW = pointSystem === '2_3' ? 3 : 2;
  const hideAst = format === '1v1';

  const findRow = (p) =>
    boxScore.find((r) =>
      p.playerId
        ? String(r.playerId?._id || r.playerId) === String(p.playerId)
        : r.guestTempId && r.guestTempId === p.guestTempId
    ) || null;

  const upsertRow = (participant, field, rawVal) => {
    const existing = findRow(participant);
    const base = existing
      ? {
          ...existing,
          playerId: participant.playerId || null,
          guestTempId: participant.guestTempId || null,
          side: participant.side,
        }
      : {
          playerId: participant.playerId || null,
          guestTempId: participant.guestTempId || null,
          side: participant.side,
          pts: 0,
          reb: 0,
          ast: 0,
          stl: 0,
          blk: 0,
          tov: 0,
          pf: 0,
        };

    if (field === 'minutesMin') {
      const m = numOrNull(rawVal);
      base.minutesSec = m !== null ? Math.round(m * 60) : null;
    } else {
      base[field] = numOrNull(rawVal);
    }

    // If Admin manually edits PTS, disable autoCalcPts so backend respects manual override
    if (field === 'pts') {
      base.autoCalcPts = false;
    }

    // Auto-calculate PTS & keep attempts >= makes when Shooting Splits are edited
    if (['insideFgm', 'outsideFgm', 'ftm'].includes(field)) {
      const inM = Number(base.insideFgm || 0);
      const outM = Number(base.outsideFgm || 0);
      const ftM = Number(base.ftm || 0);
      if (field === 'insideFgm' && base.insideFgm !== null && (base.insideFga === null || base.insideFga === undefined || base.insideFga < inM)) {
        base.insideFga = inM;
      }
      if (field === 'outsideFgm' && base.outsideFgm !== null && (base.outsideFga === null || base.outsideFga === undefined || base.outsideFga < outM)) {
        base.outsideFga = outM;
      }
      if (field === 'ftm' && base.ftm !== null && (base.fta === null || base.fta === undefined || base.fta < ftM)) {
        base.fta = ftM;
      }
      base.pts = inM * insideW + outM * outsideW + ftM;
      base.autoCalcPts = true;
    }

    // Auto-calculate REB when OREB or DREB is edited
    if (['oreb', 'dreb'].includes(field)) {
      if (base.oreb !== null || base.dreb !== null) {
        base.reb = Number(base.oreb || 0) + Number(base.dreb || 0);
      }
    }

    const others = boxScore.filter((r) =>
      participant.playerId
        ? String(r.playerId?._id || r.playerId) !== String(participant.playerId)
        : r.guestTempId !== participant.guestTempId
    );
    onChangeBoxScore([...others, base]);
  };

  const handleAutoPlusMinusAll = () => {
    const updated = participants.map((p) => {
      const cur = findRow(p) || {
        playerId: p.playerId || null,
        guestTempId: p.guestTempId || null,
        side: p.side,
        pts: 0,
        reb: 0,
        ast: 0,
        stl: 0,
        blk: 0,
        tov: 0,
        pf: 0,
      };
      const diff =
        p.side === 'B'
          ? Number(sideBScore || 0) - Number(sideAScore || 0)
          : Number(sideAScore || 0) - Number(sideBScore || 0);
      return {
        ...cur,
        playerId: p.playerId || null,
        guestTempId: p.guestTempId || null,
        side: p.side,
        plusMinus: diff,
      };
    });
    onChangeBoxScore(updated);
  };

  const handleCreateGuest = () => {
    if (!guestName.trim() || !onAddGuest) return;
    onAddGuest({
      tempId: `g_${Date.now()}`,
      name: guestName.trim(),
      jerseyNumber: guestJersey !== '' ? Number(guestJersey) : null,
      position: guestPos,
    });
    setGuestName('');
    setGuestJersey('');
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base sm:text-lg font-bold uppercase tracking-wide">
          {t('live.boxScoreTitle')}
        </h3>
        {showTrad && (
          <button
            type="button"
            onClick={handleAutoPlusMinusAll}
            className="min-h-9 px-3 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {t('live.fillFullGamePm')}
          </button>
        )}
      </div>

      {/* Add Guest Player Inline (Friendly Matches only) */}
      {isFriendly && onAddGuest && (
        <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B0D12]/60 space-y-2">
          <div className="text-xs font-bold text-orange-500 flex items-center gap-1.5">
            <UserPlus className="w-3.5 h-3.5" />
            {t('friendlies.guestsLabel')} ({guestPlayers.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Guest Name..."
              className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] text-xs"
            />
            <input
              type="number"
              value={guestJersey}
              onChange={(e) => setGuestJersey(e.target.value)}
              placeholder="Jersey #"
              className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] text-xs"
            />
            <CustomSelect
              value={guestPos}
              onChange={(val) => setGuestPos(val)}
              size="sm"
              accent="orange"
              options={['PG', 'SG', 'SF', 'PF', 'C'].map((pos) => ({
                value: pos,
                label: pos,
              }))}
            />
            <button
              type="button"
              onClick={handleCreateGuest}
              className="min-h-10 px-3 rounded-xl bg-orange-500 text-white text-xs font-bold"
            >
              + {t('common.guest')}
            </button>
          </div>
        </div>
      )}

      {/* Layer 2 Toggle: Traditional */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => setShowTrad((p) => !p)}
          className="w-full min-h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] flex items-center justify-between text-xs font-extrabold uppercase tracking-wider"
        >
          <span>{t('live.tierTraditional')}</span>
          {showTrad ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showTrad && (
          <div className="overflow-x-auto thin-scrollbar rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="sticky left-0 bg-slate-100 dark:bg-[#0B0D12] px-3 py-2">Player</th>
                  {isTimed && <th className="px-2 py-2">MIN</th>}
                  <th className="px-2 py-2 text-amber-500">PTS</th>
                  <th className="px-2 py-2">OREB</th>
                  <th className="px-2 py-2">DREB</th>
                  <th className="px-2 py-2">REB</th>
                  {!hideAst && <th className="px-2 py-2">AST</th>}
                  <th className="px-2 py-2">STL</th>
                  <th className="px-2 py-2">BLK</th>
                  <th className="px-2 py-2">TOV</th>
                  <th className="px-2 py-2">PF</th>
                  <th className="px-2 py-2">+/-</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {participants.map((p) => {
                  const r = findRow(p) || {};
                  const minVal =
                    r.minutesSec !== null && r.minutesSec !== undefined
                      ? Math.round((r.minutesSec / 60) * 10) / 10
                      : '';
                  return (
                    <tr key={p.playerId || p.guestTempId}>
                      <td className="sticky left-0 bg-white dark:bg-[#141821] px-3 py-2 font-bold">
                        {p.label}
                      </td>
                      {isTimed && (
                        <td className="px-1.5 py-1.5">
                          <input
                            type="number"
                            step="0.5"
                            value={minVal}
                            onChange={(e) => upsertRow(p, 'minutesMin', e.target.value)}
                            className="w-14 min-h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12]"
                          />
                        </td>
                      )}
                      {[
                        'pts',
                        'oreb',
                        'dreb',
                        'reb',
                        ...(!hideAst ? ['ast'] : []),
                        'stl',
                        'blk',
                        'tov',
                        'pf',
                        'plusMinus',
                      ].map((f) => (
                        <td key={f} className="px-1.5 py-1.5">
                          <input
                            type="number"
                            value={r[f] ?? ''}
                            onChange={(e) => upsertRow(p, f, e.target.value)}
                            className="w-14 min-h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12]"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Layer 3 Toggle: Shooting Splits (Inside / Outside / FT) */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => setShowShooting((p) => !p)}
          className="w-full min-h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] flex items-center justify-between text-xs font-extrabold uppercase tracking-wider"
        >
          <span>
            {t('live.tierShooting')} ({insideW}pt / {outsideW}pt / 1pt FT)
          </span>
          {showShooting ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showShooting && (
          <div className="overflow-x-auto thin-scrollbar rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="sticky left-0 bg-slate-100 dark:bg-[#0B0D12] px-3 py-2">Player</th>
                  <th className="px-2 py-2">In M ({insideW}p)</th>
                  <th className="px-2 py-2">In A</th>
                  <th className="px-2 py-2">Out M ({outsideW}p)</th>
                  <th className="px-2 py-2">Out A</th>
                  <th className="px-2 py-2">FTM (1p)</th>
                  <th className="px-2 py-2">FTA</th>
                  <th className="px-2 py-2 text-amber-500">Auto PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {participants.map((p) => {
                  const r = findRow(p) || {};
                  return (
                    <tr key={p.playerId || p.guestTempId}>
                      <td className="sticky left-0 bg-white dark:bg-[#141821] px-3 py-2 font-bold">
                        {p.label}
                      </td>
                      {[
                        'insideFgm',
                        'insideFga',
                        'outsideFgm',
                        'outsideFga',
                        'ftm',
                        'fta',
                      ].map((f) => (
                        <td key={f} className="px-1.5 py-1.5">
                          <input
                            type="number"
                            min={0}
                            value={r[f] ?? ''}
                            onChange={(e) => upsertRow(p, f, e.target.value)}
                            className="w-16 min-h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12]"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 font-extrabold text-amber-500">
                        {r.pts ?? 0}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Layer 4 Toggle: Hustle & Misc Scoring */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => setShowHustle((p) => !p)}
          className="w-full min-h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D12] flex items-center justify-between text-xs font-extrabold uppercase tracking-wider"
        >
          <span>{t('live.tierHustle')}</span>
          {showHustle ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showHustle && (
          <div className="overflow-x-auto thin-scrollbar rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-100 dark:bg-[#0B0D12] text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="sticky left-0 bg-slate-100 dark:bg-[#0B0D12] px-3 py-2">Player</th>
                  <th className="px-2 py-2">DEFL</th>
                  <th className="px-2 py-2">Loose</th>
                  <th className="px-2 py-2">Charges</th>
                  <th className="px-2 py-2">Scr AST</th>
                  <th className="px-2 py-2">Cont 2P</th>
                  <th className="px-2 py-2">Cont 3P</th>
                  <th className="px-2 py-2">BoxOut</th>
                  <th className="px-2 py-2">FB PTS</th>
                  <th className="px-2 py-2">PTS/TO</th>
                  <th className="px-2 py-2">Paint</th>
                  <th className="px-2 py-2">2nd Ch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {participants.map((p) => {
                  const r = findRow(p) || {};
                  return (
                    <tr key={p.playerId || p.guestTempId}>
                      <td className="sticky left-0 bg-white dark:bg-[#141821] px-3 py-2 font-bold">
                        {p.label}
                      </td>
                      {[
                        'deflections',
                        'looseBallsRecovered',
                        'chargesDrawn',
                        'screenAssists',
                        'contestedShots2pt',
                        'contestedShots3pt',
                        'boxOuts',
                        'ptsFastBreak',
                        'ptsOffTurnovers',
                        'ptsInPaint',
                        'ptsSecondChance',
                      ].map((f) => (
                        <td key={f} className="px-1.5 py-1.5">
                          <input
                            type="number"
                            min={0}
                            value={r[f] ?? ''}
                            onChange={(e) => upsertRow(p, f, e.target.value)}
                            className="w-14 min-h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12]"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
