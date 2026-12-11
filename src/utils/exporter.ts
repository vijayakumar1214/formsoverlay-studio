import JSZip from "jszip";
import type {
  MappedField,
  MappingProject,
  SavedProjectPayload,
} from "../types";
import { formatFieldToken, toSnakeCase } from "./naming";

export interface ComputedFieldStyle {
  topPct: number;
  leftPct: number;
  fontSizeCqw: number;
  letterSpacingCqw?: number;
  isBoxed: boolean;
  isBold: boolean;
}

/** Shared placement math used by both live canvas preview and exported HTML. */
export function computeFieldStyle(field: MappedField): ComputedFieldStyle {
  const fontHeightPct = field.fontSize * (210 / 297);
  const topPct = field.y + Math.max(0, (field.height - fontHeightPct) / 2);

  if (field.type === "boxed") {
    const count = Math.max(1, field.boxCount || 1);
    const pitch = field.width / count;
    const fittedFont =
      pitch < 0.6 * field.fontSize + 0.12
        ? Math.min(
            field.fontSize,
            Math.max(0.6, Number((pitch / 0.72).toFixed(2))),
          )
        : field.fontSize;
    const fittedHeightPct = fittedFont * (210 / 297);
    const fittedTopPct =
      field.y + Math.max(0, (field.height - fittedHeightPct) / 2);
    const glyphWidth = 0.6 * fittedFont;
    const letterSpacingCqw = Math.max(0, pitch - glyphWidth);
    const leftPct = field.x + Math.max(0, (pitch - glyphWidth) / 2);
    return {
      topPct: fittedTopPct,
      leftPct,
      fontSizeCqw: fittedFont,
      letterSpacingCqw,
      isBoxed: true,
      isBold: field.bold,
    };
  }

  if (field.type === "checkbox") {
    return {
      topPct,
      leftPct: field.x + field.width * 0.16,
      fontSizeCqw: field.fontSize,
      isBoxed: false,
      isBold: field.bold,
    };
  }

  return {
    topPct,
    leftPct: field.x + 0.2,
    fontSizeCqw: field.fontSize,
    isBoxed: false,
    isBold: field.bold,
  };
}

export interface HtmlExportOptions {
  embedImages: boolean;
  withSampleData?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function generateHtmlTemplate(
  project: MappingProject,
  options: HtmlExportOptions,
): string {
  const hasSlipPages = project.pages.some((p) => p.fitMode === "contain");
  const hasBoxedFields = project.fields.some((f) => f.type === "boxed");

  const slipCss = hasSlipPages
    ? `\n  .page.slip {\n    background-size: contain;\n    background-position: center;\n  }`
    : "";
  const slipPrintCss = hasSlipPages
    ? `\n    .page.slip {\n      background-size: contain;\n      background-position: center;\n    }`
    : "";
  const boxCss = hasBoxedFields
    ? `\n  .box {\n    font-family: "Courier New", Courier, monospace;\n    font-weight: bold;\n  }`
    : "";

  const pagesMarkup = project.pages
    .map((page) => {
      const bgSrc = options.embedImages ? page.dataUrl : `./${page.fileName}`;
      const pageClass = page.fitMode === "contain" ? "page slip" : "page";
      const pageFields = project.fields.filter((f) => f.pageId === page.id);

      const fieldsMarkup = pageFields
        .map((field) => {
          const s = computeFieldStyle(field);
          const classes = s.isBoxed ? ' class="box"' : "";
          const styles = [
            `top: ${s.topPct.toFixed(2)}%`,
            `left: ${s.leftPct.toFixed(2)}%`,
            `font-size: ${s.fontSizeCqw.toFixed(2)}cqw`,
          ];
          if (s.letterSpacingCqw !== undefined) {
            styles.push(`letter-spacing: ${s.letterSpacingCqw.toFixed(3)}cqw`);
          }
          if (s.isBold && !s.isBoxed) {
            styles.push("font-weight: bold");
          }
          const content = options.withSampleData
            ? escapeHtml(field.sampleValue ?? "")
            : escapeHtml(formatFieldToken(field.key, field.isLiteral));
          const boxAttrs = s.isBoxed
            ? ` data-boxes="${Math.max(1, field.boxCount || 1)}" data-box-x="${field.x.toFixed(3)}" data-box-y="${field.y.toFixed(3)}" data-box-w="${field.width.toFixed(3)}" data-box-h="${field.height.toFixed(3)}"`
            : "";

          return `    <div${classes}${boxAttrs} id="" style="${styles.join("; ")};">\n       <div>${content}</div>\n    </div>`;
        })
        .join("\n");

      return `  <div class="${pageClass}" style="background-image: url('${bgSrc}');">
${fieldsMarkup ? fieldsMarkup + "\n" : ""}  </div>`;
    })
    .join("\n\n");

  const boxScript = hasBoxedFields
    ? `\n<script>
  document.querySelectorAll('.box[data-boxes]').forEach(function (el) {
    var inner = el.firstElementChild || el;
    var text = (inner.textContent || '').trim();
    if (/^\\$\\{[^}]+\\}$/.test(text)) {
      el.style.letterSpacing = 'normal';
      return;
    }
    var count = Math.max(1, parseInt(el.getAttribute('data-boxes') || '1', 10));
    el.style.left = el.getAttribute('data-box-x') + '%';
    el.style.top = el.getAttribute('data-box-y') + '%';
    el.style.width = el.getAttribute('data-box-w') + '%';
    el.style.height = el.getAttribute('data-box-h') + '%';
    el.style.letterSpacing = 'normal';
    inner.style.position = 'static';
    inner.style.width = '100%';
    inner.style.height = '100%';
    inner.style.display = 'flex';
    inner.style.alignItems = 'center';
    var chars = Array.from(text);
    inner.textContent = '';
    for (var i = 0; i < count; i++) {
      var cell = document.createElement('span');
      cell.style.flex = '1';
      cell.style.textAlign = 'center';
      cell.style.lineHeight = '1';
      cell.textContent = chars[i] || '';
      inner.appendChild(cell);
    }
  });
</script>\n`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
          <title>${escapeHtml(project.title || "MappedForm")}</title>
          <meta charset="UTF-8" />
          <style type="text/css">
  @page {
    size: 210mm 297mm;
    margin: 0;
  }

  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
  }

  .page {
    width: 100%;
    aspect-ratio: 210 / 297;
    position: relative;
    container-type: inline-size;
    background-size: 100% 100%;
    background-repeat: no-repeat;
    page-break-after: always;
  }

  .page:last-child {
    page-break-after: auto;
  }${slipCss}

  .page div {
    position: absolute;
    white-space: nowrap;
    line-height: 1;
  }${boxCss}

  @media print {
    html, body {
      width: 210mm;
    }

    .page {
      width: 210mm;
      height: 297mm;
      background-size: 100% 100%;
      background-repeat: no-repeat;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }${slipPrintCss}
  }
</style>
</head>
<body>

${pagesMarkup}
${boxScript}
</body>
</html>
`;
}

export function generateSampleJson(
  project: MappingProject,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const field of project.fields) {
    if (field.isLiteral) continue;
    const key = toSnakeCase(field.key);
    if (!key) continue;
    if (!(key in result)) {
      result[key] = field.sampleValue;
    }
  }
  return result;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = "text/plain;charset=utf-8",
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/data:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function downloadZipBundle(
  project: MappingProject,
): Promise<void> {
  const zip = new JSZip();
  const baseName = toSnakeCase(project.title) || "mapped_form";

  const html = generateHtmlTemplate(project, { embedImages: false });
  zip.file(`${baseName}.html`, html);

  const sampleJson = JSON.stringify(generateSampleJson(project), null, 2);
  zip.file("sample-data.json", sampleJson);

  const savedProject: SavedProjectPayload = {
    version: 1,
    title: project.title,
    pages: project.pages,
    fields: project.fields,
  };
  zip.file(`${baseName}.mapping.json`, JSON.stringify(savedProject, null, 2));

  for (const page of project.pages) {
    zip.file(page.fileName, dataUrlToBlob(page.dataUrl));
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${baseName}_bundle.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
