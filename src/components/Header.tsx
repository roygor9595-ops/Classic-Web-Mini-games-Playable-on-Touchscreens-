import { Globe } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { AppView } from '../types/game';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenCreator: () => void;
}

export function Header({ activeView, onNavigate, onOpenCreator }: HeaderProps) {
  const { lang, setLang, t } = useLanguage();

  const navItems: { id: AppView; label: string }[] = [
    { id: 'PLAY', label: t('猜圖挑戰', 'Play') },
    { id: 'CATALOG', label: t('聖誕題庫', 'Catalog') },
    { id: 'RULES_HISTORY', label: t('規則與紀錄', 'Rules & History') },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#FAF8F4]/95 backdrop-blur-sm border-b border-[#E5DFD3]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('PLAY')}
          className="font-display text-base sm:text-xl font-bold tracking-tight text-[#14452F] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B91C1C]"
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
                    ? 'text-[#14452F] font-semibold'
                    : 'text-[#5C605C] hover:text-[#14452F]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#B91C1C] transition-opacity duration-150 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            role="group"
            aria-label={t('切換介面語言', 'Switch interface language')}
            className="flex items-center gap-0.5 p-0.5 rounded-lg border border-[#DCD5C7] bg-white"
          >
            <Globe className="w-3.5 h-3.5 text-[#5C605C] ml-1.5 mr-0.5 hidden sm:block" />
            <button
              type="button"
              onClick={() => setLang('zh-TW')}
              className={`px-2 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                lang === 'zh-TW'
                  ? 'bg-[#14452F] text-white'
                  : 'text-[#5C605C] hover:text-[#14452F]'
              }`}
            >
              繁中
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#14452F] text-white'
                  : 'text-[#5C605C] hover:text-[#14452F]'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCreator}
            className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] ${
              activeView === 'STUDIO'
                ? 'bg-[#14452F] text-white'
                : 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
            }`}
          >
            {t('新增自訂題目', 'Import & Create')}
          </button>
        </div>
      </div>
    </header>
  );
}
