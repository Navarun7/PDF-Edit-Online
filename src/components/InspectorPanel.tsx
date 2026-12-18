import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  Bookmark,
  CheckCircle2,
  FileText,
  Info,
  MessageSquare,
  PenLine,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatBytes, renderPageToCanvas } from '../pdf/engine';
import type {
  BookmarkNode,
  DocumentTab,
  FormFieldItem,
  SideTab,
} from '../types/pdf';

interface ThumbnailProps {
  proxy: PDFDocumentProxy;
  pageNumber: number;
  active: boolean;
  zoomPercent: number;
  onClick: () => void;
}

const PageThumbnail: React.FC<ThumbnailProps> = ({
  proxy,
  pageNumber,
  active,
  zoomPercent,
  onClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cancelRef: { cancel?: () => void } = {};
    const scale = (0.19 * zoomPercent) / 100;
    renderPageToCanvas(proxy, pageNumber, canvas, scale, 0, cancelRef).catch(() => {});
    return () => cancelRef.cancel?.();
  }, [proxy, pageNumber, zoomPercent]);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex flex-col items-center p-2 rounded-md border transition-colors ${
        active
          ? 'border-[#b70228] bg-[#b70228]/10'
          : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
      }`}
    >
      <div className="bg-white shadow-sm rounded-xs overflow-hidden mb-1">
        <canvas ref={canvasRef} className="max-w-full h-auto block" />
      </div>
      <span className={`text-[11px] font-medium ${active ? 'text-[#b70228]' : 'text-zinc-500'}`}>
        {pageNumber}
      </span>
    </button>
  );
};

interface InspectorPanelProps {
  tab: DocumentTab | null;
  proxy: PDFDocumentProxy | null;
  sideTab: SideTab;
  sideOpen: boolean;
  selectedAnnotationId: string | null;
  onChangeSideTab: (tab: SideTab) => void;
  onToggleSideOpen: () => void;
  onJumpToPage: (pageNumber: number) => void;
  onSetThumbnailZoom: (zoom: number) => void;
  onSelectAnnotation: (id: string) => void;
  onReplyAnnotation: (id: string, text: string) => void;
  onToggleResolveAnnotation: (id: string) => void;
  onDeleteAnnotation: (id: string) => void;
  onUpdateFormField: (name: string, value: string | boolean) => void;
  onApplyFormFields: () => void;
  onOpenPropertiesModal: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  tab,
  proxy,
  sideTab,
  sideOpen,
  selectedAnnotationId,
  onChangeSideTab,
  onToggleSideOpen,
  onJumpToPage,
  onSetThumbnailZoom,
  onSelectAnnotation,
  onReplyAnnotation,
  onToggleResolveAnnotation,
  onDeleteAnnotation,
  onUpdateFormField,
  onApplyFormFields,
  onOpenPropertiesModal,
}) => {
  const [bookmarkQuery, setBookmarkQuery] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const railItems: { id: SideTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'pages', label: 'Pages', icon: <FileText className="w-4 h-4" /> },
    {
      id: 'bookmarks',
      label: 'Bookmarks',
      icon: <Bookmark className="w-4 h-4" />,
      badge: tab?.bookmarks.length || undefined,
    },
    {
      id: 'comments',
      label: 'Comments',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: tab?.annotations.length || undefined,
    },
    {
      id: 'forms',
      label: 'Forms',
      icon: <PenLine className="w-4 h-4" />,
      badge: tab?.formFields.length || undefined,
    },
    { id: 'properties', label: 'Properties', icon: <Info className="w-4 h-4" /> },
  ];

  const filterBookmarks = (nodes: BookmarkNode[], q: string): BookmarkNode[] => {
    if (!q.trim()) return nodes;
    const lower = q.toLowerCase();
    const out: BookmarkNode[] = [];
    for (const node of nodes) {
      const children = filterBookmarks(node.children, q);
      if (node.title.toLowerCase().includes(lower) || children.length > 0) {
        out.push({ ...node, children });
      }
    }
    return out;
  };

  const renderBookmarkTree = (nodes: BookmarkNode[], depth = 0): React.ReactNode =>
    nodes.map((node, i) => (
      <div key={`${depth}-${i}`}>
        <button
          type="button"
          disabled={!node.pageNumber}
          onClick={() => node.pageNumber && onJumpToPage(node.pageNumber)}
          style={{ paddingLeft: `${8 + depth * 12}px` }}
          className="w-full flex items-center justify-between py-1.5 pr-2 text-xs text-left rounded hover:bg-black/5 dark:hover:bg-white/8 disabled:opacity-60"
        >
          <span className="truncate text-zinc-800 dark:text-zinc-200">{node.title}</span>
          {node.pageNumber && (
            <span className="ml-2 text-[10px] font-mono text-zinc-500 shrink-0">p.{node.pageNumber}</span>
          )}
        </button>
        {node.children.length > 0 && renderBookmarkTree(node.children, depth + 1)}
      </div>
    ));

  return (
    <div className="flex shrink-0 select-none">
      {/* Side Panel Content */}
      {sideOpen && tab && (
        <aside className="w-72 border-l border-zinc-300 dark:border-zinc-800 bg-[#ececef] dark:bg-[#1e1e22] flex flex-col overflow-hidden">
          <div className="px-3 py-2.5 border-b border-zinc-300/80 dark:border-zinc-800 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Inspector · {railItems.find((r) => r.id === sideTab)?.label}
            </span>
            <span className="text-[10px] font-mono text-zinc-400">F4</span>
          </div>

          {/* PAGES TAB */}
          {sideTab === 'pages' && proxy && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="px-3 py-2 border-b border-zinc-300/60 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                <span className="text-zinc-500">Thumbnails</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={50}
                    max={150}
                    step={25}
                    value={tab.thumbnailZoom}
                    onChange={(e) => onSetThumbnailZoom(Number(e.target.value))}
                    className="w-20 accent-[#b70228]"
                  />
                  <span className="font-mono text-[11px] w-9 text-right">{tab.thumbnailZoom}%</span>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {Array.from({ length: tab.pageCount }, (_, idx) => (
                  <PageThumbnail
                    key={idx}
                    proxy={proxy}
                    pageNumber={idx + 1}
                    active={tab.currentPage === idx + 1}
                    zoomPercent={tab.thumbnailZoom}
                    onClick={() => onJumpToPage(idx + 1)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* BOOKMARKS TAB */}
          {sideTab === 'bookmarks' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="p-2 border-b border-zinc-300/60 dark:border-zinc-800">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c]">
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                  <input
                    type="text"
                    value={bookmarkQuery}
                    onChange={(e) => setBookmarkQuery(e.target.value)}
                    placeholder="Filter bookmarks…"
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2">
                {tab.bookmarks.length === 0 ? (
                  <p className="text-xs text-zinc-500 p-2">
                    This document contains no outline bookmarks.
                  </p>
                ) : (
                  renderBookmarkTree(filterBookmarks(tab.bookmarks, bookmarkQuery))
                )}
              </div>
            </div>
          )}

          {/* COMMENTS TAB */}
          {sideTab === 'comments' && (
            <div className="flex-1 overflow-y-auto p-2 space-y-2.5">
              {tab.annotations.length === 0 ? (
                <div className="p-3 text-xs text-zinc-500 space-y-1">
                  <p className="font-medium text-zinc-700 dark:text-zinc-300">No comments yet</p>
                  <p>
                    Pick Highlight, Sticky note, Rectangle, or Text callout from the left Tools panel and
                    click or drag on any page.
                  </p>
                </div>
              ) : (
                tab.annotations.map((ann) => {
                  const selected = ann.id === selectedAnnotationId;
                  return (
                    <div
                      key={ann.id}
                      onClick={() => {
                        onSelectAnnotation(ann.id);
                        onJumpToPage(ann.pageIndex + 1);
                      }}
                      className={`p-2.5 rounded-md border text-xs cursor-pointer transition-colors ${
                        selected
                          ? 'border-[#b70228] bg-white dark:bg-[#26262c]'
                          : 'border-zinc-300 dark:border-zinc-800 bg-white/80 dark:bg-[#222227]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {ann.author}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500">
                          p.{ann.pageIndex + 1} · {ann.kind}
                        </span>
                      </div>
                      <p className="text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap break-words">
                        {ann.content}
                      </p>

                      {ann.replies.length > 0 && (
                        <div className="mt-2 pl-2 border-l-2 border-zinc-300 dark:border-zinc-700 space-y-1.5">
                          {ann.replies.map((rep) => (
                            <div key={rep.id} className="text-[11px]">
                              <span className="font-medium">{rep.author}: </span>
                              <span className="text-zinc-600 dark:text-zinc-400">{rep.text}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-2 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={replyDrafts[ann.id] ?? ''}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [ann.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && (replyDrafts[ann.id] ?? '').trim()) {
                              onReplyAnnotation(ann.id, replyDrafts[ann.id].trim());
                              setReplyDrafts((prev) => ({ ...prev, [ann.id]: '' }));
                            }
                          }}
                          placeholder="Reply…"
                          className="flex-1 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent text-[11px] outline-none"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const txt = (replyDrafts[ann.id] ?? '').trim();
                            if (txt) {
                              onReplyAnnotation(ann.id, txt);
                              setReplyDrafts((prev) => ({ ...prev, [ann.id]: '' }));
                            }
                          }}
                          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                          title="Send reply"
                        >
                          <Send className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleResolveAnnotation(ann.id);
                          }}
                          className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${
                            ann.status === 'resolved' ? 'text-emerald-600' : 'text-zinc-400'
                          }`}
                          title={ann.status === 'resolved' ? 'Resolved' : 'Mark resolved'}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteAnnotation(ann.id);
                          }}
                          className="p-1 rounded text-zinc-400 hover:text-[#b70228]"
                          title="Delete annotation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* FORMS TAB */}
          {sideTab === 'forms' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {tab.formFields.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No interactive AcroForm fields detected in this PDF. Try the Showcase PDF to test live
                    form filling.
                  </p>
                ) : (
                  tab.formFields.map((field: FormFieldItem) => (
                    <div key={field.name} className="space-y-1 text-xs">
                      <label className="block font-medium text-zinc-700 dark:text-zinc-300">
                        {field.name}{' '}
                        <span className="text-[10px] font-mono text-zinc-400">({field.type})</span>
                      </label>

                      {field.type === 'checkbox' ? (
                        <label className="flex items-center gap-2 py-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(field.value)}
                            onChange={(e) => onUpdateFormField(field.name, e.target.checked)}
                            className="accent-[#b70228]"
                          />
                          <span>{field.value ? 'Checked' : 'Unchecked'}</span>
                        </label>
                      ) : field.type === 'dropdown' || field.type === 'radio' ? (
                        <select
                          value={String(field.value ?? '')}
                          onChange={(e) => onUpdateFormField(field.name, e.target.value)}
                          className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c] text-xs outline-none"
                        >
                          {(field.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={String(field.value ?? '')}
                          onChange={(e) => onUpdateFormField(field.name, e.target.value)}
                          className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c] text-xs outline-none focus:border-[#b70228]"
                        />
                      )}
                    </div>
                  ))
                )}
              </div>
              {tab.formFields.length > 0 && (
                <div className="p-3 border-t border-zinc-300/80 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={onApplyFormFields}
                    className="w-full py-1.5 rounded bg-[#b70228] hover:bg-[#9c0222] text-white text-xs font-medium transition-colors"
                  >
                    Apply Form Values to PDF
                  </button>
                </div>
              )}
            </div>
          )}

          {/* PROPERTIES TAB */}
          {sideTab === 'properties' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold uppercase text-[10px] tracking-wider text-zinc-500">
                    Description
                  </span>
                  <button
                    type="button"
                    onClick={onOpenPropertiesModal}
                    className="text-[#b70228] hover:underline text-[11px] font-medium"
                  >
                    Edit…
                  </button>
                </div>
                <dl className="space-y-1.5 bg-white/70 dark:bg-[#24242a] p-2.5 rounded border border-zinc-300/70 dark:border-zinc-800">
                  <div>
                    <dt className="text-[10px] text-zinc-500">Title</dt>
                    <dd className="font-medium break-words">{tab.metadata.title || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-zinc-500">Author</dt>
                    <dd className="break-words">{tab.metadata.author || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-zinc-500">PDF Version &amp; Size</dt>
                    <dd>
                      PDF {tab.metadata.pdfVersion} · {formatBytes(tab.metadata.fileSizeBytes)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-zinc-500">Page Size</dt>
                    <dd>{tab.metadata.pageSizeText}</dd>
                  </div>
                </dl>
              </div>

              <div className="space-y-1.5">
                <span className="font-semibold uppercase text-[10px] tracking-wider text-zinc-500">
                  Security
                </span>
                <div className="p-2.5 rounded border border-zinc-300/70 dark:border-zinc-800 bg-white/70 dark:bg-[#24242a] flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1a9e8f] shrink-0 mt-0.5" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    {tab.metadata.permissionsSummary}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-semibold uppercase text-[10px] tracking-wider text-zinc-500">
                  Fonts ({tab.fonts.length})
                </span>
                <div className="rounded border border-zinc-300/70 dark:border-zinc-800 bg-white/70 dark:bg-[#24242a] divide-y divide-zinc-200 dark:divide-zinc-800">
                  {tab.fonts.map((f) => (
                    <div key={f.name} className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{f.name}</span>
                      <span className="text-[10px] text-zinc-500 shrink-0">
                        {f.embedded ? 'Embedded' : 'Standard'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Right Edge Rail */}
      <div className="w-11 shrink-0 border-l border-zinc-300 dark:border-zinc-800 bg-[#e4e4e8] dark:bg-[#1b1b1f] flex flex-col items-center py-2 gap-1.5">
        {railItems.map((item) => {
          const active = sideOpen && sideTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={!tab}
              onClick={() => {
                if (active) {
                  onToggleSideOpen();
                } else {
                  onChangeSideTab(item.id);
                  if (!sideOpen) onToggleSideOpen();
                }
              }}
              className={`relative w-8 h-8 rounded flex items-center justify-center transition-colors disabled:opacity-35 ${
                active
                  ? 'bg-[#b70228] text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-black/6 dark:hover:bg-white/10'
              }`}
              title={item.label}
            >
              {item.icon}
              {item.badge !== undefined && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-zinc-700 text-white text-[9px] flex items-center justify-center font-mono">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
