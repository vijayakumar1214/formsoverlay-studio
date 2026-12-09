import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { FormPage, MappingProject, SavedProjectPayload } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function loadImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Failed to load image dimensions.'));
    img.src = dataUrl;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function loadPdfPages(file: File, startIndex: number): Promise<FormPage[]> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pages: FormPage[] = [];
  const baseName = file.name.replace(/\.pdf$/i, '');

  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i);
    const viewport1x = page.getViewport({ scale: 1 });
    // Target ~2480px width or ~3508px height (300 DPI A4 equivalent)
    const scale = Math.min(3.5, Math.max(2, 2480 / Math.max(viewport1x.width, 1), 3508 / Math.max(viewport1x.height, 1)));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const aspect = canvas.width / canvas.height;

    pages.push({
      id: uid('page'),
      name: `${baseName} - Page ${i}`,
      fileName: `page_${startIndex + i}.jpg`,
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      fitMode: aspect < 0.55 ? 'contain' : 'stretch',
    });
  }

  return pages;
}

export async function loadUploadedFiles(files: FileList | File[], existingCount: number): Promise<FormPage[]> {
  const list = Array.from(files);
  const loaded: FormPage[] = [];

  for (const file of list) {
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const pdfPages = await loadPdfPages(file, existingCount + loaded.length);
      loaded.push(...pdfPages);
    } else if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
      const dataUrl = await readFileAsDataUrl(file);
      const { width, height } = await loadImageDimensions(dataUrl);
      const aspect = width / Math.max(height, 1);
      const idx = existingCount + loaded.length + 1;
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';

      loaded.push({
        id: uid('page'),
        name: file.name.replace(/\.[^.]+$/, ''),
        fileName: `page_${idx}.${ext === 'jpeg' ? 'jpg' : ext}`,
        dataUrl,
        width,
        height,
        fitMode: aspect < 0.55 ? 'contain' : 'stretch',
      });
    }
  }

  return loaded;
}

export async function parseSavedProjectFile(file: File): Promise<MappingProject> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<SavedProjectPayload>;
  if (!Array.isArray(parsed.pages) || !Array.isArray(parsed.fields)) {
    throw new Error('Invalid project file: missing pages or fields.');
  }
  return {
    title: parsed.title || 'MappedForm',
    pages: parsed.pages,
    fields: parsed.fields,
  };
}
