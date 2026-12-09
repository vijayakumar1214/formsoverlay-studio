import React, { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { MappingProject } from '../types';
import { generateHtmlTemplate, generateSampleJson } from '../utils/exporter';

interface CodeModalProps {
  project: MappingProject;
  onClose: () => void;
}

export const CodeModal: React.FC<CodeModalProps> = ({ project, onClose }) => {
  const [tab, setTab] = useState<'html' | 'json'>('html');
  const [embedImages, setEmbedImages] = useState(false);
  const [withSampleData, setWithSampleData] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const code =
    tab === 'html'
      ? generateHtmlTemplate(project, { embedImages, withSampleData })
      : JSON.stringify(generateSampleJson(project), null, 2);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in bg-zinc-900 border border-zinc-700/80 rounded-xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col"
      >
        <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-zinc-800 p-0.5 rounded-md border border-zinc-700">
            <button
              type="button"
              onClick={() => setTab('html')}
              className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                tab === 'html' ? 'bg-violet-600 text-white' : 'text-zinc-300 hover:text-white'
              }`}
            >
              HTML Template
            </button>
            <button
              type="button"
              onClick={() => setTab('json')}
              className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                tab === 'json' ? 'bg-teal-600 text-white' : 'text-zinc-300 hover:text-white'
              }`}
            >
              sample-data.json
            </button>
          </div>

          {tab === 'html' && (
            <div className="flex items-center gap-4 text-xs text-zinc-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={embedImages}
                  onChange={(e) => setEmbedImages(e.target.checked)}
                  className="accent-violet-500"
                />
                Embed Base64 images
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={withSampleData}
                  onChange={(e) => setWithSampleData(e.target.checked)}
                  className="accent-teal-500"
                />
                Fill sample values
              </label>
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 active:scale-95 text-white text-xs font-medium transition-all cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <pre className="flex-1 overflow-auto p-4 text-xs font-mono text-zinc-200 bg-zinc-950/90 m-0">
          {code}
        </pre>
      </div>
    </div>
  );
};
