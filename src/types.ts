export type FieldType = 'text' | 'boxed' | 'checkbox';

export type DrawTool = FieldType;

export type PageFitMode = 'stretch' | 'contain';

export type PreviewMode = 'tags' | 'sample';

export type InteractionMode = 'draw' | 'pan';

export type MobileTab = 'canvas' | 'pages' | 'inspector';

export interface MappedField {
  id: string;
  pageId: string;
  label: string;
  key: string;
  isLiteral: boolean;
  type: FieldType;
  /** Percentages (0-100) relative to the page container */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Font size in cqw (container query width units, 1cqw = 1% of page width) */
  fontSize: number;
  bold: boolean;
  /** Number of character cells when type === 'boxed' */
  boxCount: number;
  sampleValue: string;
}

export interface FormPage {
  id: string;
  name: string;
  fileName: string;
  dataUrl: string;
  width: number;
  height: number;
  fitMode: PageFitMode;
}

export interface MappingProject {
  title: string;
  pages: FormPage[];
  fields: MappedField[];
}

export interface SavedProjectPayload {
  version: 1;
  title: string;
  pages: FormPage[];
  fields: MappedField[];
}
