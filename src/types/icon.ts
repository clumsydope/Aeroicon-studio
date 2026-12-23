export const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256] as const;
export type IcoSize = (typeof ICO_SIZES)[number];

export type AppView = 'editor' | 'templates' | 'preview';

export type UiThemeId = 'aero' | 'bauhaus' | 'plasma';

export type ShapeSubTool = 'rect' | 'roundRect' | 'ellipse' | 'line';

export type ToolId =
  | 'select'
  | 'brush'
  | 'eraser'
  | 'fill'
  | 'eyedropper'
  | 'line'
  | 'rect'
  | 'roundRect'
  | 'ellipse'
  | 'text';

export type LayerType =
  | 'folder-back'
  | 'folder-paper'
  | 'folder-front'
  | 'badge'
  | 'shape'
  | 'text'
  | 'image'
  | 'pixel';

export type FolderStyle =
  | 'win7-classic'
  | 'vista-gloss'
  | 'aero-glass'
  | 'ribbon-tab'
  | 'stacked-slim'
  | 'flat-modern'
  | 'bauhaus-material'
  | 'kde-breeze';

export type BadgeId =
  | 'none'
  | 'documents'
  | 'music'
  | 'pictures'
  | 'videos'
  | 'code'
  | 'games'
  | 'downloads'
  | 'cloud'
  | 'lock'
  | 'star'
  | 'gear'
  | 'heart'
  | 'briefcase'
  | 'camera'
  | 'archive'
  | 'globe'
  | 'terminal'
  | 'shield'
  | 'book'
  | 'palette'
  | 'database'
  | 'spark';

export type ShapeKind = 'rect' | 'roundRect' | 'ellipse' | 'line';

export type CheckerMode = 'light' | 'dark' | 'cyan' | 'white' | 'black';

export type BlendModeOption =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten';

export interface SwatchTheme {
  id: string;
  name: string;
  isCustom?: boolean;
  bodyTop: string;
  bodyBottom: string;
  frontTop: string;
  frontMid: string;
  frontBottom: string;
  tabColor: string;
  rimHighlight: string;
  sheenOpacity: number;
  badgeColor: string;
  badgeAccent: string;
  shadowColor: string;
}

export interface LayerTransform {
  x: number; // Offset in master 256px coordinates
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number; // Degrees
}

export interface FolderLayerData {
  style: FolderStyle;
  useThemeColors: boolean;
  customTop?: string;
  customBottom?: string;
  paperTint?: string;
  paperStyle?: 'sheets' | 'photo' | 'disc' | 'code' | 'music' | 'none';
  openAngle?: number; // 0 to 1
  glossIntensity?: number; // 0 to 1
  tabSide?: 'left' | 'right';
}

export interface BadgeLayerData {
  badgeId: BadgeId;
  useThemeColors: boolean;
  fillColor?: string;
  accentColor?: string;
  outlineColor?: string;
  outlineWidth?: number;
  sizeRatio?: number; // 0.18 to 0.75 of canvas
  dropShadow?: boolean;
  embossStyle?: 'aero' | 'flat' | 'frosted';
}

export interface ShapeLayerData {
  kind: ShapeKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  filled: boolean;
  cornerRadius?: number;
}

export interface TextLayerData {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: 400 | 500 | 700;
  italic?: boolean;
  underline?: boolean;
  color: string;
  strokeColor?: string;
  strokeWidth?: number;
  shadow?: boolean;
}

export interface RasterLayerData {
  dataUrl: string; // Always stored at native master resolution (256x256 or source)
}

export interface IconLayer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0 to 1
  blendMode: BlendModeOption;
  transform: LayerTransform;
  folder?: FolderLayerData;
  badge?: BadgeLayerData;
  shape?: ShapeLayerData;
  text?: TextLayerData;
  raster?: RasterLayerData;
}

export interface LayerOverride {
  visible?: boolean;
  offsetX?: number; // In target resolution pixels
  offsetY?: number;
  scale?: number; // Multiplier on top of master scale
  opacity?: number;
}

export interface ResolutionOverride {
  enabled: boolean;
  smoothing: 'smooth' | 'pixelated';
  layers: Record<string, LayerOverride>;
  pixelOverlayDataUrl?: string; // Per-resolution manual pixel retouch overlay
}

export interface IconProject {
  id: string;
  name: string;
  swatchThemeId: string;
  customSwatch?: SwatchTheme;
  layers: IconLayer[];
  enabledSizes: IcoSize[];
  encodeSmallAsPng: boolean; // False = 32-bit BGRA BMP+AND mask (legacy Windows compatible), True = PNG-in-ICO
  overrides: Partial<Record<IcoSize, ResolutionOverride>>;
  updatedAt: number;
}

export type TemplateCategory =
  | 'All'
  | 'System'
  | 'Media & Creative'
  | 'Development'
  | 'Utilities'
  | 'My Templates';

export interface PresetTemplate {
  id: string;
  name: string;
  subtitle: string;
  category: Exclude<TemplateCategory, 'All' | 'My Templates'>;
  theme: UiThemeId;
  swatchThemeId: string;
  folderStyle: FolderStyle;
  layers: IconLayer[];
  recommendedBadge?: BadgeId;
}

export interface SavedTemplate {
  id: string;
  name: string;
  category: 'My Templates';
  project: IconProject;
  thumbnailDataUrl: string;
  createdAt: number;
}

export interface DecodedIcoFrame {
  width: number;
  height: number;
  bpp: number;
  format: 'PNG' | 'BMP';
  byteLength: number;
  dataUrl: string;
}

export interface EncodedFrameInfo {
  size: IcoSize;
  format: 'PNG' | 'BMP';
  byteLength: number;
  hasOverride: boolean;
  included: boolean;
}
