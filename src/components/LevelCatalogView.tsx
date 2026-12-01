import { useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_LEVEL_RULES } from '../data/defaultLevels';
import { translateCategory, useLanguage } from '../i18n/LanguageContext';
import type { PlayHistoryRecord, PuzzleLevel } from '../types/game';
import {
  ACCEPTED_IMPORT_INPUT,
  getFileExtension,
  isPdfFile,
  isSupportedImageFile,
  processUploadedAsset,
} from '../utils/imageProcessor';

interface LevelCatalogViewProps {
  levels: PuzzleLevel[];
  usedLevelIds: string[];
  currentLevelId: string;
  history: PlayHistoryRecord[];
  onPlayLevel: (levelId: string) => void;
  onEditLevel: (level: PuzzleLevel) => void;
  onDeleteLevel: (levelId: string) => void;
  onCreateNew: () => void;
  onOpenBatchImport: () => void;
  onImportLevels: (imported: PuzzleLevel[]) => void;
  onReuseLevels: (levelIds: string[]) => void;
  onResetUsedLevels: () => void;
}

export function LevelCatalogView({
  levels,
  usedLevelIds,
  currentLevelId,
  history,
  onPlayLevel,
  onEditLevel,
  onDeleteLevel,
  onCreateNew,
  onOpenBatchImport,
  onImportLevels,
  onReuseLevels,
  onResetUsedLevels,
}: LevelCatalogViewProps) {
  const { lang, t } = useLanguage();
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [catalogTab, setCatalogTab] = useState<'available' | 'used'>('available');
  const [selectedReuseIds, setSelectedReuseIds] = useState<string[]>([]);
  const [revealedInCatalogIds, setRevealedInCatalogIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleRevealAnswerInCatalog = (levelId: string) => {
    setRevealedInCatalogIds((prev) => ({
      ...prev,
      [levelId]: !prev[levelId],
    }));
  };

  const visibleLevels = useMemo(
    () => levels.filter((lvl) => !usedLevelIds.includes(lvl.id)),
    [levels, usedLevelIds]
  );
  const usedLevels = useMemo(
    () => levels.filter((lvl) => usedLevelIds.includes(lvl.id)),
    [levels, usedLevelIds]
  );
  const usedCount = usedLevels.length;
  const activeTab = usedCount === 0 ? 'available' : catalogTab;
  const validSelectedReuseIds = useMemo(
    () => selectedReuseIds.filter((id) => usedLevelIds.includes(id)),
    [selectedReuseIds, usedLevelIds]
  );

  const toggleSelectReuse = (levelId: string) => {
    setSelectedReuseIds((prev) =>
      prev.includes(levelId) ? prev.filter((id) => id !== levelId) : [...prev, levelId]
    );
  };

  const handleToggleSelectAllUsed = () => {
    if (validSelectedReuseIds.length === usedLevels.length) {
      setSelectedReuseIds([]);
    } else {
      setSelectedReuseIds(usedLevels.map((lvl) => lvl.id));
    }
  };

  const handleReuseSelected = () => {
    if (validSelectedReuseIds.length === 0) return;
    const count = validSelectedReuseIds.length;
    onReuseLevels(validSelectedReuseIds);
    setSelectedReuseIds([]);
    setImportFeedback(
      t(
        `已將選取的 ${count} 張圖片重新放回待挑戰題庫。`,
        `Restored ${count} selected image(s) back to the active deck.`
      )
    );
    if (count === usedCount) {
      setCatalogTab('available');
    }
  };

  const handleReuseSingle = (lvl: PuzzleLevel) => {
    const isRevealed = Boolean(revealedInCatalogIds[lvl.id]);
    onReuseLevels([lvl.id]);
    setSelectedReuseIds((prev) => prev.filter((id) => id !== lvl.id));
    setImportFeedback(
      t(
        `已將「${isRevealed ? lvl.title : '所選題目'}」重新放回待挑戰題庫。`,
        `Restored "${isRevealed ? lvl.title : 'selected puzzle'}" back to the active deck.`
      )
    );
    if (usedCount <= 1) {
      setCatalogTab('available');
    }
  };

  const bestScoreByLevel = history.reduce<Record<string, number>>((acc, rec) => {
    if (rec.won) {
      acc[rec.levelId] = Math.max(acc[rec.levelId] ?? 0, rec.score);
    }
    return acc;
  }, {});

  const handleExportCustom = () => {
    if (levels.length === 0) {
      setImportFeedback(t('目前尚無題目可匯出。', 'No puzzles available to export.'));
      return;
    }
    const blob = new Blob([JSON.stringify(levels, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zoom-guess-levels-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setImportFeedback(
      t(
        `已匯出 ${levels.length} 個關卡設定檔。`,
        `Exported ${levels.length} puzzle level(s).`
      )
    );
  };

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setIsImporting(true);
    setImportFeedback(null);

    try {
      const files = Array.from(fileList);
      const importedLevels: PuzzleLevel[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = getFileExtension(file.name);

        if (ext === 'json' || file.type === 'application/json') {
          const text = await file.text();
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed)) {
            parsed
              .filter((item) => item && item.imageUrl && item.answer && item.rules)
              .forEach((item, idx) => {
                importedLevels.push({
                  ...item,
                  id: `imported-${Date.now()}-${i}-${idx}`,
                  isBuiltIn: false,
                  createdAt: Date.now(),
                });
              });
          }
        } else if (isPdfFile(file) || isSupportedImageFile(file)) {
          const processed = await processUploadedAsset(file, 1, 1200, 0.85);
          const baseName =
            file.name.replace(/\.[^/.]+$/, '').trim() ||
            t(`匯入題目 ${i + 1}`, `Imported Puzzle ${i + 1}`);
          importedLevels.push({
            id: `imported-media-${Date.now()}-${i}`,
            title: baseName,
            category: '自訂題庫',
            imageUrl: processed.dataUrl,
            imageFit: 'contain',
            aspectRatio: processed.aspectRatio,
            answer: baseName,
            aliases: [],
            hints: [],
            rules: { ...DEFAULT_LEVEL_RULES },
            isBuiltIn: false,
            createdAt: Date.now(),
          });
        }
      }

      if (importedLevels.length === 0) {
        setImportFeedback(
          t(
            '未偵測到有效的 JSON 題庫或圖片/PDF 檔案（支援 JPG、PNG、JFIF、WebP、PDF）。',
            'No valid JSON deck or image/PDF files found (supports JPG, PNG, JFIF, WebP, PDF).'
          )
        );
      } else {
        onImportLevels(importedLevels);
        setImportFeedback(
          t(
            `成功匯入 ${importedLevels.length} 個關卡！已保留原圖比例並以檔名設為預設答案，可隨時點擊編輯修改。`,
            `Imported ${importedLevels.length} puzzle(s) with original proportions and filename as default answer.`
          )
        );
      }
    } catch {
      setImportFeedback(
        t(
          '匯入失敗：請確認檔案格式為 JSON、PDF 或圖片（JPG、PNG、JFIF、WebP 等）。',
          'Import failed: please ensure files are valid JSON, PDF, or images (JPG, PNG, JFIF, WebP).'
        )
      );
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6 text-[#1D1D1F] dark:text-[#F5F5F7]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-black/8 dark:border-white/10">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
            {t('自訂關卡題庫', 'Custom Puzzle Deck')}
          </h1>
          <p className="text-sm text-[#6E6E73] dark:text-[#A1A1A6] mt-1">
            {t('待挑戰題目', 'Active puzzles')}{' '}
            <span className="font-mono-num font-semibold text-[#14452F] dark:text-[#6EE7B7]">
              {visibleLevels.length}
            </span>{' '}
            {t('題', '')}
            {usedCount > 0 && (
              <>
                {' '}
                · {t('已自動隱藏', 'Hidden used')}{' '}
                <span className="font-mono-num">{usedCount}</span> {t('張用過的圖片', 'used')}
              </>
            )}
            {t(
              '；支援批次匯入 JPG、PNG、JFIF、WebP、PDF 與 JSON。',
              ' · Supports batch JPG, PNG, JFIF, WebP, PDF & JSON.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED_IMPORT_INPUT}
            onChange={handleImportFiles}
            className="hidden"
          />
          {usedCount > 0 && (
            <button
              type="button"
              onClick={() => setCatalogTab(activeTab === 'used' ? 'available' : 'used')}
              className={`px-3.5 py-2 text-xs font-medium rounded-xl border cursor-pointer whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                activeTab === 'used'
                  ? 'border-[#14452F] bg-[#14452F] text-white'
                  : 'apple-glass border-black/10 dark:border-white/15 hover:bg-white/90 dark:hover:bg-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {activeTab === 'used'
                ? t(`返回待挑戰題目 (${visibleLevels.length})`, `Back to Active (${visibleLevels.length})`)
                : t(`挑選重用圖片 (${usedCount})`, `Select to Reuse (${usedCount})`)}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBatchImport}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#B91C1C] text-white hover:bg-[#991B1B] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('批量導入並設定規則', 'Batch Import & Rules')}
          </button>
          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="apple-glass px-3.5 py-2 text-xs font-medium rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/90 dark:hover:bg-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            {isImporting
              ? t('匯入中…', 'Importing…')
              : t('快速匯入 (圖/PDF/JSON)', 'Quick Import (Img/PDF/JSON)')}
          </button>
          <button
            type="button"
            onClick={handleExportCustom}
            disabled={levels.length === 0}
            className="apple-glass px-3.5 py-2 text-xs font-medium rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/90 dark:hover:bg-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-45 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {t('匯出分享', 'Export JSON')}
          </button>
        </div>
      </div>

      {usedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 dark:border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCatalogTab('available')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                activeTab === 'available'
                  ? 'bg-[#14452F] text-white'
                  : 'apple-glass border border-black/10 dark:border-white/15 text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
              }`}
            >
              {t('待挑戰題目', 'Active Puzzles')}（
              <span className="font-mono-num">{visibleLevels.length}</span>）
            </button>
            <button
              type="button"
              onClick={() => setCatalogTab('used')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                activeTab === 'used'
                  ? 'bg-[#B91C1C] text-white'
                  : 'apple-glass border border-black/10 dark:border-white/15 text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#B91C1C] dark:hover:text-[#FF6961]'
              }`}
            >
              {t('已使用圖片', 'Used Images')}（
              <span className="font-mono-num">{usedCount}</span>）
            </button>
          </div>

          <span className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
            {activeTab === 'used'
              ? t(
                  '勾選要再次出題的圖片後點擊「重用已選圖片」，即可放回待挑戰清單。',
                  'Select images to bring back and click "Reuse Selected" to return them to the active deck.'
                )
              : t(
                  '用過的圖片已移至「已使用圖片」分頁，可隨時挑選重用。',
                  'Used images are moved to the "Used Images" tab where you can selectively restore them.'
                )}
          </span>
        </div>
      )}

      {importFeedback && (
        <div className="apple-glass px-4 py-2.5 rounded-2xl border text-xs text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-between gap-4">
          <span>{importFeedback}</span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            className="text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] cursor-pointer shrink-0"
          >
            {t('關閉', 'Close')}
          </button>
        </div>
      )}

      {activeTab === 'used' ? (
        <div className="space-y-4">
          <div className="apple-glass rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleToggleSelectAllUsed}
                className="apple-glass-subtle px-3 py-1.5 rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {validSelectedReuseIds.length === usedLevels.length && usedLevels.length > 0 ? (
                  <CheckSquare className="w-4 h-4 text-[#B91C1C] dark:text-[#FF6961]" />
                ) : (
                  <Square className="w-4 h-4 text-[#6E6E73] dark:text-[#A1A1A6]" />
                )}
                {validSelectedReuseIds.length === usedLevels.length
                  ? t('取消全選', 'Deselect All')
                  : t('全選已用圖片', 'Select All Used')}
              </button>
              <span className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                {t('已選取', 'Selected')}{' '}
                <span className="font-mono-num font-bold text-[#14452F] dark:text-[#6EE7B7]">
                  {validSelectedReuseIds.length}
                </span>{' '}
                / <span className="font-mono-num">{usedCount}</span> {t('張', '')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={validSelectedReuseIds.length === 0}
                onClick={handleReuseSelected}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#14452F] hover:bg-[#0F3524] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t(
                  `重用已選圖片 (${validSelectedReuseIds.length})`,
                  `Reuse Selected (${validSelectedReuseIds.length})`
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetUsedLevels();
                  setSelectedReuseIds([]);
                  setCatalogTab('available');
                  setImportFeedback(
                    t(
                      `已將全部 ${usedCount} 張圖片重新放回待挑戰題庫。`,
                      `Restored all ${usedCount} image(s) back to the active deck.`
                    )
                  );
                }}
                className="apple-glass-subtle px-3.5 py-2 rounded-xl text-xs font-medium border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer transition-colors"
              >
                {t(`全部重用 (${usedCount})`, `Reuse All (${usedCount})`)}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {usedLevels.map((lvl, idx) => {
              const isSelected = validSelectedReuseIds.includes(lvl.id);
              const bestScore = bestScoreByLevel[lvl.id];
              const isAnswerVisible = Boolean(revealedInCatalogIds[lvl.id]);

              return (
                <article
                  key={lvl.id}
                  className={`apple-glass rounded-3xl border transition-all overflow-hidden flex flex-col ${
                    isSelected ? 'ring-2 ring-[#14452F] dark:ring-[#6EE7B7]' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelectReuse(lvl.id)}
                    className="relative aspect-video bg-[#0F2B1E]/90 overflow-hidden flex items-center justify-center p-1.5 cursor-pointer group text-left"
                  >
                    {isAnswerVisible ? (
                      <img
                        src={lvl.imageUrl}
                        alt={lvl.title}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full rounded-xl transition-opacity ${
                          lvl.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                        } ${isSelected ? 'opacity-100' : 'opacity-85 group-hover:opacity-100'}`}
                      />
                    ) : (
                      <div className="w-full h-full rounded-xl bg-black/35 backdrop-blur-xl flex flex-col items-center justify-center gap-1.5 text-white/80">
                        <EyeOff className="w-6 h-6 text-[#E5C77B]/85" />
                        <span className="text-xs font-medium">
                          {t('圖片內容已隱藏', 'Image Hidden')}
                        </span>
                      </div>
                    )}
                    <span
                      className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 shadow-xs backdrop-blur-md ${
                        isSelected
                          ? 'bg-[#14452F] text-white'
                          : 'bg-black/60 text-white'
                      }`}
                    >
                      {isSelected ? (
                        <CheckSquare className="w-3.5 h-3.5 text-[#E5C77B]" />
                      ) : (
                        <Square className="w-3.5 h-3.5" />
                      )}
                      {isSelected ? t('已選取重用', 'Selected') : t('點擊選取', 'Select')}
                    </span>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                        <span>{translateCategory(lvl.category, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          {lvl.rules.gridSize}×{lvl.rules.gridSize}
                        </span>
                        {bestScore !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#0F7A52] dark:text-[#34D399] font-medium font-mono-num">
                              {t(`最高 ${bestScore} 分`, `Best ${bestScore} pts`)}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                        {isAnswerVisible
                          ? lvl.title
                          : t(
                              `已用題目 #${String(idx + 1).padStart(2, '0')}`,
                              `Used Puzzle #${String(idx + 1).padStart(2, '0')}`
                            )}
                      </h2>
                      <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                        {isAnswerVisible
                          ? `${t('答案：', 'Answer: ')}${lvl.answer}`
                          : t('點擊「查看答案」顯示圖片與答案', 'Click "View Answer" to reveal')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-black/8 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => handleReuseSingle(lvl)}
                        className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-[#14452F] hover:bg-[#0F3524] text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {t('重用此圖', 'Reuse Image')}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleRevealAnswerInCatalog(lvl.id)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                          isAnswerVisible
                            ? 'border-[#14452F]/40 bg-[#14452F]/12 text-[#14452F] dark:border-[#6EE7B7]/40 dark:bg-[#14452F]/35 dark:text-[#6EE7B7]'
                            : 'apple-glass-subtle border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15'
                        }`}
                      >
                        {isAnswerVisible ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            {t('隱藏答案', 'Hide')}
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            {t('查看答案', 'View Answer')}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteLevel(lvl.id)}
                        aria-label={t('刪除關卡', 'Delete puzzle')}
                        title={t('刪除關卡', 'Delete puzzle')}
                        className="apple-glass-subtle p-2 rounded-xl border border-black/10 dark:border-white/15 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/40 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : visibleLevels.length === 0 ? (
        <div className="apple-glass rounded-3xl border p-10 text-center space-y-4">
          <p className="text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            {usedCount > 0
              ? t(
                  `目前全部 ${usedCount} 張已導入的圖片皆已使用並自動隱藏，您可以挑選想重用的圖片、全部重用，或批量導入新題目。`,
                  `All ${usedCount} imported image(s) have been used and hidden. Select images to reuse, restore all, or batch import new puzzles.`
                )
              : t(
                  '目前尚未導入任何題目，所有題目皆由您自行建立。支援一次批量匯入多張圖片或 PDF，保留原圖比例並自動帶入檔名作答案。',
                  'No puzzles imported yet. Batch import images or PDFs with original aspect ratios and filenames automatically used as default answers.'
                )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenBatchImport}
              className="px-5 py-2.5 text-sm font-semibold rounded-2xl bg-[#B91C1C] text-white hover:bg-[#991B1B] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4" />
              {t('批量導入題目', 'Batch Import Puzzles')}
            </button>
            {usedCount > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setCatalogTab('used')}
                  className="apple-glass-subtle px-5 py-2.5 text-sm font-semibold rounded-2xl border border-[#14452F]/40 dark:border-[#6EE7B7]/35 text-[#14452F] dark:text-[#6EE7B7] hover:bg-white/80 dark:hover:bg-white/15 inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t(`挑選重用圖片 (${usedCount})`, `Select to Reuse (${usedCount})`)}
                </button>
                <button
                  type="button"
                  onClick={onResetUsedLevels}
                  className="apple-glass-subtle px-4 py-2.5 text-sm font-medium rounded-2xl border border-black/10 dark:border-white/15 text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  {t(`全部重用 (${usedCount})`, `Reuse All (${usedCount})`)}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onCreateNew}
                className="apple-glass-subtle px-5 py-2.5 text-sm font-semibold rounded-2xl border border-[#14452F]/40 dark:border-[#6EE7B7]/35 text-[#14452F] dark:text-[#6EE7B7] hover:bg-white/80 dark:hover:bg-white/15 inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                {t('單題精細製作', 'Create Single Puzzle')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleLevels.map((lvl, idx) => {
            const bestScore = bestScoreByLevel[lvl.id];
            const isSolved = bestScore !== undefined;
            const isCurrent = lvl.id === currentLevelId;
            const isAnswerVisible = Boolean(revealedInCatalogIds[lvl.id]);

            return (
              <article
                key={lvl.id}
                className={`apple-glass rounded-3xl border transition-all overflow-hidden flex flex-col ${
                  isCurrent ? 'ring-2 ring-[#B91C1C] dark:ring-[#FF6961]' : ''
                }`}
              >
                <div className="relative aspect-video bg-[#0F2B1E]/90 overflow-hidden flex items-center justify-center p-1.5">
                  {isAnswerVisible ? (
                    <img
                      src={lvl.imageUrl}
                      alt={lvl.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full rounded-xl ${
                        lvl.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full rounded-xl bg-black/35 backdrop-blur-xl flex flex-col items-center justify-center gap-2 p-4 text-center">
                      <EyeOff className="w-7 h-7 text-[#E5C77B]/85" />
                      <span className="text-xs font-medium text-white/85">
                        {t('圖片與答案預設隱藏', 'Image & Answer Hidden')}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRevealAnswerInCatalog(lvl.id)}
                        className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-[#E5C77B]/50 text-[#FDE68A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t('查看答案', 'View Answer')}
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                      <span>{translateCategory(lvl.category, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {lvl.rules.gridSize}×{lvl.rules.gridSize}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {lvl.imageFit === 'contain' ? t('原圖比例', 'Original Ratio') : '16:9'}
                      </span>
                      {isSolved && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0F7A52] dark:text-[#34D399] font-medium font-mono-num">
                            {t(`最高 ${bestScore} 分`, `Best ${bestScore} pts`)}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                      {isAnswerVisible
                        ? lvl.title
                        : t(
                            `猜圖題目 #${String(idx + 1).padStart(2, '0')}`,
                            `Mystery Puzzle #${String(idx + 1).padStart(2, '0')}`
                          )}
                    </h2>
                    {isAnswerVisible && (
                      <p className="text-xs font-semibold text-[#B91C1C] dark:text-[#FF6961] truncate">
                        {t('答案：', 'Answer: ')}
                        {lvl.answer}
                      </p>
                    )}
                    <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                      {lvl.rules.maxReveals === null
                        ? t('不限翻格', 'Unlimited reveals')
                        : t(`最多開 ${lvl.rules.maxReveals} 格`, `Max ${lvl.rules.maxReveals} reveals`)}
                      {' · '}
                      {lvl.rules.timeLimitSeconds === null
                        ? t('無限時', 'No timer')
                        : t(`限時 ${lvl.rules.timeLimitSeconds} 秒`, `${lvl.rules.timeLimitSeconds}s limit`)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2.5 border-t border-black/8 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => onPlayLevel(lvl.id)}
                      className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-[#14452F] hover:bg-[#B91C1C] text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {isCurrent ? t('繼續挑戰', 'Continue') : t('開始猜圖', 'Play')}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleRevealAnswerInCatalog(lvl.id)}
                      title={
                        isAnswerVisible
                          ? t('隱藏圖片與答案', 'Hide image & answer')
                          : t('查看圖片與答案', 'View image & answer')
                      }
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold border flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                        isAnswerVisible
                          ? 'border-[#14452F]/40 bg-[#14452F]/12 text-[#14452F] dark:border-[#6EE7B7]/40 dark:bg-[#14452F]/35 dark:text-[#6EE7B7]'
                          : 'apple-glass-subtle border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15'
                      }`}
                    >
                      {isAnswerVisible ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          {t('隱藏', 'Hide')}
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          {t('查看答案', 'View Answer')}
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditLevel(lvl)}
                      aria-label={t('編輯關卡與規則', 'Edit puzzle & rules')}
                      title={t('編輯關卡與規則', 'Edit puzzle & rules')}
                      className="apple-glass-subtle p-2 rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteLevel(lvl.id)}
                      aria-label={t('刪除關卡', 'Delete puzzle')}
                      title={t('刪除關卡', 'Delete puzzle')}
                      className="apple-glass-subtle p-2 rounded-xl border border-black/10 dark:border-white/15 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/40 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
