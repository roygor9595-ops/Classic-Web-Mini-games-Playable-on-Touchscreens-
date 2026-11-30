import { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderPlus, ImagePlus, RotateCcw, Upload } from 'lucide-react';
import { CustomLevelStudio } from './components/CustomLevelStudio';
import { GamePlayView } from './components/GamePlayView';
import { Header } from './components/Header';
import { LevelCatalogView } from './components/LevelCatalogView';
import { RulesAndHistoryView } from './components/RulesAndHistoryView';
import { DEFAULT_RULE_OVERRIDE, DEFAULT_TEAM_MODE } from './data/defaultLevels';
import { useLanguage } from './i18n/LanguageContext';
import type {
  AppView,
  PlayHistoryRecord,
  PuzzleLevel,
  RuleOverride,
  TeamModeState,
} from './types/game';

const STORAGE_CUSTOM_LEVELS = 'zoom_guess_custom_levels_v1';
const STORAGE_HISTORY = 'zoom_guess_history_v1';
const STORAGE_RULE_OVERRIDE = 'zoom_guess_rule_override_v1';
const STORAGE_TEAM_MODE = 'zoom_guess_team_mode_v1';
const STORAGE_USED_LEVELS = 'zoom_guess_used_levels_v1';
const STORAGE_UNLIMITED_MIGRATED = 'zoom_guess_unlimited_reveals_v1';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadInitialCustomLevels(): PuzzleLevel[] {
  const levels = loadFromStorage<PuzzleLevel[]>(STORAGE_CUSTOM_LEVELS, []);
  try {
    if (!window.localStorage.getItem(STORAGE_UNLIMITED_MIGRATED)) {
      window.localStorage.setItem(STORAGE_UNLIMITED_MIGRATED, '1');
      if (levels.length > 0) {
        return levels.map((lvl) => ({
          ...lvl,
          rules: { ...lvl.rules, maxReveals: null },
        }));
      }
    }
  } catch {
    // Ignore storage errors
  }
  return levels;
}

export default function App() {
  const { lang, t } = useLanguage();
  const [customLevels, setCustomLevels] = useState<PuzzleLevel[]>(loadInitialCustomLevels);
  const [usedLevelIds, setUsedLevelIds] = useState<string[]>(() =>
    loadFromStorage<string[]>(STORAGE_USED_LEVELS, [])
  );
  const [history, setHistory] = useState<PlayHistoryRecord[]>(() =>
    loadFromStorage<PlayHistoryRecord[]>(STORAGE_HISTORY, [])
  );
  const [ruleOverride, setRuleOverride] = useState<RuleOverride>(() => {
    const loaded = loadFromStorage<RuleOverride>(STORAGE_RULE_OVERRIDE, DEFAULT_RULE_OVERRIDE);
    return loaded.enabled ? loaded : { ...loaded, maxReveals: null };
  });
  const [teamMode, setTeamMode] = useState<TeamModeState>(() =>
    loadFromStorage<TeamModeState>(STORAGE_TEAM_MODE, DEFAULT_TEAM_MODE)
  );

  const allLevels = customLevels;
  const unusedLevels = useMemo(
    () => allLevels.filter((lvl) => !usedLevelIds.includes(lvl.id)),
    [allLevels, usedLevelIds]
  );

  const [activeView, setActiveView] = useState<AppView>('PLAY');
  const [studioInitialMode, setStudioInitialMode] = useState<'single' | 'batch'>('batch');
  const [currentLevelId, setCurrentLevelId] = useState<string>(() => {
    const levels = loadInitialCustomLevels();
    const used = loadFromStorage<string[]>(STORAGE_USED_LEVELS, []);
    return levels.find((l) => !used.includes(l.id))?.id ?? '';
  });
  const [editingLevel, setEditingLevel] = useState<PuzzleLevel | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CUSTOM_LEVELS, JSON.stringify(customLevels));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [customLevels]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_USED_LEVELS, JSON.stringify(usedLevelIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [usedLevelIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_RULE_OVERRIDE, JSON.stringify(ruleOverride));
    } catch {
      // Ignore storage quota errors
    }
  }, [ruleOverride]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_TEAM_MODE, JSON.stringify(teamMode));
    } catch {
      // Ignore storage quota errors
    }
  }, [teamMode]);

  const currentLevel =
    allLevels.find((l) => l.id === currentLevelId) ?? unusedLevels[0] ?? null;
  const isCurrentInUnused = currentLevel
    ? unusedLevels.some((l) => l.id === currentLevel.id)
    : false;
  const displayLevelIndex = currentLevel
    ? isCurrentInUnused
      ? unusedLevels.findIndex((l) => l.id === currentLevel.id)
      : 0
    : 0;
  const displayTotalLevels = currentLevel
    ? isCurrentInUnused
      ? unusedLevels.length
      : unusedLevels.length + 1
    : 0;

  const handleMarkLevelUsed = useCallback((levelId: string) => {
    setUsedLevelIds((prev) => (prev.includes(levelId) ? prev : [...prev, levelId]));
  }, []);

  const handleReuseLevels = useCallback(
    (levelIds: string[]) => {
      if (levelIds.length === 0) return;
      const reuseSet = new Set(levelIds);
      setUsedLevelIds((prev) => prev.filter((id) => !reuseSet.has(id)));
      setCurrentLevelId((prevCurrent) => {
        if (!prevCurrent || usedLevelIds.includes(prevCurrent)) {
          return levelIds[0];
        }
        return prevCurrent;
      });
    },
    [usedLevelIds]
  );

  const handleResetUsedLevels = useCallback(() => {
    setUsedLevelIds([]);
    setCurrentLevelId(allLevels[0]?.id ?? '');
  }, [allLevels]);

  const handleSelectPrevLevel = useCallback(
    (excludeId?: string) => {
      const available = allLevels.filter(
        (l) => !usedLevelIds.includes(l.id) && l.id !== excludeId
      );
      if (available.length === 0) {
        setCurrentLevelId('');
        return;
      }
      const idx = available.findIndex((l) => l.id === currentLevelId);
      const prevIdx = idx >= 0 ? (idx - 1 + available.length) % available.length : 0;
      setCurrentLevelId(available[prevIdx].id);
    },
    [allLevels, usedLevelIds, currentLevelId]
  );

  const handleSelectNextLevel = useCallback(
    (excludeId?: string) => {
      const available = allLevels.filter(
        (l) => !usedLevelIds.includes(l.id) && l.id !== excludeId
      );
      if (available.length === 0) {
        setCurrentLevelId('');
        return;
      }
      const idx = available.findIndex((l) => l.id === currentLevelId);
      const nextIdx = idx >= 0 ? (idx + 1) % available.length : 0;
      setCurrentLevelId(available[nextIdx].id);
    },
    [allLevels, usedLevelIds, currentLevelId]
  );

  const handleRecordHistory = useCallback((record: PlayHistoryRecord) => {
    setHistory((prev) => [record, ...prev].slice(0, 80));
  }, []);

  const handleSaveCustomLevel = (level: PuzzleLevel, playImmediately: boolean) => {
    setCustomLevels((prev) => {
      const exists = prev.some((item) => item.id === level.id);
      if (exists) {
        return prev.map((item) => (item.id === level.id ? level : item));
      }
      return [...prev, level];
    });
    setUsedLevelIds((prev) => prev.filter((id) => id !== level.id));
    setEditingLevel(null);
    if (playImmediately) {
      setCurrentLevelId(level.id);
      setActiveView('PLAY');
    } else {
      if (!currentLevelId) setCurrentLevelId(level.id);
      setActiveView('CATALOG');
    }
  };

  const handleSaveBatchLevels = (levels: PuzzleLevel[], playFirstImmediately: boolean) => {
    if (levels.length === 0) return;
    setCustomLevels((prev) => [...prev, ...levels]);
    setEditingLevel(null);
    if (playFirstImmediately) {
      setCurrentLevelId(levels[0].id);
      setActiveView('PLAY');
    } else {
      if (!currentLevelId || usedLevelIds.includes(currentLevelId)) {
        setCurrentLevelId(levels[0].id);
      }
      setActiveView('CATALOG');
    }
  };

  const handleDeleteCustomLevel = (levelId: string) => {
    const nextUsed = usedLevelIds.filter((id) => id !== levelId);
    setUsedLevelIds(nextUsed);
    setCustomLevels((prev) => {
      const remaining = prev.filter((item) => item.id !== levelId);
      if (currentLevelId === levelId) {
        setCurrentLevelId(remaining.find((item) => !nextUsed.includes(item.id))?.id ?? '');
      }
      return remaining;
    });
  };

  const handleImportLevels = (imported: PuzzleLevel[]) => {
    setCustomLevels((prev) => [...prev, ...imported]);
    if ((!currentLevelId || usedLevelIds.includes(currentLevelId)) && imported.length > 0) {
      setCurrentLevelId(imported[0].id);
    }
  };

  const openStudio = (mode: 'single' | 'batch', level: PuzzleLevel | null = null) => {
    setEditingLevel(level);
    setStudioInitialMode(mode);
    setActiveView('STUDIO');
  };

  const handleNavigate = (view: AppView) => {
    if (view !== 'STUDIO') {
      setEditingLevel(null);
    }
    if (view === 'PLAY' && currentLevelId && usedLevelIds.includes(currentLevelId)) {
      setCurrentLevelId(unusedLevels[0]?.id ?? '');
    }
    setActiveView(view);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1A1D1B]">
      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenCreator={() => openStudio('batch', null)}
      />

      <main className="flex-1">
        {activeView === 'PLAY' &&
          (currentLevel ? (
            <GamePlayView
              level={currentLevel}
              levelIndex={displayLevelIndex}
              totalLevels={displayTotalLevels}
              ruleOverride={ruleOverride}
              teamMode={teamMode}
              onChangeTeamMode={setTeamMode}
              onSelectPrevLevel={handleSelectPrevLevel}
              onSelectNextLevel={handleSelectNextLevel}
              onMarkLevelUsed={handleMarkLevelUsed}
              onOpenRules={() => setActiveView('RULES_HISTORY')}
              onRecordHistory={handleRecordHistory}
            />
          ) : (
            <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-16">
              <div className="bg-white rounded-2xl border border-[#E5DFD3] p-8 sm:p-12 text-center space-y-6 shadow-xs">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#14452F] text-[#E5C77B] flex items-center justify-center">
                  <ImagePlus className="w-7 h-7" />
                </div>
                <div className="space-y-2 max-w-lg mx-auto">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#14452F]">
                    {allLevels.length > 0
                      ? t('已導入的圖片皆已使用完畢', 'All Imported Images Have Been Used')
                      : t('請先導入您的猜圖題目', 'Import Your Puzzle Images to Begin')}
                  </h1>
                  <p className="text-sm text-[#5C605C] leading-relaxed">
                    {allLevels.length > 0
                      ? lang === 'en'
                        ? `All ${allLevels.length} used images from this session are hidden to prevent repeats. Batch-import new images or choose used ones to reuse from the catalog.`
                        : `本輪用過的 ${allLevels.length} 張圖片已自動隱藏，避免重複出題。您可以繼續批量導入新圖片，或前往題庫選擇要重用的圖片。`
                      : t(
                          '本場次完全使用自行導入的圖片或 PDF，支援批量拖曳匯入、保留原圖比例與尺寸、留空自動帶入檔名作答案，以及最高 7×7 網格與分隊計分。',
                          'All puzzles come from your own uploaded images or PDFs. Supports batch drag-and-drop, original image proportions, filename-as-answer fallback, up to 7×7 grids, and team scoring.'
                        )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => openStudio('batch', null)}
                    className="px-6 py-3 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <FolderPlus className="w-4 h-4" />
                    {t('批量導入圖片 / PDF', 'Batch Import Images / PDF')}
                  </button>
                  {allLevels.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveView('CATALOG')}
                        className="px-5 py-3 rounded-xl border border-[#14452F] text-[#14452F] hover:bg-[#FAF8F4] text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        {t(
                          `前往題庫挑選重用圖片 (${allLevels.length})`,
                          `Select Used Images to Reuse (${allLevels.length})`
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleResetUsedLevels}
                        className="px-4 py-3 rounded-xl border border-[#DCD8CE] text-[#5C605C] hover:text-[#14452F] hover:bg-[#FAF8F4] text-sm font-medium cursor-pointer transition-colors"
                      >
                        {t('全部重新顯示', 'Show All Again')}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openStudio('single', null)}
                      className="px-5 py-3 rounded-xl border border-[#14452F] text-[#14452F] hover:bg-[#FAF8F4] text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Upload className="w-4 h-4" />
                      {t('單題精細製作', 'Create Single Puzzle')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

        {activeView === 'CATALOG' && (
          <LevelCatalogView
            levels={allLevels}
            usedLevelIds={usedLevelIds}
            currentLevelId={currentLevel?.id ?? ''}
            history={history}
            onPlayLevel={(id) => {
              setCurrentLevelId(id);
              setActiveView('PLAY');
            }}
            onEditLevel={(lvl) => openStudio('single', lvl)}
            onDeleteLevel={handleDeleteCustomLevel}
            onCreateNew={() => openStudio('single', null)}
            onOpenBatchImport={() => openStudio('batch', null)}
            onImportLevels={handleImportLevels}
            onReuseLevels={handleReuseLevels}
            onResetUsedLevels={handleResetUsedLevels}
          />
        )}

        {activeView === 'STUDIO' && (
          <CustomLevelStudio
            key={`${editingLevel?.id ?? 'new'}-${studioInitialMode}`}
            editingLevel={editingLevel}
            initialMode={studioInitialMode}
            onSaveLevel={handleSaveCustomLevel}
            onSaveBatchLevels={handleSaveBatchLevels}
            onCancel={() => {
              setEditingLevel(null);
              setActiveView(allLevels.length > 0 ? 'CATALOG' : 'PLAY');
            }}
          />
        )}

        {activeView === 'RULES_HISTORY' && (
          <RulesAndHistoryView
            ruleOverride={ruleOverride}
            teamMode={teamMode}
            history={history}
            onChangeRuleOverride={setRuleOverride}
            onChangeTeamMode={setTeamMode}
            onClearHistory={() => setHistory([])}
            onBackToPlay={() => handleNavigate('PLAY')}
          />
        )}
      </main>

      <footer className="border-t border-[#E5DFD3] py-4 px-6 text-center text-xs text-[#5C605C]">
        {t(
          '聖誕微距猜圖室 · 自訂匯入與批量製題 · 支援原圖比例顯示、最高 7×7 網格與分隊計分',
          'Christmas Macro Guess · Custom & Batch Import · Original Aspect Ratio, Up to 7×7 Grid & Team Scoring'
        )}
      </footer>
    </div>
  );
}
