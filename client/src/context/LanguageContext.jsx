import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { en } from '../i18n/en.js';
import { vi } from '../i18n/vi.js';

const LanguageContext = createContext(null);
const STORAGE_KEY = 'airumni_lang';
const DICTS = { en, vi };

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    if (typeof window === 'undefined') return 'vi';
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'en' || saved === 'vi' ? saved : 'vi';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'vi' ? 'en' : 'vi'));
  }, []);

  const t = useCallback(
    (keyPath, replacements = null) => {
      const dict = DICTS[lang] || DICTS.vi;
      const parts = keyPath.split('.');
      let cur = dict;
      for (const p of parts) {
        cur = cur?.[p];
        if (cur === undefined) break;
      }
      let str = typeof cur === 'string' ? cur : keyPath;
      if (replacements && typeof replacements === 'object') {
        for (const [k, v] of Object.entries(replacements)) {
          str = str.replace(`{${k}}`, String(v));
        }
      }
      return str;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
