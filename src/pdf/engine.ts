import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';
import type {
  BookmarkNode,
  CommentAnnotation,
  DocumentMetadata,
  FontInfo,
  FormFieldItem,
  PageTextData,
} from '../types/pdf';

let workerInitialized = false;

export function initPdfWorker(): void {
  if (!workerInitialized) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    workerInitialized = true;
  }
}

export interface LoadedPdfAnalysis {
  proxy: PDFDocumentProxy;
  pageCount: number;
  metadata: DocumentMetadata;
  bookmarks: BookmarkNode[];
  formFields: FormFieldItem[];
  fonts: FontInfo[];
}

export async function loadPdfAnalysis(bytes: Uint8Array): Promise<LoadedPdfAnalysis> {
  initPdfWorker();
  // Pass a copy so pdfjs worker transfer never detaches caller's Uint8Array
  const copy = new Uint8Array(bytes);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const proxy = await loadingTask.promise;
  const pageCount = proxy.numPages;

  let title = '';
  let author = '';
  let subject = '';
  let keywords = '';
  let creator = '';
  let producer = '';
  let pdfVersion = '1.7';

  try {
    const meta = await proxy.getMetadata();
    const info = (meta.info ?? {}) as Record<string, unknown>;
    title = typeof info.Title === 'string' ? info.Title : '';
    author = typeof info.Author === 'string' ? info.Author : '';
    subject = typeof info.Subject === 'string' ? info.Subject : '';
    keywords = typeof info.Keywords === 'string' ? info.Keywords : '';
    creator = typeof info.Creator === 'string' ? info.Creator : '';
    producer = typeof info.Producer === 'string' ? info.Producer : '';
    pdfVersion = typeof info.PDFFormatVersion === 'string' ? info.PDFFormatVersion : '1.7';
  } catch {
    // Tolerant fallback for malformed info dictionaries
  }

  let pageSizeText = '8.5 × 11 in (Letter)';
  if (pageCount > 0) {
    try {
      const firstPage = await proxy.getPage(1);
      const vp = firstPage.getViewport({ scale: 1 });
      const widthIn = (vp.width / 72).toFixed(2);
      const heightIn = (vp.height / 72).toFixed(2);
      pageSizeText = `${widthIn} × ${heightIn} in (${Math.round(vp.width)} × ${Math.round(vp.height)} pt)`;
    } catch {
      // Ignore
    }
  }

  const bookmarks = await extractOutline(proxy);
  const { formFields, encrypted, fonts } = await inspectWithPdfLib(bytes, proxy);

  const metadata: DocumentMetadata = {
    title,
    author,
    subject,
    keywords,
    creator,
    producer,
    pdfVersion,
    pageSizeText,
    fileSizeBytes: bytes.byteLength,
    encrypted,
    permissionsSummary: encrypted
      ? 'Encrypted document (opened with viewer permissions)'
      : 'Unrestricted (Print, Copy, Edit, Annotate, Fill Forms)',
  };

  return {
    proxy,
    pageCount,
    metadata,
    bookmarks,
    formFields,
    fonts,
  };
}

async function resolveDestPage(proxy: PDFDocumentProxy, dest: unknown): Promise<number | null> {
  try {
    let resolved = dest;
    if (typeof dest === 'string') {
      resolved = await proxy.getDestination(dest);
    }
    if (Array.isArray(resolved) && resolved.length > 0 && resolved[0] && typeof resolved[0] === 'object') {
      const idx = await proxy.getPageIndex(resolved[0] as Parameters<PDFDocumentProxy['getPageIndex']>[0]);
      return idx + 1;
    }
  } catch {
    return null;
  }
  return null;
}

async function extractOutline(proxy: PDFDocumentProxy): Promise<BookmarkNode[]> {
  try {
    const raw = await proxy.getOutline();
    if (!raw || raw.length === 0) return [];
    const convert = async (items: typeof raw): Promise<BookmarkNode[]> => {
      const result: BookmarkNode[] = [];
      for (const item of items) {
        const pageNumber = item.dest ? await resolveDestPage(proxy, item.dest) : null;
        const children = item.items?.length ? await convert(item.items) : [];
        result.push({
          title: item.title || 'Untitled bookmark',
          pageNumber,
          children,
        });
      }
      return result;
    };
    return await convert(raw);
  } catch {
    return [];
  }
}

async function inspectWithPdfLib(
  bytes: Uint8Array,
  proxy: PDFDocumentProxy
): Promise<{ formFields: FormFieldItem[]; encrypted: boolean; fonts: FontInfo[] }> {
  const formFields: FormFieldItem[] = [];
  let encrypted = false;
  const fontMap = new Map<string, FontInfo>();

  try {
    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    encrypted = pdfDoc.isEncrypted;
    try {
      const form = pdfDoc.getForm();
      for (const field of form.getFields()) {
        const name = field.getName();
        if (field instanceof PDFTextField) {
          formFields.push({
            name,
            type: 'text',
            value: field.getText() ?? '',
            readOnly: field.isReadOnly(),
          });
        } else if (field instanceof PDFCheckBox) {
          formFields.push({
            name,
            type: 'checkbox',
            value: field.isChecked(),
            readOnly: field.isReadOnly(),
          });
        } else if (field instanceof PDFDropdown) {
          formFields.push({
            name,
            type: 'dropdown',
            value: field.getSelected()[0] ?? '',
            options: field.getOptions(),
            readOnly: field.isReadOnly(),
          });
        } else if (field instanceof PDFRadioGroup) {
          formFields.push({
            name,
            type: 'radio',
            value: field.getSelected() ?? '',
            options: field.getOptions(),
            readOnly: field.isReadOnly(),
          });
        } else {
          formFields.push({
            name,
            type: 'button',
            value: '',
            readOnly: field.isReadOnly(),
          });
        }
      }
    } catch {
      // Document may have no form dictionary
    }
  } catch {
    // Tolerant fallback
  }

  // Gather font names from page operator lists & commonObjs
  try {
    const samplePages = Math.min(proxy.numPages, 6);
    for (let p = 1; p <= samplePages; p++) {
      const page = await proxy.getPage(p);
      await page.getOperatorList();
      const common = page.commonObjs as unknown as {
        _objs?: Record<string, { data?: { name?: string; type?: string; mimetype?: string } }>;
      };
      if (common && common._objs) {
        for (const [key, entry] of Object.entries(common._objs)) {
          if (key.startsWith('g_d') && entry?.data?.name) {
            const cleanName = entry.data.name.replace(/^[A-Z]{6}\+/, '');
            if (!fontMap.has(cleanName)) {
              fontMap.set(cleanName, {
                name: cleanName,
                type: entry.data.type ?? 'TrueType / Type1',
                embedded: entry.data.name.includes('+') || Boolean(entry.data.mimetype),
              });
            }
          }
        }
      }
    }
  } catch {
    // Ignore font inspection issues
  }

  if (fontMap.size === 0) {
    fontMap.set('Helvetica (Standard 14)', {
      name: 'Helvetica',
      type: 'Type1 (Standard)',
      embedded: false,
    });
  }

  return { formFields, encrypted, fonts: Array.from(fontMap.values()) };
}

export async function extractDocumentText(proxy: PDFDocumentProxy): Promise<PageTextData[]> {
  const results: PageTextData[] = [];
  for (let i = 1; i <= proxy.numPages; i++) {
    try {
      const page = await proxy.getPage(i);
      const tc = await page.getTextContent();
      const items = tc.items.flatMap((it) =>
        'str' in it
          ? [
              {
                str: it.str,
                transform: it.transform,
                width: it.width,
                height: it.height,
              },
            ]
          : []
      );
      const fullText = items.map((it) => it.str).join(' ');
      results.push({ pageIndex: i - 1, fullText, items });
    } catch {
      results.push({ pageIndex: i - 1, fullText: '', items: [] });
    }
  }
  return results;
}

export async function renderPageToCanvas(
  proxy: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number,
  extraRotation = 0,
  cancelRef?: { cancel?: () => void }
): Promise<{ width: number; height: number }> {
  const page = await proxy.getPage(pageNumber);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const totalRotation = (page.rotate + extraRotation) % 360;
  const viewport = page.getViewport({ scale, rotation: totalRotation });
  const hiDpiViewport = page.getViewport({ scale: scale * dpr, rotation: totalRotation });

  canvas.width = Math.max(1, Math.floor(hiDpiViewport.width));
  canvas.height = Math.max(1, Math.floor(hiDpiViewport.height));
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: viewport.width, height: viewport.height };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const task = page.render({
    canvasContext: ctx,
    viewport: hiDpiViewport,
  });

  if (cancelRef) {
    cancelRef.cancel = () => task.cancel();
  }

  await task.promise;
  return { width: viewport.width, height: viewport.height };
}

export async function rotatePdfPages(
  bytes: Uint8Array,
  pageIndices: number[],
  deltaDegrees: number
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  for (const idx of pageIndices) {
    const page = pages[idx];
    if (page) {
      const current = page.getRotation().angle;
      const next = (((current + deltaDegrees) % 360) + 360) % 360;
      page.setRotation(degrees(next));
    }
  }
  return await pdfDoc.save();
}

export async function deletePdfPages(bytes: Uint8Array, pageIndices: number[]): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = pdfDoc.getPageCount();
  const toDelete = new Set(pageIndices);
  if (toDelete.size >= total) {
    throw new Error('Cannot delete all pages from a document.');
  }
  const sortedDesc = Array.from(toDelete).sort((a, b) => b - a);
  for (const idx of sortedDesc) {
    if (idx >= 0 && idx < pdfDoc.getPageCount()) {
      pdfDoc.removePage(idx);
    }
  }
  return await pdfDoc.save();
}

export async function movePdfPage(bytes: Uint8Array, fromIndex: number, toIndex: number): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  if (fromIndex < 0 || fromIndex >= total || toIndex < 0 || toIndex >= total || fromIndex === toIndex) {
    return bytes;
  }
  const order = Array.from({ length: total }, (_, i) => i);
  const [moved] = order.splice(fromIndex, 1);
  order.splice(toIndex, 0, moved);

  const outDoc = await PDFDocument.create();
  copyDocMetadata(srcDoc, outDoc);
  const copied = await outDoc.copyPages(srcDoc, order);
  for (const page of copied) {
    outDoc.addPage(page);
  }
  return await outDoc.save();
}

export async function insertBlankPdfPage(bytes: Uint8Array, atIndex: number): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const refPage = pdfDoc.getPages()[Math.max(0, Math.min(atIndex - 1, pdfDoc.getPageCount() - 1))];
  const size = refPage ? refPage.getSize() : { width: 612, height: 792 };
  pdfDoc.insertPage(Math.max(0, Math.min(atIndex, pdfDoc.getPageCount())), [size.width, size.height]);
  return await pdfDoc.save();
}

export async function extractPdfPages(bytes: Uint8Array, pageIndices: number[]): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const valid = pageIndices.filter((i) => i >= 0 && i < srcDoc.getPageCount());
  if (valid.length === 0) {
    throw new Error('Select at least one page to extract.');
  }
  const outDoc = await PDFDocument.create();
  copyDocMetadata(srcDoc, outDoc);
  const pages = await outDoc.copyPages(srcDoc, valid);
  for (const page of pages) {
    outDoc.addPage(page);
  }
  return await outDoc.save();
}

export async function splitPdfEveryN(
  bytes: Uint8Array,
  baseName: string,
  everyN: number
): Promise<{ name: string; bytes: Uint8Array }[]> {
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const step = Math.max(1, Math.floor(everyN));
  const stem = baseName.replace(/\.pdf$/i, '');
  const parts: { name: string; bytes: Uint8Array }[] = [];

  for (let start = 0, partNum = 1; start < total; start += step, partNum++) {
    const end = Math.min(total, start + step);
    const indices = Array.from({ length: end - start }, (_, k) => start + k);
    const partDoc = await PDFDocument.create();
    const pages = await partDoc.copyPages(srcDoc, indices);
    for (const p of pages) partDoc.addPage(p);
    parts.push({
      name: `${stem}-part-${partNum}.pdf`,
      bytes: await partDoc.save(),
    });
  }
  return parts;
}

export async function combinePdfFiles(files: { name: string; bytes: Uint8Array }[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  merged.setTitle('Combined PDF');
  merged.setCreator('PdfCraft');
  merged.setProducer('PdfCraft');

  for (const file of files) {
    const src = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
    const indices = src.getPageIndices();
    const pages = await merged.copyPages(src, indices);
    for (const page of pages) {
      merged.addPage(page);
    }
  }
  return await merged.save();
}

export async function updatePdfMetadata(
  bytes: Uint8Array,
  meta: Pick<DocumentMetadata, 'title' | 'author' | 'subject' | 'keywords'>
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  pdfDoc.setTitle(meta.title);
  pdfDoc.setAuthor(meta.author);
  pdfDoc.setSubject(meta.subject);
  pdfDoc.setKeywords(
    meta.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  pdfDoc.setProducer('PdfCraft');
  return await pdfDoc.save();
}

export async function applyFormValuesToPdf(
  bytes: Uint8Array,
  fields: FormFieldItem[]
): Promise<Uint8Array> {
  if (fields.length === 0) return bytes;
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  let form;
  try {
    form = pdfDoc.getForm();
  } catch {
    return bytes;
  }
  for (const item of fields) {
    try {
      const f = form.getField(item.name);
      if (f instanceof PDFTextField && typeof item.value === 'string') {
        f.setText(item.value);
      } else if (f instanceof PDFCheckBox && typeof item.value === 'boolean') {
        if (item.value) f.check();
        else f.uncheck();
      } else if (f instanceof PDFDropdown && typeof item.value === 'string' && item.value) {
        f.select(item.value);
      } else if (f instanceof PDFRadioGroup && typeof item.value === 'string' && item.value) {
        f.select(item.value);
      }
    } catch {
      // Ignore individual field errors
    }
  }
  try {
    return await pdfDoc.save({ updateFieldAppearances: true });
  } catch {
    return await pdfDoc.save({ updateFieldAppearances: false });
  }
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return rgb(0.1, 0.1, 0.12);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return rgb(0.1, 0.1, 0.12);
  return rgb(r, g, b);
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; isPng: boolean } {
  const isPng = dataUrl.startsWith('data:image/png');
  const base64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(base64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    arr[i] = bin.charCodeAt(i);
  }
  return { bytes: arr, isPng };
}

export async function bakeAnnotationsToPdf(
  bytes: Uint8Array,
  annotations: CommentAnnotation[]
): Promise<Uint8Array> {
  if (annotations.length === 0) return bytes;
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);
  const pages = pdfDoc.getPages();

  for (const ann of annotations) {
    const page = pages[ann.pageIndex];
    if (!page) continue;
    const { width, height } = page.getSize();
    const x = ann.rect.x * width;
    const w = Math.max(8, ann.rect.width * width);
    const h = Math.max(8, ann.rect.height * height);
    const y = height - (ann.rect.y * height + h);
    const color = hexToRgb(ann.color || '#b70228');

    try {
      if (ann.kind === 'addtext') {
        const size = ann.fontSize ?? 14;
        const font =
          ann.fontFamily === 'serif'
            ? fontSerif
            : ann.fontFamily === 'mono'
              ? fontMono
              : fontSans;
        const lines = (ann.content || '').split('\n');
        let lineY = height - ann.rect.y * height - size;
        for (const line of lines) {
          page.drawText(line, {
            x,
            y: lineY,
            size,
            font,
            color,
          });
          lineY -= size * 1.25;
        }
      } else if (ann.kind === 'highlight') {
        page.drawRectangle({
          x,
          y,
          width: w,
          height: h,
          color: hexToRgb(ann.color || '#fde047'),
          opacity: 0.35,
        });
      } else if (ann.kind === 'underline') {
        page.drawLine({
          start: { x, y },
          end: { x: x + w, y },
          thickness: ann.strokeWidth ?? 1.75,
          color,
        });
      } else if (ann.kind === 'strikeout') {
        page.drawLine({
          start: { x, y: y + h / 2 },
          end: { x: x + w, y: y + h / 2 },
          thickness: ann.strokeWidth ?? 1.75,
          color,
        });
      } else if (ann.kind === 'square') {
        page.drawRectangle({
          x,
          y,
          width: w,
          height: h,
          borderColor: color,
          borderWidth: ann.strokeWidth ?? 2,
        });
      } else if (ann.kind === 'circle') {
        page.drawEllipse({
          x: x + w / 2,
          y: y + h / 2,
          xScale: w / 2,
          yScale: h / 2,
          borderColor: color,
          borderWidth: ann.strokeWidth ?? 2,
        });
      } else if (ann.kind === 'redact') {
        const fill = ann.redactMode === 'white' ? rgb(1, 1, 1) : rgb(0.05, 0.05, 0.07);
        page.drawRectangle({
          x,
          y,
          width: w,
          height: h,
          color: fill,
        });
      } else if (ann.kind === 'stamp') {
        const label = ann.stampLabel || ann.content || 'APPROVED';
        const stampColor =
          label === 'CONFIDENTIAL'
            ? rgb(0.72, 0.01, 0.16)
            : label === 'APPROVED'
              ? rgb(0.08, 0.5, 0.24)
              : label === 'DRAFT'
                ? rgb(0.15, 0.38, 0.72)
                : rgb(0.55, 0.35, 0.05);
        page.drawRectangle({
          x,
          y,
          width: Math.max(w, 100),
          height: Math.max(h, 28),
          borderColor: stampColor,
          borderWidth: 2,
          color: rgb(1, 1, 1),
          opacity: 0.9,
        });
        page.drawText(label, {
          x: x + 10,
          y: y + Math.max(h, 28) / 2 - 5,
          size: 13,
          font: fontSansBold,
          color: stampColor,
        });
      } else if (ann.kind === 'ink' && ann.points) {
        const thickness = ann.strokeWidth ?? 2.5;
        for (const stroke of ann.points) {
          for (let i = 1; i < stroke.length; i++) {
            const p0 = stroke[i - 1];
            const p1 = stroke[i];
            page.drawLine({
              start: { x: p0.x * width, y: height - p0.y * height },
              end: { x: p1.x * width, y: height - p1.y * height },
              thickness,
              color,
            });
          }
        }
      } else if (ann.kind === 'image' && ann.imageDataUrl) {
        const { bytes: imgBytes, isPng } = dataUrlToBytes(ann.imageDataUrl);
        const embedded = isPng ? await pdfDoc.embedPng(imgBytes) : await pdfDoc.embedJpg(imgBytes);
        page.drawImage(embedded, {
          x,
          y,
          width: w,
          height: h,
        });
      } else if (ann.kind === 'freetext') {
        const boxW = Math.max(w, 120);
        const boxH = Math.max(h, 26);
        page.drawRectangle({
          x,
          y,
          width: boxW,
          height: boxH,
          color: rgb(0.99, 0.97, 0.91),
          borderColor: color,
          borderWidth: 1,
        });
        page.drawText(ann.content.slice(0, 120), {
          x: x + 6,
          y: y + boxH - 15,
          size: ann.fontSize ?? 11,
          font: fontSans,
          color: rgb(0.1, 0.12, 0.18),
        });
      } else if (ann.kind === 'note') {
        page.drawRectangle({
          x: Math.max(4, x - 9),
          y: Math.max(4, height - ann.rect.y * height - 9),
          width: 18,
          height: 18,
          color: rgb(0.95, 0.75, 0.18),
          borderColor: rgb(0.55, 0.38, 0.05),
          borderWidth: 1,
        });
      }
    } catch {
      // Skip any problematic annotation without aborting save
    }
  }

  return await pdfDoc.save();
}

export async function createBlankPdfBytes(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Untitled Document');
  doc.setCreator('PdfCraft');
  doc.setProducer('PdfCraft');
  doc.addPage([612, 792]);
  return await doc.save();
}

function copyDocMetadata(src: PDFDocument, dst: PDFDocument) {
  if (src.getTitle()) dst.setTitle(src.getTitle()!);
  if (src.getAuthor()) dst.setAuthor(src.getAuthor()!);
  if (src.getSubject()) dst.setSubject(src.getSubject()!);
  if (src.getCreator()) dst.setCreator(src.getCreator()!);
  dst.setProducer('PdfCraft');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
