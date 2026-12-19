import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export function CustomSelect({
  value,
  onChange,
  options = [], // [{ value, label, tag?, disabled? }]
  icon: Icon = null,
  prefixLabel = '',
  placeholder = 'Select...',
  accent = 'amber', // 'amber' | 'cyan' | 'orange'
  size = 'md', // 'md' | 'sm' | 'xs'
  searchable = false,
  searchPlaceholder = 'Search...',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    if (open && searchable) {
      setQuery('');
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [open, searchable]);

  const selected = options.find((opt) => opt.value === value) || null;

  const palette =
    accent === 'cyan'
      ? {
          openRing: 'border-cyan-500 ring-2 ring-cyan-500/20',
          activeItemCls: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
          iconColor: 'text-cyan-500',
          focusBorder: 'focus:border-cyan-500',
        }
      : accent === 'orange'
      ? {
          openRing: 'border-orange-500 ring-2 ring-orange-500/20',
          activeItemCls: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
          iconColor: 'text-orange-500',
          focusBorder: 'focus:border-orange-500',
        }
      : {
          openRing: 'border-amber-500 ring-2 ring-amber-500/20',
          activeItemCls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
          iconColor: 'text-amber-500',
          focusBorder: 'focus:border-amber-500',
        };

  const sizeCls =
    size === 'xs'
      ? 'h-9 px-2.5 text-xs rounded-lg'
      : size === 'sm'
      ? 'h-10 px-3 text-xs rounded-xl'
      : 'h-11 px-3.5 text-xs sm:text-sm rounded-xl';

  const filteredOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const q = query.trim().toLowerCase();
    return options.filter(
      (opt) =>
        String(opt.label).toLowerCase().includes(q) ||
        (opt.tag && String(opt.tag).toLowerCase().includes(q))
    );
  }, [options, searchable, query]);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full ${sizeCls} border flex items-center justify-between gap-2 text-left font-semibold transition-all ${
          open
            ? `${palette.openRing} bg-white dark:bg-[#0B0D12]`
            : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B0D12] hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {Icon && <Icon className={`w-3.5 h-3.5 ${palette.iconColor} shrink-0`} />}
          <span
            className={`truncate ${
              selected
                ? 'text-slate-800 dark:text-slate-100'
                : 'text-slate-400 dark:text-slate-500 font-medium'
            }`}
          >
            {prefixLabel && selected && (
              <span className="text-slate-400 dark:text-slate-500 font-medium mr-1">
                {prefixLabel}:
              </span>
            )}
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? `rotate-180 ${palette.iconColor}` : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#141821] shadow-xl shadow-black/30 p-1.5">
          {searchable && (
            <div className="relative mb-1.5">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className={`w-full h-9 pl-8 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12] text-xs text-slate-800 dark:text-slate-100 focus:outline-none ${palette.focusBorder}`}
              />
            </div>
          )}

          <div className="max-h-64 overflow-y-auto thin-scrollbar space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-center text-xs text-slate-400">—</div>
            ) : (
              filteredOptions.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full min-h-9 px-3 py-1.5 rounded-lg text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                      opt.disabled
                        ? 'opacity-40 cursor-not-allowed text-slate-400'
                        : active
                        ? palette.activeItemCls
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.tag && (
                        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          {opt.tag}
                        </span>
                      )}
                      {active && <Check className={`w-3.5 h-3.5 ${palette.iconColor}`} />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
