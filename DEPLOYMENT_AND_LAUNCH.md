# FormOverlay Studio — Complete Architecture, Deployment & Launch Guide

This guide covers everything needed to maintain, release, host for free, and showcase **FormOverlay Studio** on GitHub and LinkedIn.

---

## 1. Problem & Solution Summary

### The Problem
Software teams integrating with printed or PDF-based forms (banking AOF/KYC forms, tax declarations like Form 60, insurance claims, onboarding forms, and invoices) often need an HTML/CSS overlay template where a backend injects `${field_name}` values onto the exact form boxes before generating a PDF. Building those templates manually involves:
- Estimating `top` / `left` pixel coordinates for dozens of fields by trial-and-error.
- Re-calculating coordinates when switching between widescreen monitors and A4 print (`210mm × 297mm`).
- Computing monospace `letter-spacing` manually for segmented character-box grids (e.g., 10-box PAN numbers, 6-box PIN codes, 40-box entity names).
- Manually aligning checkbox ticks (`✔`) and syncing template keys with backend sample JSON files.

### The Solution
**FormOverlay Studio** solves this completely in the browser with zero backend dependencies:
1. **Direct Image & Multi-Page PDF Upload**: Upload JPG/PNG images or an entire `.pdf` file; PDF.js renders each page in-browser at ~300 DPI equivalent resolution and detects narrow slip pages automatically.
2. **Crop-Style Field Selection**: Click/touch and drag to draw boxes on desktop, tablet, or phone (`Crop` mode vs. `Scroll` mode).
3. **Automatic `${snake_case}` Naming & Sample Values**: Human labels auto-convert to `${snake_case}` keys (matching backend template engines) and auto-populate `sample-data.json`.
4. **Auto Boxed-Grid Character Alignment**: Choose **Boxed** mode and set the box count; the exporter computes exact `"Courier New"` `0.6 × fontSize` pitch and `letter-spacing` in `cqw` units.
5. **Responsive Output**: Exported HTML fills 100% of screen width on any device while printing cleanly to `210mm × 297mm` A4 pages via `@media print`.

---

## 2. Project Structure & File Responsibilities

```text
formsoverlay-studio/
├── index.html                  # Document title ("FormOverlay Studio") & viewport-fit=cover
├── package.json                # Package metadata, scripts, dependencies & version ("1.0.0")
├── vite.config.ts              # Base path ('./'), React plugin, Tailwind v4 plugin, __APP_VERSION__
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── .gitignore                  # Ignores node_modules, dist, logs, editor files
├── README.md                   # GitHub landing page
├── DEPLOYMENT_AND_LAUNCH.md    # This detailed guide
└── src/
    ├── main.tsx                # Mounts React <App />
    ├── index.css               # Tailwind v4 import, studio dot-grid background & animations
    ├── vite-env.d.ts           # TypeScript declaration for __APP_VERSION__
    ├── types.ts                # Interfaces: FormPage, MappedField, MappingProject, SavedProjectPayload
    ├── App.tsx                 # State, Undo/Redo (40 steps), keyboard shortcuts, responsive 3-pane/tab layout & version footer
    ├── utils/
    │   ├── naming.ts           # toSnakeCase(), formatFieldToken(), suggestSampleValue()
    │   ├── fileLoader.ts       # loadUploadedFiles() (images + PDF.js), parseSavedProjectFile()
    │   └── exporter.ts         # computeFieldStyle(), generateHtmlTemplate(), generateSampleJson(), downloadZipBundle()
    └── components/
        ├── Toolbar.tsx         # Top bar: form title, upload, load, crop/scroll, tags/feed, undo/redo, zoom, exports & mobile menu
        ├── PageSidebar.tsx     # Multi-page thumbnails, reorder up/down, delete, A4 (Full) vs Slip (Contain) toggle
        ├── FormCanvas.tsx      # Unified pointer events (mouse + touch), ResizeObserver fit width, 8-handle resize & inline quick-name
        ├── FieldInspector.tsx  # Property editor (label, key, fixed literal, Text/Boxed/Tick, boxCount, fontSize, sample value, x/y/w/h)
        └── CodeModal.tsx       # Live modal preview for HTML & sample-data.json with Base64 embed & sample-fill toggles
```

---

## 3. Libraries & Technical Stack

| Package | Role in Project |
| --- | --- |
| `react` (`^19.3.1`) & `react-dom` | Reactive UI, canvas interactions, undo/redo history |
| `typescript` (`~7.0.2`) | Strict compile-time checks (`erasableSyntaxOnly`, `noUnusedLocals`) |
| `vite` (`^8.4.0`) & `@vitejs/plugin-react` | Instant HMR dev server & optimized static `dist/` bundle |
| `tailwindcss` & `@tailwindcss/vite` (`^4.2.2`) | Responsive mobile-first layout (`lg:` desktop split, mobile tabs) & animations |
| `pdfjs-dist` (`^5.6.205`) | Renders multi-page PDFs onto `<canvas>` entirely client-side using a bundled Vite worker |
| `jszip` (`^3.10.1`) | Packages HTML template, page `.jpg` images, `sample-data.json`, and `.mapping.json` into a `.zip` download |
| `lucide-react` (`^1.16.0`) | Vector icons for toolbar, handles, and mobile tabs |
| `oxlint` (`^1.94.0`) | Ultra-fast static linting (`npm run lint`) |

---

## 4. GitHub Setup (Single `prod` Branch Workflow)

The repository is initialized on a single `prod` branch. To publish to GitHub:

### Where to Get `https://github.com/<your-username>/<your-repo>.git`
1. Sign in to [github.com](https://github.com) and click **`+` (top-right) → New repository**.
2. Name the repository `formsoverlay-studio` (or any name you prefer), keep **"Add a README file"** unchecked, and click **Create repository**.
3. On the setup page under **"…or push an existing repository from the command line"**, copy the HTTPS URL shown there — it looks like:
   `https://github.com/<your-username>/formsoverlay-studio.git`
   *(You can also grab it anytime from your repo's green **`<> Code`** button → **HTTPS** tab.)*

### Push the Single `prod` Branch to GitHub
1. Connect and push your `prod` branch:
   ```bash
   cd formsoverlay-studio
   git remote add origin https://github.com/<your-username>/formsoverlay-studio.git
   git push -u origin prod --tags
   ```
3. On GitHub → **Settings → Branches**, verify `prod` is the **Default branch** so all deployments and visitors land on `prod`.
4. **Tracking Releases**:
   - The footer automatically reads `version` from `package.json`.
   - When shipping an update on `prod`:
     ```bash
     npm version patch -m "chore(release): v%s"
     git push origin prod --tags
     ```

---

## 5. Free Hosting & Deployment Options

Because FormOverlay Studio is 100% client-side static HTML/JS/CSS (`dist/`), every major static platform hosts it free with HTTPS:

### Option A: Vercel (Recommended — Auto-Deploys from `prod`)
1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Click **Add New → Project** and import `form-overlay-studio`.
3. Confirm settings:
   - **Production Branch**: `prod`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Click **Deploy**. Every push to `prod` automatically updates your live URL.

### Option B: Cloudflare Pages (Unlimited Free Bandwidth)
1. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Select `form-overlay-studio`, set Production Branch to `prod`, Build Command `npm run build`, Output directory `dist`.

### Option C: Netlify (Git or Drag-and-Drop)
- **Git**: Connect repo, set branch `prod`, build `npm run build`, publish `dist`.
- **No-Git Drag & Drop**: Run `npm run build` locally and drop the `dist/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).

### Option D: GitHub Pages (GitHub Actions)
Because `vite.config.ts` sets `base: './'`, relative asset paths work seamlessly on `https://<username>.github.io/form-overlay-studio/`.
1. Create `.github/workflows/deploy.yml` targeting `branches: [prod]`:
   ```yaml
   name: Deploy to GitHub Pages
   on:
     push:
       branches: [prod]
   permissions:
     contents: read
     pages: write
     id-token: write
   jobs:
     build-and-deploy:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 22
             cache: npm
         - run: npm ci
         - run: npm run build
         - uses: actions/upload-pages-artifact@v3
           with:
             path: dist
         - uses: actions/deploy-pages@v4
   ```
2. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**.

---

## 6. LinkedIn Launch Guide

### Media Checklist (Boosts Reach 3x)
Attach a **20–30 second screen recording** (MP4/GIF) or **4 carousel screenshots**:
1. Uploading a blank multi-page PDF form.
2. Cropping a field + switching to **Boxed** mode so characters snap inside each square box.
3. Toggling **Sample Feed** to preview real data + ticks (`✔`).
4. Exporting the HTML + `sample-data.json` `.zip` bundle.

### LinkedIn Post Template (Copy & Paste)

> Every developer who has ever built automated PDFs from pre-printed forms knows the pain:
> Guessing `top: 342px; left: 158px;` by hand, refreshing the browser 40 times, fighting screen-vs-A4 scaling, and doing math to fit 1 character per box for PAN/PIN/account grids.
>
> So I built **FormOverlay Studio (v1.0.0)** — an open-source visual form mapping tool that runs 100% in the browser (desktop & mobile) with zero backend needed!
>
> **How it solves the problem:**
> - Upload any JPG/PNG form or multi-page PDF (rendered locally via PDF.js).
> - Click/touch & drag to crop field regions, move, resize, or nudge with arrow keys.
> - Auto-generates `${snake_case}` template keys, centered checkbox ticks (`✔`), and auto-calculated monospace `letter-spacing` for character-box grids.
> - Toggle live **Tags** vs. **Sample Feed** preview right on the canvas.
> - Export responsive full-page + A4-printable HTML templates, `sample-data.json`, or a full `.zip` bundle in one click.
>
> **Tech Stack:** React 19, TypeScript, Vite 8, Tailwind CSS v4, PDF.js, JSZip, and Lucide Icons.
>
> Try it live & check out the source code in the comments below!
>
> `#ReactJS` `#TypeScript` `#WebDevelopment` `#TailwindCSS` `#OpenSource` `#FrontendDevelopment` `#PDF` `#DeveloperTools`

*(Tip: Put your Live Demo URL + GitHub Repo link in the **first comment** right after publishing so LinkedIn doesn't throttle post reach!)*
