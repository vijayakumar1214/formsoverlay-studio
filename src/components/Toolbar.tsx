import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Code2,
  Crop,
  Download,
  Eye,
  FileArchive,
  FileJson,
  FolderOpen,
  Grid,
  Hand,
  ImagePlus,
  LayoutGrid,
  MoreHorizontal,
  Redo2,
  Save,
  Tag,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { DrawTool, InteractionMode, PreviewMode } from '../types';

interface ToolbarProps {
  title: string;
  onTitleChange: (title: string) => void;
  onUploadFiles: (files: FileList) => void;
  onImportProject: (file: File) => void;
  previewMode: PreviewMode;
  onPreviewModeChange: (mode: PreviewMode) => void;
  interactionMode: InteractionMode;
  onInteractionModeChange: (mode: InteractionMode) => void;
  drawTool: DrawTool;
  onDrawToolChange: (tool: DrawTool) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  hasPages: boolean;
  onClearAll: () => void;
  onOpenCodeModal: () => void;
  onDownloadHtml: () => void;
  onDownloadZip: () => void;
  onDownloadSampleJson: () => void;
  onSaveProject: () => void;
  onOpenLegal?: (kind: 'privacy' | 'terms') => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  title,
  onTitleChange,
  onUploadFiles,
  onImportProject,
  previewMode,
  onPreviewModeChange,
  interactionMode,
  onInteractionModeChange,
  drawTool,
  onDrawToolChange,
  zoom,
  onZoomChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  hasPages,
  onClearAll,
  onOpenCodeModal,
  onDownloadHtml,
  onDownloadZip,
  onDownloadSampleJson,
  onSaveProject,
  onOpenLegal,
}) => {
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header className="shrink-0 border-b border-zinc-800/90 bg-zinc-950/95 backdrop-blur-md px-2.5 sm:px-3 py-1.5 flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2 relative z-30">
      {/* Brand + Form Title */}
      <div className="flex items-center gap-2 pr-2 border-r border-zinc-800">
        <div
          title="FormOverlay Studio"
          className="w-7 h-7 rounded-md bg-teal-600 flex items-center justify-center font-bold text-xs text-white shrink-0"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </div>
        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Form Name"
          className="w-20 sm:w-28 xl:w-32 bg-zinc-900 border border-zinc-800 rounded-md px-2 py-1 text-xs font-medium text-zinc-100 focus:outline-none focus:border-teal-500 transition-colors"
        />
      </div>

      {/* Upload & Load */}
      <div className="flex items-center gap-1.5">
        <input
          ref={uploadInputRef}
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
        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span className="hidden 2xl:inline">Upload Form / PDF</span>
          <span className="2xl:hidden">Upload</span>
        </button>

        <input
          ref={projectInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportProject(file);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          onClick={() => projectInputRef.current?.click()}
          title="Load saved .mapping.json project"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden md:inline">Load</span>
        </button>
      </div>

      {/* Crop / Char Boxes / Tick / Scroll Mode */}
      <div className="flex items-center bg-zinc-900 rounded-md p-0.5 border border-zinc-800">
        <button
          type="button"
          onClick={() => {
            onInteractionModeChange('draw');
            onDrawToolChange('text');
          }}
          title="Crop / Text Field (auto-detects small checkboxes)"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            interactionMode === 'draw' && drawTool === 'text'
              ? 'bg-teal-600 text-white'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Crop className="w-3 h-3" />
          <span className="hidden sm:inline">Crop</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onInteractionModeChange('draw');
            onDrawToolChange('boxed');
          }}
          title="Fill Characters Inside Boxes (Character-per-Box Grid)"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            interactionMode === 'draw' && drawTool === 'boxed'
              ? 'bg-sky-600 text-white'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Grid className="w-3 h-3" />
          <span className="hidden sm:inline">Boxes</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onInteractionModeChange('draw');
            onDrawToolChange('checkbox');
          }}
          title="Draw Checkbox Tick"
          className={`inline-flex items-center gap-1 px-1.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            interactionMode === 'draw' && drawTool === 'checkbox'
              ? 'bg-emerald-600 text-white'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <CheckSquare className="w-3 h-3" />
          <span className="hidden 2xl:inline">Tick</span>
        </button>
        <button
          type="button"
          onClick={() => onInteractionModeChange('pan')}
          title="Scroll / Pan Form (Touch Friendly)"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            interactionMode === 'pan'
              ? 'bg-amber-600 text-white'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Hand className="w-3 h-3" />
          <span className="hidden sm:inline">Scroll</span>
        </button>
      </div>

      {/* Tags / Sample Feed Mode */}
      <div className="flex items-center bg-zinc-900 rounded-md p-0.5 border border-zinc-800">
        <button
          type="button"
          onClick={() => onPreviewModeChange('tags')}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
            previewMode === 'tags'
              ? 'bg-zinc-700 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Tag className="w-3 h-3 text-teal-400" />
          <span className="hidden sm:inline">Tags</span>
        </button>
        <button
          type="button"
          onClick={() => onPreviewModeChange('sample')}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
            previewMode === 'sample'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Eye className="w-3 h-3" />
          <span className="hidden sm:inline">Feed</span>
        </button>
      </div>

      {/* Undo / Redo */}
      <div className="hidden sm:flex items-center gap-1 pl-1.5 border-l border-zinc-800">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none text-zinc-200 border border-zinc-800 transition-colors cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none text-zinc-200 border border-zinc-800 transition-colors cursor-pointer"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Zoom */}
      <div className="hidden md:flex items-center gap-1 pl-1.5 border-l border-zinc-800">
        <button
          type="button"
          onClick={() => onZoomChange(Math.max(50, zoom - 15))}
          className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 transition-colors cursor-pointer"
          title="Zoom Out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(100)}
          className="px-1.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs font-mono min-w-11 text-center transition-colors cursor-pointer"
          title="Reset Zoom to 100%"
        >
          {zoom}%
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(Math.min(250, zoom + 15))}
          className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 transition-colors cursor-pointer"
          title="Zoom In"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Desktop Exports (fits cleanly on 1280px+ single row) */}
      <div className="hidden lg:flex ml-auto items-center gap-1.5 pl-1.5 border-l border-zinc-800">
        <button
          type="button"
          disabled={!hasPages}
          onClick={onSaveProject}
          title="Save editable project file (.mapping.json)"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none text-zinc-200 border border-zinc-800 text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden xl:inline">Save</span>
        </button>
        <button
          type="button"
          disabled={!hasPages}
          onClick={onOpenCodeModal}
          title="Inspect HTML / JSON code"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none text-zinc-200 border border-zinc-800 text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <Code2 className="w-3.5 h-3.5 text-sky-400" />
          <span>Code</span>
        </button>
        <button
          type="button"
          disabled={!hasPages}
          onClick={onDownloadSampleJson}
          title="Download sample-data.json"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none text-zinc-200 border border-zinc-800 text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileJson className="w-3.5 h-3.5 text-teal-400" />
          <span>JSON</span>
        </button>
        <button
          type="button"
          disabled={!hasPages}
          onClick={onDownloadHtml}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-35 disabled:pointer-events-none text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>HTML</span>
        </button>
        <button
          type="button"
          disabled={!hasPages}
          onClick={onDownloadZip}
          title="Download HTML + Background Images + sample-data.json + Project JSON"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 disabled:pointer-events-none text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileArchive className="w-3.5 h-3.5" />
          <span>ZIP</span>
        </button>
      </div>

      {/* Mobile / Tablet Compact Actions Menu */}
      <div ref={menuRef} className="lg:hidden ml-auto flex items-center gap-1.5 relative">
        <button
          type="button"
          disabled={!hasPages}
          onClick={onDownloadHtml}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-35 text-white text-xs font-medium cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          HTML
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 cursor-pointer"
          title="More Actions"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        {mobileMenuOpen && (
          <div
            className="absolute right-0 top-10 w-56 rounded-lg bg-zinc-900 border border-zinc-700 shadow-2xl p-2 space-y-1 z-50"
          >
            <div className="flex items-center justify-between gap-1 pb-1.5 mb-1 border-b border-zinc-800">
              <button
                type="button"
                onClick={() => onZoomChange(Math.max(50, zoom - 15))}
                className="px-2.5 py-1 rounded bg-zinc-800 text-xs text-zinc-200 border border-zinc-700"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(100)}
                className="px-2.5 py-1 rounded bg-zinc-800 text-xs font-mono text-zinc-200 border border-zinc-700"
              >
                {zoom}%
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(Math.min(250, zoom + 15))}
                className="px-2.5 py-1 rounded bg-zinc-800 text-xs text-zinc-200 border border-zinc-700"
              >
                +
              </button>
            </div>
            <div className="flex gap-1 pb-1.5 mb-1 border-b border-zinc-800 sm:hidden">
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                className="flex-1 py-1 rounded bg-zinc-800 text-xs text-zinc-200 disabled:opacity-40"
              >
                Undo
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                className="flex-1 py-1 rounded bg-zinc-800 text-xs text-zinc-200 disabled:opacity-40"
              >
                Redo
              </button>
            </div>
            <button
              type="button"
              disabled={!hasPages}
              onClick={() => {
                setMobileMenuOpen(false);
                onDownloadZip();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-zinc-800 text-xs text-teal-300 disabled:opacity-40"
            >
              <FileArchive className="w-3.5 h-3.5" />
              Download ZIP Bundle
            </button>
            <button
              type="button"
              disabled={!hasPages}
              onClick={() => {
                setMobileMenuOpen(false);
                onDownloadSampleJson();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-zinc-800 text-xs text-zinc-200 disabled:opacity-40"
            >
              <FileJson className="w-3.5 h-3.5 text-teal-400" />
              Export sample-data.json
            </button>
            <button
              type="button"
              disabled={!hasPages}
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCodeModal();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-zinc-800 text-xs text-zinc-200 disabled:opacity-40"
            >
              <Code2 className="w-3.5 h-3.5 text-sky-400" />
              View Code
            </button>
            <button
              type="button"
              disabled={!hasPages}
              onClick={() => {
                setMobileMenuOpen(false);
                onSaveProject();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-zinc-800 text-xs text-zinc-200 disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              Save Project (.json)
            </button>
            <button
              type="button"
              disabled={!hasPages}
              onClick={() => {
                setMobileMenuOpen(false);
                onClearAll();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-rose-950/60 text-xs text-rose-400 disabled:opacity-40 border-t border-zinc-800 mt-1 pt-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All Pages
            </button>
            {onOpenLegal && (
              <div className="flex items-center justify-between gap-2 border-t border-zinc-800 pt-2 px-2.5 text-[11px] text-zinc-400">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenLegal('privacy');
                  }}
                  className="hover:text-zinc-200 cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenLegal('terms');
                  }}
                  className="hover:text-zinc-200 cursor-pointer"
                >
                  Terms
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
