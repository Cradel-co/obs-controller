// ─── Tipos nuevos (canvas/OBS center) ────────────────────────────────────────

export type ContentType = 'none' | 'lower-third' | 'pdf' | 'video' | 'text' | 'slide' | 'custom' | 'camera' | 'multi'

// ─── Tipos Custom Source ──────────────────────────────────────────────────────

export interface CustomFieldDef {
  key: string                        // identificador usado como $json.key en la plantilla
  label: string                      // etiqueta visible en el editor
  type: 'text' | 'color' | 'number' // tipo de input en el editor
}

// CustomSourceType se define en src/lib/sourceTypesDB.ts (persiste en IndexedDB)
// CustomFieldDef se usa tanto aquí como en sourceTypesDB.ts

export type BanderaStyle = 'news' | 'modern' | 'church'

export interface BanderaContent {
  title: string
  subtitle: string
  style: BanderaStyle
  primaryColor: string
  accentColor: string
  badge?: string
}

export interface PDFContent {
  data: string           // base64
  currentPage: number
  totalPages: number
  fileName: string
}

export interface VideoContent {
  src: string
  type: 'url' | 'local'
  autoplay: boolean
  loop: boolean
}

export interface CameraContent {
  camId: string
  label: string
}

export interface TextContent {
  content: string
  fontSize?: number
  textAlign?: 'left' | 'center' | 'right'
  color?: string
}

export interface SourceTransform {
  x: number   // posición left en coordenadas 1920×1080
  y: number   // posición top
  w: number   // ancho
  h: number   // alto
}

export interface ActiveLayer {
  sourceId: string
  type: Exclude<ContentType, 'none' | 'multi'>
  zIndex: number          // 0 = fondo, mayor = frente
  bandera?: BanderaContent
  pdf?: PDFContent
  video?: VideoContent
  text?: TextContent
  camera?: CameraContent
  transform?: SourceTransform   // si absent → cubre todo el canvas (0,0,1920,1080)
}

export interface DisplayState {
  mode: ContentType
  isLive: boolean
  bandera: BanderaContent | null
  pdf: PDFContent | null
  video: VideoContent | null
  text: TextContent | null
  slide: SlideData | null
  camera: CameraContent | null
  lastUpdated: number
  layers?: ActiveLayer[]    // poblado cuando mode === 'multi'
}

// ─── Tipos legacy (mantener compatibilidad con LowerThirdPanel / SlidePanel) ──

export type DisplayMode = 'none' | 'lower-third' | 'slide'

export interface LowerThirdData {
  title: string
  subtitle: string
}

export interface SlideData {
  content: string
  index: number
}

export interface Slide {
  id: string
  content: string
}

// ─── Tipos WebRTC Cámaras ──────────────────────────────────────────────────

export interface CameraParticipant {
  camId: string
  name: string
  socketId: string
  viewerCount: number
  audioEnabled: boolean
  videoEnabled: boolean
  joinedAt: number
}
