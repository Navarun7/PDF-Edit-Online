import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, X } from 'lucide-react';

interface SignatureModalProps {
  open: boolean;
  onClose: () => void;
  onApplySignature: (dataUrl: string) => void;
}

export const SignatureModal: React.FC<SignatureModalProps> = ({
  open,
  onClose,
  onApplySignature,
}) => {
  const [tab, setTab] = useState<'draw' | 'type'>('draw');
  const [typedName, setTypedName] = useState('Alex Rivera');
  const [inkColor, setInkColor] = useState('#16213b');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const hasDrawnRef = useRef(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnRef.current = false;
  };

  useEffect(() => {
    if (open && tab === 'draw') {
      setTimeout(clearCanvas, 10);
    }
  }, [open, tab]);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    hasDrawnRef.current = true;
    const pt = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = e.currentTarget.getContext('2d');
    if (!ctx) return;
    const pt = getPos(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleApply = () => {
    if (tab === 'draw') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      onApplySignature(canvas.toDataURL('image/png'));
      onClose();
      return;
    }

    const off = document.createElement('canvas');
    off.width = 460;
    off.height = 140;
    const ctx = off.getContext('2d');
    if (ctx) {
      ctx.fillStyle = inkColor;
      ctx.font = 'italic 54px Georgia, "Times New Roman", serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(typedName.trim() || 'Signature', 24, 72);
    }
    onApplySignature(off.toDataURL('image/png'));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#222227] shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#b70228]" />
            <h3 className="text-sm font-semibold">Add Signature</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-zinc-200 dark:border-zinc-800 px-4 gap-4 text-xs">
          <button
            type="button"
            onClick={() => setTab('draw')}
            className={`py-2 border-b-2 ${
              tab === 'draw'
                ? 'border-[#b70228] text-[#b70228] font-medium'
                : 'border-transparent text-zinc-500'
            }`}
          >
            Draw Signature
          </button>
          <button
            type="button"
            onClick={() => setTab('type')}
            className={`py-2 border-b-2 ${
              tab === 'type'
                ? 'border-[#b70228] text-[#b70228] font-medium'
                : 'border-transparent text-zinc-500'
            }`}
          >
            Type Signature
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-zinc-500">Ink:</span>
              {['#16213b', '#18181b', '#2563eb', '#b70228'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setInkColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-4 h-4 rounded-full border ${
                    inkColor === c ? 'ring-2 ring-[#b70228] ring-offset-1' : 'border-black/20'
                  }`}
                />
              ))}
            </div>
            {tab === 'draw' && (
              <button
                type="button"
                onClick={clearCanvas}
                className="flex items-center gap-1 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {tab === 'draw' ? (
            <canvas
              ref={canvasRef}
              width={440}
              height={160}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full h-40 rounded border border-zinc-300 dark:border-zinc-700 bg-white cursor-crosshair touch-none"
            />
          ) : (
            <div className="space-y-2">
              <input
                type="text"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder="Type your full name"
                className="w-full px-3 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#19191c] outline-none focus:border-[#b70228]"
              />
              <div
                style={{ color: inkColor }}
                className="h-24 rounded border border-zinc-200 dark:border-zinc-800 bg-white flex items-center justify-center text-3xl italic font-serif"
              >
                {typedName || 'Signature'}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-3.5 py-1.5 rounded bg-[#b70228] hover:bg-[#9c0222] text-white font-medium"
            >
              Place Signature on Page
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
