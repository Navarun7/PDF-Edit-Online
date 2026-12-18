import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Command,
  FilePlus2,
  Files,
  Scissors,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { formatBytes } from '../pdf/engine';
import type { DocumentMetadata, DocumentTab } from '../types/pdf';

export interface PaletteCommand {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  disabled?: boolean;
  action: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  commands: PaletteCommand[];
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  commands,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;

  const filtered = commands.filter((cmd) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      cmd.label.toLowerCase().includes(q) ||
      cmd.category.toLowerCase().includes(q) ||
      cmd.id.toLowerCase().includes(q)
    );
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(filtered.length - 1, c + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === 'Enter' && filtered[cursor] && !filtered[cursor].disabled) {
      e.preventDefault();
      filtered[cursor].action();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-start justify-center pt-20 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#222227] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-zinc-200 dark:border-zinc-800">
          <Command className="w-4 h-4 text-[#b70228]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            placeholder="Type a command or tool name (e.g. rotate, split, combine, dark)…"
            className="flex-1 bg-transparent text-sm outline-none text-zinc-900 dark:text-zinc-100"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
          >
            Esc
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-zinc-500">No matching commands</div>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                disabled={cmd.disabled}
                onClick={() => {
                  cmd.action();
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left disabled:opacity-40 ${
                  idx === cursor
                    ? 'bg-[#b70228] text-white'
                    : 'text-zinc-800 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <div>
                  <span className="font-medium">{cmd.label}</span>
                  <span className={`ml-2 text-[11px] ${idx === cursor ? 'text-white/80' : 'text-zinc-500'}`}>
                    {cmd.category}
                  </span>
                </div>
                {cmd.shortcut && (
                  <kbd
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      idx === cursor
                        ? 'bg-white/20 text-white'
                        : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {cmd.shortcut}
                  </kbd>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface CombineModalProps {
  open: boolean;
  openTabs: DocumentTab[];
  onClose: () => void;
  onCombine: (files: { name: string; bytes: Uint8Array }[]) => void;
}

export const CombineModal: React.FC<CombineModalProps> = ({
  open,
  openTabs,
  onClose,
  onCombine,
}) => {
  const [items, setItems] = useState<{ id: string; name: string; bytes: Uint8Array }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setItems(openTabs.map((t) => ({ id: t.id, name: t.name, bytes: t.bytes })));
    }
  }, [open, openTabs]);

  if (!open) return null;

  const handleAddFiles = async (files: FileList | null) => {
    if (!files) return;
    const loaded: { id: string; name: string; bytes: Uint8Array }[] = [];
    for (const f of Array.from(files)) {
      const buf = new Uint8Array(await f.arrayBuffer());
      loaded.push({ id: `${Date.now()}-${Math.random()}`, name: f.name, bytes: buf });
    }
    setItems((prev) => [...prev, ...loaded]);
  };

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#222227] shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Files className="w-4 h-4 text-[#b70228]" />
            <h3 className="text-sm font-semibold">Combine Files</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Arrange the PDFs in the order they should appear in the merged document.
          </p>

          <div className="max-h-60 overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-md divide-y divide-zinc-200 dark:divide-zinc-800">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500">
                No files queued yet. Click Add PDFs below.
              </div>
            ) : (
              items.map((item, idx) => (
                <div key={item.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono text-zinc-400 mr-2">{idx + 1}.</span>
                    <span className="font-medium truncate">{item.name}</span>
                    <span className="ml-2 text-zinc-500">({formatBytes(item.bytes.byteLength)})</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => move(idx, -1)}
                      className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => move(idx, 1)}
                      className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                      className="p-1 rounded text-zinc-400 hover:text-[#b70228]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => handleAddFiles(e.target.files)}
          />

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Add PDFs…</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded text-xs hover:bg-black/5 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={items.length < 2}
                onClick={() => {
                  onCombine(items.map(({ name, bytes }) => ({ name, bytes })));
                  onClose();
                }}
                className="px-3.5 py-1.5 rounded bg-[#b70228] hover:bg-[#9c0222] text-white text-xs font-medium disabled:opacity-40"
              >
                Combine ({items.length})
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SplitModalProps {
  open: boolean;
  tab: DocumentTab | null;
  onClose: () => void;
  onSplit: (everyN: number) => void;
}

export const SplitModal: React.FC<SplitModalProps> = ({ open, tab, onClose, onSplit }) => {
  const [everyN, setEveryN] = useState(1);

  if (!open || !tab) return null;

  const partCount = Math.ceil(tab.pageCount / Math.max(1, everyN));

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#222227] shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#b70228]" />
            <h3 className="text-sm font-semibold">Split Document</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Pages per output file</label>
            <input
              type="number"
              min={1}
              max={Math.max(1, tab.pageCount)}
              value={everyN}
              onChange={(e) => setEveryN(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c] outline-none focus:border-[#b70228]"
            />
          </div>

          <div className="p-3 rounded bg-zinc-100 dark:bg-[#1b1b1f] text-zinc-600 dark:text-zinc-300">
            Splitting <strong>{tab.name}</strong> ({tab.pageCount} pages) every{' '}
            <strong>{everyN}</strong> {everyN === 1 ? 'page' : 'pages'} creates{' '}
            <strong>{partCount}</strong> {partCount === 1 ? 'file' : 'files'}.
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSplit(everyN);
                onClose();
              }}
              className="px-3.5 py-1.5 rounded bg-[#b70228] hover:bg-[#9c0222] text-white font-medium"
            >
              Split &amp; Download Parts
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PropertiesModalProps {
  open: boolean;
  tab: DocumentTab | null;
  onClose: () => void;
  onSaveMetadata: (meta: Pick<DocumentMetadata, 'title' | 'author' | 'subject' | 'keywords'>) => void;
}

export const PropertiesModal: React.FC<PropertiesModalProps> = ({
  open,
  tab,
  onClose,
  onSaveMetadata,
}) => {
  const [section, setSection] = useState<'description' | 'security' | 'fonts'>('description');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');

  useEffect(() => {
    if (open && tab) {
      setTitle(tab.metadata.title);
      setAuthor(tab.metadata.author);
      setSubject(tab.metadata.subject);
      setKeywords(tab.metadata.keywords);
    }
  }, [open, tab]);

  if (!open || !tab) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#222227] shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Document Properties — {tab.name}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-zinc-200 dark:border-zinc-800 px-4 gap-4 text-xs">
          {(['description', 'security', 'fonts'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSection(s)}
              className={`py-2 capitalize border-b-2 transition-colors ${
                section === s
                  ? 'border-[#b70228] text-[#b70228] font-medium'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="p-4 text-xs space-y-3">
          {section === 'description' && (
            <>
              <div>
                <label className="block font-medium mb-1">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c] outline-none focus:border-[#b70228]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Author</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c] outline-none focus:border-[#b70228]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c] outline-none focus:border-[#b70228]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Keywords (comma-separated)</label>
                <input
                  type="text"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c] outline-none focus:border-[#b70228]"
                />
              </div>
              <div className="pt-2 grid grid-cols-2 gap-2 text-[11px] text-zinc-500 border-t border-zinc-200 dark:border-zinc-800">
                <div>Pages: {tab.pageCount}</div>
                <div>PDF Version: {tab.metadata.pdfVersion}</div>
                <div>Size: {formatBytes(tab.metadata.fileSizeBytes)}</div>
                <div>Page Size: {tab.metadata.pageSizeText}</div>
              </div>
            </>
          )}

          {section === 'security' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 p-3 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#1b1b1f]">
                <ShieldCheck className="w-5 h-5 text-[#1a9e8f] shrink-0" />
                <div>
                  <div className="font-medium">
                    {tab.metadata.encrypted ? 'Password Protected' : 'No Encryption'}
                  </div>
                  <div className="text-zinc-500 mt-0.5">{tab.metadata.permissionsSummary}</div>
                </div>
              </div>
            </div>
          )}

          {section === 'fonts' && (
            <div className="max-h-60 overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded divide-y divide-zinc-200 dark:divide-zinc-800">
              {tab.fonts.map((f) => (
                <div key={f.name} className="px-3 py-2 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{f.name}</div>
                    <div className="text-[11px] text-zinc-500">{f.type}</div>
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    {f.embedded ? 'Embedded Subset' : 'Standard 14'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5"
          >
            Close
          </button>
          {section === 'description' && (
            <button
              type="button"
              onClick={() => {
                onSaveMetadata({ title, author, subject, keywords });
                onClose();
              }}
              className="px-3.5 py-1.5 rounded bg-[#b70228] hover:bg-[#9c0222] text-white font-medium"
            >
              Save Metadata
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const AboutModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#222227] shadow-2xl p-6 text-center text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <img src="/pdfcraft-icon.png" alt="PdfCraft" className="w-16 h-16 mx-auto rounded-xl shadow mb-3" />
        <h3 className="text-base font-semibold">PdfCraft</h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Version 0.23.1 · Browser Workbench Edition
        </p>
        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-3 leading-relaxed">
          Read, organize, combine, split, annotate, and fill PDF forms directly in your browser.
          No account, no telemetry, no cloud processing.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 px-4 py-1.5 rounded bg-[#b70228] hover:bg-[#9c0222] text-white text-xs font-medium"
        >
          OK
        </button>
      </div>
    </div>
  );
};
