import React, { useEffect, useRef, useState } from 'react';
import { Check, Grid, Sparkles, UploadCloud, X } from 'lucide-react';
import type { DrawTool, FormPage, InteractionMode, MappedField, PreviewMode } from '../types';
import { computeFieldStyle } from '../utils/exporter';
import { formatFieldToken, suggestSampleValue, toSnakeCase } from '../utils/naming';

interface FormCanvasProps {
  page: FormPage | null;
  fields: MappedField[];
  selectedFieldId: string | null;
  previewMode: PreviewMode;
  interactionMode: InteractionMode;
  drawTool: DrawTool;
  zoom: number;
  onUploadFiles: (files: FileList) => void;
  onSelectField: (fieldId: string | null) => void;
  onCreateField: (rect: { x: number; y: number; width: number; height: number }) => MappedField;
  onSnapshotBeforeDrag: () => void;
  onUpdateField: (fieldId: string, patch: Partial<MappedField>, recordHistory?: boolean) => void;
  onAutoDetectBoxes?: (fieldId: string) => void;
  onDeleteField: (fieldId: string) => void;
  onZoomChange: (zoom: number) => void;
}

type DragState =
  | { kind: 'draw'; startX: number; startY: number; curX: number; curY: number }
  | {
      kind: 'move';
      fieldId: string;
      startMouseX: number;
      startMouseY: number;
      origX: number;
      origY: number;
      width: number;
      height: number;
    }
  | {
      kind: 'resize';
      fieldId: string;
      handle: string;
      startMouseX: number;
      startMouseY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    };

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;

export const FormCanvas: React.FC<FormCanvasProps> = ({
  page,
  fields,
  selectedFieldId,
  previewMode,
  interactionMode,
  drawTool,
  zoom,
  onUploadFiles,
  onSelectField,
  onCreateField,
  onSnapshotBeforeDrag,
  onUpdateField,
  onAutoDetectBoxes,
  onDeleteField,
  onZoomChange,
}) => {
  const mainRef = useRef<HTMLElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const quickInputRef = useRef<HTMLInputElement>(null);

  const [drag, setDrag] = useState<DragState | null>(null);
  const [isDropping, setIsDropping] = useState(false);
  const [quickPromptFieldId, setQuickPromptFieldId] = useState<string | null>(null);
  const [quickLabel, setQuickLabel] = useState('');
  const [baseWidth, setBaseWidth] = useState<number>(820);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const updateWidth = () => {
      const padding = el.clientWidth < 640 ? 16 : 48;
      const fit = Math.max(260, Math.min(820, el.clientWidth - padding));
      setBaseWidth(fit);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [page]);

  const getPercentCoords = (clientX: number, clientY: number) => {
    const rect = pageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    const x = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  useEffect(() => {
    if (!drag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const pt = getPercentCoords(e.clientX, e.clientY);

      if (drag.kind === 'draw') {
        setDrag({ ...drag, curX: pt.x, curY: pt.y });
        return;
      }

      if (drag.kind === 'move') {
        const dx = pt.x - drag.startMouseX;
        const dy = pt.y - drag.startMouseY;
        const nextX = Math.min(100 - drag.width, Math.max(0, drag.origX + dx));
        const nextY = Math.min(100 - drag.height, Math.max(0, drag.origY + dy));
        onUpdateField(drag.fieldId, { x: nextX, y: nextY }, false);
        return;
      }

      if (drag.kind === 'resize') {
        const dx = pt.x - drag.startMouseX;
        const dy = pt.y - drag.startMouseY;
        let x = drag.origX;
        let y = drag.origY;
        let width = drag.origW;
        let height = drag.origH;
        const minW = 0.8;
        const minH = 0.6;

        if (drag.handle.includes('e')) {
          width = Math.max(minW, Math.min(100 - x, drag.origW + dx));
        }
        if (drag.handle.includes('s')) {
          height = Math.max(minH, Math.min(100 - y, drag.origH + dy));
        }
        if (drag.handle.includes('w')) {
          const maxLeft = drag.origX + drag.origW - minW;
          x = Math.max(0, Math.min(maxLeft, drag.origX + dx));
          width = drag.origX + drag.origW - x;
        }
        if (drag.handle.includes('n')) {
          const maxTop = drag.origY + drag.origH - minH;
          y = Math.max(0, Math.min(maxTop, drag.origY + dy));
          height = drag.origY + drag.origH - y;
        }

        onUpdateField(drag.fieldId, { x, y, width, height }, false);
      }
    };

    const handlePointerUp = () => {
      if (drag.kind === 'draw') {
        const x = Math.min(drag.startX, drag.curX);
        const y = Math.min(drag.startY, drag.curY);
        const width = Math.abs(drag.curX - drag.startX);
        const height = Math.abs(drag.curY - drag.startY);

        if (width >= 0.7 && height >= 0.5) {
          const created = onCreateField({ x, y, width, height });
          setQuickPromptFieldId(created.id);
          setQuickLabel('');
          setTimeout(() => quickInputRef.current?.focus(), 0);
        }
      }
      setDrag(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [drag, onCreateField, onUpdateField]);

  const commitQuickLabel = () => {
    if (!quickPromptFieldId) return;
    const target = fields.find((f) => f.id === quickPromptFieldId);
    if (target && quickLabel.trim()) {
      const snake = toSnakeCase(quickLabel) || target.key;
      onUpdateField(
        target.id,
        {
          label: quickLabel.trim(),
          key: snake,
          sampleValue: suggestSampleValue(quickLabel.trim(), snake, target.type),
        },
        true
      );
    }
    setQuickPromptFieldId(null);
    setQuickLabel('');
  };

  if (!page) {
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDropping(true);
        }}
        onDragLeave={() => setIsDropping(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDropping(false);
          if (e.dataTransfer.files?.length) {
            onUploadFiles(e.dataTransfer.files);
          }
        }}
        className="canvas-grid flex-1 min-w-0 w-full flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <div
          onClick={() => fileInputRef.current?.click()}
          className={`max-w-lg w-full rounded-2xl border-2 border-dashed p-6 sm:p-11 text-center cursor-pointer transition-all duration-300 backdrop-blur-sm ${
            isDropping
              ? 'border-violet-400 bg-violet-500/15 scale-[1.01] shadow-2xl shadow-violet-500/20'
              : 'border-zinc-700/80 bg-zinc-900/60 hover:border-violet-500/70 hover:bg-zinc-900/85 hover:shadow-xl hover:shadow-violet-500/10'
          }`}
        >
          <div className="animate-float-slow w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500/20 via-fuchsia-500/20 to-amber-500/20 border border-violet-500/30 flex items-center justify-center">
            <UploadCloud className="w-7 h-7 text-violet-300" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-800/90 border border-zinc-700 text-[11px] text-amber-300 mb-3">
            <Sparkles className="w-3 h-3" />
            Visual Crop &amp; Export Studio
          </div>
          <h2 className="text-base sm:text-xl font-semibold text-zinc-100 mb-2">
            Upload Form Images or PDF
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mb-5 leading-relaxed">
            Drop JPG/PNG pages or any multi-page PDF (bank forms, KYC sheets, invoices, or applications). Click &amp; drag to crop field boxes and export ready-to-feed HTML + JSON.
          </p>
          <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-600 hover:from-violet-500 hover:via-fuchsia-500 hover:to-amber-500 text-white text-xs sm:text-sm font-medium shadow-lg shadow-violet-500/25 transition-all">
            Choose Files
          </span>
        </div>
      </div>
    );
  }

  const drawBox =
    drag?.kind === 'draw'
      ? {
          x: Math.min(drag.startX, drag.curX),
          y: Math.min(drag.startY, drag.curY),
          width: Math.abs(drag.curX - drag.startX),
          height: Math.abs(drag.curY - drag.startY),
        }
      : null;

  const quickField = quickPromptFieldId ? fields.find((f) => f.id === quickPromptFieldId) : null;

  return (
    <main
      ref={mainRef}
      className="canvas-grid flex-1 overflow-auto p-2 sm:p-6 flex justify-center items-start relative"
      onWheel={(e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 15 : -15;
          onZoomChange(Math.min(250, Math.max(50, zoom + delta)));
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDropping(true);
      }}
      onDragLeave={() => setIsDropping(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDropping(false);
        if (e.dataTransfer.files?.length) {
          onUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      <div
        ref={pageRef}
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          if (quickPromptFieldId) {
            commitQuickLabel();
          }
          onSelectField(null);
          if (interactionMode === 'pan') return;
          const pt = getPercentCoords(e.clientX, e.clientY);
          setDrag({ kind: 'draw', startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
        }}
        style={{
          width: `${Math.round((zoom / 100) * baseWidth)}px`,
          aspectRatio: '210 / 297',
          containerType: 'inline-size',
          touchAction: interactionMode === 'draw' ? 'none' : 'auto',
          backgroundImage: `url('${page.dataUrl}')`,
          backgroundSize: page.fitMode === 'contain' ? 'contain' : '100% 100%',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
        className={`relative bg-white shadow-2xl select-none shrink-0 ring-1 ring-zinc-700/80 transition-shadow ${
          interactionMode === 'draw' ? 'cursor-crosshair' : 'cursor-grab'
        }`}
      >
        {/* Existing Mapped Fields */}
        {fields.map((field) => {
          const isSelected = field.id === selectedFieldId;
          const computed = computeFieldStyle(field);
          const displayText =
            previewMode === 'sample'
              ? field.sampleValue
              : formatFieldToken(field.key, field.isLiteral);

          const relTopPct = field.height > 0 ? ((computed.topPct - field.y) / field.height) * 100 : 0;
          const relLeftPct = field.width > 0 ? ((computed.leftPct - field.x) / field.width) * 100 : 0;

          return (
            <div
              key={field.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (quickPromptFieldId && quickPromptFieldId !== field.id) {
                  commitQuickLabel();
                }
                onSelectField(field.id);
                if (interactionMode === 'pan') return;
                onSnapshotBeforeDrag();
                const pt = getPercentCoords(e.clientX, e.clientY);
                setDrag({
                  kind: 'move',
                  fieldId: field.id,
                  startMouseX: pt.x,
                  startMouseY: pt.y,
                  origX: field.x,
                  origY: field.y,
                  width: field.width,
                  height: field.height,
                });
              }}
              style={{
                left: `${field.x}%`,
                top: `${field.y}%`,
                width: `${field.width}%`,
                height: `${field.height}%`,
                touchAction: interactionMode === 'draw' ? 'none' : 'auto',
              }}
              className={`absolute group transition-colors duration-150 ${
                interactionMode === 'draw' ? 'cursor-move' : 'cursor-pointer'
              } ${
                isSelected
                  ? 'border-2 border-violet-500 bg-violet-500/15 shadow-sm shadow-violet-500/20 z-20'
                  : 'border border-teal-500/80 bg-teal-400/10 hover:border-amber-400 hover:bg-amber-400/15 z-10'
              }`}
            >
              {/* Boxed grid visual cell guides */}
              {field.type === 'boxed' && field.boxCount > 1 && (
                <div className="absolute inset-0 pointer-events-none flex">
                  {Array.from({ length: field.boxCount }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex-1 h-full border-r border-dashed border-fuchsia-500/45 last:border-r-0"
                    />
                  ))}
                </div>
              )}

              {/* Rendered Preview Text */}
              {field.type === 'boxed' && previewMode === 'sample' ? (
                <div
                  style={{
                    fontSize: `${computed.fontSizeCqw}cqw`,
                    fontFamily: '"Courier New", Courier, monospace',
                    fontWeight: 'bold',
                    lineHeight: 1,
                  }}
                  className="absolute inset-0 pointer-events-none text-zinc-950 flex items-center"
                >
                  {Array.from({ length: Math.max(1, field.boxCount || 1) }).map((_, idx) => (
                    <span
                      key={idx}
                      className="flex-1 h-full flex items-center justify-center overflow-hidden"
                    >
                      {Array.from(field.sampleValue || '')[idx] ?? ''}
                    </span>
                  ))}
                </div>
              ) : (
                <div
                  style={{
                    position: 'absolute',
                    top: `${relTopPct}%`,
                    left: `${computed.isBoxed && previewMode === 'tags' ? 0.8 : relLeftPct}%`,
                    fontSize: `${computed.fontSizeCqw}cqw`,
                    letterSpacing:
                      computed.letterSpacingCqw !== undefined && previewMode !== 'tags'
                        ? `${computed.letterSpacingCqw}cqw`
                        : undefined,
                    fontFamily: computed.isBoxed
                      ? '"Courier New", Courier, monospace'
                      : undefined,
                    fontWeight: computed.isBoxed || computed.isBold ? 'bold' : undefined,
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                  }}
                  className="pointer-events-none text-zinc-950"
                >
                  {displayText}
                </div>
              )}

              {/* Tiny label pill on hover / select */}
              <span
                className={`absolute -top-4 left-0 px-1.5 py-0.2 rounded text-[9px] font-mono leading-tight whitespace-nowrap pointer-events-none transition-opacity ${
                  isSelected
                    ? 'bg-violet-600 text-white opacity-100'
                    : 'bg-zinc-900/90 text-teal-300 opacity-0 group-hover:opacity-100'
                }`}
              >
                {field.label || field.key}
              </span>

              {/* 8 Resize Handles */}
              {isSelected &&
                interactionMode === 'draw' &&
                HANDLES.map((h) => {
                  const posClass =
                    h === 'nw'
                      ? '-top-1.5 -left-1.5 lg:-top-1 lg:-left-1 cursor-nwse-resize'
                      : h === 'n'
                        ? '-top-1.5 left-1/2 -translate-x-1/2 lg:-top-1 cursor-ns-resize'
                        : h === 'ne'
                          ? '-top-1.5 -right-1.5 lg:-top-1 lg:-right-1 cursor-nesw-resize'
                          : h === 'e'
                            ? 'top-1/2 -right-1.5 -translate-y-1/2 lg:-right-1 cursor-ew-resize'
                            : h === 'se'
                              ? '-bottom-1.5 -right-1.5 lg:-bottom-1 lg:-right-1 cursor-nwse-resize'
                              : h === 's'
                                ? '-bottom-1.5 left-1/2 -translate-x-1/2 lg:-bottom-1 cursor-ns-resize'
                                : h === 'sw'
                                  ? '-bottom-1.5 -left-1.5 lg:-bottom-1 lg:-left-1 cursor-nesw-resize'
                                  : 'top-1/2 -left-1.5 -translate-y-1/2 lg:-left-1 cursor-ew-resize';

                  return (
                    <div
                      key={h}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSnapshotBeforeDrag();
                        const pt = getPercentCoords(e.clientX, e.clientY);
                        setDrag({
                          kind: 'resize',
                          fieldId: field.id,
                          handle: h,
                          startMouseX: pt.x,
                          startMouseY: pt.y,
                          origX: field.x,
                          origY: field.y,
                          origW: field.width,
                          origH: field.height,
                        });
                      }}
                      className={`absolute w-3.5 h-3.5 lg:w-2 lg:h-2 bg-white border border-violet-600 rounded-[2px] ${posClass}`}
                    />
                  );
                })}
            </div>
          );
        })}

        {/* Active Rubber-Band Crop Selection */}
        {drawBox && (
          <div
            style={{
              left: `${drawBox.x}%`,
              top: `${drawBox.y}%`,
              width: `${drawBox.width}%`,
              height: `${drawBox.height}%`,
            }}
            className="absolute border-2 border-dashed border-fuchsia-500 bg-fuchsia-500/20 pointer-events-none z-30"
          >
            {drawTool === 'boxed' && (
              <div className="absolute inset-0 flex">
                {Array.from({ length: Math.max(1, Math.round(drawBox.width / 1.9)) }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex-1 h-full border-r border-dashed border-fuchsia-400/50 last:border-r-0"
                  />
                ))}
              </div>
            )}
            <span className="absolute -bottom-5 left-0 px-1.5 py-0.5 rounded bg-fuchsia-600 text-white text-[10px] font-mono whitespace-nowrap">
              {drawBox.width.toFixed(1)}% × {drawBox.height.toFixed(1)}%
              {drawTool === 'boxed' ? ` (~${Math.max(1, Math.round(drawBox.width / 1.9))} boxes)` : ''}
            </span>
          </div>
        )}

        {/* Inline Quick-Name Popover after drawing a crop */}
        {quickField && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: `${Math.min(45, quickField.x)}%`,
              top: `${quickField.y > 82 ? quickField.y - 10 : quickField.y + quickField.height + 0.8}%`,
            }}
            className="animate-pop-in absolute z-40 max-w-[92%] bg-zinc-900 border border-violet-500 rounded-lg shadow-2xl p-2 flex items-center gap-1.5"
          >
            <input
              ref={quickInputRef}
              type="text"
              value={quickLabel}
              onChange={(e) => setQuickLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitQuickLabel();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onDeleteField(quickField.id);
                  setQuickPromptFieldId(null);
                  setQuickLabel('');
                }
              }}
              placeholder="Field name (e.g. Entity PAN)"
              className="w-40 sm:w-52 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-violet-400"
            />
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                const nextType = quickField.type === 'boxed' ? 'text' : 'boxed';
                onUpdateField(
                  quickField.id,
                  {
                    type: nextType,
                    boxCount: nextType === 'boxed' ? quickField.boxCount || Math.max(1, Math.round(quickField.width / 1.85)) : quickField.boxCount,
                  },
                  true
                );
                if (nextType === 'boxed') {
                  onAutoDetectBoxes?.(quickField.id);
                }
              }}
              className={`inline-flex items-center gap-1 px-1.5 py-1 rounded text-[11px] font-medium cursor-pointer border transition-colors ${
                quickField.type === 'boxed'
                  ? 'bg-fuchsia-600 border-fuchsia-500 text-white'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white'
              }`}
              title="Fill characters inside individual boxes"
            >
              <Grid className="w-3 h-3" />
              <span>Boxes</span>
            </button>
            {quickField.type === 'boxed' && (
              <input
                type="number"
                min={1}
                max={80}
                value={quickField.boxCount}
                onChange={(e) =>
                  onUpdateField(
                    quickField.id,
                    { boxCount: Math.max(1, Number(e.target.value) || 1) },
                    false
                  )
                }
                title="Number of character boxes"
                className="w-12 bg-zinc-800 border border-zinc-700 rounded px-1.5 py-1 text-xs font-mono text-white text-center focus:outline-none focus:border-fuchsia-400"
              />
            )}
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={commitQuickLabel}
              className="p-1 rounded bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
              title="Save field name (Enter)"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                onDeleteField(quickField.id);
                setQuickPromptFieldId(null);
                setQuickLabel('');
              }}
              className="p-1 rounded bg-zinc-800 hover:bg-rose-600 text-zinc-300 hover:text-white cursor-pointer"
              title="Cancel (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {isDropping && (
        <div className="fixed inset-0 bg-violet-950/60 backdrop-blur-xs z-50 flex items-center justify-center pointer-events-none">
          <div className="animate-pop-in px-6 py-4 rounded-xl bg-zinc-900 border-2 border-dashed border-violet-400 text-violet-200 font-medium shadow-2xl">
            Drop images or PDF to add pages
          </div>
        </div>
      )}
    </main>
  );
};
