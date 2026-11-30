import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, ImageOff, Play, ZoomIn } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { GameStatus, GridSize, ImageFitMode } from '../types/game';
import { TileImageSlice } from './TileImageSlice';

export interface TileFloatingEffect {
  id: number;
  cellIndex: number;
  text: string;
  tone: 'penalty' | 'bonus';
}

interface PuzzleGridProps {
  imageUrl: string;
  imageFit: ImageFitMode;
  boardAspectRatio?: number;
  title: string;
  gridSize: GridSize;
  revealedCells: number[];
  cellMacroZoom: number;
  status: GameStatus;
  canRevealMore: boolean;
  lastRevealedCell: number | null;
  floatingEffects: TileFloatingEffect[];
  isFullscreen?: boolean;
  sessionMaxReveals?: number | null;
  onChangeMaxReveals?: (value: number | null) => void;
  onStartPlay: () => void;
  onRevealCell: (index: number) => void;
  onInspectCell: (index: number) => void;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

export function getCellCoord(index: number, gridSize: GridSize): string {
  const row = Math.floor(index / gridSize);
  const col = index % gridSize;
  return `${COL_LABELS[col] ?? col + 1}${row + 1}`;
}

const CELEBRATION_PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  leftPct: 6 + ((i * 5.2) % 88),
  delay: (i % 6) * 0.08,
  duration: 1.4 + (i % 4) * 0.25,
  driftX: (i % 2 === 0 ? 1 : -1) * (12 + (i % 5) * 8),
  color: i % 3 === 0 ? '#E5C77B' : i % 3 === 1 ? '#B91C1C' : '#FAF8F4',
}));

export function PuzzleGrid({
  imageUrl,
  imageFit,
  boardAspectRatio = 16 / 9,
  title,
  gridSize,
  revealedCells,
  cellMacroZoom,
  status,
  canRevealMore,
  lastRevealedCell,
  floatingEffects,
  isFullscreen = false,
  sessionMaxReveals = null,
  onChangeMaxReveals,
  onStartPlay,
  onRevealCell,
  onInspectCell,
}: PuzzleGridProps) {
  const { lang, t } = useLanguage();
  const [showGridOverlayOnEnd, setShowGridOverlayOnEnd] = useState(false);
  const [fullImgError, setFullImgError] = useState(false);
  const totalCells = gridSize * gridSize;
  const isRoundFinished = status === 'WON' || status === 'LOST';

  const heightBudgetOffset = isFullscreen ? 132 : 235;
  const wrapperStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: `min(100%, calc((100vh - ${heightBudgetOffset}px) * ${boardAspectRatio}))`,
  };
  const stageStyle: React.CSSProperties = {
    aspectRatio: String(boardAspectRatio),
  };

  // When game ends (WON or LOST), reveal full image with festive win particle burst
  if (isRoundFinished && !showGridOverlayOnEnd) {
    return (
      <div className="relative mx-auto" style={wrapperStyle}>
        <div
          style={stageStyle}
          className="relative w-full rounded-xl overflow-hidden bg-[#0E291D] border border-[#C89B3C]/40 shadow-md"
        >
          {fullImgError ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#C9C2B2] p-6 text-center">
              <ImageOff className="w-10 h-10 mb-2 opacity-60" />
              <p className="text-sm">{t('無法顯示原圖', 'Unable to load original image')}</p>
            </div>
          ) : (
            <motion.img
              initial={{ scale: 1.03, opacity: 0.85 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              src={imageUrl}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setFullImgError(true)}
              className={`w-full h-full ${imageFit === 'contain' ? 'object-contain' : 'object-cover'}`}
            />
          )}

          {/* Festive Snow/Confetti Celebration on WIN */}
          {status === 'WON' && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {CELEBRATION_PARTICLES.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ y: -16, x: 0, opacity: 0, scale: 0.6 }}
                  animate={{
                    y: [0, 320],
                    x: [0, p.driftX],
                    opacity: [0, 1, 1, 0],
                    scale: [0.6, 1.1, 0.8],
                  }}
                  transition={{
                    duration: p.duration,
                    delay: p.delay,
                    ease: 'easeOut',
                  }}
                  style={{
                    left: `${p.leftPct}%`,
                    backgroundColor: p.color,
                  }}
                  className="absolute top-0 w-2.5 h-2.5 rounded-full shadow-xs"
                />
              ))}
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-white/95">
              {t('完整聖誕影像揭曉', 'Full Image Revealed')}
            </span>
            <button
              type="button"
              onClick={() => setShowGridOverlayOnEnd(true)}
              className="px-3 py-1.5 text-xs font-medium bg-white/15 hover:bg-white/25 text-white rounded-md backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              {t('檢視格線對照', 'View Grid Overlay')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative mx-auto" style={wrapperStyle}>
      <div
        style={stageStyle}
        className="relative w-full rounded-xl overflow-hidden bg-[#0F2B1E] border border-[#24563E] p-1.5 shadow-md"
      >
        <div
          className={`w-full h-full grid ${gridSize >= 6 ? 'gap-1' : 'gap-1.5'}`}
          style={{
            gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: totalCells }, (_, idx) => {
            const row = Math.floor(idx / gridSize);
            const col = idx % gridSize;
            const isRevealed =
              status !== 'READY' && (isRoundFinished || revealedCells.includes(idx));
            const isPlayerOpened = revealedCells.includes(idx);
            const coord = getCellCoord(idx, gridSize);
            const isLatest = lastRevealedCell === idx;
            const cellEffects = floatingEffects.filter((ef) => ef.cellIndex === idx);

            if (isRevealed) {
              return (
                <div key={idx} className="relative w-full h-full">
                  <motion.button
                    type="button"
                    initial={isLatest ? { scale: 0.9, opacity: 0.3 } : false}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => onInspectCell(idx)}
                    aria-label={t(
                      `放大檢視第 ${row + 1} 列第 ${col + 1} 欄 (${coord})`,
                      `Zoom tile row ${row + 1} col ${col + 1} (${coord})`
                    )}
                    title={t('點擊全幅放大檢視此格', 'Click to inspect this tile full-screen')}
                    className={`group relative w-full h-full rounded-[5px] overflow-hidden cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E5C77B] transition-transform duration-150 active:scale-[0.98] ${
                      isLatest ? 'ring-2 ring-[#E5C77B]' : ''
                    } ${isRoundFinished && !isPlayerOpened ? 'opacity-55' : ''}`}
                  >
                    <TileImageSlice
                      src={imageUrl}
                      alt={
                        isRoundFinished
                          ? `${title} ${coord}`
                          : t(`猜圖局部格子 ${coord}`, `Mystery tile ${coord}`)
                      }
                      gridSize={gridSize}
                      row={row}
                      col={col}
                      zoom={cellMacroZoom}
                      fit={imageFit}
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors duration-150 flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 bg-[#0F2B1E]/85 text-[#F6E6B8] border border-[#E5C77B]/40 p-1.5 rounded-full">
                        <ZoomIn className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </motion.button>

                  {/* Floating Score Deduction / Bonus Effects */}
                  <AnimatePresence>
                    {cellEffects.map((ef) => (
                      <motion.div
                        key={ef.id}
                        initial={{ opacity: 0, y: 6, scale: 0.85 }}
                        animate={{ opacity: 1, y: -14, scale: 1 }}
                        exit={{ opacity: 0, y: -28, scale: 0.95 }}
                        transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                        className={`pointer-events-none absolute inset-x-0 top-1 z-20 flex justify-center`}
                      >
                        <span
                          className={`px-2 py-0.5 rounded-md font-mono-num text-xs font-bold shadow-md whitespace-nowrap ${
                            ef.tone === 'penalty'
                              ? 'bg-[#B91C1C] text-white border border-white/25'
                              : 'bg-[#0F7A52] text-white border border-white/25'
                          }`}
                        >
                          {ef.text}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              );
            }

            // Pure solid color covered tile — NO text, NO numbers, NO icons
            return (
              <button
                key={idx}
                type="button"
                disabled={!canRevealMore}
                onClick={() => onRevealCell(idx)}
                aria-label={
                  canRevealMore
                    ? t(`翻開格子 ${coord}`, `Reveal tile ${coord}`)
                    : t('已達翻格上限', 'Reveal limit reached')
                }
                className={`relative w-full h-full rounded-[5px] border transition-colors duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E5C77B] ${
                  canRevealMore
                    ? 'bg-[#17402D] hover:bg-[#1F543B] border-[#265B41] hover:border-[#E5C77B]/75 cursor-pointer active:scale-[0.97]'
                    : 'bg-[#123022] border-[#1B3F2E] cursor-not-allowed'
                }`}
              />
            );
          })}
        </div>

        {status === 'READY' && (
          <div className="absolute inset-0 bg-[#0B2016]/72 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center gap-4">
            <div className="space-y-1.5 max-w-md">
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#FAF8F4]">
                {t('猜圖挑戰準備就緒', 'Ready to Guess')}
              </div>
              <p className="text-xs sm:text-sm text-[#E5DFD3]">
                {lang === 'en'
                  ? `${gridSize}×${gridSize} grid is ready — press "Start Game" to begin timer and reveal tiles`
                  : `${gridSize}×${gridSize} 聖誕猜圖板已就緒，按下「開始遊玩」即啟動計時並揭開起始格`}
              </p>
            </div>

            {onChangeMaxReveals && (
              <div className="flex items-center gap-2 bg-[#0F2B1E]/90 border border-[#2A5D44] rounded-lg px-3 py-1.5 text-xs text-[#FAF8F4]">
                <label htmlFor="pregame-max-reveals" className="text-[#C9D6CF] whitespace-nowrap">
                  {t('本局可翻格次數：', 'Max Reveals:')}
                </label>
                <select
                  id="pregame-max-reveals"
                  value={sessionMaxReveals === null ? 'unlimited' : String(sessionMaxReveals)}
                  onChange={(e) =>
                    onChangeMaxReveals(
                      e.target.value === 'unlimited' ? null : Number(e.target.value)
                    )
                  }
                  className="bg-[#17402D] border border-[#2E6B4D] text-[#E5C77B] font-mono-num font-semibold rounded px-2 py-1 cursor-pointer focus:outline-none"
                >
                  <option value="unlimited">{t('無限', 'Unlimited')}</option>
                  {[4, 6, 8, 10, 12, 16, 20, 25, 30].map((n) => (
                    <option key={n} value={n}>
                      {t(`最多 ${n} 格`, `Up to ${n}`)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={onStartPlay}
              className="px-7 py-3 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm sm:text-base font-semibold shadow-lg border border-[#E5C77B]/35 flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
            >
              <Play className="w-4 h-4 fill-current" />
              {t('開始遊玩', 'Start Game')}
            </button>
          </div>
        )}

        {isRoundFinished && showGridOverlayOnEnd && (
          <button
            type="button"
            onClick={() => setShowGridOverlayOnEnd(false)}
            className="absolute bottom-3 right-3 px-3 py-1.5 text-xs font-medium bg-[#0F2B1E]/90 hover:bg-[#0F2B1E] text-[#F6E6B8] border border-[#E5C77B]/40 rounded-md shadow-sm transition-colors cursor-pointer"
          >
            {t('切換回完整原圖', 'Back to Full Image')}
          </button>
        )}
      </div>
    </div>
  );
}
