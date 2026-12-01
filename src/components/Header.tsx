import { Globe, Moon, Sun } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import type { AppView } from '../types/game';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenCreator: () => void;
}

export function Header({ activeView, onNavigate, onOpenCreator }: HeaderProps) {
  const { lang, setLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();

  const navItems: { id: AppView; label: string }[] = [
    { id: 'PLAY', label: t('猜圖挑戰', 'Play') },
    { id: 'CATALOG', label: t('聖誕題庫', 'Catalog') },
    { id: 'RULES_HISTORY', label: t('規則與紀錄', 'Rules & History') },
  ];

  return (
    <header className="sticky top-0 z-30 apple-glass border-b border-black/8 dark:border-white/10 transition-colors">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('PLAY')}
          className="font-display text-base sm:text-xl font-bold tracking-tight text-[#14452F] dark:text-[#F5F5F7] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B91C1C]"
        >
          {t('聖誕微距猜圖室', 'Christmas Macro Guess')}
        </button>

        <nav
          aria-label={t('主導覽列', 'Primary navigation')}
          className="flex items-center gap-4 sm:gap-7 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B91C1C] ${
                  isActive
                    ? 'text-[#1D1D1F] dark:text-white font-semibold'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full bg-[#B91C1C] dark:bg-[#FF453A] transition-opacity duration-150 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? t('切換為亮色主題', 'Switch to Light Mode') : t('切換為暗黑主題', 'Switch to Dark Mode')}
            title={isDark ? t('切換為亮色主題', 'Switch to Light Mode') : t('切換為暗黑主題', 'Switch to Dark Mode')}
            className="p-2 rounded-xl border border-black/10 dark:border-white/15 bg-white/60 dark:bg-white/10 hover:bg-white/90 dark:hover:bg-white/20 text-[#1D1D1F] dark:text-[#F5F5F7] backdrop-blur-xl cursor-pointer transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4 text-[#FFD60A]" /> : <Moon className="w-4 h-4 text-[#14452F]" />}
          </button>

          <div
            role="group"
            aria-label={t('切換介面語言', 'Switch interface language')}
            className="flex items-center gap-0.5 p-0.5 rounded-xl border border-black/10 dark:border-white/15 bg-white/60 dark:bg-white/10 backdrop-blur-xl"
          >
            <Globe className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#A1A1A6] ml-1.5 mr-0.5 hidden sm:block" />
            <button
              type="button"
              onClick={() => setLang('zh-TW')}
              className={`px-2 py-1 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                lang === 'zh-TW'
                  ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              繁中
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCreator}
            className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] ${
              activeView === 'STUDIO'
                ? 'bg-[#14452F] dark:bg-[#30D158] text-white dark:text-black'
                : 'bg-[#B91C1C] dark:bg-[#FF453A] text-white hover:bg-[#991B1B] dark:hover:bg-[#FF3B30]'
            }`}
          >
            {t('新增自訂題目', 'Import & Create')}
          </button>
        </div>
      </div>
    </header>
  );
}
