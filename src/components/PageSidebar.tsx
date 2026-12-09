import React, { useRef } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { FormPage, MappedField, PageFitMode } from '../types';

interface PageSidebarProps {
  pages: FormPage[];
  fields: MappedField[];
  activePageId: string | null;
  onSelectPage: (pageId: string) => void;
  onMovePage: (pageId: string, direction: -1 | 1) => void;
  onToggleFitMode: (pageId: string, fitMode: PageFitMode) => void;
  onDeletePage: (pageId: string) => void;
  onClearAll: () => void;
  onUploadFiles: (files: FileList) => void;
}

export const PageSidebar: React.FC<PageSidebarProps> = ({
  pages,
  fields,
  activePageId,
  onSelectPage,
  onMovePage,
  onToggleFitMode,
  onDeletePage,
  onClearAll,
  onUploadFiles,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <aside className="w-full lg:w-56 shrink-0 lg:border-r border-zinc-800/90 bg-zinc-950/90 flex flex-col h-full">
      <div className="px-3 py-2.5 border-b border-zinc-800/90 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Pages ({pages.length})
        </span>
        <input
          ref={inputRef}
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
        <div className="flex items-center gap-1">
          {pages.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              title="Clear all uploaded pages & fields"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-900 hover:bg-rose-600/90 active:scale-95 text-zinc-400 hover:text-white text-xs border border-zinc-800 transition-all cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 active:scale-95 text-zinc-200 text-xs border border-zinc-800 transition-all cursor-pointer"
          >
            <Plus className="w-3 h-3 text-violet-400" />
            Add
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 lg:p-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 lg:gap-2 content-start">
        {pages.length === 0 ? (
          <p className="col-span-full text-xs text-zinc-500 text-center py-8 px-2">
            Upload images or a PDF to see form pages here.
          </p>
        ) : (
          pages.map((page, index) => {
            const isActive = page.id === activePageId;
            const fieldCount = fields.filter((f) => f.pageId === page.id).length;

            return (
              <div
                key={page.id}
                onClick={() => onSelectPage(page.id)}
                className={`group rounded-lg border p-2 cursor-pointer transition-all duration-150 hover:-translate-y-0.5 ${
                  isActive
                    ? 'border-violet-500 bg-violet-500/10 shadow-md shadow-violet-500/10'
                    : 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700'
                }`}
              >
                <div className="relative aspect-[210/297] w-full bg-white rounded overflow-hidden border border-zinc-700/60 mb-1.5">
                  <img
                    src={page.dataUrl}
                    alt={page.name}
                    className={`w-full h-full ${
                      page.fitMode === 'contain' ? 'object-contain' : 'object-fill'
                    }`}
                  />
                  <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-zinc-950/85 text-[10px] font-semibold text-white">
                    P{index + 1}
                  </span>
                  <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-teal-600/90 text-[10px] font-semibold text-white">
                    {fieldCount}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-zinc-200 truncate" title={page.fileName}>
                    {page.fileName}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMovePage(page.id, -1);
                      }}
                      disabled={index === 0}
                      className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMovePage(page.id, 1);
                      }}
                      disabled={index === pages.length - 1}
                      className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePage(page.id);
                      }}
                      className="p-0.5 text-zinc-400 hover:text-rose-400 cursor-pointer"
                      title="Delete Page"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[10px] text-zinc-500">
                    {page.width}×{page.height}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFitMode(page.id, page.fitMode === 'stretch' ? 'contain' : 'stretch');
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 cursor-pointer"
                    title="Switch between Full A4 Stretch and Contain (for narrow slips)"
                  >
                    {page.fitMode === 'contain' ? 'Slip (Contain)' : 'A4 (Full)'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
