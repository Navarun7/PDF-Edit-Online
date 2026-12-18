export type ViewLayout = 'continuous' | 'single' | 'two-up';
export type AppMode = 'read' | 'organize';
export type SideTab = 'pages' | 'bookmarks' | 'comments' | 'forms' | 'properties';
export type ThemeMode = 'light' | 'dark';

export type AnnotationKind =
  | 'addtext'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'note'
  | 'square'
  | 'circle'
  | 'freetext'
  | 'ink'
  | 'redact'
  | 'stamp'
  | 'image';

export type ActiveDrawTool =
  | 'select'
  | 'addtext'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'note'
  | 'square'
  | 'circle'
  | 'freetext'
  | 'ink'
  | 'redact'
  | 'stamp';

export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface AnnotationReply {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface CommentAnnotation {
  id: string;
  pageIndex: number; // 0-based
  kind: AnnotationKind;
  rect: NormalizedRect;
  color: string;
  author: string;
  content: string;
  createdAt: string;
  status: 'open' | 'resolved';
  replies: AnnotationReply[];
  fontSize?: number;
  fontFamily?: 'sans' | 'serif' | 'mono';
  strokeWidth?: number;
  points?: NormalizedPoint[][];
  imageDataUrl?: string;
  stampLabel?: string;
  redactMode?: 'black' | 'white';
}

export interface ToolStyleOptions {
  color: string;
  fontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono';
  strokeWidth: number;
  stampLabel: 'APPROVED' | 'CONFIDENTIAL' | 'DRAFT' | 'REVIEWED';
  redactMode: 'black' | 'white';
}

export interface FormFieldItem {
  name: string;
  type: 'text' | 'checkbox' | 'radio' | 'dropdown' | 'button';
  value: string | boolean;
  options?: string[];
  readOnly?: boolean;
}

export interface BookmarkNode {
  title: string;
  pageNumber: number | null;
  children: BookmarkNode[];
}

export interface DocumentMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  pdfVersion: string;
  pageSizeText: string;
  fileSizeBytes: number;
  encrypted: boolean;
  permissionsSummary: string;
}

export interface FontInfo {
  name: string;
  type: string;
  embedded: boolean;
}

export interface PageTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

export interface PageTextData {
  pageIndex: number;
  fullText: string;
  items: PageTextItem[];
}

export interface SearchMatch {
  pageIndex: number;
  snippet: string;
  occurrenceInPage: number;
}

export interface HistoryEntry {
  label: string;
  bytes: Uint8Array;
  annotations: CommentAnnotation[];
}

export interface DocumentTab {
  id: string;
  name: string;
  bytes: Uint8Array;
  dirty: boolean;
  pageCount: number;
  currentPage: number; // 1-based
  zoom: number; // 1.0 = 100%
  viewRotation: 0 | 90 | 180 | 270;
  layout: ViewLayout;
  mode: AppMode;
  readMode: boolean;
  selectedPages: number[]; // 0-based page indices
  thumbnailZoom: number; // 50 - 150
  metadata: DocumentMetadata;
  bookmarks: BookmarkNode[];
  formFields: FormFieldItem[];
  fonts: FontInfo[];
  annotations: CommentAnnotation[];
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
}
