import React, { useEffect, useRef, useState } from 'react';
import {
  Command,
  FilePlus2,
  FolderOpen,
  Moon,
  Plus,
  Redo2,
  Save,
  Sun,
  Undo2,
  X,
} from 'lucide-react';
import type { DocumentTab, ThemeMode } from '../types/pdf';

interface MenuItem {
  label?: string;
  shortcut?: string;
  disabled?: boolean;
  divider?: boolean;
  onClick?: () => void;
}

interface MenuBarProps {
  tabs: DocumentTab[];
  activeTabId: string | null;
  activeTab: DocumentTab | null;
  theme: ThemeMode;
  toolsOpen: boolean;
  sideOpen: boolean;
  onSelectTab: (id: string | null) => void;
  onCloseTab: (id: string) => void;
  onOpenFiles: () => void;
  onOpenShowcase: () => void;
  onNewBlank: () => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleTheme: () => void;
  onToggleTools: () => void;
  onToggleSide: () => void;
  onResetPanels: () => void;
  onOpenPalette: () => void;
  onOpenFind: () => void;
  onOpenCombine: () => void;
  onOpenSplit: () => void;
  onOpenProperties: () => void;
  onOpenAbout: () => void;
  onExportText: () => void;
  onPrint: () => void;
  onSetLayout: (layout: 'continuous' | 'single' | 'two-up') => void;
  onToggleOrganize: () => void;
  onToggleReadMode: () => void;
  onRotateActivePage: (deg: number) => void;
  onInsertBlankPage: () => void;
  onExtractSelected: () => void;
}

export const MenuBar: React.FC<MenuBarProps> = ({
  tabs,
  activeTabId,
  activeTab,
  theme,
  toolsOpen,
  sideOpen,
  onSelectTab,
  onCloseTab,
  onOpenFiles,
  onOpenShowcase,
  onNewBlank,
  onSave,
  onUndo,
  onRedo,
  onToggleTheme,
  onToggleTools,
  onToggleSide,
  onResetPanels,
  onOpenPalette,
  onOpenFind,
  onOpenCombine,
  onOpenSplit,
  onOpenProperties,
  onOpenAbout,
  onExportText,
  onPrint,
  onSetLayout,
  onToggleOrganize,
  onToggleReadMode,
  onRotateActivePage,
  onInsertBlankPage,
  onExtractSelected,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  const hasDoc = Boolean(activeTab);

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: 'Open PDF…', shortcut: 'Ctrl+O', onClick: onOpenFiles },
      { label: 'Open Showcase PDF', onClick: onOpenShowcase },
      { label: 'New Blank PDF', onClick: onNewBlank },
      { divider: true },
      { label: 'Save / Download PDF', shortcut: 'Ctrl+S', disabled: !hasDoc, onClick: onSave },
      { label: 'Export Plain Text (.txt)', disabled: !hasDoc, onClick: onExportText },
      { label: 'Print…', shortcut: 'Ctrl+P', disabled: !hasDoc, onClick: onPrint },
      { divider: true },
      { label: 'Document Properties…', disabled: !hasDoc, onClick: onOpenProperties },
      {
        label: 'Close Tab',
        shortcut: 'Ctrl+W',
        disabled: !hasDoc,
        onClick: () => activeTab && onCloseTab(activeTab.id),
      },
    ],
    Edit: [
      {
        label: activeTab?.undoStack.length
          ? `Undo ${activeTab.undoStack[activeTab.undoStack.length - 1].label}`
          : 'Undo',
        shortcut: 'Ctrl+Z',
        disabled: !activeTab?.undoStack.length,
        onClick: onUndo,
      },
      {
        label: activeTab?.redoStack.length
          ? `Redo ${activeTab.redoStack[activeTab.redoStack.length - 1].label}`
          : 'Redo',
        shortcut: 'Ctrl+Shift+Z',
        disabled: !activeTab?.redoStack.length,
        onClick: onRedo,
      },
      { divider: true },
      { label: 'Find in Document…', shortcut: 'Ctrl+F', disabled: !hasDoc, onClick: onOpenFind },
    ],
    View: [
      {
        label: activeTab?.mode === 'organize' ? 'Document View' : 'Organize Pages Grid',
        disabled: !hasDoc,
        onClick: onToggleOrganize,
      },
      {
        label: activeTab?.readMode ? 'Exit Read Mode' : 'Distraction-Free Read Mode',
        disabled: !hasDoc,
        onClick: onToggleReadMode,
      },
      { divider: true },
      { label: 'Continuous Scroll', disabled: !hasDoc, onClick: () => onSetLayout('continuous') },
      { label: 'Single Page', disabled: !hasDoc, onClick: () => onSetLayout('single') },
      { label: 'Two-Up Facing Pages', disabled: !hasDoc, onClick: () => onSetLayout('two-up') },
      { divider: true },
      {
        label: toolsOpen ? 'Hide All Tools Panel' : 'Show All Tools Panel',
        shortcut: 'Shift+F4',
        onClick: onToggleTools,
      },
      {
        label: sideOpen ? 'Hide Inspector Panel' : 'Show Inspector Panel',
        shortcut: 'F4',
        onClick: onToggleSide,
      },
      { label: 'Reset Side Panels', onClick: onResetPanels },
      { divider: true },
      {
        label: theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        onClick: onToggleTheme,
      },
    ],
    Pages: [
      { label: 'Rotate Page 90° Clockwise', disabled: !hasDoc, onClick: () => onRotateActivePage(90) },
      { label: 'Rotate Page 90° Counter-Clockwise', disabled: !hasDoc, onClick: () => onRotateActivePage(-90) },
      { label: 'Insert Blank Page After Current', disabled: !hasDoc, onClick: onInsertBlankPage },
      { divider: true },
      { label: 'Extract Selected Pages…', disabled: !hasDoc, onClick: onExtractSelected },
      { label: 'Split Document…', disabled: !hasDoc, onClick: onOpenSplit },
      { label: 'Combine Files…', onClick: onOpenCombine },
    ],
    Tools: [
      { label: 'Command Palette…', shortcut: 'Ctrl+K', onClick: onOpenPalette },
      { divider: true },
      { label: 'Combine PDFs…', onClick: onOpenCombine },
      { label: 'Split PDF…', disabled: !hasDoc, onClick: onOpenSplit },
      { label: 'Organize Pages', disabled: !hasDoc, onClick: onToggleOrganize },
      { label: 'Document Properties…', disabled: !hasDoc, onClick: onOpenProperties },
    ],
    Help: [
      { label: 'Command Palette (Search All Tools)', shortcut: 'Ctrl+K', onClick: onOpenPalette },
      { label: 'Open Showcase Specimen PDF', onClick: onOpenShowcase },
      { divider: true },
      { label: 'About PdfCraft', onClick: onOpenAbout },
    ],
  };

  return (
    <header className="select-none border-b border-zinc-300 dark:border-zinc-800 bg-[#e6e6ea] dark:bg-[#202024] text-zinc-900 dark:text-zinc-100">
      {/* Top Desktop Title & Menu Bar */}
      <div className="flex items-center justify-between h-9 px-2.5 border-b border-zinc-300/80 dark:border-zinc-800/90">
        <div className="flex items-center gap-1" ref={menuRef}>
          <button
            onClick={() => onSelectTab(null)}
            className="flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 mr-1"
            title="PdfCraft Home"
          >
            <img src="/pdfcraft-icon.png" alt="PdfCraft" className="w-4 h-4 rounded-xs" />
            <span className="text-xs font-semibold tracking-tight">PdfCraft</span>
          </button>

          {Object.entries(menus).map(([name, items]) => (
            <div key={name} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === name ? null : name)}
                onMouseEnter={() => openMenu && setOpenMenu(name)}
                className={`px-2 py-0.5 text-xs rounded transition-colors ${
                  openMenu === name
                    ? 'bg-[#b70228] text-white'
                    : 'hover:bg-black/6 dark:hover:bg-white/8 text-zinc-700 dark:text-zinc-200'
                }`}
              >
                {name}
              </button>

              {openMenu === name && (
                <div className="absolute left-0 top-full mt-0.5 min-w-56 py-1 rounded-md shadow-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#27272c] z-50">
                  {items.map((item, idx) =>
                    item.divider ? (
                      <div key={idx} className="my-1 border-t border-zinc-200 dark:border-zinc-700" />
                    ) : (
                      <button
                        key={idx}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {
                          setOpenMenu(null);
                          item.onClick?.();
                        }}
                        className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-left hover:bg-[#b70228] hover:text-white disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-inherit"
                      >
                        <span>{item.label}</span>
                        {item.shortcut && (
                          <span className="ml-4 text-[11px] opacity-65 font-mono">{item.shortcut}</span>
                        )}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Center Command Search Bar (Desktop style) */}
        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden sm:flex items-center gap-2 px-3 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white/80 dark:bg-[#19191c] hover:border-zinc-400 dark:hover:border-zinc-500 text-xs text-zinc-500 dark:text-zinc-400 min-w-60 justify-between transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Command className="w-3.5 h-3.5 text-[#b70228]" />
            <span>Search tools &amp; commands…</span>
          </span>
          <kbd className="text-[10px] font-mono px-1 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
            Ctrl+K
          </kbd>
        </button>

        {/* Right Quick Action Strip */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenFiles}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-black/6 dark:hover:bg-white/10"
            title="Open PDF (Ctrl+O)"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Open</span>
          </button>

          <button
            type="button"
            disabled={!activeTab?.undoStack.length}
            onClick={onUndo}
            className="p-1 rounded hover:bg-black/6 dark:hover:bg-white/10 disabled:opacity-30"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!activeTab?.redoStack.length}
            onClick={onRedo}
            className="p-1 rounded hover:bg-black/6 dark:hover:bg-white/10 disabled:opacity-30"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={!hasDoc}
            onClick={onSave}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors disabled:opacity-35 ${
              activeTab?.dirty
                ? 'bg-[#b70228] text-white hover:bg-[#9c0222]'
                : 'hover:bg-black/6 dark:hover:bg-white/10'
            }`}
            title="Save / Download PDF (Ctrl+S)"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Save</span>
          </button>

          <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-0.5" />

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-1 rounded hover:bg-black/6 dark:hover:bg-white/10"
            title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Document Tab Strip */}
      <div className="flex items-center h-8 px-2 gap-1 overflow-x-auto bg-[#dcdce1] dark:bg-[#17171a]">
        <button
          type="button"
          onClick={() => onSelectTab(null)}
          className={`px-2.5 h-7 rounded-t text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors ${
            activeTabId === null
              ? 'bg-[#f1f1f3] dark:bg-[#19191c] text-zinc-900 dark:text-zinc-100 border-t-2 border-t-[#b70228]'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5'
          }`}
        >
          <span>Home</span>
        </button>

        {tabs.map((tab) => {
          const active = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`group flex items-center gap-1.5 pl-2.5 pr-1.5 h-7 rounded-t text-xs cursor-pointer shrink-0 max-w-52 transition-colors ${
                active
                  ? 'bg-[#f1f1f3] dark:bg-[#19191c] text-zinc-900 dark:text-zinc-100 font-medium border-t-2 border-t-[#b70228]'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5'
              }`}
              title={`${tab.name} (${tab.pageCount} pages)`}
            >
              {tab.dirty && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#b70228] shrink-0" title="Unsaved changes" />
              )}
              <span className="truncate">{tab.name}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                className="p-0.5 rounded opacity-60 group-hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10"
                title="Close tab"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onNewBlank}
          className="p-1 rounded hover:bg-black/6 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400 shrink-0"
          title="New blank PDF"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onOpenFiles}
          className="p-1 rounded hover:bg-black/6 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400 shrink-0"
          title="Open PDF file"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
