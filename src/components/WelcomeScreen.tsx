import React from 'react';
import {
  BookOpen,
  Columns2,
  FilePlus2,
  Files,
  FolderOpen,
  PenLine,
  Scissors,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DocumentTab } from '../types/pdf';
import { formatBytes } from '../pdf/engine';

interface WelcomeScreenProps {
  recentTabs: DocumentTab[];
  onOpenFiles: () => void;
  onOpenShowcase: () => void;
  onNewBlank: () => void;
  onOpenCombine: () => void;
  onSelectTab: (id: string) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  recentTabs,
  onOpenFiles,
  onOpenShowcase,
  onNewBlank,
  onOpenCombine,
  onSelectTab,
}) => {
  return (
    <div className="flex-1 overflow-y-auto bg-[#f1f1f3] dark:bg-[#19191c] text-zinc-900 dark:text-zinc-100 p-6 md:p-10">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-300 dark:border-zinc-800 pb-6">
          <div className="flex items-center gap-4">
            <img src="/pdfcraft-icon.png" alt="PdfCraft" className="w-14 h-14 rounded-xl shadow-md" />
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Welcome to PdfCraft</h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                The PDF workbench: read, organize, combine, split, annotate, and fill forms locally.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenFiles}
              className="flex items-center gap-2 px-4 py-2 rounded-md bg-[#b70228] hover:bg-[#9c0222] text-white text-sm font-medium shadow-sm transition-colors"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Open PDF…</span>
            </button>
            <button
              type="button"
              onClick={onOpenShowcase}
              className="flex items-center gap-2 px-3.5 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#232328] hover:bg-zinc-50 dark:hover:bg-[#2b2b31] text-sm font-medium transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#b70228]" />
              <span>Open Showcase PDF</span>
            </button>
          </div>
        </div>

        {/* Drag & Drop Surface */}
        <div
          onClick={onOpenFiles}
          className="cursor-pointer rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#b70228] dark:hover:border-[#b70228] bg-white/70 dark:bg-[#202025]/80 p-8 text-center transition-colors"
        >
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Drop one or more PDF files anywhere in this window, or click to browse
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Documents never leave your machine — all rendering and edits happen locally in memory.
          </p>
        </div>

        {/* Recommended Tools Grid */}
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
            Recommended workflows
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={onOpenShowcase}
              className="flex items-start gap-3 p-4 rounded-lg border border-zinc-300/90 dark:border-zinc-800 bg-white dark:bg-[#222227] hover:border-[#b70228]/60 text-left transition-colors"
            >
              <BookOpen className="w-5 h-5 text-[#b70228] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium">Read &amp; Search Specimen</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Open the 4-page PdfCraft Showcase with forms and annotations.
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenCombine}
              className="flex items-start gap-3 p-4 rounded-lg border border-zinc-300/90 dark:border-zinc-800 bg-white dark:bg-[#222227] hover:border-[#b70228]/60 text-left transition-colors"
            >
              <Files className="w-5 h-5 text-[#b70228] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium">Combine Files</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Merge multiple PDFs into one clean document.
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onNewBlank}
              className="flex items-start gap-3 p-4 rounded-lg border border-zinc-300/90 dark:border-zinc-800 bg-white dark:bg-[#222227] hover:border-[#b70228]/60 text-left transition-colors"
            >
              <FilePlus2 className="w-5 h-5 text-[#b70228] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium">New Blank PDF</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Create a fresh US Letter PDF and add pages or notes.
                </div>
              </div>
            </button>

            <div className="flex items-start gap-3 p-4 rounded-lg border border-zinc-300/90 dark:border-zinc-800 bg-white/60 dark:bg-[#222227]/60 text-left">
              <Columns2 className="w-5 h-5 text-zinc-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium">Organize Pages</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Rotate, reorder, insert blank pages, and extract selections.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-lg border border-zinc-300/90 dark:border-zinc-800 bg-white/60 dark:bg-[#222227]/60 text-left">
              <Scissors className="w-5 h-5 text-zinc-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium">Split Document</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Divide large PDFs every N pages into separate files.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-lg border border-zinc-300/90 dark:border-zinc-800 bg-white/60 dark:bg-[#222227]/60 text-left">
              <PenLine className="w-5 h-5 text-zinc-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium">Interactive Forms</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Fill text fields, checkboxes, and dropdowns directly.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Open Documents */}
        {recentTabs.length > 0 && (
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
              Open documents
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {recentTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className="flex items-center justify-between p-3 rounded-lg border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-[#222227] hover:border-[#b70228] text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">
                      {tab.dirty ? '• ' : ''}
                      {tab.name}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {tab.pageCount} pages · {formatBytes(tab.bytes.byteLength)}
                    </div>
                  </div>
                  <span className="text-xs text-[#b70228] font-medium ml-3">Resume →</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Privacy note */}
        <div className="flex items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400 pt-2">
          <ShieldCheck className="w-4 h-4 text-[#1a9e8f] shrink-0" />
          <span>
            Private by design: no account, no telemetry, no server upload. Press{' '}
            <kbd className="font-mono px-1 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800">Ctrl+K</kbd> anytime to search tools.
          </span>
        </div>
      </div>
    </div>
  );
};
