import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { GridSize, ImageFitMode } from '../types/game';
import { getCellCoord } from './PuzzleGrid';
import { TileImageSlice } from './TileImageSlice';

interface TileZoomModalProps {
  imageUrl: string;
  imageFit: ImageFitMode;
  boardAspectRatio?: number;
  title: string;
  gridSize: GridSize;
  cellIndex: number;
  revealedCells: number[];
  initialMacroZoom: number;
  onSelectCell: (index: number) => void;
  onClose: () => void;
}

const ZOOM_PRESETS = [1, 1.5, 2, 3, 4, 5];

export function TileZoomModal({
  imageUrl,
  imageFit,
  boardAspectRatio = 16 / 9,
  title,
  gridSize,
  cellIndex,
  revealedCells,
  initialMacroZoom,
  onSelectCell,
  onClose,
}: TileZoomModalProps) {
  const { t } = useLanguage();
  // Default to 1x full-tile maximized view or macro zoom so the whole tile fills the stage
  const [zoom, setZoom] = useState<number>(Math.max(1, initialMacroZoom));
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(
    null
  );
  const didDragRef = useRef(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const row = Math.floor(cellIndex / gridSize);
  const col = cellIndex % gridSize;
  const coord = getCellCoord(cellIndex, gridSize);

  const sortedRevealed = [...revealedCells].sort((a, b) => a - b);
  const currentPos = sortedRevealed.indexOf(cellIndex);

  const clampPan = (px: number, py: number, currentZoom: number) => {
    const limit = Math.max(0, (currentZoom - 1) / 2);
    return {
      x: Math.max(-limit, Math.min(limit, px)),
      y: Math.max(-limit, Math.min(limit, py)),
    };
  };

  useEffect(() => {
    setPan((prev) => clampPan(prev.x, prev.y, zoom));
  }, [zoom]);

  useEffect(() => {
    setPan({ x: 0, y: 0 });
  }, [cellIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && currentPos > 0) {
        onSelectCell(sortedRevealed[currentPos - 1]);
      } else if (
        e.key === 'ArrowRight' &&
        currentPos >= 0 &&
        currentPos < sortedRevealed.length - 1
      ) {
        onSelectCell(sortedRevealed[currentPos + 1]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onSelectCell, currentPos, sortedRevealed]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    didDragRef.current = false;
    if (zoom <= 1) return;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current || !viewportRef.current) return;
    const rawDx = e.clientX - dragStartRef.current.clientX;
    const rawDy = e.clientY - dragStartRef.current.clientY;
    if (Math.hypot(rawDx, rawDy) > 5) {
      didDragRef.current = true;
    }
    const rect = viewportRef.current.getBoundingClientRect();
    const dx = rawDx / rect.width;
    const dy = rawDy / rect.height;
    setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoom));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleViewportClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    onClose();
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    setZoom((prev) => Number(Math.max(1, Math.min(5, prev + delta)).toFixed(2)));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(`全幅放大檢視格子 ${coord}`, `Full-view tile zoom ${coord}`)}
      className="fixed inset-0 z-50 bg-[#081710]/94 backdrop-blur-sm flex flex-col p-2 sm:p-4 cursor-pointer"
      onClick={onClose}
    >
      <div className="w-full h-full flex flex-col bg-[#0E261B] rounded-xl border border-[#2A5D44] shadow-2xl overflow-hidden">
        {/* Slim Single-Row Header & Controls Bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-4 py-2.5 border-b border-[#224C37] bg-[#0B1F16] flex flex-wrap items-center justify-between gap-3 shrink-0 cursor-default"
        >
          <div className="flex items-center gap-3">
            <h3 className="text-sm sm:text-base font-semibold text-[#FAF8F4]">
              {t('局部全幅放大 · 座標', 'Full-View Tile Zoom · Tile')}{' '}
              <span className="font-mono-num text-[#E5C77B]">{coord}</span>
            </h3>
            <span className="hidden md:inline text-xs text-[#A3B8AE]">
              {t(
                `點擊畫面任意處即可返回 · 第 ${row + 1} 列 第 ${col + 1} 欄`,
                `Click anywhere to return · Row ${row + 1}, Col ${col + 1}`
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Zoom Presets */}
            <div className="flex items-center gap-1 p-1 bg-[#143526] rounded-lg border border-[#24543D]">
              {ZOOM_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setZoom(preset)}
                  className={`px-2 py-1 text-xs font-mono-num font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    Math.abs(zoom - preset) < 0.15
                      ? 'bg-[#B91C1C] text-white'
                      : 'text-[#D4E0DA] hover:text-white'
                  }`}
                >
                  {preset}×
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                aria-label={t('縮小', 'Zoom out')}
                className="p-1.5 rounded-lg border border-[#24543D] bg-[#143526] text-[#E5DFD3] hover:text-white cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(5, Number((z + 0.5).toFixed(1))))}
                aria-label={t('放大', 'Zoom in')}
                className="p-1.5 rounded-lg border border-[#24543D] bg-[#143526] text-[#E5DFD3] hover:text-white cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                aria-label={t('重設視角', 'Reset view')}
                title={t('重設為整格全幅 (1×)', 'Reset to 1×')}
                className="p-1.5 rounded-lg border border-[#24543D] bg-[#143526] text-[#E5DFD3] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {sortedRevealed.length > 1 && (
              <div className="flex items-center gap-1 pl-1 border-l border-[#224C37]">
                <button
                  type="button"
                  disabled={currentPos <= 0}
                  onClick={() => currentPos > 0 && onSelectCell(sortedRevealed[currentPos - 1])}
                  aria-label={t('上一已開格', 'Previous revealed tile')}
                  className="px-2 py-1.5 text-xs rounded-lg border border-[#24543D] bg-[#143526] text-[#E5DFD3] hover:text-white disabled:opacity-35 cursor-pointer flex items-center gap-0.5"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t('上一格', 'Prev')}</span>
                </button>
                <span className="text-xs font-mono-num text-[#A3B8AE] px-1">
                  {currentPos + 1}/{sortedRevealed.length}
                </span>
                <button
                  type="button"
                  disabled={currentPos < 0 || currentPos >= sortedRevealed.length - 1}
                  onClick={() =>
                    currentPos >= 0 &&
                    currentPos < sortedRevealed.length - 1 &&
                    onSelectCell(sortedRevealed[currentPos + 1])
                  }
                  aria-label={t('下一已開格', 'Next revealed tile')}
                  className="px-2 py-1.5 text-xs rounded-lg border border-[#24543D] bg-[#143526] text-[#E5DFD3] hover:text-white disabled:opacity-35 cursor-pointer flex items-center gap-0.5"
                >
                  <span className="hidden sm:inline">{t('下一格', 'Next')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t('返回盤面', 'Back to board')}
              className="px-2.5 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold cursor-pointer ml-1 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('返回', 'Back')}</span>
            </button>
          </div>
        </div>

        {/* Click-Anywhere-To-Return Maximized Stage */}
        <div
          onClick={onClose}
          className="flex-1 min-h-0 w-full flex items-center justify-center p-2 sm:p-4 bg-[#081710] cursor-pointer"
        >
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={handleViewportClick}
            onWheel={handleWheel}
            style={{
              aspectRatio: String(boardAspectRatio),
              maxWidth: `min(100%, calc((100vh - 110px) * ${boardAspectRatio}))`,
            }}
            className={`relative w-full rounded-lg overflow-hidden border border-[#2A5D44] bg-[#0E261B] touch-none shadow-2xl ${
              zoom > 1
                ? isDragging
                  ? 'cursor-grabbing'
                  : 'cursor-pointer'
                : 'cursor-pointer'
            }`}
          >
            <TileImageSlice
              src={imageUrl}
              alt={t(`${title} 全幅放大局部 ${coord}`, `${title} zoomed tile ${coord}`)}
              gridSize={gridSize}
              row={row}
              col={col}
              zoom={zoom}
              panX={pan.x}
              panY={pan.y}
              fit={imageFit}
            />
            <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-md bg-black/70 text-[#F6E6B8] border border-[#E5C77B]/30 font-mono-num text-xs flex items-center gap-1.5 pointer-events-none">
              <Move className="w-3.5 h-3.5 opacity-85" />
              <span>
                {t(
                  `座標 ${coord} · ${zoom.toFixed(1)}× · 點擊任意處返回`,
                  `Tile ${coord} · ${zoom.toFixed(1)}× · Click anywhere to return`
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
