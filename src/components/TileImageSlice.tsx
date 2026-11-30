import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { GridSize, ImageFitMode } from '../types/game';
import { useLanguage } from '../i18n/LanguageContext';

interface TileImageSliceProps {
  src: string;
  alt: string;
  gridSize: GridSize;
  row: number;
  col: number;
  zoom?: number;
  panX?: number; // normalized [-0.5*(zoom-1), +0.5*(zoom-1)]
  panY?: number;
  fit?: ImageFitMode;
  className?: string;
}

export function TileImageSlice({
  src,
  alt,
  gridSize,
  row,
  col,
  zoom = 1,
  panX = 0,
  panY = 0,
  fit = 'cover',
  className = '',
}: TileImageSliceProps) {
  const [hasError, setHasError] = useState(false);
  const { t } = useLanguage();

  if (hasError || !src) {
    return (
      <div
        className={`relative w-full h-full bg-[#133827] text-[#C9C2B2] flex flex-col items-center justify-center p-2 text-center select-none ${className}`}
      >
        <ImageOff className="w-5 h-5 mb-1 opacity-70" />
        <span className="text-[11px] leading-tight">{t('圖片載入失敗', 'Failed to load image')}</span>
      </div>
    );
  }

  const sizePct = gridSize * zoom * 100;
  const leftPct = (0.5 - (col + 0.5) * zoom + panX) * 100;
  const topPct = (0.5 - (row + 0.5) * zoom + panY) * 100;

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#0E291D] select-none ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setHasError(true)}
        style={{
          position: 'absolute',
          width: `${sizePct}%`,
          height: `${sizePct}%`,
          maxWidth: 'none',
          left: `${leftPct}%`,
          top: `${topPct}%`,
          objectFit: fit,
        }}
      />
    </div>
  );
}
