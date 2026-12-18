import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  FileText,
  Maximize2,
  Minimize2,
  RotateCw,
  Rows3,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MenuBar } from './components/MenuBar';
import { ToolsSidebar } from './components/ToolsSidebar';
import { EditingToolbar } from './components/EditingToolbar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { PdfPageCanvas } from './components/PdfPageCanvas';
import { OrganizeGrid } from './components/OrganizeGrid';
import { InspectorPanel } from './components/InspectorPanel';
import { SignatureModal } from './components/SignatureModal';
import {
  AboutModal,
  CombineModal,
  CommandPaletteModal,
  PropertiesModal,
  SplitModal,
  type PaletteCommand,
} from './components/Dialogs';
import {
  applyFormValuesToPdf,
  bakeAnnotationsToPdf,
  combinePdfFiles,
  createBlankPdfBytes,
  deletePdfPages,
  extractDocumentText,
  extractPdfPages,
  formatBytes,
  insertBlankPdfPage,
  loadPdfAnalysis,
  movePdfPage,
  rotatePdfPages,
  splitPdfEveryN,
  updatePdfMetadata,
} from './pdf/engine';
import { buildShowcasePdf } from './pdf/showcase';
import type {
  ActiveDrawTool,
  AppMode,
  CommentAnnotation,
  DocumentMetadata,
  DocumentTab,
  NormalizedPoint,
  NormalizedRect,
  PageTextData,
  SearchMatch,
  SideTab,
  ThemeMode,
  ToolStyleOptions,
  ViewLayout,
} from './types/pdf';

function downloadBytes(bytes: Uint8Array, filename: string, mime = 'application/pdf') {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function exportEditedPdfBytes(tab: DocumentTab): Promise<Uint8Array> {
  let out = tab.bytes;
  if (tab.formFields.length > 0) {
    out = await applyFormValuesToPdf(out, tab.formFields);
  }
  if (tab.annotations.length > 0) {
    out = await bakeAnnotationsToPdf(out, tab.annotations);
  }
  return out;
}

export function App() {
  const [tabs, setTabs] = useState<DocumentTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('pdfcraft-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [toolsOpen, setToolsOpen] = useState(true);
  const [sideOpen, setSideOpen] = useState(true);
  const [sideTab, setSideTab] = useState<SideTab>('pages');
  const [drawTool, setDrawTool] = useState<ActiveDrawTool>('select');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [toolStyle, setToolStyle] = useState<ToolStyleOptions>({
    color: '#b70228',
    fontSize: 16,
    fontFamily: 'sans',
    strokeWidth: 2,
    stampLabel: 'APPROVED',
    redactMode: 'black',
  });

  // PDF.js proxies & text caches keyed by tab ID
  const [proxies, setProxies] = useState<Record<string, PDFDocumentProxy>>({});
  const [textCache, setTextCache] = useState<Record<string, PageTextData[]>>({});

  // Find bar state
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findIndex, setFindIndex] = useState(0);

  // Modals & prompts
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [combineOpen, setCombineOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [closingTabPrompt, setClosingTabPrompt] = useState<DocumentTab | null>(null);
  const [pendingTextModal, setPendingTextModal] = useState<{
    mode: 'create' | 'edit';
    existingId?: string;
    pageIndex: number;
    kind: 'addtext' | 'note' | 'freetext';
    rect: NormalizedRect;
    text: string;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? null,
    [tabs, activeTabId]
  );
  const activeProxy = activeTab ? proxies[activeTab.id] ?? null : null;

  const selectedAnnotation = useMemo(() => {
    if (!activeTab || !selectedAnnotationId) return null;
    return activeTab.annotations.find((a) => a.id === selectedAnnotationId) ?? null;
  }, [activeTab, selectedAnnotationId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply theme class to document root
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('pdfcraft-theme', theme);
  }, [theme]);

  const openDocumentFromBytes = useCallback(
    async (
      name: string,
      bytes: Uint8Array,
      initialAnnotations: CommentAnnotation[] = [],
      openSideTab?: SideTab
    ) => {
      try {
        const analysis = await loadPdfAnalysis(bytes);
        const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const newTab: DocumentTab = {
          id,
          name,
          bytes,
          dirty: false,
          pageCount: analysis.pageCount,
          currentPage: 1,
          zoom: 1.0,
          viewRotation: 0,
          layout: 'continuous',
          mode: 'read',
          readMode: false,
          selectedPages: [0],
          thumbnailZoom: 100,
          metadata: analysis.metadata,
          bookmarks: analysis.bookmarks,
          formFields: analysis.formFields,
          fonts: analysis.fonts,
          annotations: initialAnnotations,
          undoStack: [],
          redoStack: [],
        };

        setProxies((prev) => ({ ...prev, [id]: analysis.proxy }));
        setTabs((prev) => [...prev, newTab]);
        setActiveTabId(id);
        setSelectedAnnotationId(null);
        setDrawTool('select');
        if (openSideTab) {
          setSideTab(openSideTab);
          setSideOpen(true);
        }

        extractDocumentText(analysis.proxy).then((pages) => {
          setTextCache((prev) => ({ ...prev, [id]: pages }));
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to parse PDF';
        showToast(`Could not open ${name}: ${msg}`);
      }
    },
    [showToast]
  );

  // Boot with PdfCraft Showcase open so all desktop panels & tools are immediately visible
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    buildShowcasePdf()
      .then(({ bytes, annotations }) =>
        openDocumentFromBytes('pdfcraft-showcase.pdf', bytes, annotations, 'comments')
      )
      .catch(() => {});
  }, [openDocumentFromBytes]);

  const reloadTabBytes = useCallback(
    async (
      tabId: string,
      newBytes: Uint8Array,
      historyLabel: string,
      newAnnotations?: CommentAnnotation[]
    ) => {
      const target = tabs.find((t) => t.id === tabId);
      if (!target) return;

      const analysis = await loadPdfAnalysis(newBytes);
      setProxies((prev) => ({ ...prev, [tabId]: analysis.proxy }));
      extractDocumentText(analysis.proxy).then((pages) => {
        setTextCache((prev) => ({ ...prev, [tabId]: pages }));
      });

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== tabId) return t;
          const nextPage = Math.min(t.currentPage, analysis.pageCount);
          return {
            ...t,
            bytes: newBytes,
            dirty: true,
            pageCount: analysis.pageCount,
            currentPage: Math.max(1, nextPage),
            selectedPages: t.selectedPages.filter((p) => p < analysis.pageCount),
            metadata: analysis.metadata,
            bookmarks: analysis.bookmarks,
            formFields: analysis.formFields,
            fonts: analysis.fonts,
            annotations: newAnnotations ?? t.annotations,
            undoStack: [
              ...t.undoStack.slice(-24),
              { label: historyLabel, bytes: t.bytes, annotations: t.annotations },
            ],
            redoStack: [],
          };
        })
      );
    },
    [tabs]
  );

  const handleUndo = useCallback(async () => {
    if (!activeTab || activeTab.undoStack.length === 0) return;
    const entry = activeTab.undoStack[activeTab.undoStack.length - 1];
    const analysis = await loadPdfAnalysis(entry.bytes);
    setProxies((prev) => ({ ...prev, [activeTab.id]: analysis.proxy }));
    extractDocumentText(analysis.proxy).then((pages) => {
      setTextCache((prev) => ({ ...prev, [activeTab.id]: pages }));
    });

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        return {
          ...t,
          bytes: entry.bytes,
          annotations: entry.annotations,
          pageCount: analysis.pageCount,
          currentPage: Math.min(t.currentPage, analysis.pageCount),
          metadata: analysis.metadata,
          bookmarks: analysis.bookmarks,
          formFields: analysis.formFields,
          fonts: analysis.fonts,
          undoStack: t.undoStack.slice(0, -1),
          redoStack: [...t.redoStack, { label: entry.label, bytes: t.bytes, annotations: t.annotations }],
        };
      })
    );
    showToast(`Undid: ${entry.label}`);
  }, [activeTab, showToast]);

  const handleRedo = useCallback(async () => {
    if (!activeTab || activeTab.redoStack.length === 0) return;
    const entry = activeTab.redoStack[activeTab.redoStack.length - 1];
    const analysis = await loadPdfAnalysis(entry.bytes);
    setProxies((prev) => ({ ...prev, [activeTab.id]: analysis.proxy }));
    extractDocumentText(analysis.proxy).then((pages) => {
      setTextCache((prev) => ({ ...prev, [activeTab.id]: pages }));
    });

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        return {
          ...t,
          bytes: entry.bytes,
          annotations: entry.annotations,
          pageCount: analysis.pageCount,
          currentPage: Math.min(t.currentPage, analysis.pageCount),
          metadata: analysis.metadata,
          bookmarks: analysis.bookmarks,
          formFields: analysis.formFields,
          fonts: analysis.fonts,
          undoStack: [...t.undoStack, { label: entry.label, bytes: t.bytes, annotations: t.annotations }],
          redoStack: t.redoStack.slice(0, -1),
        };
      })
    );
    showToast(`Redid: ${entry.label}`);
  }, [activeTab, showToast]);

  const updateActiveTab = useCallback(
    (updater: (tab: DocumentTab) => DocumentTab) => {
      if (!activeTabId) return;
      setTabs((prev) => prev.map((t) => (t.id === activeTabId ? updater(t) : t)));
    },
    [activeTabId]
  );

  const jumpToPage = useCallback(
    (pageNumber: number) => {
      if (!activeTab) return;
      const clamped = Math.max(1, Math.min(activeTab.pageCount, pageNumber));
      updateActiveTab((t) => ({ ...t, currentPage: clamped, mode: 'read' }));
      setTimeout(() => {
        pageRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 30);
    },
    [activeTab, updateActiveTab]
  );

  const searchMatches: SearchMatch[] = useMemo(() => {
    if (!activeTab || !findQuery.trim()) return [];
    const pages = textCache[activeTab.id] ?? [];
    const q = findQuery.trim().toLowerCase();
    const matches: SearchMatch[] = [];
    for (const p of pages) {
      const lower = p.fullText.toLowerCase();
      let idx = 0;
      let count = 0;
      while ((idx = lower.indexOf(q, idx)) !== -1) {
        matches.push({
          pageIndex: p.pageIndex,
          occurrenceInPage: count++,
          snippet: p.fullText.slice(Math.max(0, idx - 20), idx + q.length + 20),
        });
        idx += q.length;
      }
    }
    return matches;
  }, [activeTab, findQuery, textCache]);

  const stepSearch = useCallback(
    (delta: 1 | -1) => {
      if (searchMatches.length === 0) return;
      const next = (findIndex + delta + searchMatches.length) % searchMatches.length;
      setFindIndex(next);
      jumpToPage(searchMatches[next].pageIndex + 1);
    },
    [searchMatches, findIndex, jumpToPage]
  );

  const handleSavePdf = useCallback(async () => {
    if (!activeTab) return;
    try {
      const out = await exportEditedPdfBytes(activeTab);
      downloadBytes(out, activeTab.name);
      updateActiveTab((t) => ({ ...t, dirty: false }));
      showToast(`Downloaded edited PDF: ${activeTab.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export error';
      showToast(`Could not export PDF (${msg}); downloading base PDF`);
      downloadBytes(activeTab.bytes, activeTab.name);
    }
  }, [activeTab, updateActiveTab, showToast]);

  const handleExportText = useCallback(() => {
    if (!activeTab) return;
    const pages = textCache[activeTab.id] ?? [];
    const text = pages.map((p) => `--- Page ${p.pageIndex + 1} ---\n${p.fullText}`).join('\n\n');
    const txtName = activeTab.name.replace(/\.pdf$/i, '') + '.txt';
    downloadBytes(new TextEncoder().encode(text), txtName, 'text/plain;charset=utf-8');
    showToast(`Exported ${txtName}`);
  }, [activeTab, textCache, showToast]);

  const handleRotatePages = useCallback(
    async (pageIndices: number[], delta: number) => {
      if (!activeTab) return;
      const nextBytes = await rotatePdfPages(activeTab.bytes, pageIndices, delta);
      await reloadTabBytes(activeTab.id, nextBytes, 'Rotate pages');
      showToast(`Rotated ${pageIndices.length} page(s)`);
    },
    [activeTab, reloadTabBytes, showToast]
  );

  const handleDeletePages = useCallback(
    async (pageIndices: number[]) => {
      if (!activeTab) return;
      try {
        const nextBytes = await deletePdfPages(activeTab.bytes, pageIndices);
        await reloadTabBytes(activeTab.id, nextBytes, 'Delete pages');
        showToast(`Deleted ${pageIndices.length} page(s)`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Cannot delete pages');
      }
    },
    [activeTab, reloadTabBytes, showToast]
  );

  const handleMoveSelected = useCallback(
    async (delta: -1 | 1) => {
      if (!activeTab || activeTab.selectedPages.length !== 1) return;
      const from = activeTab.selectedPages[0];
      const to = from + delta;
      if (to < 0 || to >= activeTab.pageCount) return;
      const nextBytes = await movePdfPage(activeTab.bytes, from, to);
      await reloadTabBytes(activeTab.id, nextBytes, 'Reorder page');
      updateActiveTab((t) => ({ ...t, selectedPages: [to], currentPage: to + 1 }));
    },
    [activeTab, reloadTabBytes, updateActiveTab]
  );

  const handleInsertBlank = useCallback(async () => {
    if (!activeTab) return;
    const at = activeTab.currentPage;
    const nextBytes = await insertBlankPdfPage(activeTab.bytes, at);
    await reloadTabBytes(activeTab.id, nextBytes, 'Insert blank page');
    showToast(`Inserted blank page after page ${at}`);
  }, [activeTab, reloadTabBytes, showToast]);

  const handleExtractSelected = useCallback(async () => {
    if (!activeTab) return;
    const indices =
      activeTab.mode === 'organize' && activeTab.selectedPages.length > 0
        ? activeTab.selectedPages
        : [activeTab.currentPage - 1];
    const extracted = await extractPdfPages(activeTab.bytes, indices);
    const outName = activeTab.name.replace(/\.pdf$/i, '') + '-extracted.pdf';
    await openDocumentFromBytes(outName, extracted);
    showToast(`Extracted ${indices.length} page(s) into ${outName}`);
  }, [activeTab, openDocumentFromBytes, showToast]);

  const handleSplit = useCallback(
    async (everyN: number) => {
      if (!activeTab) return;
      const parts = await splitPdfEveryN(activeTab.bytes, activeTab.name, everyN);
      for (const part of parts) {
        downloadBytes(part.bytes, part.name);
      }
      showToast(`Split into ${parts.length} PDF files`);
    },
    [activeTab, showToast]
  );

  const handleCombine = useCallback(
    async (files: { name: string; bytes: Uint8Array }[]) => {
      const merged = await combinePdfFiles(files);
      await openDocumentFromBytes('combined.pdf', merged);
      showToast(`Combined ${files.length} PDFs into combined.pdf`);
    },
    [openDocumentFromBytes, showToast]
  );

  const handleSaveMetadata = useCallback(
    async (meta: Pick<DocumentMetadata, 'title' | 'author' | 'subject' | 'keywords'>) => {
      if (!activeTab) return;
      const nextBytes = await updatePdfMetadata(activeTab.bytes, meta);
      await reloadTabBytes(activeTab.id, nextBytes, 'Edit properties');
      showToast('Updated document properties');
    },
    [activeTab, reloadTabBytes, showToast]
  );

  const handleApplyFormFields = useCallback(async () => {
    if (!activeTab) return;
    const nextBytes = await applyFormValuesToPdf(activeTab.bytes, activeTab.formFields);
    await reloadTabBytes(activeTab.id, nextBytes, 'Update form fields');
    showToast('Applied form values to PDF');
  }, [activeTab, reloadTabBytes, showToast]);

  const forceCloseTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === id);
        const remaining = prev.filter((t) => t.id !== id);
        if (activeTabId === id) {
          const next = remaining[Math.min(idx, remaining.length - 1)] ?? null;
          setActiveTabId(next ? next.id : null);
        }
        return remaining;
      });
      setProxies((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    },
    [activeTabId]
  );

  const requestCloseTab = useCallback(
    (id: string) => {
      const target = tabs.find((t) => t.id === id);
      if (!target) return;
      if (target.dirty) {
        setClosingTabPrompt(target);
      } else {
        forceCloseTab(id);
      }
    },
    [tabs, forceCloseTab]
  );

  const commitAnnotation = useCallback(
    (
      pageIndex: number,
      kind: CommentAnnotation['kind'],
      rect: NormalizedRect,
      content: string,
      extra?: Partial<CommentAnnotation>
    ) => {
      if (!activeTab) return;
      const newAnn: CommentAnnotation = {
        id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        pageIndex,
        kind,
        rect,
        color:
          extra?.color ??
          (kind === 'highlight' && toolStyle.color === '#b70228' ? '#fde047' : toolStyle.color),
        author: 'Guest',
        content,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'open',
        replies: [],
        fontSize: toolStyle.fontSize,
        fontFamily: toolStyle.fontFamily,
        strokeWidth: toolStyle.strokeWidth,
        stampLabel: toolStyle.stampLabel,
        redactMode: toolStyle.redactMode,
        ...extra,
      };
      updateActiveTab((t) => ({
        ...t,
        dirty: true,
        annotations: [...t.annotations, newAnn],
        undoStack: [
          ...t.undoStack.slice(-24),
          { label: `Add ${kind}`, bytes: t.bytes, annotations: t.annotations },
        ],
        redoStack: [],
      }));
      setSelectedAnnotationId(newAnn.id);
      if (kind !== 'ink') {
        setDrawTool('select');
      }
    },
    [activeTab, toolStyle, updateActiveTab]
  );

  const handleAddAnnotation = useCallback(
    (
      pageIndex: number,
      kind: Exclude<ActiveDrawTool, 'select'>,
      rect: NormalizedRect,
      points?: NormalizedPoint[][]
    ) => {
      if (kind === 'addtext' || kind === 'note' || kind === 'freetext') {
        setPendingTextModal({ mode: 'create', pageIndex, kind, rect, text: '' });
      } else if (kind === 'ink') {
        commitAnnotation(pageIndex, 'ink', rect, 'Freehand drawing', { points });
      } else if (kind === 'stamp') {
        commitAnnotation(pageIndex, 'stamp', rect, toolStyle.stampLabel, {
          stampLabel: toolStyle.stampLabel,
        });
      } else if (kind === 'redact') {
        commitAnnotation(pageIndex, 'redact', rect, 'Redacted area', {
          redactMode: toolStyle.redactMode,
        });
      } else {
        const defaultLabel =
          kind === 'highlight'
            ? 'Highlighted passage'
            : kind === 'underline'
              ? 'Underlined text'
              : kind === 'strikeout'
                ? 'Strikethrough'
                : 'Shape markup';
        commitAnnotation(pageIndex, kind, rect, defaultLabel);
      }
    },
    [commitAnnotation, toolStyle]
  );

  const handleMoveAnnotation = useCallback(
    (id: string, dx: number, dy: number) => {
      updateActiveTab((t) => ({
        ...t,
        dirty: true,
        annotations: t.annotations.map((a) => {
          if (a.id !== id) return a;
          const nextRect: NormalizedRect = {
            ...a.rect,
            x: Math.max(0, Math.min(1 - a.rect.width, a.rect.x + dx)),
            y: Math.max(0, Math.min(1 - a.rect.height, a.rect.y + dy)),
          };
          const actualDx = nextRect.x - a.rect.x;
          const actualDy = nextRect.y - a.rect.y;
          const nextPoints = a.points
            ? a.points.map((stroke) =>
                stroke.map((pt) => ({ x: pt.x + actualDx, y: pt.y + actualDy }))
              )
            : undefined;
          return { ...a, rect: nextRect, points: nextPoints };
        }),
      }));
    },
    [updateActiveTab]
  );

  const handleDeleteAnnotation = useCallback(
    (id: string) => {
      updateActiveTab((t) => ({
        ...t,
        dirty: true,
        annotations: t.annotations.filter((a) => a.id !== id),
        undoStack: [
          ...t.undoStack.slice(-24),
          { label: 'Delete item', bytes: t.bytes, annotations: t.annotations },
        ],
        redoStack: [],
      }));
      if (selectedAnnotationId === id) {
        setSelectedAnnotationId(null);
      }
    },
    [selectedAnnotationId, updateActiveTab]
  );

  const handleEditAnnotationText = useCallback(
    (id: string) => {
      if (!activeTab) return;
      const target = activeTab.annotations.find((a) => a.id === id);
      if (!target) return;
      if (target.kind === 'addtext' || target.kind === 'note' || target.kind === 'freetext') {
        setPendingTextModal({
          mode: 'edit',
          existingId: target.id,
          pageIndex: target.pageIndex,
          kind: target.kind,
          rect: target.rect,
          text: target.content,
        });
      }
    },
    [activeTab]
  );

  const handlePlaceImageDataUrl = useCallback(
    (dataUrl: string, label: string, width = 0.28, height = 0.1) => {
      if (!activeTab) return;
      commitAnnotation(
        activeTab.currentPage - 1,
        'image',
        { x: 0.36, y: 0.42, width, height },
        label,
        { imageDataUrl: dataUrl }
      );
      showToast(`Placed ${label} on page ${activeTab.currentPage} (drag to reposition)`);
    },
    [activeTab, commitAnnotation, showToast]
  );

  const handleImageFileSelected = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handlePlaceImageDataUrl(reader.result, file.name, 0.32, 0.2);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      await openDocumentFromBytes(f.name, bytes);
    }
  };

  // Global keyboard shortcuts matching PdfCraft desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const inInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'f') {
        if (activeTab) {
          e.preventDefault();
          setFindOpen(true);
          setTimeout(() => findInputRef.current?.focus(), 20);
        }
      } else if (mod && e.key.toLowerCase() === 'g') {
        if (activeTab && findOpen) {
          e.preventDefault();
          stepSearch(e.shiftKey ? -1 : 1);
        }
      } else if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
      } else if (mod && e.key.toLowerCase() === 's') {
        if (activeTab) {
          e.preventDefault();
          handleSavePdf();
        }
      } else if (mod && e.key.toLowerCase() === 'z' && !inInput) {
        if (activeTab) {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !inInput) {
        if (selectedAnnotationId) {
          e.preventDefault();
          handleDeleteAnnotation(selectedAnnotationId);
        }
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (e.shiftKey) setToolsOpen((v) => !v);
        else setSideOpen((v) => !v);
      } else if (e.key === 'Escape') {
        if (findOpen) setFindOpen(false);
        else if (drawTool !== 'select') setDrawTool('select');
        else setSelectedAnnotationId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    findOpen,
    drawTool,
    selectedAnnotationId,
    stepSearch,
    handleSavePdf,
    handleUndo,
    handleRedo,
    handleDeleteAnnotation,
  ]);

  const paletteCommands: PaletteCommand[] = [
    {
      id: 'file.open',
      label: 'Open PDF file…',
      category: 'File',
      shortcut: 'Ctrl+O',
      action: () => fileInputRef.current?.click(),
    },
    {
      id: 'file.showcase',
      label: 'Open Showcase PDF',
      category: 'File',
      action: () =>
        buildShowcasePdf().then(({ bytes, annotations }) =>
          openDocumentFromBytes('pdfcraft-showcase.pdf', bytes, annotations, 'comments')
        ),
    },
    {
      id: 'file.new',
      label: 'New blank PDF',
      category: 'File',
      action: () =>
        createBlankPdfBytes().then((bytes) => openDocumentFromBytes('untitled.pdf', bytes)),
    },
    {
      id: 'file.save',
      label: 'Download Edited PDF',
      category: 'File',
      shortcut: 'Ctrl+S',
      disabled: !activeTab,
      action: handleSavePdf,
    },
    {
      id: 'edit.addtext',
      label: 'Add text onto PDF page',
      category: 'Edit',
      disabled: !activeTab,
      action: () => setDrawTool('addtext'),
    },
    {
      id: 'edit.sign',
      label: 'Sign document…',
      category: 'Edit',
      disabled: !activeTab,
      action: () => setSignatureOpen(true),
    },
    {
      id: 'edit.image',
      label: 'Insert image onto PDF page…',
      category: 'Edit',
      disabled: !activeTab,
      action: () => imageInputRef.current?.click(),
    },
    {
      id: 'edit.redact',
      label: 'Redact / Whiteout area',
      category: 'Edit',
      disabled: !activeTab,
      action: () => setDrawTool('redact'),
    },
    {
      id: 'edit.find',
      label: 'Find text in document',
      category: 'Edit',
      shortcut: 'Ctrl+F',
      disabled: !activeTab,
      action: () => {
        setFindOpen(true);
        setTimeout(() => findInputRef.current?.focus(), 20);
      },
    },
    {
      id: 'pages.organize',
      label: 'Organize pages grid',
      category: 'Pages',
      disabled: !activeTab,
      action: () =>
        updateActiveTab((t) => ({ ...t, mode: t.mode === 'organize' ? 'read' : 'organize' })),
    },
    {
      id: 'pages.rotate_cw',
      label: 'Rotate current page 90° clockwise',
      category: 'Pages',
      disabled: !activeTab,
      action: () => activeTab && handleRotatePages([activeTab.currentPage - 1], 90),
    },
    {
      id: 'pages.insert_blank',
      label: 'Insert blank page after current',
      category: 'Pages',
      disabled: !activeTab,
      action: handleInsertBlank,
    },
    {
      id: 'pages.extract',
      label: 'Extract selected pages to new PDF',
      category: 'Pages',
      disabled: !activeTab,
      action: handleExtractSelected,
    },
    {
      id: 'pages.split',
      label: 'Split document…',
      category: 'Pages',
      disabled: !activeTab,
      action: () => setSplitOpen(true),
    },
    {
      id: 'pages.combine',
      label: 'Combine files…',
      category: 'Pages',
      action: () => setCombineOpen(true),
    },
    {
      id: 'view.read_mode',
      label: activeTab?.readMode ? 'Exit distraction-free Read mode' : 'Enter distraction-free Read mode',
      category: 'View',
      disabled: !activeTab,
      action: () => updateActiveTab((t) => ({ ...t, readMode: !t.readMode })),
    },
    {
      id: 'view.theme',
      label: theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme',
      category: 'View',
      action: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    },
    {
      id: 'doc.properties',
      label: 'Document Properties…',
      category: 'Document',
      disabled: !activeTab,
      action: () => setPropertiesOpen(true),
    },
  ];

  const visiblePageRows: number[][] = useMemo(() => {
    if (!activeTab) return [];
    if (activeTab.layout === 'single') {
      return [[activeTab.currentPage]];
    }
    if (activeTab.layout === 'two-up') {
      const pairStart = activeTab.currentPage % 2 === 1 ? activeTab.currentPage : activeTab.currentPage - 1;
      const pair = [pairStart];
      if (pairStart + 1 <= activeTab.pageCount) pair.push(pairStart + 1);
      return [pair];
    }
    return Array.from({ length: activeTab.pageCount }, (_, i) => [i + 1]);
  }, [activeTab]);

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden bg-[#f1f1f3] dark:bg-[#19191c] text-zinc-900 dark:text-zinc-100"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        handleFilesSelected(e.dataTransfer.files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
        className="hidden"
        onChange={(e) => {
          handleImageFileSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Desktop Menu Bar & Tab Strip */}
      {!activeTab?.readMode && (
        <MenuBar
          tabs={tabs}
          activeTabId={activeTabId}
          activeTab={activeTab}
          theme={theme}
          toolsOpen={toolsOpen}
          sideOpen={sideOpen}
          onSelectTab={setActiveTabId}
          onCloseTab={requestCloseTab}
          onOpenFiles={() => fileInputRef.current?.click()}
          onOpenShowcase={() =>
            buildShowcasePdf().then(({ bytes, annotations }) =>
              openDocumentFromBytes('pdfcraft-showcase.pdf', bytes, annotations, 'comments')
            )
          }
          onNewBlank={() =>
            createBlankPdfBytes().then((bytes) => openDocumentFromBytes('untitled.pdf', bytes))
          }
          onSave={handleSavePdf}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onToggleTools={() => setToolsOpen((v) => !v)}
          onToggleSide={() => setSideOpen((v) => !v)}
          onResetPanels={() => {
            setToolsOpen(true);
            setSideOpen(true);
            setSideTab('pages');
          }}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenFind={() => {
            setFindOpen(true);
            setTimeout(() => findInputRef.current?.focus(), 20);
          }}
          onOpenCombine={() => setCombineOpen(true)}
          onOpenSplit={() => setSplitOpen(true)}
          onOpenProperties={() => setPropertiesOpen(true)}
          onOpenAbout={() => setAboutOpen(true)}
          onExportText={handleExportText}
          onPrint={() => window.print()}
          onSetLayout={(layout: ViewLayout) => updateActiveTab((t) => ({ ...t, layout, mode: 'read' }))}
          onToggleOrganize={() =>
            updateActiveTab((t) => ({ ...t, mode: t.mode === 'organize' ? 'read' : 'organize' }))
          }
          onToggleReadMode={() => updateActiveTab((t) => ({ ...t, readMode: !t.readMode }))}
          onRotateActivePage={(deg) => activeTab && handleRotatePages([activeTab.currentPage - 1], deg)}
          onInsertBlankPage={handleInsertBlank}
          onExtractSelected={handleExtractSelected}
        />
      )}

      {/* Main Workbench Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left All Tools Panel */}
        {toolsOpen && !activeTab?.readMode && (
          <ToolsSidebar
            activeTab={activeTab}
            drawTool={drawTool}
            onSetDrawTool={(tool) => {
              setDrawTool(tool);
              if (activeTab && activeTab.mode === 'organize') {
                updateActiveTab((t) => ({ ...t, mode: 'read' }));
              }
            }}
            onOpenFind={() => {
              setFindOpen(true);
              setTimeout(() => findInputRef.current?.focus(), 20);
            }}
            onToggleMode={(mode: AppMode) => updateActiveTab((t) => ({ ...t, mode }))}
            onToggleReadMode={() => updateActiveTab((t) => ({ ...t, readMode: !t.readMode }))}
            onRotatePage={(deg) => activeTab && handleRotatePages([activeTab.currentPage - 1], deg)}
            onInsertBlank={handleInsertBlank}
            onExtractPages={handleExtractSelected}
            onOpenSplit={() => setSplitOpen(true)}
            onOpenCombine={() => setCombineOpen(true)}
            onOpenProperties={() => setPropertiesOpen(true)}
            onOpenSignature={() => setSignatureOpen(true)}
            onInsertImage={() => imageInputRef.current?.click()}
            onOpenSideTab={(tab) => {
              setSideTab(tab);
              setSideOpen(true);
            }}
            onSavePdf={handleSavePdf}
            onExportText={handleExportText}
            onPrint={() => window.print()}
          />
        )}

        {/* Center Canvas or Home Screen */}
        {!activeTab || !activeProxy ? (
          <WelcomeScreen
            recentTabs={tabs}
            onOpenFiles={() => fileInputRef.current?.click()}
            onOpenShowcase={() =>
              buildShowcasePdf().then(({ bytes, annotations }) =>
                openDocumentFromBytes('pdfcraft-showcase.pdf', bytes, annotations, 'comments')
              )
            }
            onNewBlank={() =>
              createBlankPdfBytes().then((bytes) => openDocumentFromBytes('untitled.pdf', bytes))
            }
            onOpenCombine={() => setCombineOpen(true)}
            onSelectTab={setActiveTabId}
          />
        ) : (
          <main className="flex-1 flex flex-col overflow-hidden relative">
            {/* Always-Visible Desktop Editing Ribbon */}
            {!activeTab.readMode && (
              <EditingToolbar
                tab={activeTab}
                drawTool={drawTool}
                toolStyle={toolStyle}
                selectedAnnotation={selectedAnnotation}
                onSetDrawTool={(tool) => {
                  setDrawTool(tool);
                  if (activeTab.mode === 'organize') {
                    updateActiveTab((t) => ({ ...t, mode: 'read' }));
                  }
                }}
                onChangeStyle={(patch) => setToolStyle((prev) => ({ ...prev, ...patch }))}
                onOpenSignature={() => setSignatureOpen(true)}
                onInsertImage={() => imageInputRef.current?.click()}
                onRotateCurrentPage={() => handleRotatePages([activeTab.currentPage - 1], 90)}
                onInsertBlankPage={handleInsertBlank}
                onToggleOrganize={() =>
                  updateActiveTab((t) => ({ ...t, mode: t.mode === 'organize' ? 'read' : 'organize' }))
                }
                onOpenSplit={() => setSplitOpen(true)}
                onOpenCombine={() => setCombineOpen(true)}
                onDeleteSelectedAnnotation={() =>
                  selectedAnnotationId && handleDeleteAnnotation(selectedAnnotationId)
                }
                onSavePdf={handleSavePdf}
              />
            )}

            {/* Document View Controls Bar */}
            <div className="h-8 px-3 border-b border-zinc-300 dark:border-zinc-800 bg-[#e8e8ec] dark:bg-[#202025] flex items-center justify-between gap-2 text-xs select-none shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateActiveTab((t) => ({ ...t, mode: 'read' }))}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded transition-colors ${
                    activeTab.mode === 'read'
                      ? 'bg-white dark:bg-[#2d2d34] shadow-2xs font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Read</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveTab((t) => ({ ...t, mode: 'organize' }))}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded transition-colors ${
                    activeTab.mode === 'organize'
                      ? 'bg-white dark:bg-[#2d2d34] shadow-2xs font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Organize pages</span>
                </button>
              </div>

              {/* Center Page & Zoom Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={activeTab.currentPage <= 1}
                  onClick={() => jumpToPage(activeTab.currentPage - 1)}
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                  title="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-[11px] px-1">
                  {activeTab.currentPage} / {activeTab.pageCount}
                </span>
                <button
                  type="button"
                  disabled={activeTab.currentPage >= activeTab.pageCount}
                  onClick={() => jumpToPage(activeTab.currentPage + 1)}
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                  title="Next page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-1" />

                <button
                  type="button"
                  onClick={() =>
                    updateActiveTab((t) => ({ ...t, zoom: Math.max(0.4, +(t.zoom - 0.15).toFixed(2)) }))
                  }
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                  title="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveTab((t) => ({ ...t, zoom: 1.0 }))}
                  className="font-mono text-[11px] w-11 text-center rounded hover:bg-black/5 dark:hover:bg-white/10 py-0.5"
                  title="Reset zoom to 100%"
                >
                  {Math.round(activeTab.zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveTab((t) => ({ ...t, zoom: Math.min(3.0, +(t.zoom + 0.15).toFixed(2)) }))
                  }
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                  title="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Right Layout & View Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateActiveTab((t) => ({ ...t, layout: 'continuous', mode: 'read' }))}
                  className={`p-1 rounded ${
                    activeTab.layout === 'continuous'
                      ? 'bg-black/10 dark:bg-white/15'
                      : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                  title="Continuous scroll"
                >
                  <Rows3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveTab((t) => ({ ...t, layout: 'single', mode: 'read' }))}
                  className={`p-1 rounded ${
                    activeTab.layout === 'single'
                      ? 'bg-black/10 dark:bg-white/15'
                      : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                  title="Single page"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveTab((t) => ({ ...t, layout: 'two-up', mode: 'read' }))}
                  className={`p-1 rounded ${
                    activeTab.layout === 'two-up'
                      ? 'bg-black/10 dark:bg-white/15'
                      : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                  title="Two-up facing pages"
                >
                  <Columns2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveTab((t) => ({
                      ...t,
                      viewRotation: ((t.viewRotation + 90) % 360) as 0 | 90 | 180 | 270,
                    }))
                  }
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                  title="Rotate view 90°"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFindOpen((v) => !v);
                    setTimeout(() => findInputRef.current?.focus(), 20);
                  }}
                  className={`p-1 rounded ${
                    findOpen
                      ? 'bg-[#b70228] text-white'
                      : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                  title="Find text (Ctrl+F)"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveTab((t) => ({ ...t, readMode: !t.readMode }))}
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                  title={activeTab.readMode ? 'Exit Read mode' : 'Distraction-free Read mode'}
                >
                  {activeTab.readMode ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Find Bar */}
            {findOpen && (
              <div className="px-3 py-1.5 border-b border-zinc-300 dark:border-zinc-800 bg-white dark:bg-[#25252b] flex items-center gap-2 text-xs">
                <Search className="w-3.5 h-3.5 text-zinc-400" />
                <input
                  ref={findInputRef}
                  type="text"
                  value={findQuery}
                  onChange={(e) => {
                    setFindQuery(e.target.value);
                    setFindIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') stepSearch(e.shiftKey ? -1 : 1);
                  }}
                  placeholder="Find in document…"
                  className="flex-1 max-w-xs bg-transparent outline-none"
                />
                <span className="font-mono text-[11px] text-zinc-500">
                  {findQuery.trim()
                    ? searchMatches.length > 0
                      ? `${findIndex + 1} of ${searchMatches.length}`
                      : '0 matches'
                    : ''}
                </span>
                <button
                  type="button"
                  disabled={searchMatches.length === 0}
                  onClick={() => stepSearch(-1)}
                  className="px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={searchMatches.length === 0}
                  onClick={() => stepSearch(1)}
                  className="px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                >
                  Next
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFindOpen(false);
                    setFindQuery('');
                  }}
                  className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 ml-auto"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Viewport: Document Reader OR Organize Pages Grid */}
            {activeTab.mode === 'organize' ? (
              <OrganizeGrid
                proxy={activeProxy}
                pageCount={activeTab.pageCount}
                selectedPages={activeTab.selectedPages}
                onSelectPages={(pages) => updateActiveTab((t) => ({ ...t, selectedPages: pages }))}
                onRotateSelected={(deg) => handleRotatePages(activeTab.selectedPages, deg)}
                onDeleteSelected={() => handleDeletePages(activeTab.selectedPages)}
                onMoveSelected={handleMoveSelected}
                onInsertBlankAfter={handleInsertBlank}
                onExtractSelected={handleExtractSelected}
                onOpenSplit={() => setSplitOpen(true)}
                onJumpToPage={jumpToPage}
              />
            ) : (
              <div className="flex-1 overflow-auto p-6 md:p-8 flex flex-col items-center gap-6 bg-[#d9d9df] dark:bg-[#141417]">
                {visiblePageRows.map((row, rIdx) => (
                  <div key={rIdx} className="flex items-start justify-center gap-5">
                    {row.map((pageNumber) => (
                      <div
                        key={pageNumber}
                        ref={(el) => {
                          pageRefs.current[pageNumber] = el;
                        }}
                      >
                        <PdfPageCanvas
                          proxy={activeProxy}
                          pageNumber={pageNumber}
                          zoom={activeTab.zoom}
                          viewRotation={activeTab.viewRotation}
                          drawTool={drawTool}
                          toolStyle={toolStyle}
                          annotations={activeTab.annotations}
                          selectedAnnotationId={selectedAnnotationId}
                          searchHighlightQuery={findOpen ? findQuery : ''}
                          onSelectAnnotation={(id) => {
                            setSelectedAnnotationId(id);
                            if (id) {
                              setSideTab('comments');
                              setSideOpen(true);
                            }
                          }}
                          onAddAnnotation={handleAddAnnotation}
                          onMoveAnnotation={handleMoveAnnotation}
                          onEditAnnotationText={handleEditAnnotationText}
                          onDeleteAnnotation={handleDeleteAnnotation}
                          onVisible={(p) => {
                            if (activeTab.layout === 'continuous' && activeTab.currentPage !== p) {
                              updateActiveTab((t) => ({ ...t, currentPage: p }));
                            }
                          }}
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Desktop Footer Status Strip */}
            <div className="h-6 px-3 border-t border-zinc-300 dark:border-zinc-800 bg-[#e6e6ea] dark:bg-[#1d1d21] flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400 select-none shrink-0">
              <span className="truncate">
                {activeTab.name} · {activeTab.pageCount} pages · {formatBytes(activeTab.bytes.byteLength)}
                {activeTab.annotations.length > 0 ? ` · ${activeTab.annotations.length} edits/notes` : ''}
              </span>
              <span>
                {activeTab.metadata.pageSizeText} · {activeTab.dirty ? 'Unsaved edits (click Download PDF)' : 'Ready'}
              </span>
            </div>
          </main>
        )}

        {/* Right Inspector & Rail */}
        {!activeTab?.readMode && (
          <InspectorPanel
            tab={activeTab}
            proxy={activeProxy}
            sideTab={sideTab}
            sideOpen={sideOpen}
            selectedAnnotationId={selectedAnnotationId}
            onChangeSideTab={setSideTab}
            onToggleSideOpen={() => setSideOpen((v) => !v)}
            onJumpToPage={jumpToPage}
            onSetThumbnailZoom={(z) => updateActiveTab((t) => ({ ...t, thumbnailZoom: z }))}
            onSelectAnnotation={setSelectedAnnotationId}
            onReplyAnnotation={(id, text) => {
              updateActiveTab((t) => ({
                ...t,
                dirty: true,
                annotations: t.annotations.map((a) =>
                  a.id === id
                    ? {
                        ...a,
                        replies: [
                          ...a.replies,
                          {
                            id: `rep-${Date.now()}`,
                            author: 'Guest',
                            text,
                            createdAt: 'Just now',
                          },
                        ],
                      }
                    : a
                ),
              }));
            }}
            onToggleResolveAnnotation={(id) => {
              updateActiveTab((t) => ({
                ...t,
                dirty: true,
                annotations: t.annotations.map((a) =>
                  a.id === id ? { ...a, status: a.status === 'resolved' ? 'open' : 'resolved' } : a
                ),
              }));
            }}
            onDeleteAnnotation={handleDeleteAnnotation}
            onUpdateFormField={(name, value) => {
              updateActiveTab((t) => ({
                ...t,
                dirty: true,
                formFields: t.formFields.map((f) => (f.name === name ? { ...f, value } : f)),
              }));
            }}
            onApplyFormFields={handleApplyFormFields}
            onOpenPropertiesModal={() => setPropertiesOpen(true)}
          />
        )}

        {/* File Drop Overlay */}
        {isDraggingFile && (
          <div className="absolute inset-0 z-40 bg-[#b70228]/15 border-4 border-dashed border-[#b70228] flex items-center justify-center pointer-events-none">
            <div className="px-6 py-4 rounded-xl bg-white dark:bg-[#222227] shadow-xl text-sm font-semibold">
              Drop PDF files to open in PdfCraft
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <CommandPaletteModal
        open={paletteOpen}
        commands={paletteCommands}
        onClose={() => setPaletteOpen(false)}
      />
      <CombineModal
        open={combineOpen}
        openTabs={tabs}
        onClose={() => setCombineOpen(false)}
        onCombine={handleCombine}
      />
      <SplitModal
        open={splitOpen}
        tab={activeTab}
        onClose={() => setSplitOpen(false)}
        onSplit={handleSplit}
      />
      <PropertiesModal
        open={propertiesOpen}
        tab={activeTab}
        onClose={() => setPropertiesOpen(false)}
        onSaveMetadata={handleSaveMetadata}
      />
      <SignatureModal
        open={signatureOpen}
        onClose={() => setSignatureOpen(false)}
        onApplySignature={(dataUrl) => handlePlaceImageDataUrl(dataUrl, 'Signature', 0.24, 0.08)}
      />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Add / Edit Text, Sticky Note, or Callout Modal */}
      {pendingTextModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setPendingTextModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#222227] shadow-2xl p-4 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold">
              {pendingTextModal.mode === 'edit'
                ? 'Edit Text'
                : pendingTextModal.kind === 'addtext'
                  ? 'Add Text to PDF'
                  : pendingTextModal.kind === 'note'
                    ? 'Add Sticky Note'
                    : 'Add Text Callout'}
            </h3>
            <textarea
              autoFocus
              rows={3}
              value={pendingTextModal.text}
              onChange={(e) =>
                setPendingTextModal((p) => (p ? { ...p, text: e.target.value } : null))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && pendingTextModal.text.trim()) {
                  if (pendingTextModal.mode === 'edit' && pendingTextModal.existingId) {
                    updateActiveTab((t) => ({
                      ...t,
                      dirty: true,
                      annotations: t.annotations.map((a) =>
                        a.id === pendingTextModal.existingId
                          ? { ...a, content: pendingTextModal.text.trim() }
                          : a
                      ),
                    }));
                  } else {
                    commitAnnotation(
                      pendingTextModal.pageIndex,
                      pendingTextModal.kind,
                      pendingTextModal.rect,
                      pendingTextModal.text.trim()
                    );
                  }
                  setPendingTextModal(null);
                }
              }}
              placeholder={
                pendingTextModal.kind === 'addtext' ? 'Type text to place on page…' : 'Write your comment…'
              }
              className="w-full p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent outline-none focus:border-[#b70228]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingTextModal(null)}
                className="px-3 py-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const val = pendingTextModal.text.trim();
                  if (val) {
                    if (pendingTextModal.mode === 'edit' && pendingTextModal.existingId) {
                      updateActiveTab((t) => ({
                        ...t,
                        dirty: true,
                        annotations: t.annotations.map((a) =>
                          a.id === pendingTextModal.existingId ? { ...a, content: val } : a
                        ),
                      }));
                    } else {
                      commitAnnotation(
                        pendingTextModal.pageIndex,
                        pendingTextModal.kind,
                        pendingTextModal.rect,
                        val
                      );
                    }
                  }
                  setPendingTextModal(null);
                }}
                className="px-3.5 py-1.5 rounded bg-[#b70228] hover:bg-[#9c0222] text-white font-medium"
              >
                {pendingTextModal.mode === 'edit' ? 'Update' : 'Place on Page'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Changes Confirmation Dialog */}
      {closingTabPrompt && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setClosingTabPrompt(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#222227] shadow-2xl p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold">Download edited “{closingTabPrompt.name}”?</h3>
            <p className="text-zinc-600 dark:text-zinc-400">
              Your edits will be lost if you close this tab without downloading the edited PDF.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClosingTabPrompt(null)}
                className="px-3 py-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = closingTabPrompt.id;
                  setClosingTabPrompt(null);
                  forceCloseTab(id);
                }}
                className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 hover:bg-black/5 dark:hover:bg-white/5"
              >
                Don&apos;t save
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = closingTabPrompt;
                  setClosingTabPrompt(null);
                  try {
                    const out = await exportEditedPdfBytes(target);
                    downloadBytes(out, target.name);
                  } catch {
                    downloadBytes(target.bytes, target.name);
                  }
                  forceCloseTab(target.id);
                }}
                className="px-3.5 py-1.5 rounded bg-[#b70228] hover:bg-[#9c0222] text-white font-medium"
              >
                Download &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Notice */}
      {toast && (
        <div className="fixed bottom-9 right-14 z-40 px-3.5 py-2 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;
