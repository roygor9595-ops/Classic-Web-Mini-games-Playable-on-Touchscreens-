import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Language = 'zh-TW' | 'en';

const STORAGE_LANGUAGE = 'zoom_guess_language_v1';

interface LanguageContextValue {
  lang: Language;
  isEn: boolean;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (zh: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function loadInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_LANGUAGE);
    if (saved === 'en' || saved === 'zh-TW') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'zh-TW';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(loadInitialLanguage);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_LANGUAGE, next);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'zh-TW' ? 'en' : 'zh-TW');
  }, [lang, setLang]);

  const t = useCallback(
    (zh: string, en: string) => (lang === 'en' ? en : zh),
    [lang]
  );

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
    document.title =
      lang === 'en'
        ? 'Christmas Macro Guess · Zoom & Reveal Party Game'
        : '聖誕微距猜圖室 · 圖片放大猜謎遊戲';
  }, [lang]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isEn: lang === 'en',
        setLang,
        toggleLang,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}

const CATEGORY_EN_MAP: Record<string, string> = {
  聖誕甜點: 'Holiday Treats',
  聖誕佈置: 'Festive Decor',
  聖誕傳說: 'Holiday Legends',
  聖誕飾品: 'Ornaments',
  聖誕饗宴: 'Christmas Feast',
  聖誕禮品: 'Holiday Gifts',
  自訂題庫: 'Custom Deck',
};

export function translateCategory(category: string, lang: Language): string {
  if (lang === 'zh-TW') return category;
  return CATEGORY_EN_MAP[category] ?? category;
}

export function getPresetCopy(
  key: 'relaxed' | 'standard' | 'extreme' | 'master7',
  lang: Language
): { label: string; summary: string } {
  if (lang === 'zh-TW') {
    switch (key) {
      case 'relaxed':
        return { label: '輕鬆探索', summary: '3×3 網格 · 無限翻格 · 不限猜題與時間' };
      case 'standard':
        return { label: '標準挑戰', summary: '4×4 網格 · 無限翻格 · 5 次作答' };
      case 'extreme':
        return { label: '極限微距', summary: '5×5 網格 · 無限翻格 · 1.8× 微距 · 限時 90 秒' };
      case 'master7':
        return { label: '7×7 顯微大師', summary: '7×7 網格 · 無限翻格 · 限時 120 秒' };
    }
  }
  switch (key) {
    case 'relaxed':
      return { label: 'Casual', summary: '3×3 Grid · Unlimited Reveals & Guesses' };
    case 'standard':
      return { label: 'Standard', summary: '4×4 Grid · Unlimited Reveals · 5 Guesses' };
    case 'extreme':
      return { label: 'Macro Extreme', summary: '5×5 Grid · Unlimited Reveals · 1.8× Zoom · 90s' };
    case 'master7':
      return { label: '7×7 Micro Master', summary: '7×7 Grid · Unlimited Reveals · 120s' };
  }
}
