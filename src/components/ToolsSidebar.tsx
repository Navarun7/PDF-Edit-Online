import React from 'react';
import {
  BookOpen,
  Circle,
  Columns2,
  Eraser,
  FileDown,
  FileInput,
  FileOutput,
  FilePlus2,
  FileSearch,
  FileText,
  Files,
  Highlighter,
  ImagePlus,
  Layers,
  MessageSquarePlus,
  MessageSquareQuote,
  MousePointer,
  Pen,
  PenLine,
  PenTool,
  Printer,
  RotateCw,
  Scissors,
  Settings2,
  ShieldCheck,
  Square,
  Stamp,
  StickyNote,
  Strikethrough,
  Type,
  Underline,
} from 'lucide-react';
import type { ActiveDrawTool, AppMode, DocumentTab } from '../types/pdf';

interface ToolsSidebarProps {
  activeTab: DocumentTab | null;
  drawTool: ActiveDrawTool;
  onSetDrawTool: (tool: ActiveDrawTool) => void;
  onOpenFind: () => void;
  onToggleMode: (mode: AppMode) => void;
  onToggleReadMode: () => void;
  onRotatePage: (deg: number) => void;
  onInsertBlank: () => void;
  onExtractPages: () => void;
  onOpenSplit: () => void;
  onOpenCombine: () => void;
  onOpenProperties: () => void;
  onOpenSignature: () => void;
  onInsertImage: () => void;
  onOpenSideTab: (tab: 'pages' | 'bookmarks' | 'comments' | 'forms' | 'properties') => void;
  onSavePdf: () => void;
  onExportText: () => void;
  onPrint: () => void;
}

interface ToolRowProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  disabled?: boolean;
  shortcut?: string;
  onClick: () => void;
}

const ToolRow: React.FC<ToolRowProps> = ({ icon, label, active, disabled, shortcut, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors text-left disabled:opacity-40 ${
      active
        ? 'bg-[#b70228] text-white font-medium'
        : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/8'
    }`}
  >
    <span className="flex items-center gap-2 min-w-0">
      <span className="shrink-0 opacity-85">{icon}</span>
      <span className="truncate">{label}</span>
    </span>
    {shortcut && (
      <span className={`text-[10px] font-mono ml-2 shrink-0 ${active ? 'text-white/80' : 'text-zinc-400'}`}>
        {shortcut}
      </span>
    )}
  </button>
);

export const ToolsSidebar: React.FC<ToolsSidebarProps> = ({
  activeTab,
  drawTool,
  onSetDrawTool,
  onOpenFind,
  onToggleMode,
  onToggleReadMode,
  onRotatePage,
  onInsertBlank,
  onExtractPages,
  onOpenSplit,
  onOpenCombine,
  onOpenProperties,
  onOpenSignature,
  onInsertImage,
  onOpenSideTab,
  onSavePdf,
  onExportText,
  onPrint,
}) => {
  const hasDoc = Boolean(activeTab);

  return (
    <aside className="w-60 shrink-0 border-r border-zinc-300 dark:border-zinc-800 bg-[#ececef] dark:bg-[#1e1e22] flex flex-col overflow-y-auto select-none">
      <div className="px-3 py-2.5 border-b border-zinc-300/80 dark:border-zinc-800 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          All tools
        </span>
        <span className="text-[10px] font-mono text-zinc-400">Shift+F4</span>
      </div>

      <div className="p-2 space-y-4">
        {/* Edit Content & Markup */}
        <div>
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Edit &amp; Annotate
          </div>
          <div className="space-y-0.5">
            <ToolRow
              icon={<MousePointer className="w-3.5 h-3.5" />}
              label="Select / Move items"
              active={drawTool === 'select'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('select')}
            />
            <ToolRow
              icon={<Type className="w-3.5 h-3.5" />}
              label="Add text"
              active={drawTool === 'addtext'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('addtext')}
            />
            <ToolRow
              icon={<Pen className="w-3.5 h-3.5" />}
              label="Draw freehand ink"
              active={drawTool === 'ink'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('ink')}
            />
            <ToolRow
              icon={<PenTool className="w-3.5 h-3.5" />}
              label="Sign document…"
              disabled={!hasDoc}
              onClick={onOpenSignature}
            />
            <ToolRow
              icon={<ImagePlus className="w-3.5 h-3.5" />}
              label="Insert image…"
              disabled={!hasDoc}
              onClick={onInsertImage}
            />
            <ToolRow
              icon={<Stamp className="w-3.5 h-3.5" />}
              label="Place stamp"
              active={drawTool === 'stamp'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('stamp')}
            />
            <ToolRow
              icon={<Eraser className="w-3.5 h-3.5" />}
              label="Redact / Whiteout"
              active={drawTool === 'redact'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('redact')}
            />
            <ToolRow
              icon={<Highlighter className="w-3.5 h-3.5" />}
              label="Highlight area"
              active={drawTool === 'highlight'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('highlight')}
            />
            <ToolRow
              icon={<Underline className="w-3.5 h-3.5" />}
              label="Underline"
              active={drawTool === 'underline'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('underline')}
            />
            <ToolRow
              icon={<Strikethrough className="w-3.5 h-3.5" />}
              label="Strikeout"
              active={drawTool === 'strikeout'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('strikeout')}
            />
            <ToolRow
              icon={<StickyNote className="w-3.5 h-3.5" />}
              label="Sticky note"
              active={drawTool === 'note'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('note')}
            />
            <ToolRow
              icon={<MessageSquareQuote className="w-3.5 h-3.5" />}
              label="Text callout box"
              active={drawTool === 'freetext'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('freetext')}
            />
            <ToolRow
              icon={<Square className="w-3.5 h-3.5" />}
              label="Rectangle"
              active={drawTool === 'square'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('square')}
            />
            <ToolRow
              icon={<Circle className="w-3.5 h-3.5" />}
              label="Circle / Ellipse"
              active={drawTool === 'circle'}
              disabled={!hasDoc}
              onClick={() => onSetDrawTool('circle')}
            />
            <ToolRow
              icon={<MessageSquarePlus className="w-3.5 h-3.5" />}
              label="View all comments"
              disabled={!hasDoc}
              onClick={() => onOpenSideTab('comments')}
            />
          </div>
        </div>

        {/* Organize & Combine */}
        <div>
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Organize &amp; Assemble
          </div>
          <div className="space-y-0.5">
            <ToolRow
              icon={<Columns2 className="w-3.5 h-3.5" />}
              label="Organize pages"
              active={activeTab?.mode === 'organize'}
              disabled={!hasDoc}
              onClick={() => onToggleMode(activeTab?.mode === 'organize' ? 'read' : 'organize')}
            />
            <ToolRow
              icon={<Files className="w-3.5 h-3.5" />}
              label="Combine files…"
              onClick={onOpenCombine}
            />
            <ToolRow
              icon={<Scissors className="w-3.5 h-3.5" />}
              label="Split document…"
              disabled={!hasDoc}
              onClick={onOpenSplit}
            />
            <ToolRow
              icon={<FileOutput className="w-3.5 h-3.5" />}
              label="Extract pages"
              disabled={!hasDoc}
              onClick={onExtractPages}
            />
            <ToolRow
              icon={<RotateCw className="w-3.5 h-3.5" />}
              label="Rotate page 90°"
              disabled={!hasDoc}
              onClick={() => onRotatePage(90)}
            />
            <ToolRow
              icon={<FilePlus2 className="w-3.5 h-3.5" />}
              label="Insert blank page"
              disabled={!hasDoc}
              onClick={onInsertBlank}
            />
          </div>
        </div>

        {/* Read & Navigate */}
        <div>
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Read &amp; Navigate
          </div>
          <div className="space-y-0.5">
            <ToolRow
              icon={<FileSearch className="w-3.5 h-3.5" />}
              label="Find in document"
              shortcut="Ctrl+F"
              disabled={!hasDoc}
              onClick={onOpenFind}
            />
            <ToolRow
              icon={<BookOpen className="w-3.5 h-3.5" />}
              label="Read mode"
              active={Boolean(activeTab?.readMode)}
              disabled={!hasDoc}
              onClick={onToggleReadMode}
            />
            <ToolRow
              icon={<Layers className="w-3.5 h-3.5" />}
              label="Bookmarks & outline"
              disabled={!hasDoc}
              onClick={() => onOpenSideTab('bookmarks')}
            />
          </div>
        </div>

        {/* Forms & Export */}
        <div>
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Forms &amp; Download
          </div>
          <div className="space-y-0.5">
            <ToolRow
              icon={<PenLine className="w-3.5 h-3.5" />}
              label="Fill form fields"
              disabled={!hasDoc}
              onClick={() => onOpenSideTab('forms')}
            />
            <ToolRow
              icon={<ShieldCheck className="w-3.5 h-3.5" />}
              label="Properties & metadata"
              disabled={!hasDoc}
              onClick={onOpenProperties}
            />
            <ToolRow
              icon={<FileText className="w-3.5 h-3.5" />}
              label="Export plain text"
              disabled={!hasDoc}
              onClick={onExportText}
            />
            <ToolRow
              icon={<FileDown className="w-3.5 h-3.5" />}
              label="Download Edited PDF"
              shortcut="Ctrl+S"
              disabled={!hasDoc}
              onClick={onSavePdf}
            />
            <ToolRow
              icon={<Printer className="w-3.5 h-3.5" />}
              label="Print document"
              disabled={!hasDoc}
              onClick={onPrint}
            />
            <ToolRow
              icon={<FileInput className="w-3.5 h-3.5" />}
              label="Inspect fonts"
              disabled={!hasDoc}
              onClick={() => onOpenSideTab('properties')}
            />
          </div>
        </div>
      </div>

      <div className="mt-auto p-3 border-t border-zinc-300/80 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
        <Settings2 className="w-3.5 h-3.5 shrink-0" />
        <span>100% client-side. Edits export directly to PDF.</span>
      </div>
    </aside>
  );
};
