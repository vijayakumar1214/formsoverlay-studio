import type { FormPage } from '../types';

export function estimateBoxCount(widthPct: number): number {
  return Math.max(1, Math.min(80, Math.round(widthPct / 1.85)));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load page image'));
    img.src = src;
  });
}

/**
 * Scans the cropped rectangle on the uploaded form image for repeating vertical
 * grid borders so `boxCount` matches the actual printed boxes on the form.
 */
export async function detectBoxCountFromPage(
  page: FormPage,
  rect: { x: number; y: number; width: number; height: number }
): Promise<number> {
  const fallback = estimateBoxCount(rect.width);
  if (rect.width < 2 || rect.height < 0.8 || !page.dataUrl) {
    return fallback;
  }

  try {
    const img = await loadImage(page.dataUrl);
    const iw = img.naturalWidth || page.width;
    const ih = img.naturalHeight || page.height;
    if (!iw || !ih) return fallback;

    let normX = rect.x / 100;
    let normY = rect.y / 100;
    let normW = rect.width / 100;
    let normH = rect.height / 100;

    if (page.fitMode === 'contain') {
      const pageAspect = 210 / 297;
      const imgAspect = iw / ih;
      if (imgAspect > pageAspect) {
        const renderedH = pageAspect / imgAspect;
        const offsetY = (1 - renderedH) / 2;
        normY = (normY - offsetY) / renderedH;
        normH = normH / renderedH;
      } else {
        const renderedW = imgAspect / pageAspect;
        const offsetX = (1 - renderedW) / 2;
        normX = (normX - offsetX) / renderedW;
        normW = normW / renderedW;
      }
    }

    const sx = Math.max(0, Math.min(iw - 1, normX * iw));
    const sy = Math.max(0, Math.min(ih - 1, normY * ih));
    const sw = Math.max(4, Math.min(iw - sx, normW * iw));
    const sh = Math.max(4, Math.min(ih - sy, normH * ih));

    // Sample only the vertical middle band (30%..70% of box height) to avoid
    // horizontal top/bottom borders and slightly overlapping labels.
    const bandY = sy + sh * 0.3;
    const bandH = Math.max(2, sh * 0.4);

    const canvasW = Math.min(1400, Math.max(400, Math.round(sw * 2)));
    const canvasH = 24;
    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;

    ctx.drawImage(img, sx, bandY, sw, bandH, 0, 0, canvasW, canvasH);
    const { data } = ctx.getImageData(0, 0, canvasW, canvasH);

    const colLuma = new Float32Array(canvasW);
    for (let x = 0; x < canvasW; x += 1) {
      let sum = 0;
      for (let y = 0; y < canvasH; y += 1) {
        const idx = (y * canvasW + x) * 4;
        sum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }
      colLuma[x] = sum / canvasH;
    }

    // Compare each column to a local background baseline (~25px radius)
    // so tinted/pink/blue form backgrounds still expose thin grey/colored borders.
    const radius = Math.max(12, Math.round(canvasW * (1.2 / Math.max(2, rect.width))));
    const darkScore = new Float32Array(canvasW);
    for (let x = 0; x < canvasW; x += 1) {
      const lo = Math.max(0, x - radius);
      const hi = Math.min(canvasW - 1, x + radius);
      let maxLocal = 0;
      for (let k = lo; k <= hi; k += 1) {
        if (colLuma[k] > maxLocal) maxLocal = colLuma[k];
      }
      darkScore[x] = Math.max(0, maxLocal - colLuma[x]);
    }

    let maxDark = 0;
    for (let x = 0; x < canvasW; x += 1) {
      if (darkScore[x] > maxDark) maxDark = darkScore[x];
    }
    if (maxDark < 10) return fallback;

    // Require strong vertical continuity across sampled middle rows
    const rowDarkThreshold = maxDark * 0.35;
    const colContinuity = new Float32Array(canvasW);
    for (let x = 0; x < canvasW; x += 1) {
      const lo = Math.max(0, x - radius);
      const hi = Math.min(canvasW - 1, x + radius);
      let localRef = 0;
      for (let k = lo; k <= hi; k += 1) {
        if (colLuma[k] > localRef) localRef = colLuma[k];
      }
      let hits = 0;
      for (let y = 0; y < canvasH; y += 1) {
        const idx = (y * canvasW + x) * 4;
        const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        if (localRef - luma >= rowDarkThreshold) hits += 1;
      }
      colContinuity[x] = hits / canvasH;
    }

    const peakThreshold = Math.max(8, maxDark * 0.28);
    const minSepPx = Math.max(4, Math.round(canvasW * (0.9 / Math.max(1, rect.width))));
    const peaks: number[] = [];

    let x = 0;
    while (x < canvasW) {
      if (darkScore[x] >= peakThreshold && colContinuity[x] >= 0.65) {
        let bestX = x;
        let bestScore = darkScore[x];
        let end = x + 1;
        while (end < canvasW && darkScore[end] >= peakThreshold * 0.6) {
          if (darkScore[end] > bestScore) {
            bestScore = darkScore[end];
            bestX = end;
          }
          end += 1;
        }
        if (peaks.length === 0 || bestX - peaks[peaks.length - 1] >= minSepPx) {
          peaks.push(bestX);
        } else if (darkScore[bestX] > darkScore[peaks[peaks.length - 1]]) {
          peaks[peaks.length - 1] = bestX;
        }
        x = end;
      } else {
        x += 1;
      }
    }

    if (peaks.length >= 2) {
      const gaps: number[] = [];
      for (let i = 1; i < peaks.length; i += 1) {
        const gapPx = peaks[i] - peaks[i - 1];
        const gapPct = (gapPx / canvasW) * rect.width;
        if (gapPct >= 0.9 && gapPct <= 6.5) {
          gaps.push(gapPx);
        }
      }
      if (gaps.length >= 1) {
        gaps.sort((a, b) => a - b);
        const medianGapPx = gaps[Math.floor(gaps.length / 2)];
        const detected = Math.round(canvasW / medianGapPx);
        return Math.max(1, Math.min(80, detected));
      }
    }

    if (peaks.length === 1 && peaks[0] > canvasW * 0.32 && peaks[0] < canvasW * 0.68) {
      return 2;
    }

    return fallback;
  } catch {
    return fallback;
  }
}
