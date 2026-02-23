# 07 — Tipos TypeScript

Los tipos del sistema se definen en dos archivos:

- `src/types/index.ts` — Tipos de transmision, estado y contenido
- `src/components/control/sceneTypes.ts` — Tipos de escenas y fuentes

**ADVERTENCIA: No modificar `src/types/index.ts` sin revisar todos los usos.**

---

## src/types/index.ts

### ContentType

```typescript
type ContentType =
  | 'none'          // Sin contenido activo
  | 'lower-third'   // Bandera TV
  | 'pdf'           // Presentacion PDF
  | 'video'         // Video
  | 'text'          // Texto libre
  | 'slide'         // Slide legacy
  | 'camera'        // Camara WebRTC
  | 'custom'        // Overlay HTML personalizado
  | 'multi'         // Multiples capas simultaneas
```

---

### BanderaStyle

```typescript
type BanderaStyle = 'news' | 'modern' | 'church'
```

---

### BanderaContent

Contenido de la bandera TV (lower-third).

```typescript
interface BanderaContent {
  title: string           // Linea principal (ej: "Juan Garcia")
  subtitle: string        // Linea secundaria (ej: "Pastor Principal")
  style: BanderaStyle     // Estilo visual
  primaryColor: string    // Color de barra lateral (ej: '#6366f1')
  accentColor: string     // Color de linea gradiente (ej: '#a855f7')
  badge?: string          // Texto de badge opcional (ej: 'VIVO')
}
```

---

### PDFContent

```typescript
interface PDFContent {
  data: string            // PDF codificado en base64
  currentPage: number     // Pagina actual (1-indexed)
  totalPages: number      // Total de paginas del documento
  fileName: string        // Nombre del archivo original (ej: 'Mensaje.pdf')
}
```

---

### VideoContent

```typescript
interface VideoContent {
  src: string             // URL del video
  type: 'url' | 'local'  // Tipo de fuente (actualmente solo 'url' en uso)
  autoplay: boolean       // Iniciar reproduccion automaticamente
  loop: boolean           // Repetir al terminar
}
```

---

### CameraContent

```typescript
interface CameraContent {
  camId: string           // ID de la camara registrada (ej: 'cam-principal')
  label: string           // Nombre legible (ej: 'Camara frontal')
}
```

---

### TextContent

```typescript
interface TextContent {
  content: string                          // Texto a mostrar
  fontSize?: number                        // Tamano fuente en px (default: 48)
  textAlign?: 'left' | 'center' | 'right' // Alineacion (default: 'center')
  color?: string                           // Color CSS (default: '#ffffff')
}
```

---

### SourceTransform

Define la posicion y tamano de una capa en el canvas 1920x1080.

```typescript
interface SourceTransform {
  x: number    // Posicion horizontal (0 = izquierda, 1920 = derecha)
  y: number    // Posicion vertical (0 = arriba, 1080 = abajo)
  w: number    // Ancho en pixeles del canvas
  h: number    // Alto en pixeles del canvas
}
```

Si `transform` es `undefined` en una capa, ocupa todo el canvas (0, 0, 1920, 1080).

---

### ActiveLayer

Representa una capa activa en modo multi-layer.

```typescript
interface ActiveLayer {
  sourceId: string                                   // ID de la SceneSource
  type: Exclude<ContentType, 'none' | 'multi'>      // Tipo de contenido
  zIndex: number                                     // Orden de capas (0 = fondo)
  bandera?: BanderaContent
  pdf?: PDFContent
  video?: VideoContent
  text?: TextContent
  camera?: CameraContent
  transform?: SourceTransform                        // Posicion y tamano en canvas
}
```

---

### DisplayState

Estado global del sistema de transmision. Mantenido en memoria en `server.ts`
y sincronizado a todos los clientes via Socket.IO.

```typescript
interface DisplayState {
  mode: ContentType                  // Modo actual de transmision
  isLive: boolean                    // Si hay transmision activa
  bandera: BanderaContent | null     // Contenido de bandera (cuando mode='lower-third')
  pdf: PDFContent | null             // Contenido PDF (cuando mode='pdf')
  video: VideoContent | null         // Contenido video (cuando mode='video')
  text: TextContent | null           // Contenido texto (cuando mode='text')
  slide: SlideData | null            // Contenido slide legacy (cuando mode='slide')
  camera: CameraContent | null       // Camara activa (cuando mode='camera')
  lastUpdated: number                // Timestamp Unix (ms) del ultimo cambio
  layers?: ActiveLayer[]             // Capas activas (solo cuando mode='multi')
}
```

---

### SlideData (legacy)

```typescript
interface SlideData {
  content: string    // Contenido del slide (texto o HTML)
  index: number      // Indice del slide activo
}
```

---

### CameraParticipant

Estado de una camara movil conectada. Almacenado en el Map de camaras en `server.ts`.

```typescript
interface CameraParticipant {
  camId: string          // ID unico de la camara
  name: string           // Nombre del camarografo
  socketId: string       // Socket.IO ID de la conexion
  viewerCount: number    // Cantidad de clientes visualizando este stream
  audioEnabled: boolean  // Estado del microfono
  videoEnabled: boolean  // Estado de la camara
  joinedAt: number       // Timestamp de conexion (ms)
}
```

---

## src/components/control/sceneTypes.ts

### BuiltinSourceType

```typescript
type BuiltinSourceType =
  | 'lower-third'   // Bandera TV
  | 'pdf'           // Presentacion PDF
  | 'video'         // Video
  | 'camera'        // Camara WebRTC
  | 'custom'        // Overlay HTML personalizado
  | 'text'          // Texto libre
  | 'slide'         // Slide legacy
```

---

### SceneSource

Fuente de contenido dentro de una escena.

```typescript
interface SceneSource {
  id: string                           // UUID unico
  type: BuiltinSourceType | string     // string para tipos custom (typeId)
  name: string                         // Nombre legible para el operador
  visible: boolean                     // Si esta activa para transmitir

  // Solo uno de estos campos esta poblado segun el tipo:
  bandera?: BanderaContent
  pdf?: PDFContent
  video?: VideoContent
  camera?: CameraContent
  text?: TextContent
  custom?: {
    typeId: string                     // ID del CustomSourceType
    fields: Record<string, string>     // Valores de los campos dinamicos
  }

  // Para modo multi-layer:
  transform?: SourceTransform
  zIndex?: number                      // 0 = fondo, mayor numero = mas al frente
}
```

---

### Scene

```typescript
interface Scene {
  id: string            // UUID unico
  name: string          // Nombre legible (ej: 'Predicacion')
  sources: SceneSource[] // Lista de fuentes en esta escena
}
```

---

## Tipos de la API de tipos personalizados

Ver [10-tipos-personalizados.md](10-tipos-personalizados.md) para los tipos:
- `CustomFieldDefinition`
- `CustomSourceType`

---

## Ver tambien

- [02-servidor.md](02-servidor.md) — Uso de DisplayState en el servidor
- [04-escenas-fuentes.md](04-escenas-fuentes.md) — Uso de Scene y SceneSource
- [10-tipos-personalizados.md](10-tipos-personalizados.md) — CustomSourceType
