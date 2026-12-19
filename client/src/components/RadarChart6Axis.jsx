import React from 'react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';

export function RadarChart6Axis({
  axesA = [],
  axesB = null,
  nameA = 'Player A',
  nameB = 'Player B',
  isEvaluatedA = false,
  isEvaluatedB = false,
}) {
  const { t } = useLanguage();
  const isCompare = Array.isArray(axesB);

  if (!isCompare && !isEvaluatedA) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B0D12]/60 p-6 flex flex-col items-center justify-center text-center min-h-[250px]">
        <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 mb-2">
          {t('common.tbe')} — {t('common.tbeLong')}
        </span>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
          {t('profile.radarTbePlaceholder')}
        </p>
      </div>
    );
  }

  if (isCompare && !isEvaluatedA && !isEvaluatedB) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B0D12]/60 p-6 flex flex-col items-center justify-center text-center min-h-[260px]">
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 mb-2">
          {t('common.tbe')} vs {t('common.tbe')}
        </span>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
          {t('profile.radarTbePlaceholder')}
        </p>
      </div>
    );
  }

  const baseKeys = ['Inside', 'Outside', 'Playmaking', 'Defense', 'Rebounding', 'Athleticism'];
  const data = baseKeys.map((axisKey) => {
    const foundA = axesA?.find((x) => x.axis === axisKey);
    const foundB = axesB?.find((x) => x.axis === axisKey);
    return {
      subject: t(`radarAxes.${axisKey}`),
      valA: isEvaluatedA ? foundA?.value ?? 0 : 0,
      valB: isCompare && isEvaluatedB ? foundB?.value ?? 0 : 0,
    };
  });

  return (
    <div className="w-full h-64 sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
          <PolarGrid stroke="rgba(148, 163, 184, 0.25)" />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 600 }}
          />
          <PolarRadiusAxis
            angle={30}
            domain={[0, 100]}
            tick={{ fill: '#64748B', fontSize: 10 }}
            axisLine={false}
          />
          {isEvaluatedA && (
            <Radar
              name={nameA}
              dataKey="valA"
              stroke="#F59E0B"
              strokeWidth={2.2}
              fill="#F59E0B"
              fillOpacity={0.28}
            />
          )}
          {isCompare && isEvaluatedB && (
            <Radar
              name={nameB}
              dataKey="valB"
              stroke="#06B6D4"
              strokeWidth={2.2}
              fill="#06B6D4"
              fillOpacity={0.25}
            />
          )}
          <Tooltip
            contentStyle={{
              backgroundColor: '#0B0D12',
              borderColor: '#334155',
              borderRadius: '0.75rem',
              fontSize: '12px',
              color: '#F8FAFC',
            }}
          />
          {isCompare && <Legend wrapperStyle={{ fontSize: '12px' }} />}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
