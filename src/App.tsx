import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { FileImage, Layers, SlidersHorizontal } from 'lucide-react';
import { CodeModal } from './components/CodeModal';
import { FieldInspector } from './components/FieldInspector';
import { FormCanvas } from './components/FormCanvas';
import { LegalPage, type LegalDocKind } from './components/LegalPage';
import { PageSidebar } from './components/PageSidebar';
import { Toolbar } from './components/Toolbar';
import type {
  DrawTool,
  InteractionMode,
  MappedField,
  MappingProject,
  MobileTab,
  PageFitMode,
  PreviewMode,
  SavedProjectPayload,
} from './types';
import {
  downloadTextFile,
  downloadZipBundle,
  generateHtmlTemplate,
  generateSampleJson,
} from './utils/exporter';
import { loadUploadedFiles, parseSavedProjectFile } from './utils/fileLoader';
import { detectBoxCountFromPage, estimateBoxCount } from './utils/boxDetector';
import { suggestSampleValue, toSnakeCase } from './utils/naming';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

const INITIAL_PROJECT: MappingProject = {
  title: 'UntitledForm',
  pages: [],
  fields: [],
};

interface HistoryState {
  past: MappingProject[];
  present: MappingProject;
  future: MappingProject[];
}

type HistoryAction =
  | { type: 'COMMIT'; updater: (prev: MappingProject) => MappingProject; recordHistory: boolean }
  | { type: 'SNAPSHOT' }
  | { type: 'RESET'; project: MappingProject }
  | { type: 'UNDO' }
  | { type: 'REDO' };

function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  switch (action.type) {
    case 'COMMIT': {
      const next = action.updater(state.present);
      if (next === state.present) return state;
      if (!action.recordHistory) {
        return { ...state, present: next };
      }
      return {
        past: [...state.past.slice(-39), state.present],
        present: next,
        future: [],
      };
    }
    case 'SNAPSHOT':
      return {
        past: [...state.past.slice(-39), state.present],
        present: state.present,
        future: [],
      };
    case 'RESET':
      return { past: [], present: action.project, future: [] };
    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
      };
    }
    case 'REDO': {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        past: [...state.past, state.present],
        present: next,
        future: state.future.slice(1),
      };
    }
  }
}

export function App() {
  const [history, dispatch] = useReducer(historyReducer, {
    past: [],
    present: INITIAL_PROJECT,
    future: [],
  });
  const project = history.present;

  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('tags');
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('draw');
  const [drawTool, setDrawTool] = useState<DrawTool>('text');
  const [mobileTab, setMobileTab] = useState<MobileTab>('canvas');
  const [zoom, setZoom] = useState<number>(100);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Ready. Upload form images or a PDF to begin mapping.'
  );
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [activeView, setActiveView] = useState<'editor' | LegalDocKind>(() => {
    const p = window.location.pathname.toLowerCase();
    if (p === '/privacy') return 'privacy';
    if (p === '/terms') return 'terms';
    return 'editor';
  });

  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname.toLowerCase();
      if (p === '/privacy') setActiveView('privacy');
      else if (p === '/terms') setActiveView('terms');
      else setActiveView('editor');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateView = useCallback((next: 'editor' | LegalDocKind) => {
    const targetPath = next === 'editor' ? '/' : `/${next}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setActiveView(next);
  }, []);

  const activePage = useMemo(
    () => project.pages.find((p) => p.id === activePageId) ?? project.pages[0] ?? null,
    [project.pages, activePageId]
  );

  const pageFields = useMemo(
    () => (activePage ? project.fields.filter((f) => f.pageId === activePage.id) : []),
    [project.fields, activePage]
  );

  const selectedField = useMemo(
    () =>
      activePage
        ? project.fields.find((f) => f.id === selectedFieldId && f.pageId === activePage.id) ?? null
        : null,
    [activePage, project.fields, selectedFieldId]
  );

  const commitProject = useCallback(
    (updater: (prev: MappingProject) => MappingProject, recordHistory = true) => {
      dispatch({ type: 'COMMIT', updater, recordHistory });
    },
    []
  );

  const handleSnapshotBeforeDrag = useCallback(() => {
    dispatch({ type: 'SNAPSHOT' });
  }, []);

  const handleUndo = useCallback(() => {
    if (history.past.length === 0) return;
    const prevPages = history.past[history.past.length - 1].pages.length;
    dispatch({ type: 'UNDO' });
    setStatusMessage(
      prevPages === 0
        ? 'Undid last action. Ready to upload form images or a PDF.'
        : `Undid last action (${prevPages} page(s)).`
    );
  }, [history.past]);

  const handleRedo = useCallback(() => {
    if (history.future.length === 0) return;
    const nextPages = history.future[0].pages.length;
    dispatch({ type: 'REDO' });
    setStatusMessage(
      nextPages === 0
        ? 'Redid action. No pages loaded.'
        : `Redid action (${nextPages} page(s)).`
    );
  }, [history.future]);

  const handleUploadFiles = useCallback(
    async (files: FileList) => {
      setIsLoading(true);
      setStatusMessage('Processing uploaded files...');
      try {
        const existingNames = project.pages.map((p) => p.fileName);
        const addedPages = await loadUploadedFiles(files, existingNames);
        if (addedPages.length === 0) {
          setStatusMessage('No valid image or PDF files detected.');
          return;
        }
        commitProject((prev) => ({
          ...prev,
          pages: [...prev.pages, ...addedPages],
        }));
        if (!activePageId || project.pages.length === 0) {
          setActivePageId(addedPages[0].id);
        }
        setMobileTab('canvas');
        setStatusMessage(`Added ${addedPages.length} page(s). Drag on the form to map fields.`);
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : 'Failed to load files.');
      } finally {
        setIsLoading(false);
      }
    },
    [activePageId, commitProject, project.pages]
  );

  const handleImportProject = useCallback(async (file: File) => {
    setIsLoading(true);
    try {
      const loaded = await parseSavedProjectFile(file);
      dispatch({ type: 'RESET', project: loaded });
      setActivePageId(loaded.pages[0]?.id ?? null);
      setSelectedFieldId(loaded.fields[0]?.id ?? null);
      setMobileTab('canvas');
      setStatusMessage(
        `Loaded "${loaded.title}" (${loaded.pages.length} pages, ${loaded.fields.length} fields).`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to parse project JSON.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleClearAll = useCallback(() => {
    if (project.pages.length === 0 && project.fields.length === 0) return;
    commitProject((prev) => ({
      ...prev,
      pages: [],
      fields: [],
    }));
    setActivePageId(null);
    setSelectedFieldId(null);
    setMobileTab('canvas');
    setStatusMessage('Cleared all pages and fields. Upload form images or a PDF to begin.');
  }, [commitProject, project.fields.length, project.pages.length]);

  const handleCreateField = useCallback(
    (rect: { x: number; y: number; width: number; height: number }): MappedField => {
      const targetPageId = activePage?.id ?? '';
      const isLikelyCheckbox = drawTool === 'checkbox' || (drawTool === 'text' && rect.width < 3.4 && rect.height < 2.6);
      const existingKeys = new Set(project.fields.map((f) => f.key));
      let index = project.fields.length + 1;
      const prefix = isLikelyCheckbox ? 'Option' : 'Field';
      while (existingKeys.has(toSnakeCase(`${prefix} ${index}`))) {
        index += 1;
      }
      const defaultLabel = `${prefix} ${index}`;
      const defaultKey = toSnakeCase(defaultLabel);
      const fieldType = drawTool === 'boxed' ? 'boxed' : isLikelyCheckbox ? 'checkbox' : 'text';

      const created: MappedField = {
        id: uid('fld'),
        pageId: targetPageId,
        label: defaultLabel,
        key: defaultKey,
        isLiteral: false,
        type: fieldType,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        fontSize: 1.35,
        bold: false,
        boxCount: estimateBoxCount(rect.width),
        sampleValue: suggestSampleValue(defaultLabel, defaultKey, fieldType),
      };

      commitProject((prev) => ({
        ...prev,
        fields: [...prev.fields, created],
      }));
      setSelectedFieldId(created.id);
      setStatusMessage(`Mapped "${defaultLabel}" (${formatShortType(fieldType)}).`);
      if (fieldType === 'boxed' && activePage) {
        void detectBoxCountFromPage(activePage, rect).then((detected) => {
          commitProject(
            (prev) => ({
              ...prev,
              fields: prev.fields.map((f) => (f.id === created.id ? { ...f, boxCount: detected } : f)),
            }),
            false
          );
        });
      }
      return created;
    },
    [activePage, commitProject, drawTool, project.fields]
  );

  const handleUpdateField = useCallback(
    (fieldId: string, patch: Partial<MappedField>, recordHistory = true) => {
      commitProject(
        (prev) => ({
          ...prev,
          fields: prev.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)),
        }),
        recordHistory
      );
    },
    [commitProject]
  );

  const handleAutoDetectBoxes = useCallback(
    (fieldId: string) => {
      const target = project.fields.find((f) => f.id === fieldId);
      const page = project.pages.find((p) => p.id === target?.pageId) ?? activePage;
      if (!target || !page) return;
      void detectBoxCountFromPage(page, target).then((detected) => {
        commitProject(
          (prev) => ({
            ...prev,
            fields: prev.fields.map((f) => (f.id === fieldId ? { ...f, boxCount: detected } : f)),
          }),
          false
        );
        setStatusMessage(`Detected ${detected} box(es) for "${target.label || target.key}".`);
      });
    },
    [activePage, commitProject, project.fields, project.pages]
  );

  const handleDeleteField = useCallback(
    (fieldId: string) => {
      const target = project.fields.find((f) => f.id === fieldId);
      commitProject((prev) => ({
        ...prev,
        fields: prev.fields.filter((f) => f.id !== fieldId),
      }));
      if (selectedFieldId === fieldId) {
        setSelectedFieldId(null);
      }
      if (target) {
        setStatusMessage(`Removed "${target.label || target.key}".`);
      }
    },
    [commitProject, project.fields, selectedFieldId]
  );

  const handleDuplicateField = useCallback(
    (fieldId: string) => {
      const source = project.fields.find((f) => f.id === fieldId);
      if (!source) return;
      const copy: MappedField = {
        ...source,
        id: uid('fld'),
        y: Math.min(98, source.y + 1.6),
        label: `${source.label} Copy`,
        key: `${source.key}_copy`,
      };
      commitProject((prev) => ({
        ...prev,
        fields: [...prev.fields, copy],
      }));
      setSelectedFieldId(copy.id);
      setStatusMessage(`Duplicated "${source.label || source.key}".`);
    },
    [commitProject, project.fields]
  );

  const handleMovePage = useCallback(
    (pageId: string, direction: -1 | 1) => {
      commitProject((prev) => {
        const idx = prev.pages.findIndex((p) => p.id === pageId);
        if (idx < 0) return prev;
        const targetIdx = idx + direction;
        if (targetIdx < 0 || targetIdx >= prev.pages.length) return prev;
        const nextPages = [...prev.pages];
        [nextPages[idx], nextPages[targetIdx]] = [nextPages[targetIdx], nextPages[idx]];
        return { ...prev, pages: nextPages };
      });
      setStatusMessage('Reordered pages.');
    },
    [commitProject]
  );

  const handleToggleFitMode = useCallback(
    (pageId: string, fitMode: PageFitMode) => {
      commitProject((prev) => ({
        ...prev,
        pages: prev.pages.map((p) => (p.id === pageId ? { ...p, fitMode } : p)),
      }));
      setStatusMessage(`Page fit mode set to ${fitMode === 'contain' ? 'Slip (Contain)' : 'A4 (Full)'}.`);
    },
    [commitProject]
  );

  const handleDeletePage = useCallback(
    (pageId: string) => {
      const deletedIdx = project.pages.findIndex((p) => p.id === pageId);
      const deletedPage = deletedIdx >= 0 ? project.pages[deletedIdx] : null;
      const remainingCount = project.pages.filter((p) => p.id !== pageId).length;
      commitProject((prev) => ({
        ...prev,
        pages: prev.pages.filter((p) => p.id !== pageId),
        fields: prev.fields.filter((f) => f.pageId !== pageId),
      }));
      setSelectedFieldId(null);
      const deletedLabel = deletedPage ? `Page ${deletedIdx + 1} (${deletedPage.fileName})` : 'page';
      setStatusMessage(
        remainingCount === 0
          ? `Removed ${deletedLabel}. Upload form images or a PDF to begin.`
          : `Removed ${deletedLabel} (${remainingCount} page(s) remaining).`
      );
    },
    [commitProject, project.pages]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showCodeModal) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isTyping || !selectedField) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteField(selectedField.id);
        return;
      }

      const step = e.shiftKey ? 0.25 : 0.05;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleUpdateField(selectedField.id, { x: Math.max(0, selectedField.x - step) });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleUpdateField(selectedField.id, {
          x: Math.min(100 - selectedField.width, selectedField.x + step),
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleUpdateField(selectedField.id, { y: Math.max(0, selectedField.y - step) });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleUpdateField(selectedField.id, {
          y: Math.min(100 - selectedField.height, selectedField.y + step),
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteField, handleRedo, handleUndo, handleUpdateField, selectedField, showCodeModal]);

  const baseName = toSnakeCase(project.title) || 'mapped_form';
  const displayedStatus = isLoading
    ? 'Working...'
    : project.pages.length === 0 && statusMessage.startsWith('Added ')
      ? 'Ready. Upload form images or a PDF to begin mapping.'
      : statusMessage;

  if (activeView !== 'editor') {
    return (
      <LegalPage
        kind={activeView}
        onNavigate={(kind) => navigateView(kind)}
        onBackToEditor={() => navigateView('editor')}
      />
    );
  }

  return (
    <div className="h-dvh w-full flex flex-col bg-zinc-950 text-zinc-100 overflow-hidden">
      <Toolbar
        title={project.title}
        onTitleChange={(title) => commitProject((prev) => ({ ...prev, title }), false)}
        onUploadFiles={handleUploadFiles}
        onImportProject={handleImportProject}
        previewMode={previewMode}
        onPreviewModeChange={setPreviewMode}
        interactionMode={interactionMode}
        onInteractionModeChange={setInteractionMode}
        drawTool={drawTool}
        onDrawToolChange={setDrawTool}
        zoom={zoom}
        onZoomChange={setZoom}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        hasPages={project.pages.length > 0}
        onClearAll={handleClearAll}
        onOpenCodeModal={() => setShowCodeModal(true)}
        onDownloadHtml={() => {
          const html = generateHtmlTemplate(project, { embedImages: false });
          downloadTextFile(`${baseName}.html`, html, 'text/html;charset=utf-8');
          setStatusMessage(`Exported ${baseName}.html`);
        }}
        onDownloadZip={async () => {
          await downloadZipBundle(project);
          setStatusMessage(`Exported ${baseName}_bundle.zip (HTML + Images + JSON)`);
        }}
        onDownloadSampleJson={() => {
          const json = JSON.stringify(generateSampleJson(project), null, 2);
          downloadTextFile('sample-data.json', json, 'application/json;charset=utf-8');
          setStatusMessage('Exported sample-data.json');
        }}
        onSaveProject={() => {
          const payload: SavedProjectPayload = {
            version: 1,
            title: project.title,
            pages: project.pages,
            fields: project.fields,
          };
          downloadTextFile(
            `${baseName}.mapping.json`,
            JSON.stringify(payload, null, 2),
            'application/json;charset=utf-8'
          );
          setStatusMessage(`Saved ${baseName}.mapping.json`);
        }}
        onOpenLegal={(kind) => navigateView(kind)}
      />

      <div className="flex-1 flex min-h-0">
        <div className={`${mobileTab === 'pages' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto min-h-0`}>
          <PageSidebar
            pages={project.pages}
            fields={project.fields}
            activePageId={activePage?.id ?? null}
            onSelectPage={(id) => {
              setActivePageId(id);
              setSelectedFieldId(null);
              setMobileTab('canvas');
            }}
            onMovePage={handleMovePage}
            onToggleFitMode={handleToggleFitMode}
            onDeletePage={handleDeletePage}
            onClearAll={handleClearAll}
            onUploadFiles={handleUploadFiles}
          />
        </div>

        <div className={`${mobileTab === 'canvas' ? 'flex flex-1' : 'hidden'} lg:flex lg:flex-1 min-w-0 min-h-0`}>
          <FormCanvas
            page={activePage}
            fields={pageFields}
            selectedFieldId={selectedFieldId}
            previewMode={previewMode}
            interactionMode={interactionMode}
            drawTool={drawTool}
            zoom={zoom}
            onUploadFiles={handleUploadFiles}
            onSelectField={setSelectedFieldId}
            onCreateField={handleCreateField}
            onSnapshotBeforeDrag={handleSnapshotBeforeDrag}
            onUpdateField={handleUpdateField}
            onAutoDetectBoxes={handleAutoDetectBoxes}
            onDeleteField={handleDeleteField}
            onZoomChange={setZoom}
          />
        </div>

        <div className={`${mobileTab === 'inspector' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto min-h-0`}>
          <FieldInspector
            pageFields={pageFields}
            selectedField={selectedField}
            onSelectField={setSelectedFieldId}
            onUpdateField={handleUpdateField}
            onAutoDetectBoxes={handleAutoDetectBoxes}
            onDuplicateField={handleDuplicateField}
            onDeleteField={handleDeleteField}
          />
        </div>
      </div>

      {/* Mobile / Tablet Bottom Tab Bar + Release Badge */}
      <nav className="lg:hidden shrink-0 border-t border-zinc-800 bg-zinc-950 grid grid-cols-4 text-xs">
        <button
          type="button"
          onClick={() => setMobileTab('pages')}
          className={`py-2.5 flex items-center justify-center gap-1 font-medium cursor-pointer transition-colors ${
            mobileTab === 'pages' ? 'text-teal-400 bg-zinc-900' : 'text-zinc-400'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Pages ({project.pages.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('canvas')}
          className={`py-2.5 flex items-center justify-center gap-1 font-medium cursor-pointer border-x border-zinc-800 transition-colors ${
            mobileTab === 'canvas' ? 'text-teal-400 bg-zinc-900' : 'text-zinc-400'
          }`}
        >
          <FileImage className="w-3.5 h-3.5" />
          Canvas
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('inspector')}
          className={`py-2.5 flex items-center justify-center gap-1 font-medium cursor-pointer border-r border-zinc-800 transition-colors ${
            mobileTab === 'inspector' ? 'text-teal-400 bg-zinc-900' : 'text-zinc-400'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Fields ({pageFields.length})
        </button>
        <div className="py-2.5 flex items-center justify-center font-mono text-[11px] text-teal-400 bg-zinc-950">
          v{__APP_VERSION__}
        </div>
      </nav>

      {/* Desktop Status Footer with Release Version Tracker */}
      <footer className="hidden lg:flex h-7 shrink-0 border-t border-zinc-800/90 bg-zinc-950 px-3 items-center justify-between text-[11px] text-zinc-400">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 font-mono text-[10px] text-teal-400">
            FormOverlay Studio v{__APP_VERSION__}
          </span>
          <span>{displayedStatus}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-zinc-500">
            Drag to crop | Drag box to move | Arrow keys to nudge | Del to remove
          </span>
          <span className="border-l border-zinc-800 pl-3 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateView('privacy')}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => navigateView('terms')}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Terms
            </button>
          </span>
        </div>
      </footer>

      {showCodeModal && (
        <CodeModal project={project} onClose={() => setShowCodeModal(false)} />
      )}
    </div>
  );
}

function formatShortType(t: MappedField['type']): string {
  if (t === 'checkbox') return 'Tick ✔';
  if (t === 'boxed') return 'Boxed Grid';
  return 'Text';
}

export default App;
