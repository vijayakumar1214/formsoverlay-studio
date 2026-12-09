import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileImage, Layers, SlidersHorizontal } from 'lucide-react';
import { CodeModal } from './components/CodeModal';
import { FieldInspector } from './components/FieldInspector';
import { FormCanvas } from './components/FormCanvas';
import { PageSidebar } from './components/PageSidebar';
import { Toolbar } from './components/Toolbar';
import type {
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
import { suggestSampleValue, toSnakeCase } from './utils/naming';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

const INITIAL_PROJECT: MappingProject = {
  title: 'UntitledForm',
  pages: [],
  fields: [],
};

export function App() {
  const [project, setProject] = useState<MappingProject>(INITIAL_PROJECT);
  const [past, setPast] = useState<MappingProject[]>([]);
  const [future, setFuture] = useState<MappingProject[]>([]);

  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('tags');
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('draw');
  const [mobileTab, setMobileTab] = useState<MobileTab>('canvas');
  const [zoom, setZoom] = useState<number>(100);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Ready — upload form images or a PDF to begin mapping.'
  );
  const [showCodeModal, setShowCodeModal] = useState(false);

  const commitProject = useCallback(
    (updater: (prev: MappingProject) => MappingProject, recordHistory = true) => {
      setProject((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setPast((p) => [...p.slice(-39), prev]);
          setFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setProject((current) => {
        setFuture((f) => [current, ...f]);
        return previous;
      });
      return p.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setProject((current) => {
        setPast((p) => [...p, current]);
        return next;
      });
      return f.slice(1);
    });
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
    () => project.fields.find((f) => f.id === selectedFieldId) ?? null,
    [project.fields, selectedFieldId]
  );

  const handleUploadFiles = useCallback(
    async (files: FileList) => {
      setIsLoading(true);
      setStatusMessage('Processing uploaded files...');
      try {
        const addedPages = await loadUploadedFiles(files, project.pages.length);
        if (addedPages.length === 0) {
          setStatusMessage('No valid image or PDF files detected.');
          return;
        }
        commitProject((prev) => ({
          ...prev,
          pages: [...prev.pages, ...addedPages],
        }));
        if (!activePageId) {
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
    [activePageId, commitProject, project.pages.length]
  );

  const handleImportProject = useCallback(async (file: File) => {
    setIsLoading(true);
    try {
      const loaded = await parseSavedProjectFile(file);
      setProject(loaded);
      setPast([]);
      setFuture([]);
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

  const handleCreateField = useCallback(
    (rect: { x: number; y: number; width: number; height: number }): MappedField => {
      const targetPageId = activePage?.id ?? '';
      const isLikelyCheckbox = rect.width < 3.4 && rect.height < 2.6;
      const index = project.fields.length + 1;
      const defaultLabel = isLikelyCheckbox ? `Option ${index}` : `Field ${index}`;
      const defaultKey = toSnakeCase(defaultLabel);
      const fieldType = isLikelyCheckbox ? 'checkbox' : 'text';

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
        boxCount: Math.max(1, Math.round(rect.width / 1.9)),
        sampleValue: suggestSampleValue(defaultLabel, defaultKey, fieldType),
      };

      commitProject((prev) => ({
        ...prev,
        fields: [...prev.fields, created],
      }));
      setSelectedFieldId(created.id);
      return created;
    },
    [activePage, commitProject, project.fields.length]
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

  const handleDeleteField = useCallback(
    (fieldId: string) => {
      commitProject((prev) => ({
        ...prev,
        fields: prev.fields.filter((f) => f.id !== fieldId),
      }));
      if (selectedFieldId === fieldId) {
        setSelectedFieldId(null);
      }
    },
    [commitProject, selectedFieldId]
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
    },
    [commitProject]
  );

  const handleToggleFitMode = useCallback(
    (pageId: string, fitMode: PageFitMode) => {
      commitProject((prev) => ({
        ...prev,
        pages: prev.pages.map((p) => (p.id === pageId ? { ...p, fitMode } : p)),
      }));
    },
    [commitProject]
  );

  const handleDeletePage = useCallback(
    (pageId: string) => {
      commitProject((prev) => {
        const remainingPages = prev.pages.filter((p) => p.id !== pageId);
        const remainingFields = prev.fields.filter((f) => f.pageId !== pageId);
        if (activePageId === pageId) {
          setActivePageId(remainingPages[0]?.id ?? null);
        }
        return { ...prev, pages: remainingPages, fields: remainingFields };
      });
      setSelectedFieldId(null);
    },
    [activePageId, commitProject]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
  }, [handleDeleteField, handleRedo, handleUndo, handleUpdateField, selectedField]);

  const baseName = toSnakeCase(project.title) || 'mapped_form';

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
        zoom={zoom}
        onZoomChange={setZoom}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        hasPages={project.pages.length > 0}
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
            zoom={zoom}
            onUploadFiles={handleUploadFiles}
            onSelectField={setSelectedFieldId}
            onCreateField={handleCreateField}
            onUpdateField={handleUpdateField}
            onDeleteField={handleDeleteField}
          />
        </div>

        <div className={`${mobileTab === 'inspector' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto min-h-0`}>
          <FieldInspector
            pageFields={pageFields}
            selectedField={selectedField}
            onSelectField={(id) => {
              setSelectedFieldId(id);
            }}
            onUpdateField={handleUpdateField}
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
            mobileTab === 'pages' ? 'text-violet-400 bg-zinc-900' : 'text-zinc-400'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Pages ({project.pages.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('canvas')}
          className={`py-2.5 flex items-center justify-center gap-1 font-medium cursor-pointer border-x border-zinc-800 transition-colors ${
            mobileTab === 'canvas' ? 'text-violet-400 bg-zinc-900' : 'text-zinc-400'
          }`}
        >
          <FileImage className="w-3.5 h-3.5" />
          Canvas
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('inspector')}
          className={`py-2.5 flex items-center justify-center gap-1 font-medium cursor-pointer border-r border-zinc-800 transition-colors ${
            mobileTab === 'inspector' ? 'text-violet-400 bg-zinc-900' : 'text-zinc-400'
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
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 font-mono text-[10px] text-teal-400">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
            FormOverlay Studio v{__APP_VERSION__}
          </span>
          <span>{isLoading ? 'Working...' : statusMessage}</span>
        </div>
        <span className="font-mono text-zinc-500">
          Drag to crop • Drag box to move • Arrow keys to nudge • Del to remove
        </span>
      </footer>

      {showCodeModal && (
        <CodeModal project={project} onClose={() => setShowCodeModal(false)} />
      )}
    </div>
  );
}

export default App;
