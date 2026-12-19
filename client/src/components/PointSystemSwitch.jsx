import React from 'react';
import { useLanguage } from '../context/LanguageContext.jsx';

export function PointSystemSwitch({ value = '1_2', onChange, disabled = false }) {
  const { t } = useLanguage();

  return (
    <div className="inline-flex rounded-xl p-1 border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0D12]">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('1_2')}
        className={`min-h-9 px-3 rounded-lg text-xs font-bold transition-all ${
          value === '1_2'
            ? 'bg-amber-500 text-slate-950 shadow-sm'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {t('common.sys12')}
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('2_3')}
        className={`min-h-9 px-3 rounded-lg text-xs font-bold transition-all ${
          value === '2_3'
            ? 'bg-orange-500 text-white shadow-sm'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {t('common.sys23')}
      </button>
    </div>
  );
}
