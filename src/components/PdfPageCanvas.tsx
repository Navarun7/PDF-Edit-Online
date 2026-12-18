import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import * as pdfjsLib from 'pdfjs-dist';
import { StickyNote, X } from 'lucide-react';
import { renderPageToCanvas } from '../pdf/engine';
import type {
  ActiveDrawTool,
  CommentAnnotation,
  NormalizedPoint,
  NormalizedRect,
  ToolStyleOptions,
} from '../types/pdf';

interface PdfPageCanvasProps {
  proxy: PDFDocumentProxy;
  pageNumber: number; // 1-based
  zoom: number;
  viewRotation: number;
  drawTool: ActiveDrawTool;
  toolStyle: ToolStyleOptions;
  annotations: CommentAnnotation[];
  selectedAnnotationId: string | null;
  searchHighlightQuery?: string;
  onSelectAnnotation: (id: string | null) => void;
  onAddAnnotation: (
    pageIndex: number,
    kind: Exclude<ActiveDrawTool, 'select'>,
    rect: NormalizedRect,
    points?: NormalizedPoint[][]
  ) => void;
  onMoveAnnotation: (id: string, deltaX: number, deltaY: number) => void;
  onEditAnnotationText: (id: string) => void;
  onDeleteAnnotation: (id: string) => void;
  onVisible?: (pageNumber: number) => void;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  proxy,
  pageNumber,
  zoom,
  viewRotation,
  drawTool,
  toolStyle,
  annotations,
  selectedAnnotationId,
  searchHighlightQuery,
  onSelectAnnotation,
  onAddAnnotation,
  onMoveAnnotation,
  onEditAnnotationText,
  onDeleteAnnotation,
  onVisible,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.round(612 * zoom),
    height: Math.round(792 * zoom),
  });
  const [dragStart, setDragStart] = useState<NormalizedPoint | null>(null);
  const [dragCurrent, setDragCurrent] = useState<NormalizedPoint | null>(null);
  const [inkStroke, setInkStroke] = useState<NormalizedPoint[] | null>(null);

  // Dragging an existing overlay item in select mode
  const [movingItem, setMovingItem] = useState<{
    id: string;
    lastPt: NormalizedPoint;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !onVisible) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            onVisible(pageNumber);
          }
        }
      },
      { threshold: [0.35, 0.6] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [pageNumber, onVisible]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    const cancelRef: { cancel?: () => void } = {};

    (async () => {
      try {
        const dims = await renderPageToCanvas(proxy, pageNumber, canvas, zoom, viewRotation, cancelRef);
        if (!cancelled) {
          setDimensions(dims);
        }

        const textLayer = textLayerRef.current;
        if (!cancelled && textLayer) {
          textLayer.innerHTML = '';
          const page = await proxy.getPage(pageNumber);
          const totalRotation = (page.rotate + viewRotation) % 360;
          const viewport = page.getViewport({ scale: zoom, rotation: totalRotation });
          const textContent = await page.getTextContent();
          const queryLower = (searchHighlightQuery ?? '').trim().toLowerCase();

          for (const item of textContent.items) {
            if (!('str' in item) || !item.str) continue;
            const span = document.createElement('span');
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]) || 12 * zoom;
            span.textContent = item.str;
            span.style.left = `${tx[4]}px`;
            span.style.top = `${tx[5] - fontHeight}px`;
            span.style.fontSize = `${fontHeight}px`;
            span.style.fontFamily = 'sans-serif';
            if (queryLower && item.str.toLowerCase().includes(queryLower)) {
              span.style.backgroundColor = 'rgba(234, 179, 8, 0.45)';
              span.style.borderRadius = '2px';
            }
            textLayer.appendChild(span);
          }
        }
      } catch {
        // Ignore cancelled renders on rapid zoom/scroll
      }
    })();

    return () => {
      cancelled = true;
      cancelRef.cancel?.();
    };
  }, [proxy, pageNumber, zoom, viewRotation, searchHighlightQuery]);

  const toNormalized = (clientX: number, clientY: number): NormalizedPoint => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (drawTool === 'select') {
      onSelectAnnotation(null);
      return;
    }
    e.preventDefault();
    const pt = toNormalized(e.clientX, e.clientY);

    if (drawTool === 'note') {
      onAddAnnotation(pageNumber - 1, 'note', {
        x: pt.x,
        y: pt.y,
        width: 0.04,
        height: 0.04,
      });
      return;
    }
    if (drawTool === 'addtext') {
      onAddAnnotation(pageNumber - 1, 'addtext', {
        x: pt.x,
        y: pt.y,
        width: 0.25,
        height: 0.04,
      });
      return;
    }
    if (drawTool === 'stamp') {
      onAddAnnotation(pageNumber - 1, 'stamp', {
        x: Math.max(0.02, pt.x - 0.1),
        y: Math.max(0.02, pt.y - 0.025),
        width: 0.2,
        height: 0.05,
      });
      return;
    }
    if (drawTool === 'ink') {
      setInkStroke([pt]);
      return;
    }

    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const pt = toNormalized(e.clientX, e.clientY);
    if (movingItem) {
      const dx = pt.x - movingItem.lastPt.x;
      const dy = pt.y - movingItem.lastPt.y;
      if (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) {
        onMoveAnnotation(movingItem.id, dx, dy);
        setMovingItem({ id: movingItem.id, lastPt: pt });
      }
      return;
    }
    if (drawTool === 'ink' && inkStroke) {
      setInkStroke((prev) => (prev ? [...prev, pt] : [pt]));
      return;
    }
    if (dragStart) {
      setDragCurrent(pt);
    }
  };

  const handlePointerUp = () => {
    if (movingItem) {
      setMovingItem(null);
      return;
    }
    if (drawTool === 'ink' && inkStroke) {
      if (inkStroke.length > 1) {
        const xs = inkStroke.map((p) => p.x);
        const ys = inkStroke.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs);
        const maxY = Math.max(...ys);
        onAddAnnotation(
          pageNumber - 1,
          'ink',
          {
            x: minX,
            y: minY,
            width: Math.max(0.02, maxX - minX),
            height: Math.max(0.02, maxY - minY),
          },
          [inkStroke]
        );
      }
      setInkStroke(null);
      return;
    }
    if (
      !dragStart ||
      !dragCurrent ||
      drawTool === 'select' ||
      drawTool === 'note' ||
      drawTool === 'addtext' ||
      drawTool === 'stamp'
    ) {
      setDragStart(null);
      setDragCurrent(null);
      return;
    }
    const x = Math.min(dragStart.x, dragCurrent.x);
    const y = Math.min(dragStart.y, dragCurrent.y);
    const width = Math.max(0.03, Math.abs(dragCurrent.x - dragStart.x));
    const height = Math.max(0.02, Math.abs(dragCurrent.y - dragStart.y));
    onAddAnnotation(pageNumber - 1, drawTool, { x, y, width, height });
    setDragStart(null);
    setDragCurrent(null);
  };

  const pageAnns = annotations.filter((a) => a.pageIndex === pageNumber - 1);

  const startItemDrag = (e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    onSelectAnnotation(id);
    if (drawTool === 'select') {
      setMovingItem({ id, lastPt: toNormalized(e.clientX, e.clientY) });
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{ width: dimensions.width, height: dimensions.height }}
      className={`relative bg-white shadow-[0_3px_14px_rgba(0,0,0,0.18)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.55)] ring-1 ring-black/10 dark:ring-white/10 shrink-0 ${
        drawTool !== 'select' ? 'cursor-crosshair touch-none' : ''
      }`}
    >
      <canvas ref={canvasRef} className="block" />

      <div
        ref={textLayerRef}
        className={`pdf-text-layer ${drawTool !== 'select' ? 'pointer-events-none' : ''}`}
      />

      {/* Annotations & Direct Edits Overlay */}
      <div className="absolute inset-0 pointer-events-none">
        {pageAnns.map((ann) => {
          const isSelected = ann.id === selectedAnnotationId;
          const style: React.CSSProperties = {
            left: `${ann.rect.x * 100}%`,
            top: `${ann.rect.y * 100}%`,
            width: `${ann.rect.width * 100}%`,
            height: `${ann.rect.height * 100}%`,
          };

          const deleteHandle = isSelected ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteAnnotation(ann.id);
              }}
              className="pointer-events-auto absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-[#b70228] text-white flex items-center justify-center shadow hover:bg-[#9c0222] z-10"
              title="Delete item"
            >
              <X className="w-3 h-3" />
            </button>
          ) : null;

          if (ann.kind === 'addtext') {
            const fontFamily =
              ann.fontFamily === 'serif'
                ? 'Georgia, "Times New Roman", serif'
                : ann.fontFamily === 'mono'
                  ? 'var(--font-mono)'
                  : 'var(--font-sans)';
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onEditAnnotationText(ann.id);
                }}
                style={{
                  left: `${ann.rect.x * 100}%`,
                  top: `${ann.rect.y * 100}%`,
                  color: ann.color,
                  fontSize: `${(ann.fontSize ?? 14) * zoom}px`,
                  fontFamily,
                  lineHeight: 1.25,
                }}
                className={`pointer-events-auto absolute whitespace-pre-wrap cursor-move px-1 rounded ${
                  isSelected ? 'ring-2 ring-[#b70228] bg-white/40' : 'hover:ring-1 hover:ring-[#b70228]/50'
                }`}
                title="Drag to move · Double-click to edit text"
              >
                {ann.content}
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'highlight') {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={{ ...style, backgroundColor: ann.color }}
                className={`pointer-events-auto absolute opacity-35 hover:opacity-50 cursor-move ${
                  isSelected ? 'ring-2 ring-[#b70228]' : ''
                }`}
                title={`${ann.author}: ${ann.content}`}
              >
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'underline') {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={{
                  ...style,
                  borderBottom: `${Math.max(2, (ann.strokeWidth ?? 2) * zoom)}px solid ${ann.color}`,
                }}
                className={`pointer-events-auto absolute cursor-move ${
                  isSelected ? 'ring-1 ring-[#b70228]' : ''
                }`}
              >
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'strikeout') {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={style}
                className={`pointer-events-auto absolute flex items-center cursor-move ${
                  isSelected ? 'ring-1 ring-[#b70228]' : ''
                }`}
              >
                <div
                  style={{
                    backgroundColor: ann.color,
                    height: `${Math.max(2, (ann.strokeWidth ?? 2) * zoom)}px`,
                  }}
                  className="w-full"
                />
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'square') {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={{
                  ...style,
                  borderColor: ann.color,
                  borderWidth: `${Math.max(1.5, (ann.strokeWidth ?? 2) * zoom)}px`,
                }}
                className={`pointer-events-auto absolute border-solid cursor-move ${
                  isSelected ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'circle') {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={{
                  ...style,
                  borderColor: ann.color,
                  borderWidth: `${Math.max(1.5, (ann.strokeWidth ?? 2) * zoom)}px`,
                }}
                className={`pointer-events-auto absolute rounded-full border-solid cursor-move ${
                  isSelected ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'redact') {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={style}
                className={`pointer-events-auto absolute cursor-move ${
                  ann.redactMode === 'white'
                    ? 'bg-white border border-zinc-300/60'
                    : 'bg-zinc-950'
                } ${isSelected ? 'ring-2 ring-[#b70228]' : ''}`}
                title="Redaction / Whiteout"
              >
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'stamp') {
            const label = ann.stampLabel || ann.content || 'APPROVED';
            const cls =
              label === 'CONFIDENTIAL'
                ? 'border-[#b70228] text-[#b70228]'
                : label === 'APPROVED'
                  ? 'border-emerald-700 text-emerald-700'
                  : label === 'DRAFT'
                    ? 'border-blue-700 text-blue-700'
                    : 'border-amber-700 text-amber-700';
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={{
                  left: `${ann.rect.x * 100}%`,
                  top: `${ann.rect.y * 100}%`,
                }}
                className={`pointer-events-auto absolute px-3 py-1 border-2 rounded bg-white/90 font-bold tracking-wider text-xs cursor-move shadow-sm ${cls} ${
                  isSelected ? 'ring-2 ring-[#b70228] ring-offset-1' : ''
                }`}
              >
                {label}
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'image' && ann.imageDataUrl) {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={style}
                className={`pointer-events-auto absolute cursor-move ${
                  isSelected ? 'ring-2 ring-[#b70228]' : 'hover:ring-1 hover:ring-[#b70228]/50'
                }`}
              >
                <img
                  src={ann.imageDataUrl}
                  alt={ann.content}
                  className="w-full h-full object-contain pointer-events-none select-none"
                />
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'ink' && ann.points) {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                style={style}
                className={`pointer-events-auto absolute cursor-move ${
                  isSelected ? 'ring-1 ring-[#b70228]' : ''
                }`}
              >
                <svg
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="none"
                  className="w-full h-full overflow-visible"
                >
                  {ann.points.map((stroke, sIdx) => {
                    const d = stroke
                      .map((p, idx) => {
                        const relX =
                          ann.rect.width > 0 ? ((p.x - ann.rect.x) / ann.rect.width) * 1000 : 0;
                        const relY =
                          ann.rect.height > 0 ? ((p.y - ann.rect.y) / ann.rect.height) * 1000 : 0;
                        return `${idx === 0 ? 'M' : 'L'} ${relX} ${relY}`;
                      })
                      .join(' ');
                    return (
                      <path
                        key={sIdx}
                        d={d}
                        fill="none"
                        stroke={ann.color}
                        strokeWidth={(ann.strokeWidth ?? 2.5) * 6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  })}
                </svg>
                {deleteHandle}
              </div>
            );
          }

          if (ann.kind === 'freetext') {
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => startItemDrag(e, ann.id)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onEditAnnotationText(ann.id);
                }}
                style={{
                  ...style,
                  borderColor: ann.color,
                }}
                className={`pointer-events-auto absolute min-w-28 min-h-7 px-2 py-1 text-left text-[11px] leading-tight bg-amber-50/95 text-zinc-900 border rounded shadow-sm cursor-move ${
                  isSelected ? 'ring-2 ring-[#b70228]' : ''
                }`}
                title="Drag to move · Double-click to edit"
              >
                {ann.content}
                {deleteHandle}
              </div>
            );
          }

          return (
            <div
              key={ann.id}
              onPointerDown={(e) => startItemDrag(e, ann.id)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onEditAnnotationText(ann.id);
              }}
              style={{ left: `${ann.rect.x * 100}%`, top: `${ann.rect.y * 100}%` }}
              className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 p-1 rounded-md bg-amber-400 text-zinc-900 shadow-md border border-amber-600/60 cursor-move hover:scale-110 transition-transform ${
                isSelected ? 'ring-2 ring-[#b70228]' : ''
              }`}
              title={`${ann.author}: ${ann.content}`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              {deleteHandle}
            </div>
          );
        })}

        {/* Live Ink Drawing Stroke */}
        {inkStroke && inkStroke.length > 1 && (
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <path
              d={inkStroke
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x * 1000} ${p.y * 1000}`)
                .join(' ')}
              fill="none"
              stroke={toolStyle.color}
              strokeWidth={toolStyle.strokeWidth * 1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Live Drag Preview */}
        {dragStart && dragCurrent && (
          <div
            style={{
              left: `${Math.min(dragStart.x, dragCurrent.x) * 100}%`,
              top: `${Math.min(dragStart.y, dragCurrent.y) * 100}%`,
              width: `${Math.abs(dragCurrent.x - dragStart.x) * 100}%`,
              height: `${Math.abs(dragCurrent.y - dragStart.y) * 100}%`,
              borderColor: toolStyle.color,
            }}
            className={`absolute border-2 border-dashed ${
              drawTool === 'circle' ? 'rounded-full' : ''
            } bg-[#b70228]/10`}
          />
        )}
      </div>
    </div>
  );
};
