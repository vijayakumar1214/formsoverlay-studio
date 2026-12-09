# FormOverlay Studio (`v1.0.0`)

A visual, responsive, browser-based **Form Field Mapping Studio** built with React, TypeScript, Vite, Tailwind CSS v4, PDF.js, and JSZip. Upload any blank form (JPG, PNG, or multi-page PDF), crop/draw field boxes directly on the page, configure field behavior (`Text`, `Boxed` character grids, or `Tick ✔` checkboxes), preview with live sample data, and export production-ready HTML overlay templates + `sample-data.json`.

> Complete GitHub `prod` branch, free hosting, architecture, and LinkedIn launch instructions are available in [DEPLOYMENT_AND_LAUNCH.md](./DEPLOYMENT_AND_LAUNCH.md).

---

## Problem Statement

Generating filled PDFs or printable HTML forms from pre-printed layouts (banking applications, KYC forms, tax declarations, insurance sheets, invoices, and government forms) typically suffers from:

1. **Manual Pixel Guessing**: Measuring `top` / `left` coordinates in CSS by trial-and-error across dozens of fields per page.
2. **Screen vs. A4 Print Drift**: Fixed `px` or `mm` layouts render narrowly on widescreen monitors and break across zoom levels.
3. **Character-Box Grid Alignment**: Forms with individual square boxes (PAN, PIN codes, mobile numbers, account titles) require exact monospace `letter-spacing` math per grid width.
4. **Mixed Page Sizes & Checkboxes**: Multi-page forms combine standard A4 sheets with narrow tear-off slips and numerous checkboxes.
5. **Template-to-JSON Sync**: Keeping `${placeholder}` names in HTML aligned with backend test JSON payloads manually is error-prone.

---

## Solution

**FormOverlay Studio** replaces manual coordinate coding with a zero-backend visual workflow:

- **Upload Images or Multi-Page PDFs**: Drop JPG/PNG files or any `.pdf` — PDF.js renders every page client-side at high DPI and auto-detects narrow slip pages (`contain` vs. `stretch`).
- **Touch & Desktop Crop-to-Map Canvas**: Draw field regions with mouse, stylus, or finger (`Crop` vs. `Scroll` mode on touch screens), move/resize via 8 handles, and nudge with arrow keys.
- **Auto `${snake_case}` Keys & Fixed Literals**: Type `"Entity PAN"` and automatically get `${entity_pan}`, or mark a field as a fixed literal value.
- **Automated Character-Box Grid Math**: Select **Boxed** mode, enter the cell count, and the tool calculates exact `"Courier New"` `letter-spacing` and left offset so every character sits centered inside its box.
- **Responsive Full-Width Screen + Exact A4 Print**: Exported HTML uses percentage coordinates and `cqw` typography with `@page { size: 210mm 297mm; margin: 0; }` so forms fill the viewport on screen and print cleanly to A4.
- **One-Click Exports**: Preview **Tags** vs. **Sample Feed** live, export standalone HTML, download `sample-data.json`, save/reload `.mapping.json` projects, or export a `.zip` bundle.

---

## Project Structure

```text
formsoverlay-studio/
├── index.html                      # App shell & viewport meta
├── package.json                    # Dependencies & release version (source for footer badge)
├── vite.config.ts                  # Vite + Tailwind v4 + __APP_VERSION__ injection
├── tsconfig.app.json               # Strict TypeScript config
├── README.md                       # Project overview & quick start
├── DEPLOYMENT_AND_LAUNCH.md        # GitHub prod workflow, free hosting, LinkedIn & tech deep-dive
└── src/
    ├── main.tsx                    # React 19 entry point
    ├── index.css                   # Tailwind v4 + studio dot-grid & keyframe animations
    ├── vite-env.d.ts               # Global __APP_VERSION__ type declaration
    ├── types.ts                    # Core data models (FormPage, MappedField, MappingProject)
    ├── App.tsx                     # App state, Undo/Redo stack, shortcuts, responsive layout & footer version
    ├── utils/
    │   ├── naming.ts               # snake_case converter, token formatter, sample value suggester
    │   ├── fileLoader.ts           # Image & PDF.js multi-page renderer + .mapping.json loader
    │   └── exporter.ts             # Shared CSS math, HTML generator, sample JSON & JSZip bundler
    └── components/
        ├── Toolbar.tsx             # Responsive header: upload, crop/scroll, tags/feed, zoom & exports
        ├── PageSidebar.tsx         # Page thumbnails, reorder, delete & A4/Slip fit toggle
        ├── FormCanvas.tsx          # Unified pointer-event crop/move/resize canvas + inline quick-name
        ├── FieldInspector.tsx      # Field properties editor, boxed grid controls & searchable field list
        └── CodeModal.tsx           # Live HTML / JSON inspector with Base64 & sample-fill toggles
```

---

## Libraries Used

| Library | Version | Purpose |
| --- | --- | --- |
| `react` / `react-dom` | `^19.3.1` | Component UI & state management |
| `typescript` | `~7.0.2` | End-to-end static type safety |
| `vite` / `@vitejs/plugin-react` | `^8.4.0` / `^6.3.0` | Fast dev server, HMR & production bundler |
| `tailwindcss` / `@tailwindcss/vite` | `^4.2.2` | Utility-first responsive styling |
| `pdfjs-dist` | `^5.6.205` | Client-side multi-page PDF parsing & high-DPI rendering |
| `jszip` | `^3.10.1` | In-browser `.zip` archive generation (HTML + images + JSON) |
| `lucide-react` | `^1.16.0` | Crisp UI iconography |
| `oxlint` | `^1.94.0` | High-speed linting |

---

## Getting Started

```bash
npm install
npm run dev
```

Build & lint for production:

```bash
npm run build
npm run lint
```

---

## Release Versioning

The release version displayed in the bottom bar (`FormOverlay Studio v1.0.0`) is read directly from `package.json` via Vite's `define: { __APP_VERSION__ }`. Bump releases cleanly with:

```bash
npm version patch   # 1.0.0 -> 1.0.1
npm version minor   # 1.0.0 -> 1.1.0
```
