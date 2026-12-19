import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';

export function FormulaTooltip({ formulaKey }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  if (!formulaKey) return null;

  const text = t(`formulas.${formulaKey}`);
  if (!text || text === `formulas.${formulaKey}`) return null;

  return (
    <span
      className="relative inline-flex items-center ml-1 align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="text-slate-400 hover:text-amber-500 dark:text-slate-500 dark:hover:text-amber-400 focus:outline-none"
        aria-label="Formula info"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 sm:w-72 p-2.5 rounded-xl border border-slate-200 dark:border-amber-500/30 bg-white dark:bg-[#0B0D12] text-[11px] font-normal normal-case tracking-normal text-left text-slate-700 dark:text-slate-200 shadow-xl leading-relaxed"
        >
          {text}
        </div>
      )}
    </span>
  );
}
