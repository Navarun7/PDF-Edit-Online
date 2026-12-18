import React from 'react';
import {
  Circle,
  Download,
  Eraser,
  FilePlus2,
  Files,
  Highlighter,
  ImagePlus,
  LayoutGrid,
  MessageSquareQuote,
  MousePointer,
  Pen,
  PenTool,
  RotateCw,
  Scissors,
  Square,
  Stamp,
  StickyNote,
  Strikethrough,
  Trash2,
  Type,
  Underline,
} from 'lucide-react';
import type { ActiveDrawTool, CommentAnnotation, DocumentTab, ToolStyleOptions } from '../types/pdf';

interface EditingToolbarProps {
  tab: DocumentTab;
  drawTool: ActiveDrawTool;
  toolStyle: ToolStyleOptions;
  selectedAnnotation: CommentAnnotation | null;
  onSetDrawTool: (tool: ActiveDrawTool) => void;
  onChangeStyle: (patch: Partial<ToolStyleOptions>) => void;
  onOpenSignature: () => void;
  onInsertImage: () => void;
  onRotateCurrentPage: () => void;
  onInsertBlankPage: () => void;
  onToggleOrganize: () => void;
  onOpenSplit: () => void;
  onOpenCombine: () => void;
  onDeleteSelectedAnnotation: () => void;
  onSavePdf: () => void;
}

const COLOR_SWATCHES = ['#b70228', '#18181b', '#2563eb', '#15803d', '#eab308', '#fde047'];

export const EditingToolbar: React.FC<EditingToolbarProps> = ({
  tab,
  drawTool,
  toolStyle,
  selectedAnnotation,
  onSetDrawTool,
  onChangeStyle,
  onOpenSignature,
  onInsertImage,
  onRotateCurrentPage,
  onInsertBlankPage,
  onToggleOrganize,
  onOpenSplit,
  onOpenCombine,
  onDeleteSelectedAnnotation,
  onSavePdf,
}) => {
  const toolBtn = (
    id: ActiveDrawTool,
    label: string,
    icon: React.ReactNode,
    title?: string
  ) => {
    const active = drawTool === id && tab.mode === 'read';
    return (
      <button
        key={id}
        type="button"
        onClick={() => onSetDrawTool(id)}
        title={title ?? label}
        className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
          active
            ? 'bg-[#b70228] text-white shadow-2xs'
            : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/6 dark:hover:bg-white/10'
        }`}
      >
        {icon}
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div className="border-b border-zinc-300 dark:border-zinc-800 bg-[#ededf0] dark:bg-[#222227] select-none shrink-0">
      {/* Primary Editing Ribbon — All Desktop Tools Visibly Enabled */}
      <div className="px-2.5 py-1.5 flex items-center gap-1 overflow-x-auto">
        {toolBtn('select', 'Select', <MousePointer className="w-3.5 h-3.5" />, 'Select, move or edit items')}

        <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-0.5 shrink-0" />

        {toolBtn('addtext', 'Add Text', <Type className="w-3.5 h-3.5" />, 'Click on page to add text')}
        {toolBtn('highlight', 'Highlight', <Highlighter className="w-3.5 h-3.5" />, 'Drag to highlight')}
        {toolBtn('underline', 'Underline', <Underline className="w-3.5 h-3.5" />, 'Drag to underline')}
        {toolBtn('strikeout', 'Strike', <Strikethrough className="w-3.5 h-3.5" />, 'Drag to strikeout')}

        <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-0.5 shrink-0" />

        {toolBtn('ink', 'Draw', <Pen className="w-3.5 h-3.5" />, 'Freehand ink drawing')}
        <button
          type="button"
          onClick={onOpenSignature}
          title="Draw or type signature and place on page"
          className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap text-zinc-700 dark:text-zinc-200 hover:bg-black/6 dark:hover:bg-white/10"
        >
          <PenTool className="w-3.5 h-3.5" />
          <span>Sign</span>
        </button>
        {toolBtn('note', 'Note', <StickyNote className="w-3.5 h-3.5" />, 'Click page to drop sticky note')}
        {toolBtn('freetext', 'Text Box', <MessageSquareQuote className="w-3.5 h-3.5" />, 'Drag to add callout box')}

        <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-0.5 shrink-0" />

        {toolBtn('square', 'Rect', <Square className="w-3.5 h-3.5" />, 'Draw rectangle')}
        {toolBtn('circle', 'Circle', <Circle className="w-3.5 h-3.5" />, 'Draw circle / ellipse')}
        {toolBtn('stamp', 'Stamp', <Stamp className="w-3.5 h-3.5" />, 'Click page to place stamp')}
        <button
          type="button"
          onClick={onInsertImage}
          title="Insert PNG or JPG image onto current page"
          className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap text-zinc-700 dark:text-zinc-200 hover:bg-black/6 dark:hover:bg-white/10"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>Image</span>
        </button>
        {toolBtn('redact', 'Redact', <Eraser className="w-3.5 h-3.5" />, 'Whiteout or black redact area')}

        <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={onRotateCurrentPage}
          title="Rotate current page 90° clockwise"
          className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap text-zinc-700 dark:text-zinc-200 hover:bg-black/6 dark:hover:bg-white/10"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Rotate</span>
        </button>
        <button
          type="button"
          onClick={onInsertBlankPage}
          title="Insert blank page after current page"
          className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap text-zinc-700 dark:text-zinc-200 hover:bg-black/6 dark:hover:bg-white/10"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>+ Page</span>
        </button>
        <button
          type="button"
          onClick={onToggleOrganize}
          title="Open Organize Pages grid"
          className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
            tab.mode === 'organize'
              ? 'bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/6 dark:hover:bg-white/10'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Organize</span>
        </button>
        <button
          type="button"
          onClick={onOpenSplit}
          title="Split PDF into parts"
          className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap text-zinc-700 dark:text-zinc-200 hover:bg-black/6 dark:hover:bg-white/10"
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Split</span>
        </button>
        <button
          type="button"
          onClick={onOpenCombine}
          title="Combine multiple PDFs"
          className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap text-zinc-700 dark:text-zinc-200 hover:bg-black/6 dark:hover:bg-white/10"
        >
          <Files className="w-3.5 h-3.5" />
          <span>Combine</span>
        </button>

        <div className="ml-auto pl-2 shrink-0">
          <button
            type="button"
            onClick={onSavePdf}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#b70228] hover:bg-[#9c0222] text-white text-[11px] font-semibold shadow-2xs whitespace-nowrap transition-colors"
            title="Bake all edits and download PDF (Ctrl+S)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Contextual Tool Options Strip */}
      {(drawTool !== 'select' || selectedAnnotation) && tab.mode === 'read' && (
        <div className="px-3 py-1 border-t border-zinc-300/70 dark:border-zinc-800 bg-[#e4e4e9] dark:bg-[#1b1b1f] flex flex-wrap items-center gap-3 text-[11px] text-zinc-700 dark:text-zinc-300">
          {drawTool !== 'select' && (
            <>
              <span className="font-semibold text-[#b70228] uppercase tracking-wide text-[10px]">
                Active: {drawTool}
              </span>

              {/* Color Swatches */}
              {drawTool !== 'redact' && drawTool !== 'stamp' && (
                <div className="flex items-center gap-1">
                  <span className="text-zinc-500 mr-0.5">Color:</span>
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onChangeStyle({ color: c })}
                      style={{ backgroundColor: c }}
                      className={`w-4 h-4 rounded-full border ${
                        toolStyle.color === c
                          ? 'ring-2 ring-[#b70228] ring-offset-1 border-white'
                          : 'border-black/20'
                      }`}
                      title={c}
                    />
                  ))}
                </div>
              )}

              {/* Font Size & Family for Add Text */}
              {(drawTool === 'addtext' || drawTool === 'freetext') && (
                <>
                  <div className="flex items-center gap-1">
                    <span className="text-zinc-500">Size:</span>
                    <select
                      value={toolStyle.fontSize}
                      onChange={(e) => onChangeStyle({ fontSize: Number(e.target.value) })}
                      className="px-1.5 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#25252b] outline-none"
                    >
                      {[10, 12, 14, 16, 18, 24, 32].map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}pt
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-zinc-500">Font:</span>
                    <select
                      value={toolStyle.fontFamily}
                      onChange={(e) =>
                        onChangeStyle({ fontFamily: e.target.value as 'sans' | 'serif' | 'mono' })
                      }
                      className="px-1.5 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#25252b] outline-none"
                    >
                      <option value="sans">Sans (Helvetica)</option>
                      <option value="serif">Serif (Times)</option>
                      <option value="mono">Mono (Courier)</option>
                    </select>
                  </div>
                </>
              )}

              {/* Stroke Width */}
              {(drawTool === 'ink' || drawTool === 'square' || drawTool === 'circle') && (
                <div className="flex items-center gap-1">
                  <span className="text-zinc-500">Stroke:</span>
                  {[2, 3, 5].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onChangeStyle({ strokeWidth: w })}
                      className={`px-1.5 py-0.5 rounded border ${
                        toolStyle.strokeWidth === w
                          ? 'border-[#b70228] bg-[#b70228]/10 text-[#b70228] font-semibold'
                          : 'border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      {w}px
                    </button>
                  ))}
                </div>
              )}

              {/* Stamp Preset */}
              {drawTool === 'stamp' && (
                <div className="flex items-center gap-1">
                  <span className="text-zinc-500">Stamp:</span>
                  {(['APPROVED', 'CONFIDENTIAL', 'DRAFT', 'REVIEWED'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onChangeStyle({ stampLabel: s })}
                      className={`px-2 py-0.5 rounded border font-semibold text-[10px] ${
                        toolStyle.stampLabel === s
                          ? 'border-[#b70228] bg-[#b70228] text-white'
                          : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#25252b]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {/* Redact Mode */}
              {drawTool === 'redact' && (
                <div className="flex items-center gap-1">
                  <span className="text-zinc-500">Mode:</span>
                  <button
                    type="button"
                    onClick={() => onChangeStyle({ redactMode: 'black' })}
                    className={`px-2 py-0.5 rounded border ${
                      toolStyle.redactMode === 'black'
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'border-zinc-300 dark:border-zinc-700'
                    }`}
                  >
                    Black Redact
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeStyle({ redactMode: 'white' })}
                    className={`px-2 py-0.5 rounded border ${
                      toolStyle.redactMode === 'white'
                        ? 'bg-white text-zinc-900 border-zinc-400 font-semibold'
                        : 'border-zinc-300 dark:border-zinc-700'
                    }`}
                  >
                    Whiteout
                  </button>
                </div>
              )}

              <span className="text-zinc-500 ml-auto">
                {drawTool === 'addtext' || drawTool === 'note' || drawTool === 'stamp'
                  ? 'Click anywhere on a page to place'
                  : 'Click and drag on any page'}
              </span>
            </>
          )}

          {drawTool === 'select' && selectedAnnotation && (
            <>
              <span className="font-medium">
                Selected: <span className="capitalize">{selectedAnnotation.kind}</span> on page{' '}
                {selectedAnnotation.pageIndex + 1}
              </span>
              <span className="text-zinc-500">Drag item to move · Double-click text to edit</span>
              <button
                type="button"
                onClick={onDeleteSelectedAnnotation}
                className="ml-auto flex items-center gap-1 px-2 py-0.5 rounded bg-[#b70228] text-white hover:bg-[#9c0222]"
              >
                <Trash2 className="w-3 h-3" />
                <span>Delete item</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
