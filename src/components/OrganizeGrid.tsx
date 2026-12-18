import React, { useEffect, useRef } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ArrowLeft,
  ArrowRight,
  FileOutput,
  FilePlus2,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
} from 'lucide-react';
import { renderPageToCanvas } from '../pdf/engine';

interface OrganizeThumbProps {
  proxy: PDFDocumentProxy;
  pageNumber: number;
  selected: boolean;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick: () => void;
}

const OrganizeThumb: React.FC<OrganizeThumbProps> = ({
  proxy,
  pageNumber,
  selected,
  onClick,
  onDoubleClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cancelRef: { cancel?: () => void } = {};
    renderPageToCanvas(proxy, pageNumber, canvas, 0.28, 0, cancelRef).catch(() => {});
    return () => cancelRef.cancel?.();
  }, [proxy, pageNumber]);

  return (
    <button
      type="button"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`group flex flex-col items-center p-3 rounded-lg border transition-all text-center ${
        selected
          ? 'border-[#b70228] bg-[#b70228]/10 ring-2 ring-[#b70228]/40'
          : 'border-zinc-300 dark:border-zinc-800 bg-white dark:bg-[#222227] hover:border-zinc-400 dark:hover:border-zinc-600'
      }`}
    >
      <div className="relative bg-white shadow-md rounded-xs overflow-hidden mb-2.5 max-w-full flex items-center justify-center">
        <canvas ref={canvasRef} className="max-w-full h-auto block" />
      </div>
      <span
        className={`text-xs font-medium px-2 py-0.5 rounded ${
          selected ? 'bg-[#b70228] text-white' : 'text-zinc-600 dark:text-zinc-300'
        }`}
      >
        Page {pageNumber}
      </span>
    </button>
  );
};

interface OrganizeGridProps {
  proxy: PDFDocumentProxy;
  pageCount: number;
  selectedPages: number[]; // 0-based
  onSelectPages: (pages: number[]) => void;
  onRotateSelected: (deg: number) => void;
  onDeleteSelected: () => void;
  onMoveSelected: (delta: -1 | 1) => void;
  onInsertBlankAfter: () => void;
  onExtractSelected: () => void;
  onOpenSplit: () => void;
  onJumpToPage: (pageNumber: number) => void;
}

export const OrganizeGrid: React.FC<OrganizeGridProps> = ({
  proxy,
  pageCount,
  selectedPages,
  onSelectPages,
  onRotateSelected,
  onDeleteSelected,
  onMoveSelected,
  onInsertBlankAfter,
  onExtractSelected,
  onOpenSplit,
  onJumpToPage,
}) => {
  const handleCardClick = (idx: number, e: React.MouseEvent) => {
    if (e.shiftKey && selectedPages.length > 0) {
      const anchor = selectedPages[selectedPages.length - 1];
      const start = Math.min(anchor, idx);
      const end = Math.max(anchor, idx);
      const range = Array.from({ length: end - start + 1 }, (_, k) => start + k);
      onSelectPages(range);
    } else if (e.metaKey || e.ctrlKey) {
      if (selectedPages.includes(idx)) {
        const next = selectedPages.filter((p) => p !== idx);
        onSelectPages(next.length ? next : [idx]);
      } else {
        onSelectPages([...selectedPages, idx].sort((a, b) => a - b));
      }
    } else {
      onSelectPages([idx]);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#f1f1f3] dark:bg-[#19191c]">
      {/* Page Tools Action Bar */}
      <div className="px-4 py-2.5 border-b border-zinc-300 dark:border-zinc-800 bg-[#e9e9ed] dark:bg-[#202025] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
          <span className="font-semibold">Organize pages</span>
          <span className="text-zinc-500">
            · {selectedPages.length} of {pageCount} selected (Click, Ctrl-click, Shift-click)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onRotateSelected(-90)}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#2a2a30] hover:bg-zinc-50 dark:hover:bg-[#323239]"
            title="Rotate counter-clockwise"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Rotate L</span>
          </button>
          <button
            type="button"
            onClick={() => onRotateSelected(90)}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#2a2a30] hover:bg-zinc-50 dark:hover:bg-[#323239]"
            title="Rotate clockwise"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate R</span>
          </button>
          <button
            type="button"
            disabled={selectedPages.length !== 1 || selectedPages[0] === 0}
            onClick={() => onMoveSelected(-1)}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#2a2a30] hover:bg-zinc-50 disabled:opacity-40"
            title="Move page earlier"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={selectedPages.length !== 1 || selectedPages[0] >= pageCount - 1}
            onClick={() => onMoveSelected(1)}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#2a2a30] hover:bg-zinc-50 disabled:opacity-40"
            title="Move page later"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onInsertBlankAfter}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#2a2a30] hover:bg-zinc-50 dark:hover:bg-[#323239]"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Insert blank</span>
          </button>
          <button
            type="button"
            onClick={onExtractSelected}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#2a2a30] hover:bg-zinc-50 dark:hover:bg-[#323239]"
          >
            <FileOutput className="w-3.5 h-3.5" />
            <span>Extract</span>
          </button>
          <button
            type="button"
            onClick={onOpenSplit}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#2a2a30] hover:bg-zinc-50 dark:hover:bg-[#323239]"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Split…</span>
          </button>
          <button
            type="button"
            disabled={selectedPages.length >= pageCount}
            onClick={onDeleteSelected}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs bg-[#b70228] hover:bg-[#9c0222] text-white disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Page Card Grid */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4 max-w-6xl mx-auto">
          {Array.from({ length: pageCount }, (_, i) => (
            <OrganizeThumb
              key={i}
              proxy={proxy}
              pageNumber={i + 1}
              selected={selectedPages.includes(i)}
              onClick={(e) => handleCardClick(i, e)}
              onDoubleClick={() => onJumpToPage(i + 1)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
