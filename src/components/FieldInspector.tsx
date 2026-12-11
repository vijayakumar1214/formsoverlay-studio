import React, { useState } from 'react';
import { CheckSquare, Copy, Grid, Search, Trash2, Type } from 'lucide-react';
import type { FieldType, MappedField } from '../types';
import { computeFieldStyle } from '../utils/exporter';
import { formatFieldToken, suggestSampleValue, toSnakeCase } from '../utils/naming';

interface FieldInspectorProps {
  pageFields: MappedField[];
  selectedField: MappedField | null;
  onSelectField: (fieldId: string) => void;
  onUpdateField: (fieldId: string, patch: Partial<MappedField>, recordHistory?: boolean) => void;
  onAutoDetectBoxes?: (fieldId: string) => void;
  onDuplicateField: (fieldId: string) => void;
  onDeleteField: (fieldId: string) => void;
}

export const FieldInspector: React.FC<FieldInspectorProps> = ({
  pageFields,
  selectedField,
  onSelectField,
  onUpdateField,
  onAutoDetectBoxes,
  onDuplicateField,
  onDeleteField,
}) => {
  const [search, setSearch] = useState('');

  const filteredFields = pageFields.filter((f) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return f.label.toLowerCase().includes(q) || f.key.toLowerCase().includes(q);
  });

  const computed = selectedField ? computeFieldStyle(selectedField) : null;

  return (
    <aside className="w-full lg:w-80 shrink-0 lg:border-l border-zinc-800/90 bg-zinc-950/90 flex flex-col h-full">
      {/* Selected Field Inspector */}
      <div className="p-3 border-b border-zinc-800/90 overflow-y-auto max-h-[62%]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Field Properties
          </span>
          {selectedField && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onDuplicateField(selectedField.id)}
                title="Duplicate field"
                className="p-1 rounded-md bg-zinc-900 hover:bg-zinc-800 active:scale-95 text-zinc-300 border border-zinc-800 transition-all cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteField(selectedField.id)}
                title="Delete field (Del)"
                className="p-1 rounded-md bg-zinc-900 hover:bg-rose-600 active:scale-95 text-zinc-300 hover:text-white border border-zinc-800 transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {!selectedField ? (
          <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-900/40 p-4 text-center text-xs text-zinc-500">
            Draw a rectangle on the form or click an existing field to configure it.
          </div>
        ) : (
          <div className="space-y-3 animate-pop-in">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Entity / Field Name</label>
              <input
                type="text"
                value={selectedField.label}
                onChange={(e) => {
                  const nextLabel = e.target.value;
                  const nextKey = selectedField.isLiteral
                    ? nextLabel
                    : toSnakeCase(nextLabel) || 'field';
                  const prevSuggested = suggestSampleValue(
                    selectedField.label,
                    selectedField.key,
                    selectedField.type
                  );
                  const shouldUpdateSample =
                    !selectedField.sampleValue || selectedField.sampleValue === prevSuggested;
                  onUpdateField(selectedField.id, {
                    label: nextLabel,
                    key: nextKey,
                    ...(shouldUpdateSample
                      ? { sampleValue: suggestSampleValue(nextLabel, nextKey, selectedField.type) }
                      : {}),
                  });
                }}
                placeholder="e.g. Entity Name"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-zinc-400">
                  {selectedField.isLiteral ? 'Literal Value' : 'Template Key'}
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedField.isLiteral}
                    onChange={(e) =>
                      onUpdateField(selectedField.id, { isLiteral: e.target.checked })
                    }
                    className="rounded border-zinc-600 bg-zinc-800 accent-amber-500"
                  />
                  Fixed value
                </label>
              </div>
              <input
                type="text"
                value={selectedField.key}
                onChange={(e) =>
                  onUpdateField(selectedField.id, {
                    key: selectedField.isLiteral ? e.target.value : toSnakeCase(e.target.value),
                  })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-md px-2.5 py-1.5 text-xs font-mono text-violet-300 focus:outline-none focus:border-violet-500"
              />
              <p className="mt-1 text-[10px] text-zinc-500 font-mono truncate">
                Output: {formatFieldToken(selectedField.key, selectedField.isLiteral)}
              </p>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Field Mode</label>
              <div className="grid grid-cols-3 gap-1 bg-zinc-900 p-0.5 rounded-md border border-zinc-800">
                {(
                  [
                    { id: 'text', label: 'Text', icon: Type },
                    { id: 'boxed', label: 'Boxed', icon: Grid },
                    { id: 'checkbox', label: 'Tick', icon: CheckSquare },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = selectedField.type === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        const nextType: FieldType = item.id;
                        const estimatedBoxes = Math.max(
                          1,
                          Math.round(selectedField.width / 1.85)
                        );
                        onUpdateField(selectedField.id, {
                          type: nextType,
                          boxCount: nextType === 'boxed' ? selectedField.boxCount || estimatedBoxes : selectedField.boxCount,
                          sampleValue:
                            nextType === 'checkbox'
                              ? '✔'
                              : selectedField.sampleValue === '✔'
                                ? suggestSampleValue(selectedField.label, selectedField.key, nextType)
                                : selectedField.sampleValue,
                        });
                        if (nextType === 'boxed') {
                          onAutoDetectBoxes?.(selectedField.id);
                        }
                      }}
                      className={`inline-flex items-center justify-center gap-1 py-1 rounded text-[11px] font-medium cursor-pointer transition-all ${
                        active ? 'bg-violet-600 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Separate Option: Fill Characters Inside Each Box */}
            <div className="rounded-md bg-zinc-900 border border-zinc-800 p-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium text-zinc-200">
                    Fill Characters Inside Boxes
                  </span>
                  <span className="block text-[10px] text-zinc-500">
                    Monospace grid alignment (1 char per cell)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const enableBoxed = selectedField.type !== 'boxed';
                    const nextType: FieldType = enableBoxed ? 'boxed' : 'text';
                    const estimatedBoxes = Math.max(1, Math.round(selectedField.width / 1.85));
                    onUpdateField(selectedField.id, {
                      type: nextType,
                      boxCount: enableBoxed ? selectedField.boxCount || estimatedBoxes : selectedField.boxCount,
                      sampleValue:
                        selectedField.sampleValue === '✔'
                          ? suggestSampleValue(selectedField.label, selectedField.key, nextType)
                          : selectedField.sampleValue,
                    });
                    if (enableBoxed) {
                      onAutoDetectBoxes?.(selectedField.id);
                    }
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-all shrink-0 ${
                    selectedField.type === 'boxed'
                      ? 'bg-fuchsia-600 text-white shadow-sm'
                      : 'bg-zinc-800 text-zinc-400 hover:text-zinc-100 border border-zinc-700'
                  }`}
                >
                  {selectedField.type === 'boxed' ? 'ON' : 'OFF'}
                </button>
              </div>

              {selectedField.type === 'boxed' && (
                <>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800/80">
                    <label className="text-[11px] text-zinc-300">Number of Boxes</label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateField(selectedField.id, {
                            boxCount: Math.max(1, selectedField.boxCount - 1),
                          })
                        }
                        className="w-6 h-6 rounded bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 cursor-pointer"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={80}
                        value={selectedField.boxCount}
                        onChange={(e) =>
                          onUpdateField(selectedField.id, {
                            boxCount: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-14 bg-zinc-950 border border-zinc-700 rounded px-1.5 py-1 text-xs text-white font-mono text-center focus:outline-none focus:border-fuchsia-500"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateField(selectedField.id, {
                            boxCount: Math.min(80, selectedField.boxCount + 1),
                          })
                        }
                        className="w-6 h-6 rounded bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 cursor-pointer"
                      >
                        +
                      </button>
                      {onAutoDetectBoxes && (
                        <button
                          type="button"
                          onClick={() => onAutoDetectBoxes(selectedField.id)}
                          title="Auto-detect box count from printed grid borders"
                          className="px-1.5 h-6 rounded bg-fuchsia-950/70 hover:bg-fuchsia-900 border border-fuchsia-700/70 text-[10px] font-medium text-fuchsia-200 cursor-pointer"
                        >
                          Auto
                        </button>
                      )}
                    </div>
                  </div>
                  {computed?.letterSpacingCqw !== undefined && (
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-zinc-400">
                        Spacing: {computed.letterSpacingCqw.toFixed(3)}cqw • Pitch{' '}
                        {(selectedField.width / Math.max(1, selectedField.boxCount)).toFixed(2)}%
                      </span>
                      <span
                        className={
                          selectedField.sampleValue.length > selectedField.boxCount
                            ? 'text-amber-400'
                            : 'text-teal-400'
                        }
                      >
                        {selectedField.sampleValue.length}/{selectedField.boxCount}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Font Size (cqw)</label>
                <input
                  type="number"
                  step={0.05}
                  min={0.6}
                  max={6}
                  value={Number(selectedField.fontSize.toFixed(2))}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      fontSize: Math.max(0.6, Number(e.target.value) || 1.35),
                    })
                  }
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-md px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedField.bold}
                    onChange={(e) =>
                      onUpdateField(selectedField.id, { bold: e.target.checked })
                    }
                    className="rounded border-zinc-600 bg-zinc-800 accent-violet-500"
                  />
                  Bold text
                </label>
              </div>
            </div>

            {!selectedField.isLiteral && (
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Sample Feed Value</label>
                <input
                  type="text"
                  value={selectedField.sampleValue}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, { sampleValue: e.target.value })
                  }
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-md px-2 py-1 text-xs font-mono text-teal-300 focus:outline-none focus:border-teal-500"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-zinc-800">
              <div>
                <label className="block text-[10px] text-zinc-500 mb-0.5">Left %</label>
                <input
                  type="number"
                  step={0.1}
                  value={Number(selectedField.x.toFixed(2))}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, { x: Number(e.target.value) || 0 })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] font-mono text-zinc-200"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-500 mb-0.5">Top %</label>
                <input
                  type="number"
                  step={0.1}
                  value={Number(selectedField.y.toFixed(2))}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, { y: Number(e.target.value) || 0 })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] font-mono text-zinc-200"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-500 mb-0.5">Width %</label>
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  value={Number(selectedField.width.toFixed(2))}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      width: Math.max(0.5, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] font-mono text-zinc-200"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-500 mb-0.5">Height %</label>
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  value={Number(selectedField.height.toFixed(2))}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      height: Math.max(0.5, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] font-mono text-zinc-200"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Page Fields List */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-3 py-2 border-b border-zinc-800/90 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Fields ({pageFields.length})
          </span>
          <div className="relative flex-1 max-w-40">
            <Search className="w-3 h-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded pl-6 pr-2 py-0.5 text-[11px] text-zinc-200 focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredFields.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-6">
              {pageFields.length === 0
                ? 'Drag across any box on the form to map a field.'
                : 'No matching fields.'}
            </p>
          ) : (
            filteredFields.map((field) => {
              const isSelected = field.id === selectedField?.id;
              return (
                <button
                  key={field.id}
                  type="button"
                  onClick={() => onSelectField(field.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-violet-600/20 border-violet-500 text-white'
                      : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{field.label || field.key}</div>
                    <div className="text-[10px] font-mono text-zinc-400 truncate">
                      {formatFieldToken(field.key, field.isLiteral)}
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-amber-300">
                    {field.type === 'boxed'
                      ? `Box×${field.boxCount}`
                      : field.type === 'checkbox'
                        ? '✔'
                        : 'Text'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
};
