import React from 'react';
import { ArrowLeft, LayoutGrid } from 'lucide-react';

export type LegalDocKind = 'privacy' | 'terms';

interface LegalPageProps {
  kind: LegalDocKind;
  onNavigate: (kind: LegalDocKind) => void;
  onBackToEditor: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({
  kind,
  onNavigate,
  onBackToEditor,
}) => {
  return (
    <div className="min-h-dvh w-full bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="shrink-0 border-b border-zinc-800 bg-zinc-950 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-teal-600 flex items-center justify-center text-white">
            <LayoutGrid className="w-4 h-4" />
          </div>
          <span className="text-sm font-semibold text-zinc-100">FormOverlay Studio</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer border transition-colors ${
              kind === 'privacy'
                ? 'bg-zinc-800 border-zinc-600 text-white'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onNavigate('terms')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer border transition-colors ${
              kind === 'terms'
                ? 'bg-zinc-800 border-zinc-600 text-white'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Terms and Conditions
          </button>
          <button
            type="button"
            onClick={onBackToEditor}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Editor
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-8">
        <article className="max-w-3xl mx-auto space-y-6 text-sm text-zinc-300 leading-relaxed">
          {kind === 'privacy' ? (
            <>
              <div className="border-b border-zinc-800 pb-4">
                <h1 className="text-xl font-semibold text-white">Privacy Policy</h1>
                <p className="text-xs text-zinc-500 mt-1">Effective date: December 11, 2026</p>
              </div>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-zinc-100">1. Client-Side Document Processing</h2>
                <p>
                  FormOverlay Studio processes uploaded images, PDF documents, mapped field coordinates,
                  JSON payloads, and exported HTML bundles directly inside your web browser. Uploaded form
                  files and mapped field contents are not transmitted to or stored on an external application server.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-zinc-100">2. Data Retention</h2>
                <p>
                  Uploaded pages and coordinate mappings exist only in active browser memory for your current
                  session unless you explicitly export a HTML, JSON, or ZIP bundle to your own device.
                  Closing the tab or clearing pages removes the session state from memory.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-zinc-100">3. Operational Performance Metrics</h2>
                <p>
                  Hosting infrastructure telemetry (such as Core Web Vitals page load timings) may be collected
                  to monitor site stability and speed. This telemetry does not record uploaded files, field labels,
                  or sample values entered in the editor.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-zinc-100">4. Third-Party Links &amp; Exports</h2>
                <p>
                  Templates exported from FormOverlay Studio contain only your own layout markup, coordinate
                  styles, and uploaded background images. Once downloaded, exported artifacts are governed by
                  your own hosting and application policies.
                </p>
              </section>
            </>
          ) : (
            <>
              <div className="border-b border-zinc-800 pb-4">
                <h1 className="text-xl font-semibold text-white">Terms and Conditions</h1>
                <p className="text-xs text-zinc-500 mt-1">Effective date: December 11, 2026</p>
              </div>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-zinc-100">1. Acceptance of Terms</h2>
                <p>
                  By using FormOverlay Studio, you agree to these Terms and Conditions. If you do not agree
                  with any part of these terms, discontinue use of the application.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-zinc-100">2. Permitted Use &amp; Ownership</h2>
                <p>
                  You retain full ownership of all form templates, background images, coordinate schemas, and
                  generated HTML/JSON outputs created in the tool. You are responsible for ensuring you have
                  the right to process and reproduce any uploaded form documents.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-zinc-100">3. Output Verification</h2>
                <p>
                  FormOverlay Studio calculates coordinate percentages and character grid spacing to match your
                  selections. You are solely responsible for inspecting and print-testing exported HTML and
                  JSON outputs before using them in production, compliance, or customer-facing workflows.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-zinc-100">4. Disclaimer of Warranties</h2>
                <p>
                  The software is provided on an &quot;as is&quot; and &quot;as available&quot; basis without
                  warranties of any kind, express or implied. In no event shall the authors be liable for any
                  damages arising from the use or inability to use the application or its exported outputs.
                </p>
              </section>
            </>
          )}
        </article>
      </main>
    </div>
  );
};
