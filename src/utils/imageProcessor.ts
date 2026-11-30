import * as pdfjsLib from 'pdfjs-dist';

// Configure pdf.js worker for Vite bundling
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export const ACCEPTED_IMAGE_EXTENSIONS = [
  'jpg',
  'jpeg',
  'png',
  'jfif',
  'webp',
  'gif',
  'bmp',
  'svg',
  'avif',
  'ico',
];

export const ACCEPTED_PUZZLE_FILE_INPUT =
  '.jpg,.jpeg,.png,.jfif,.webp,.gif,.bmp,.svg,.avif,.pdf,image/*,application/pdf';

export const ACCEPTED_IMPORT_INPUT =
  '.json,.jpg,.jpeg,.png,.jfif,.webp,.gif,.bmp,.svg,.avif,.pdf,application/json,image/*,application/pdf';

export function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() || '' : '';
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || getFileExtension(file.name) === 'pdf';
}

export function isSupportedImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  const ext = getFileExtension(file.name);
  return ACCEPTED_IMAGE_EXTENSIONS.includes(ext);
}

export interface ProcessedPuzzleAsset {
  dataUrl: string;
  width: number;
  height: number;
  aspectRatio: number;
  isPdf: boolean;
  pdfPageCount: number;
  currentPage: number;
}

export async function renderPdfPageToDataUrl(
  file: File,
  pageNumber = 1,
  maxDimension = 1200,
  quality = 0.86
): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  pageCount: number;
  currentPage: number;
}> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const clampedPage = Math.max(1, Math.min(pageCount, pageNumber));
  const page = await pdf.getPage(clampedPage);

  const baseViewport = page.getViewport({ scale: 1 });
  const maxSide = Math.max(baseViewport.width, baseViewport.height);
  const scale = maxSide > 0 ? Math.min(2.5, maxDimension / maxSide) : 1.5;
  const viewport = page.getViewport({ scale: Math.max(1, scale) });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('無法建立 PDF 畫布內容');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport,
    canvas,
  }).promise;

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return {
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    pageCount,
    currentPage: clampedPage,
  };
}

export async function processUploadedAsset(
  file: File,
  pdfPage = 1,
  maxDimension = 1200,
  quality = 0.85
): Promise<ProcessedPuzzleAsset> {
  if (isPdfFile(file)) {
    const rendered = await renderPdfPageToDataUrl(file, pdfPage, maxDimension, quality);
    return {
      dataUrl: rendered.dataUrl,
      width: rendered.width,
      height: rendered.height,
      aspectRatio: rendered.height > 0 ? rendered.width / rendered.height : 16 / 9,
      isPdf: true,
      pdfPageCount: rendered.pageCount,
      currentPage: rendered.currentPage,
    };
  }

  if (!isSupportedImageFile(file)) {
    throw new Error('不支援的檔案格式，請選擇 JPG、PNG、JFIF、WebP、GIF、SVG 或 PDF 檔案');
  }

  const processed = await new Promise<{ dataUrl: string; width: number; height: number }>(
    (resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('讀取圖片檔案失敗'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('無法解析此圖片格式，請嘗試其他圖片'));
        img.onload = () => {
          const { width, height } = img;
          let targetWidth = width || maxDimension;
          let targetHeight = height || maxDimension;

          if (targetWidth > maxDimension || targetHeight > maxDimension) {
            if (targetWidth >= targetHeight) {
              targetHeight = Math.round((targetHeight / targetWidth) * maxDimension);
              targetWidth = maxDimension;
            } else {
              targetWidth = Math.round((targetWidth / targetHeight) * maxDimension);
              targetHeight = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({
              dataUrl: reader.result as string,
              width: targetWidth,
              height: targetHeight,
            });
            return;
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', quality),
            width: targetWidth,
            height: targetHeight,
          });
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  );

  return {
    dataUrl: processed.dataUrl,
    width: processed.width,
    height: processed.height,
    aspectRatio: processed.height > 0 ? processed.width / processed.height : 16 / 9,
    isPdf: false,
    pdfPageCount: 1,
    currentPage: 1,
  };
}
