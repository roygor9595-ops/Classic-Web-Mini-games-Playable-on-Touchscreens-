import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderPlus,
  ImagePlus,
  Play,
  Save,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_LEVEL_RULES, RULE_PRESETS } from '../data/defaultLevels';
import { getPresetCopy, translateCategory, useLanguage } from '../i18n/LanguageContext';
import type { GridSize, ImageFitMode, LevelRules, PuzzleLevel } from '../types/game';
import { ACCEPTED_PUZZLE_FILE_INPUT, processUploadedAsset } from '../utils/imageProcessor';
import { getCellCoord } from './PuzzleGrid';
import { TileImageSlice } from './TileImageSlice';

interface CustomLevelStudioProps {
  editingLevel: PuzzleLevel | null;
  initialMode?: 'single' | 'batch';
  onSaveLevel: (level: PuzzleLevel, playImmediately: boolean) => void;
  onSaveBatchLevels: (levels: PuzzleLevel[], playFirstImmediately: boolean) => void;
  onCancel: () => void;
}

interface BatchDraftItem {
  id: string;
  fileNameBase: string;
  title: string;
  answer: string; // If left blank, automatically uses fileNameBase
  category: string;
  imageUrl: string;
  imageFit: ImageFitMode;
  width: number;
  height: number;
  aspectRatio: number;
}

const CATEGORIES = [
  '聖誕甜點',
  '聖誕佈置',
  '聖誕傳說',
  '聖誕飾品',
  '聖誕饗宴',
  '聖誕禮品',
  '自訂題庫',
];

function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').trim();
}

export function CustomLevelStudio({
  editingLevel,
  initialMode = 'single',
  onSaveLevel,
  onSaveBatchLevels,
  onCancel,
}: CustomLevelStudioProps) {
  const { lang, t } = useLanguage();
  const isEditingCustom = Boolean(editingLevel);
  const [studioMode, setStudioMode] = useState<'single' | 'batch'>(
    editingLevel ? 'single' : initialMode
  );

  // Single mode state
  const [title, setTitle] = useState(editingLevel?.title ?? '');
  const [category, setCategory] = useState(editingLevel?.category ?? '自訂題庫');
  const [imageUrl, setImageUrl] = useState(editingLevel?.imageUrl ?? '');
  const [imageAspectRatio, setImageAspectRatio] = useState<number | undefined>(
    editingLevel?.aspectRatio
  );
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [imageFit, setImageFit] = useState<ImageFitMode>(editingLevel?.imageFit ?? 'contain');
  const [answer, setAnswer] = useState(editingLevel?.answer ?? '');
  const [aliasesText, setAliasesText] = useState(editingLevel?.aliases.join('、') ?? '');
  const [hint1, setHint1] = useState(editingLevel?.hints[0] ?? '');
  const [hint2, setHint2] = useState(editingLevel?.hints[1] ?? '');
  const [rules, setRules] = useState<LevelRules>(
    editingLevel?.rules ? { ...editingLevel.rules } : { ...DEFAULT_LEVEL_RULES }
  );

  // Batch mode state
  const [batchItems, setBatchItems] = useState<BatchDraftItem[]>([]);
  const [batchCategory, setBatchCategory] = useState('自訂題庫');
  const [batchImageFit, setBatchImageFit] = useState<ImageFitMode>('contain');
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);

  // PDF multi-page state (single mode)
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState(1);
  const [pdfCurrentPage, setPdfCurrentPage] = useState(1);
  const [isProcessingFile, setIsProcessingFile] = useState(false);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'grid' | 'original'>('grid');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File, page = 1) => {
    setUploadError(null);
    setIsProcessingFile(true);
    try {
      const processed = await processUploadedAsset(file, page, 1200, 0.85);
      const baseName = stripExtension(file.name);
      setImageUrl(processed.dataUrl);
      setImageAspectRatio(processed.aspectRatio);
      if (baseName) {
        setUploadedFileName(baseName);
      }
      if (processed.isPdf) {
        setPdfFile(file);
        setPdfPageCount(processed.pdfPageCount);
        setPdfCurrentPage(processed.currentPage);
      } else {
        setPdfFile(null);
        setPdfPageCount(1);
        setPdfCurrentPage(1);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : t('檔案處理失敗', 'Failed to process file')
      );
    } finally {
      setIsProcessingFile(false);
    }
  };

  const handleBatchFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setUploadError(null);
    setIsProcessingBatch(true);
    const created: BatchDraftItem[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const processed = await processUploadedAsset(file, 1, 1200, 0.84);
          const baseName =
            stripExtension(file.name) ||
            t(`題目 ${batchItems.length + i + 1}`, `Puzzle ${batchItems.length + i + 1}`);
          created.push({
            id: `batch-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            fileNameBase: baseName,
            title: baseName,
            answer: baseName,
            category: batchCategory,
            imageUrl: processed.dataUrl,
            imageFit: batchImageFit,
            width: processed.width,
            height: processed.height,
            aspectRatio: processed.aspectRatio,
          });
        } catch {
          // Skip unsupported item and report if all failed
        }
      }
      if (created.length === 0) {
        setUploadError(
          t('未偵測到可轉換的圖片或 PDF 檔案。', 'No supported image or PDF files found.')
        );
      } else {
        setBatchItems((prev) => [...prev, ...created]);
      }
    } finally {
      setIsProcessingBatch(false);
    }
  };

  // Support Ctrl+V paste image in single mode
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (studioMode !== 'single') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            handleFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [studioMode]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    if (studioMode === 'batch' || files.length > 1) {
      setStudioMode('batch');
      handleBatchFiles(files);
    } else {
      handleFile(files[0]);
    }
  };

  const updateRules = (patch: Partial<LevelRules>) => {
    setRules((prev) => ({ ...prev, ...patch }));
  };

  const handleSubmitSingle = (playImmediately: boolean) => {
    setFormError(null);
    if (!imageUrl.trim()) {
      setFormError(t('請先上傳一張圖片或 PDF 檔案。', 'Please upload an image or PDF first.'));
      return;
    }

    // If Answer is left blank, automatically use the uploaded image filename
    const resolvedAnswer = answer.trim() || uploadedFileName || title.trim();
    if (!resolvedAnswer) {
      setFormError(
        t(
          '請輸入正確答案（或上傳具檔名的圖片檔案以自動帶入）。',
          'Please enter an answer (or upload a named image file to auto-fill).'
        )
      );
      return;
    }

    const aliases = aliasesText
      .split(/[,，、;；]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== resolvedAnswer);

    const hints = [hint1.trim(), hint2.trim()].filter((h) => h.length > 0);

    const level: PuzzleLevel = {
      id: isEditingCustom && editingLevel ? editingLevel.id : `custom-${Date.now()}`,
      title:
        title.trim() ||
        uploadedFileName ||
        t(`自訂題目 · ${category}`, `Custom Puzzle · ${translateCategory(category, lang)}`),
      category,
      imageUrl: imageUrl.trim(),
      imageFit,
      aspectRatio: imageAspectRatio,
      answer: resolvedAnswer,
      aliases,
      hints,
      rules,
      isBuiltIn: false,
      createdAt: isEditingCustom && editingLevel ? editingLevel.createdAt : Date.now(),
    };

    onSaveLevel(level, playImmediately);
  };

  const handleSubmitBatch = (playImmediately: boolean) => {
    setFormError(null);
    if (batchItems.length === 0) {
      setFormError(
        t('請先加入至少 1 張圖片或 PDF 檔案。', 'Please add at least 1 image or PDF file.')
      );
      return;
    }

    const levels: PuzzleLevel[] = batchItems.map((item, idx) => {
      const resolvedAnswer = item.answer.trim() || item.fileNameBase;
      const resolvedTitle = item.title.trim() || item.fileNameBase;
      return {
        id: `custom-batch-${Date.now()}-${idx}`,
        title: resolvedTitle,
        category: item.category,
        imageUrl: item.imageUrl,
        imageFit: batchImageFit,
        aspectRatio: item.aspectRatio,
        answer: resolvedAnswer,
        aliases: [],
        hints: [],
        rules: { ...rules },
        isBuiltIn: false,
        createdAt: Date.now() + idx,
      };
    });

    onSaveBatchLevels(levels, playImmediately);
  };

  const totalCells = rules.gridSize * rules.gridSize;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6 text-[#1D1D1F] dark:text-[#F5F5F7]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-black/8 dark:border-white/10">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
            {isEditingCustom
              ? t('編輯自訂關卡', 'Edit Custom Puzzle')
              : t('自訂關卡與批量導入工坊', 'Puzzle Studio & Batch Importer')}
          </h1>
          <p className="text-sm text-[#6E6E73] dark:text-[#A1A1A6] mt-1">
            {t(
              '支援單題設定與一次批量導入多張圖片／PDF（JPG、PNG、JFIF、WebP、PDF），答案留空將自動採用圖片檔名。',
              'Create individual puzzles or batch-import multiple images/PDFs (JPG, PNG, JFIF, WebP, PDF). Blank answers default to the filename.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 self-start md:self-auto">
          {!isEditingCustom && (
            <div className="apple-glass-subtle flex items-center gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
              <button
                type="button"
                onClick={() => setStudioMode('single')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  studioMode === 'single'
                    ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white shadow-xs'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {t('單題精細製作', 'Single Puzzle')}
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('batch')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                  studioMode === 'batch'
                    ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white shadow-xs'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                {t('批量導入題目', 'Batch Import')} {batchItems.length > 0 ? `(${batchItems.length})` : ''}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="apple-glass px-4 py-2 text-xs font-medium rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/90 dark:hover:bg-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer transition-colors"
          >
            {t('返回', 'Back')}
          </button>
        </div>
      </div>

      {studioMode === 'batch' ? (
        /* BATCH IMPORT WORKFLOW */
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-6 items-start">
          <div className="apple-glass rounded-3xl border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#14452F] dark:text-[#6EE7B7]">
                  {t('1. 一次選取或拖曳多張圖片／PDF', '1. Select or Drop Multiple Images / PDFs')}
                </h2>
                <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                  {t(
                    '每張檔案會自動以「檔名」填入答案，若將答案欄位清空也會自動使用原圖片名稱。',
                    'Filenames are pre-filled as answers. Leaving an answer blank also falls back to the filename.'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={batchCategory}
                  onChange={(e) => setBatchCategory(e.target.value)}
                  className="apple-glass-subtle px-2.5 py-1.5 text-xs rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t('預設分類：', 'Category: ')}
                      {translateCategory(cat, lang)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => batchFileInputRef.current?.click()}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#14452F] text-white hover:bg-[#0E3322] flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {t('選擇多個檔案', 'Choose Files')}
                </button>
              </div>
            </div>

            <input
              ref={batchFileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_PUZZLE_FILE_INPUT}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                handleBatchFiles(files);
                e.target.value = '';
              }}
              className="hidden"
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleDrop}
              onClick={() => batchFileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                isDraggingFile
                  ? 'border-[#B91C1C] bg-[#B91C1C]/8'
                  : 'apple-glass-subtle border-black/15 dark:border-white/20 hover:border-[#14452F] dark:hover:border-[#6EE7B7]'
              }`}
            >
              <FolderPlus className="w-8 h-8 text-[#6E6E73] dark:text-[#A1A1A6] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {isProcessingBatch
                  ? t('正在批量解析並壓縮檔案…', 'Processing & optimizing files…')
                  : t(
                      '點擊一次選取多個檔案，或拖曳整批圖片／PDF 至此',
                      'Click to select multiple files, or drag & drop images/PDFs here'
                    )}
              </p>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mt-1">
                {t(
                  '支援 JPG、PNG、JFIF、WebP、GIF、BMP、SVG 與 PDF（取第 1 頁）',
                  'Supports JPG, PNG, JFIF, WebP, GIF, BMP, SVG & PDF (page 1)'
                )}
              </p>
            </div>

            {uploadError && (
              <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2]/85 dark:bg-[#7F1D1D]/45 border border-[#FECACA] dark:border-[#F87171]/35 px-3 py-2 rounded-xl">
                {uploadError}
              </p>
            )}

            {batchItems.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                  <span className="font-mono-num">
                    {t(`待匯入清單：共 ${batchItems.length} 題`, `Import Queue: ${batchItems.length} item(s)`)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBatchItems([])}
                    className="text-[#B91C1C] dark:text-[#FF6961] hover:underline cursor-pointer"
                  >
                    {t('清空清單', 'Clear All')}
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {batchItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="apple-glass-subtle rounded-2xl border border-black/8 dark:border-white/12 p-3 flex flex-col sm:flex-row items-start sm:items-center gap-3.5"
                    >
                      <div className="w-44 h-32 rounded-xl overflow-hidden bg-[#0F2B1E]/90 border border-white/15 shrink-0 flex items-center justify-center relative">
                        <img
                          src={item.imageUrl}
                          alt={item.fileNameBase}
                          className={
                            batchImageFit === 'contain'
                              ? 'max-w-full max-h-full w-auto h-auto object-contain block'
                              : 'w-full h-full object-cover'
                          }
                        />
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-black/65 backdrop-blur-md text-[10px] font-mono-num text-white">
                          {item.width}×{item.height}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                        <div>
                          <label className="block text-[10px] text-[#6E6E73] dark:text-[#A1A1A6] mb-0.5">
                            {t(`第 ${idx + 1} 題名稱`, `Puzzle #${idx + 1} Title`)}
                          </label>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              setBatchItems((prev) =>
                                prev.map((it) =>
                                  it.id === item.id ? { ...it, title: e.target.value } : it
                                )
                              )
                            }
                            placeholder={item.fileNameBase}
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-black/10 dark:border-white/15 bg-white/75 dark:bg-black/30 text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:border-[#B91C1C]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-[#6E6E73] dark:text-[#A1A1A6] mb-0.5">
                            {t(
                              `答案（留空將用「${item.fileNameBase}」）`,
                              `Answer (blank uses "${item.fileNameBase}")`
                            )}
                          </label>
                          <input
                            type="text"
                            value={item.answer}
                            onChange={(e) =>
                              setBatchItems((prev) =>
                                prev.map((it) =>
                                  it.id === item.id ? { ...it, answer: e.target.value } : it
                                )
                              )
                            }
                            placeholder={item.fileNameBase}
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-black/10 dark:border-white/15 bg-white/75 dark:bg-black/30 text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:border-[#B91C1C]"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setBatchItems((prev) => prev.filter((it) => it.id !== item.id))
                        }
                        aria-label={t(`移除 ${item.fileNameBase}`, `Remove ${item.fileNameBase}`)}
                        className="p-1.5 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/40 rounded-xl cursor-pointer shrink-0 self-end sm:self-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Shared Batch Rules Panel */}
          <div className="apple-glass rounded-3xl border p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#14452F] dark:text-[#6EE7B7] flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-[#B91C1C] dark:text-[#FF6961]" />
              {t('2. 套用給這批題目的共同規則', '2. Shared Rules for This Batch')}
            </h2>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                  {t('分割網格（最高 7×7）', 'Grid Size (Up to 7×7)')}
                </label>
                <div className="apple-glass-subtle grid grid-cols-5 gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
                  {([3, 4, 5, 6, 7] as GridSize[]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => updateRules({ gridSize: size })}
                      className={`py-1.5 text-xs font-mono-num rounded-lg cursor-pointer transition-colors ${
                        rules.gridSize === size
                          ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-semibold shadow-xs'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                      }`}
                    >
                      {size}×{size}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
                    {t('開局預開格', 'Initial Open')}
                  </label>
                  <select
                    value={rules.initialRevealed}
                    onChange={(e) => updateRules({ initialRevealed: Number(e.target.value) })}
                    className="apple-glass-subtle w-full px-2 py-1.5 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {t(`${n} 格`, `${n}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
                    {t('可翻格次數', 'Max Reveals')}
                  </label>
                  <select
                    value={rules.maxReveals === null ? 'unlimited' : String(rules.maxReveals)}
                    onChange={(e) =>
                      updateRules({
                        maxReveals:
                          e.target.value === 'unlimited' ? null : Number(e.target.value),
                      })
                    }
                    className="apple-glass-subtle w-full px-2 py-1.5 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    <option value="unlimited">{t('無限', 'Unlimited')}</option>
                    {[4, 6, 8, 10, 12, 16, 20, 25, 30].map((n) => (
                      <option key={n} value={n}>
                        {t(`最多 ${n} 格`, `Up to ${n}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
                    {t('倒數計時', 'Countdown')}
                  </label>
                  <select
                    value={
                      rules.timeLimitSeconds === null ? 'unlimited' : String(rules.timeLimitSeconds)
                    }
                    onChange={(e) =>
                      updateRules({
                        timeLimitSeconds:
                          e.target.value === 'unlimited' ? null : Number(e.target.value),
                      })
                    }
                    className="apple-glass-subtle w-full px-2 py-1.5 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    <option value="unlimited">{t('不限時', 'None')}</option>
                    {[30, 45, 60, 90, 120].map((s) => (
                      <option key={s} value={s}>
                        {t(`${s} 秒`, `${s}s`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
                  {t('圖片顯示尺寸與比例', 'Image Proportions')}
                </label>
                <div className="apple-glass-subtle grid grid-cols-2 gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
                  <button
                    type="button"
                    onClick={() => setBatchImageFit('contain')}
                    className={`py-1.5 text-xs rounded-lg cursor-pointer transition-colors ${
                      batchImageFit === 'contain'
                        ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-semibold shadow-xs'
                        : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                    }`}
                  >
                    {t('原圖大小與比例', 'Original Size & Ratio')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBatchImageFit('cover')}
                    className={`py-1.5 text-xs rounded-lg cursor-pointer transition-colors ${
                      batchImageFit === 'cover'
                        ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-semibold shadow-xs'
                        : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                    }`}
                  >
                    {t('裁切填滿 16:9', 'Crop to 16:9')}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
                  {t('格內預設微距倍率', 'Default Cell Macro Zoom')}
                </label>
                <div className="apple-glass-subtle grid grid-cols-4 gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
                  {[1, 1.4, 1.8, 2.4].map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => updateRules({ cellMacroZoom: z })}
                      className={`py-1.5 text-xs font-mono-num rounded-lg cursor-pointer transition-colors ${
                        rules.cellMacroZoom === z
                          ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-semibold shadow-xs'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                      }`}
                    >
                      {z}×
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {formError && (
              <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2]/85 dark:bg-[#7F1D1D]/45 border border-[#FECACA] dark:border-[#F87171]/35 px-3 py-2 rounded-xl">
                {formError}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                disabled={batchItems.length === 0}
                onClick={() => handleSubmitBatch(true)}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-2xl bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-45 cursor-pointer flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4" />
                {t(`批量匯入並立即開玩 (${batchItems.length} 題)`, `Import & Play Now (${batchItems.length})`)}
              </button>
              <button
                type="button"
                disabled={batchItems.length === 0}
                onClick={() => handleSubmitBatch(false)}
                className="apple-glass-subtle w-full py-2.5 px-4 text-sm font-semibold rounded-2xl border border-[#14452F]/40 dark:border-[#6EE7B7]/35 text-[#14452F] dark:text-[#6EE7B7] hover:bg-white/80 dark:hover:bg-white/15 disabled:opacity-45 cursor-pointer flex items-center justify-center gap-2 transition-colors"
              >
                <Save className="w-4 h-4" />
                {t('批量儲存至題庫', 'Save Batch to Deck')}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* SINGLE LEVEL STUDIO */
        <div className="grid grid-cols-1 lg:grid-cols-[460px_minmax(0,1fr)] gap-8 items-start">
          {/* Left: Multi-Format Upload & Live 16:9 Grid Preview */}
          <div className="apple-glass rounded-3xl border p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#14452F] dark:text-[#6EE7B7]">
                {t('1. 題目檔案匯入與分割預覽', '1. Upload Media & Grid Preview')}
              </h2>
              {imageUrl && (
                <div className="apple-glass-subtle flex items-center gap-1 p-0.5 rounded-xl border border-black/8 dark:border-white/12">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('grid')}
                    className={`px-2.5 py-1 text-xs rounded-lg cursor-pointer transition-colors ${
                      previewMode === 'grid'
                        ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-medium shadow-xs'
                        : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                    }`}
                  >
                    {t('網格效果', 'Grid View')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('original')}
                    className={`px-2.5 py-1 text-xs rounded-lg cursor-pointer transition-colors ${
                      previewMode === 'original'
                        ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-medium shadow-xs'
                        : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                    }`}
                  >
                    {t('完整原圖', 'Full Image')}
                  </button>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_PUZZLE_FILE_INPUT}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = '';
              }}
              className="hidden"
            />

            {!imageUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`aspect-video rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-colors ${
                  isDraggingFile
                    ? 'border-[#B91C1C] bg-[#B91C1C]/8'
                    : 'apple-glass-subtle border-black/15 dark:border-white/20 hover:border-[#14452F] dark:hover:border-[#6EE7B7]'
                }`}
              >
                <ImagePlus className="w-10 h-10 text-[#6E6E73] dark:text-[#A1A1A6] mb-3" />
                <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {isProcessingFile
                    ? t('正在轉換檔案為關卡影像…', 'Converting file into puzzle image…')
                    : t('點擊選擇檔案或拖曳至此', 'Click to choose a file or drag & drop here')}
                </p>
                <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mt-1.5 leading-relaxed">
                  {t(
                    '支援 JPG、PNG、JFIF、WebP、GIF、SVG、PDF（亦可一次拖曳多檔進入批量模式）',
                    'Supports JPG, PNG, JFIF, WebP, GIF, BMP, SVG, PDF (drop multiple files for batch mode)'
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  style={{
                    aspectRatio:
                      imageFit === 'contain' && imageAspectRatio
                        ? String(imageAspectRatio)
                        : '16 / 9',
                  }}
                  className="relative max-h-[340px] mx-auto w-full rounded-2xl overflow-hidden bg-[#0F2B1E]/90 border border-white/15 p-1.5"
                >
                  {isProcessingFile && (
                    <div className="absolute inset-0 z-10 bg-black/50 backdrop-blur-sm flex items-center justify-center text-white text-xs font-medium">
                      {t('正在處理檔案…', 'Processing file…')}
                    </div>
                  )}
                  {previewMode === 'original' ? (
                    <img
                      src={imageUrl}
                      alt={t('自訂題目原圖預覽', 'Puzzle image preview')}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full rounded-xl ${
                        imageFit === 'contain' ? 'object-contain' : 'object-cover'
                      }`}
                    />
                  ) : (
                    <div
                      className={`w-full h-full grid ${rules.gridSize >= 6 ? 'gap-0.5' : 'gap-1'}`}
                      style={{
                        gridTemplateColumns: `repeat(${rules.gridSize}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${rules.gridSize}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: totalCells }, (_, idx) => {
                        const row = Math.floor(idx / rules.gridSize);
                        const col = idx % rules.gridSize;
                        return (
                          <div key={idx} className="relative rounded-[4px] overflow-hidden">
                            <TileImageSlice
                              src={imageUrl}
                              alt={`Tile ${getCellCoord(idx, rules.gridSize)}`}
                              gridSize={rules.gridSize}
                              row={row}
                              col={col}
                              zoom={rules.cellMacroZoom}
                              fit={imageFit}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {pdfFile && pdfPageCount > 1 && (
                  <div className="apple-glass-subtle flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-black/8 dark:border-white/12 text-xs">
                    <span className="flex items-center gap-1.5 text-[#1D1D1F] dark:text-[#F5F5F7] font-medium">
                      <FileText className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#FF6961]" />
                      {t('PDF 頁面選擇', 'PDF Page')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={pdfCurrentPage <= 1 || isProcessingFile}
                        onClick={() => handleFile(pdfFile, pdfCurrentPage - 1)}
                        className="p-1 rounded-lg border border-black/10 dark:border-white/15 bg-white/75 dark:bg-white/10 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono-num text-[#1D1D1F] dark:text-[#F5F5F7] px-1">
                        {pdfCurrentPage} / {pdfPageCount} {t('頁', '')}
                      </span>
                      <button
                        type="button"
                        disabled={pdfCurrentPage >= pdfPageCount || isProcessingFile}
                        onClick={() => handleFile(pdfFile, pdfCurrentPage + 1)}
                        className="p-1 rounded-lg border border-black/10 dark:border-white/15 bg-white/75 dark:bg-white/10 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="apple-glass-subtle flex items-center gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
                    <button
                      type="button"
                      onClick={() => setImageFit('cover')}
                      className={`px-2.5 py-1 text-xs rounded-lg cursor-pointer transition-colors ${
                        imageFit === 'cover'
                          ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-medium shadow-xs'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                      }`}
                    >
                      {t('裁切填滿 16:9', 'Crop to 16:9')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageFit('contain')}
                      className={`px-2.5 py-1 text-xs rounded-lg cursor-pointer transition-colors ${
                        imageFit === 'contain'
                          ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-medium shadow-xs'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                      }`}
                    >
                      {t('保留完整比例', 'Original Proportions')}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="apple-glass-subtle px-3 py-1.5 text-xs font-medium rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {t('更換檔案', 'Replace File')}
                  </button>
                </div>
              </div>
            )}

            {uploadError && (
              <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2]/85 dark:bg-[#7F1D1D]/45 border border-[#FECACA] dark:border-[#F87171]/35 px-3 py-2 rounded-xl">
                {uploadError}
              </p>
            )}
          </div>

          {/* Right: Answer (Optional when filename exists!), Hints, and Rules */}
          <div className="space-y-6">
            <div className="apple-glass rounded-3xl border p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#14452F] dark:text-[#6EE7B7]">
                {t('2. 題目資訊與答案設定', '2. Puzzle Details & Answer')}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('關卡名稱（答題後顯示）', 'Puzzle Title (Shown After Round)')}
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      uploadedFileName
                        ? t(`留空將自動用「${uploadedFileName}」`, `Blank uses "${uploadedFileName}"`)
                        : t('例如：冬夜糖霜小屋', 'e.g. Gingerbread House')
                    }
                    className="apple-glass-subtle w-full px-3.5 py-2 text-sm rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('題目分類', 'Category')}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="apple-glass-subtle w-full px-3.5 py-2 text-sm rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:border-[#B91C1C]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {translateCategory(cat, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('正確答案（留空則自動使用圖片檔名）', 'Answer (Blank uses filename)')}
                  </label>
                  <input
                    type="text"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder={
                      uploadedFileName
                        ? t(`留空即為「${uploadedFileName}」`, `Blank uses "${uploadedFileName}"`)
                        : t('輸入答案，或上傳圖片自動帶入檔名', 'Enter answer or upload named file')
                    }
                    className="apple-glass-subtle w-full px-3.5 py-2 text-sm rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('可接受別名（以逗號分隔）', 'Accepted Aliases (comma-separated)')}
                  </label>
                  <input
                    type="text"
                    value={aliasesText}
                    onChange={(e) => setAliasesText(e.target.value)}
                    placeholder={t('例如：薑餅房子、糖霜屋', 'e.g. Cookie House, Gingerbread')}
                    className="apple-glass-subtle w-full px-3.5 py-2 text-sm rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('文字提示 1（選填）', 'Text Clue 1 (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={hint1}
                    onChange={(e) => setHint1(e.target.value)}
                    placeholder={t('輸入第一條提示線索', 'Enter first text clue')}
                    className="apple-glass-subtle w-full px-3.5 py-2 text-sm rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('文字提示 2（選填）', 'Text Clue 2 (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={hint2}
                    onChange={(e) => setHint2(e.target.value)}
                    placeholder={t('輸入第二條提示線索', 'Enter second text clue')}
                    className="apple-glass-subtle w-full px-3.5 py-2 text-sm rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>
              </div>
            </div>

            {/* Level Rules Configurator */}
            <div className="apple-glass rounded-3xl border p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#14452F] dark:text-[#6EE7B7] flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-[#B91C1C] dark:text-[#FF6961]" />
                  {t('3. 關卡規則設定', '3. Puzzle Rules')}
                </h2>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(['relaxed', 'standard', 'extreme', 'master7'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRules({ ...RULE_PRESETS[key].rules })}
                      className="apple-glass-subtle px-2.5 py-1 text-xs font-medium rounded-lg border border-black/10 dark:border-white/15 hover:bg-[#14452F] hover:text-white hover:border-[#14452F] cursor-pointer transition-colors"
                    >
                      {getPresetCopy(key, lang).label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('圖片分割網格（最高 7×7）', 'Grid Size (Up to 7×7)')}
                  </label>
                  <div className="apple-glass-subtle grid grid-cols-5 gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
                    {([3, 4, 5, 6, 7] as GridSize[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() =>
                          updateRules({
                            gridSize: size,
                            initialRevealed: Math.min(rules.initialRevealed, size * size - 1),
                          })
                        }
                        className={`py-1.5 text-xs font-mono-num rounded-lg cursor-pointer transition-colors ${
                          rules.gridSize === size
                            ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-semibold shadow-xs'
                            : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                        }`}
                      >
                        {size}×{size}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('開局自動翻開格數', 'Initial Revealed Tiles')}
                  </label>
                  <select
                    value={rules.initialRevealed}
                    onChange={(e) => updateRules({ initialRevealed: Number(e.target.value) })}
                    className="apple-glass-subtle w-full px-3 py-2 text-sm font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n === 0
                          ? t('0 格（全盲開局）', '0 (Fully Hidden)')
                          : t(`${n} 格`, `${n} tiles`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('最多可翻開格數', 'Max Reveals')}
                  </label>
                  <select
                    value={rules.maxReveals === null ? 'unlimited' : String(rules.maxReveals)}
                    onChange={(e) =>
                      updateRules({
                        maxReveals: e.target.value === 'unlimited' ? null : Number(e.target.value),
                      })
                    }
                    className="apple-glass-subtle w-full px-3 py-2 text-sm font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    <option value="unlimited">{t('不限格數', 'Unlimited')}</option>
                    {[4, 6, 8, 10, 12, 16, 20, 25, 30].map((n) => (
                      <option key={n} value={n}>
                        {t(`最多 ${n} 格`, `Up to ${n}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('作答次數上限', 'Max Guesses')}
                  </label>
                  <select
                    value={rules.maxGuesses === null ? 'unlimited' : String(rules.maxGuesses)}
                    onChange={(e) =>
                      updateRules({
                        maxGuesses: e.target.value === 'unlimited' ? null : Number(e.target.value),
                      })
                    }
                    className="apple-glass-subtle w-full px-3 py-2 text-sm font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    <option value="unlimited">{t('不限次數', 'Unlimited')}</option>
                    {[1, 3, 5, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {t(`最多 ${n} 次`, `Up to ${n}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('可用提示次數', 'Max Hints')}
                  </label>
                  <select
                    value={rules.maxHints}
                    onChange={(e) => updateRules({ maxHints: Number(e.target.value) })}
                    className="apple-glass-subtle w-full px-3 py-2 text-sm font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    {[0, 1, 2, 3, 5].map((n) => (
                      <option key={n} value={n}>
                        {n === 0 ? t('0 次（禁用提示）', '0 (No Hints)') : t(`${n} 次`, `${n} hints`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('關卡倒數計時', 'Countdown Timer')}
                  </label>
                  <select
                    value={
                      rules.timeLimitSeconds === null ? 'unlimited' : String(rules.timeLimitSeconds)
                    }
                    onChange={(e) =>
                      updateRules({
                        timeLimitSeconds:
                          e.target.value === 'unlimited' ? null : Number(e.target.value),
                      })
                    }
                    className="apple-glass-subtle w-full px-3 py-2 text-sm font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    <option value="unlimited">{t('不限時間', 'No Time Limit')}</option>
                    {[30, 45, 60, 90, 120, 180].map((sec) => (
                      <option key={sec} value={sec}>
                        {t(`限時 ${sec} 秒`, `${sec}s limit`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-black/8 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                    {t('格內預設微距倍率', 'Default Cell Macro Zoom')}
                  </label>
                  <div className="apple-glass-subtle grid grid-cols-4 gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
                    {[1, 1.4, 1.8, 2.4].map((zoomVal) => (
                      <button
                        key={zoomVal}
                        type="button"
                        onClick={() => updateRules({ cellMacroZoom: zoomVal })}
                        className={`py-1.5 text-xs font-mono-num rounded-lg cursor-pointer transition-colors ${
                          rules.cellMacroZoom === zoomVal
                            ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-semibold shadow-xs'
                            : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                        }`}
                      >
                        {zoomVal}×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                      {t('初始分數', 'Base Score')}
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={100}
                      value={rules.baseScore}
                      onChange={(e) =>
                        updateRules({ baseScore: Math.max(100, Number(e.target.value)) })
                      }
                      className="apple-glass-subtle w-full px-2.5 py-1.5 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                      {t('翻格扣分', 'Flip Penalty')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10}
                      value={rules.revealPenalty}
                      onChange={(e) =>
                        updateRules({ revealPenalty: Math.max(0, Number(e.target.value)) })
                      }
                      className="apple-glass-subtle w-full px-2.5 py-1.5 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                      {t('提示扣分', 'Hint Penalty')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10}
                      value={rules.hintPenalty}
                      onChange={(e) =>
                        updateRules({ hintPenalty: Math.max(0, Number(e.target.value)) })
                      }
                      className="apple-glass-subtle w-full px-2.5 py-1.5 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
                    />
                  </div>
                </div>
              </div>

              {formError && (
                <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2]/85 dark:bg-[#7F1D1D]/45 border border-[#FECACA] dark:border-[#F87171]/35 px-3 py-2 rounded-xl">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleSubmitSingle(false)}
                  className="apple-glass-subtle px-4 py-2.5 text-sm font-semibold rounded-2xl border border-[#14452F]/40 dark:border-[#6EE7B7]/35 text-[#14452F] dark:text-[#6EE7B7] hover:bg-white/80 dark:hover:bg-white/15 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {t('儲存至題庫', 'Save to Deck')}
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmitSingle(true)}
                  className="px-5 py-2.5 text-sm font-semibold rounded-2xl bg-[#B91C1C] text-white hover:bg-[#991B1B] flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Play className="w-4 h-4" />
                  {t('儲存並立即開玩', 'Save & Play Now')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
