import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import * as pdfjsLib from 'pdfjs-dist';
import { StickyNote } from 'lucide-react';
import { renderPageToCanvas } from '../pdf/engine';
import type { ActiveDrawTool, CommentAnnotation, NormalizedRect } from '../types/pdf';

interface PdfPageCanvasProps {
  proxy: PDFDocumentProxy;
  pageNumber: number; // 1-based
  zoom: number;
  viewRotation: number;
  drawTool: ActiveDrawTool;
  annotations: CommentAnnotation[];
  selectedAnnotationId: string | null;
  searchHighlightQuery?: string;
  onSelectAnnotation: (id: string) => void;
  onAddAnnotation: (pageIndex: number, kind: Exclude<ActiveDrawTool, 'select'>, rect: NormalizedRect) => void;
  onVisible?: (pageNumber: number) => void;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  proxy,
  pageNumber,
  zoom,
  viewRotation,
  drawTool,
  annotations,
  selectedAnnotationId,
  searchHighlightQuery,
  onSelectAnnotation,
  onAddAnnotation,
  onVisible,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.round(612 * zoom),
    height: Math.round(792 * zoom),
  });
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);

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

        // Render lightweight text layer for selection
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

  const toNormalized = (clientX: number, clientY: number): { x: number; y: number } => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (drawTool === 'select') return;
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
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragStart) return;
    setDragCurrent(toNormalized(e.clientX, e.clientY));
  };

  const handleMouseUp = () => {
    if (!dragStart || !dragCurrent || drawTool === 'select' || drawTool === 'note') {
      setDragStart(null);
      setDragCurrent(null);
      return;
    }
    const x = Math.min(dragStart.x, dragCurrent.x);
    const y = Math.min(dragStart.y, dragCurrent.y);
    const width = Math.max(0.04, Math.abs(dragCurrent.x - dragStart.x));
    const height = Math.max(0.025, Math.abs(dragCurrent.y - dragStart.y));
    onAddAnnotation(pageNumber - 1, drawTool, { x, y, width, height });
    setDragStart(null);
    setDragCurrent(null);
  };

  const pageAnns = annotations.filter((a) => a.pageIndex === pageNumber - 1);

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      style={{ width: dimensions.width, height: dimensions.height }}
      className={`relative bg-white shadow-[0_3px_14px_rgba(0,0,0,0.18)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.55)] ring-1 ring-black/10 dark:ring-white/10 shrink-0 ${
        drawTool !== 'select' ? 'cursor-crosshair' : ''
      }`}
    >
      <canvas ref={canvasRef} className="block" />

      <div
        ref={textLayerRef}
        className={`pdf-text-layer ${drawTool !== 'select' ? 'pointer-events-none' : ''}`}
      />

      {/* Annotations Overlay */}
      <div className="absolute inset-0 pointer-events-none">
        {pageAnns.map((ann) => {
          const isSelected = ann.id === selectedAnnotationId;
          const style: React.CSSProperties = {
            left: `${ann.rect.x * 100}%`,
            top: `${ann.rect.y * 100}%`,
            width: `${ann.rect.width * 100}%`,
            height: `${ann.rect.height * 100}%`,
          };

          if (ann.kind === 'highlight') {
            return (
              <button
                key={ann.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={{ ...style, backgroundColor: ann.color }}
                className={`pointer-events-auto absolute opacity-35 hover:opacity-55 transition-opacity ${
                  isSelected ? 'ring-2 ring-[#b70228]' : ''
                }`}
                title={`${ann.author}: ${ann.content}`}
              />
            );
          }

          if (ann.kind === 'square') {
            return (
              <button
                key={ann.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={style}
                className={`pointer-events-auto absolute border-2 border-[#b70228] bg-[#b70228]/5 ${
                  isSelected ? 'ring-2 ring-amber-400' : ''
                }`}
                title={`${ann.author}: ${ann.content}`}
              />
            );
          }

          if (ann.kind === 'freetext') {
            return (
              <button
                key={ann.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={style}
                className={`pointer-events-auto absolute min-w-28 min-h-7 px-2 py-1 text-left text-[11px] leading-tight bg-amber-50/95 text-zinc-900 border border-[#b70228]/70 rounded shadow-sm ${
                  isSelected ? 'ring-2 ring-[#b70228]' : ''
                }`}
                title={ann.content}
              >
                {ann.content}
              </button>
            );
          }

          return (
            <button
              key={ann.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectAnnotation(ann.id);
              }}
              style={{ left: `${ann.rect.x * 100}%`, top: `${ann.rect.y * 100}%` }}
              className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 p-1 rounded-md bg-amber-400 text-zinc-900 shadow-md border border-amber-600/60 hover:scale-110 transition-transform ${
                isSelected ? 'ring-2 ring-[#b70228]' : ''
              }`}
              title={`${ann.author}: ${ann.content}`}
            >
              <StickyNote className="w-3.5 h-3.5" />
            </button>
          );
        })}

        {/* Live Drag Preview */}
        {dragStart && dragCurrent && (
          <div
            style={{
              left: `${Math.min(dragStart.x, dragCurrent.x) * 100}%`,
              top: `${Math.min(dragStart.y, dragCurrent.y) * 100}%`,
              width: `${Math.abs(dragCurrent.x - dragStart.x) * 100}%`,
              height: `${Math.abs(dragCurrent.y - dragStart.y) * 100}%`,
            }}
            className="absolute border-2 border-dashed border-[#b70228] bg-[#b70228]/15"
          />
        )}
      </div>
    </div>
  );
};
