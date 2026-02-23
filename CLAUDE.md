# viwerDnp — Church OBS Controller

Sistema de control de transmisión en vivo para iglesias, estilo OBS Studio.
Permite enviar señales visuales (bandera TV, PDF, video, cámaras WebRTC, overlays
HTML personalizados, modo multi-layer) a una pantalla de proyección mediante una
interfaz web oscura tipo broadcast.

---

## Arquitectura general

```
┌──────────────────────────────────────────────────────────────────┐
│  server.ts  (Node.js HTTP :3000 + HTTPS :3443 + Socket.IO)       │
│  ┌──────────────────────┐    ┌──────────────────────────────┐    │
│  │  Next.js App Router  │    │  Socket.IO Server             │    │
│  │  /control            │◄──►│  Estado compartido (DisplayState)│  │
│  │  /display            │    │  Relay WebRTC (cam-offer/ice) │    │
│  │  /cam                │    │  Gestión cámaras (Map<camId>) │    │
│  │  /settings           │    └──────────────────────────────┘    │
│  │  /api/*              │                                        │
│  └──────────────────────┘                                        │
└──────────────────────────────────────────────────────────────────┘

/control           → Interfaz de operador (estilo OBS, 3 paneles)
/display           → Salida OBS Browser Source (Konva 1920×1080, chroma #00FF00)
/cam               → Hub de cámaras WebRTC (lista de cámaras disponibles)
/cam/stream        → Captura/transmisión cámara física (dispositivo móvil)
/cam/view/[camId]  → Visor cámara remota (WebRTC)
/display/cam/[id]  → Stream cámara individual para OBS
/control/types     → Gestor de tipos de fuentes personalizadas (CRUD)
/settings          → Página de ajustes
```

### Flujo de datos — Transmisión normal
1. Operador configura contenido en `/control` (BanderaPanel, PDFPanel, VideoPanel, etc.)
2. Presiona "Transmitir" → emite `transmit-content` al servidor vía Socket.IO
3. Servidor actualiza `DisplayState` y hace broadcast con `display-sync`
4. `/display` recibe el estado y renderiza con Konva en canvas 1920×1080

### Flujo de datos — Modo multi-layer
1. Operador crea escenas con múltiples fuentes en ScenesPanel/SourcesPanel
2. Ajusta posición/tamaño en CanvasLayoutEditor
3. Emite `transmit-layers` con array de `ActiveLayer[]`
4. `/display` renderiza cada capa según su `zIndex` y `transform`

### Flujo de datos — Cámaras WebRTC
1. Cámara móvil abre `/cam/stream` → emite `cam-join` al servidor
2. Servidor registra `CameraParticipant` en `cameras` Map
3. Display abre `/display/cam/[id]` → emite `cam-view`
4. Servidor hace relay de señales WebRTC (`cam-offer`, `cam-answer`, `cam-ice`)
5. Display establece peer connection y renderiza stream en `CameraLayer.tsx`

### HTTPS para cámaras móviles
- Puerto HTTP: **3000** (configurable via `PORT`)
- Puerto HTTPS: **3443** (configurable via `HTTPS_PORT`)
- HTTPS requerido para que navegadores móviles accedan a `getUserMedia()`
- Certificados autofirmados generados automáticamente por `certManager.ts`
- CA descargable en `/api/ca-cert` para instalar en dispositivos móviles

---

## Stack tecnológico

| Tecnología | Versión | Rol |
|------------|---------|-----|
| Next.js | 15.x | Framework fullstack (App Router) |
| React | 19.x | UI |
| TypeScript | 5.x | Tipado |
| Socket.IO | 4.x | Comunicación tiempo real bidireccional + relay WebRTC |
| Konva / react-konva | 10.x | Renderizado canvas en /display |
| pdfjs-dist | 5.x | Lectura y rendering de PDFs |
| Tailwind CSS | 3.x | Estilos utility-first |
| selfsigned | 5.x | Generación certificados TLS autofirmados |
| qrcode | 1.x | Generación códigos QR (URL cámara) |
| tsx | 4.x | Ejecutar server.ts con TypeScript en dev |
| Electron | 34.x | (Opcional) Empaquetado como app de escritorio |

---

## Comandos

```bash
pnpm dev            # Inicia servidor (Next.js + Socket.IO) en puerto 3000/3443
pnpm build          # Build producción Next.js + compila server.ts a dist/
pnpm start          # Servidor producción (node dist/server.js)
pnpm electron:dev   # Dev con ventana Electron
pnpm electron:build # Build instalador Electron (Windows/macOS/Linux)
```

**Nota importante:** El worker de pdfjs debe estar en `public/`:
```bash
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/
```

---

## Estructura de archivos

```
viwerDnp/
├── server.ts                              # Entry point: HTTP + HTTPS + Socket.IO + Next.js
├── next.config.ts                         # output: standalone; webpack alias canvas: false
├── tailwind.config.ts                     # Paleta obs.*, live.*, brand.*, animaciones
├── tsconfig.json                          # TypeScript app (noEmit, paths @/*)
├── tsconfig.server.json                   # TypeScript server → dist/ (commonjs)
├── package.json                           # Dependencies + scripts
├── data/
│   └── source-types.json                  # Persistencia tipos fuentes personalizadas
├── electron/
│   └── main.ts                            # Entry Electron (BrowserWindow + server spawn)
├── public/
│   ├── pdf.worker.min.mjs                 # Worker de pdfjs (copiar manualmente)
│   ├── pdf.min.mjs                        # Core de pdfjs
│   ├── manifest.json                      # PWA manifest
│   └── sw.js                              # Service worker
└── src/
    ├── types/
    │   └── index.ts                       # Todos los tipos TypeScript del sistema (NO TOCAR)
    ├── lib/
    │   ├── certManager.ts                 # Generación certs HTTPS con SANs dinámicas
    │   ├── fsTypes.ts                     # Lectura/escritura data/source-types.json
    │   └── sourceTypesDB.ts              # CRUD CustomSourceType (fetch wrapper REST)
    ├── app/
    │   ├── globals.css                    # Variables CSS OBS + utilidades visuales
    │   ├── layout.tsx                     # Root layout + PWA + service worker
    │   ├── page.tsx                       # Redirect → /control
    │   ├── control/
    │   │   ├── page.tsx                   # Interfaz de operador (3 paneles OBS)
    │   │   └── types/
    │   │       └── page.tsx               # Gestor tipos fuentes personalizadas
    │   ├── display/
    │   │   ├── page.tsx                   # Salida 1920×1080 Konva (NO TOCAR)
    │   │   └── cam/
    │   │       └── [id]/
    │   │           └── page.tsx           # Stream cámara individual para OBS
    │   ├── cam/
    │   │   ├── page.tsx                   # Hub cámaras (lista disponibles + QR)
    │   │   ├── stream/
    │   │   │   └── page.tsx               # Captura/stream cámara (dispositivo móvil)
    │   │   └── view/
    │   │       └── [camId]/
    │   │           └── page.tsx           # Visor cámara remota (WebRTC)
    │   ├── settings/
    │   │   └── page.tsx                   # Página ajustes
    │   └── api/
    │       ├── local-ip/
    │       │   └── route.ts               # GET → { ips, httpsPort, caCertUrl }
    │       ├── ca-cert/
    │       │   └── route.ts               # GET → Descarga church-obs-ca.crt
    │       └── source-types/
    │           ├── route.ts               # GET lista / POST crear-actualizar
    │           └── [id]/
    │               └── route.ts           # DELETE tipo por ID
    └── components/
        ├── control/                       # Paneles de la interfaz de operador
        │   ├── TransmitCenter.tsx         # Indicador EN VIVO + timer + botón CORTAR
        │   ├── LivePreview.tsx            # iframe del display + estado detallado
        │   ├── BanderaPanel.tsx           # Editor bandera TV (título/subtítulo/estilo)
        │   ├── PDFPanel.tsx               # Upload PDF + control de páginas
        │   ├── VideoPanel.tsx             # URL de video + opciones autoplay/loop
        │   ├── CameraPanel.tsx            # Selector cámara WebRTC para transmisión
        │   ├── CamerasPanel.tsx           # Gestor lista de cámaras disponibles
        │   ├── CustomPanel.tsx            # Renderizador HTML dinámico con campos JSON
        │   ├── CustomTypeManager.tsx      # CRUD de tipos personalizados (UI)
        │   ├── ScenesPanel.tsx            # Gestor escenas (crear, listar, cargar)
        │   ├── ScenePreview.tsx           # Vista previa de escena seleccionada
        │   ├── SourcesPanel.tsx           # Lista y edición de fuentes/capas de escena
        │   ├── CanvasLayoutEditor.tsx     # Editor visual de posición/tamaño (drag)
        │   ├── PanelResizer.tsx           # Componente redimensionador de paneles
        │   ├── sceneTypes.ts              # Tipos Scene, SceneSource, SourceType
        │   ├── SlidePanel.tsx             # Slides legacy (NO TOCAR)
        │   └── LowerThirdPanel.tsx        # Lower third legacy (NO TOCAR)
        └── display/                       # Capas de renderizado Konva (NO TOCAR)
            ├── KonvaBandera.tsx           # Bandera TV animada en canvas
            ├── KonvaPDFViewer.tsx         # PDF renderizado en canvas
            ├── KonvaVideoLayer.tsx        # Video en canvas
            ├── KonvaTextSlide.tsx         # Texto/slide en canvas
            ├── CameraLayer.tsx            # Stream WebRTC en canvas (NO TOCAR)
            ├── LowerThird.tsx             # Lower third legacy
            └── SlideView.tsx              # Slide legacy
```

---

## Tipos principales (`src/types/index.ts`)

```typescript
type ContentType =
  | 'none'
  | 'lower-third'
  | 'pdf'
  | 'video'
  | 'text'
  | 'slide'
  | 'camera'   // Stream WebRTC de cámara
  | 'custom'   // Overlay HTML personalizado
  | 'multi'    // Modo multi-layer (varias fuentes simultáneas)

type BanderaStyle = 'news' | 'modern' | 'church'

interface DisplayState {
  mode: ContentType
  isLive: boolean
  bandera: BanderaContent | null
  pdf: PDFContent | null
  video: VideoContent | null
  text: TextContent | null
  slide: SlideData | null
  camera: CameraContent | null
  lastUpdated: number
  layers?: ActiveLayer[]   // Solo cuando mode === 'multi'
}

interface BanderaContent {
  title: string
  subtitle: string
  style: BanderaStyle
  primaryColor: string
  accentColor: string
  badge?: string
}

interface PDFContent {
  data: string       // base64
  currentPage: number
  totalPages: number
  fileName: string
}

interface VideoContent {
  src: string
  type: 'url' | 'local'
  autoplay: boolean
  loop: boolean
}

interface CameraContent {
  camId: string
  label: string
}

interface TextContent {
  content: string
  fontSize?: number
  textAlign?: 'left' | 'center' | 'right'
  color?: string
}

// Posición y tamaño en canvas 1920×1080
interface SourceTransform {
  x: number   // left
  y: number   // top
  w: number   // ancho
  h: number   // alto
}

// Capa individual en modo multi
interface ActiveLayer {
  sourceId: string
  type: Exclude<ContentType, 'none' | 'multi'>
  zIndex: number                 // 0 = fondo, mayor = frente
  bandera?: BanderaContent
  pdf?: PDFContent
  video?: VideoContent
  text?: TextContent
  camera?: CameraContent
  transform?: SourceTransform    // undefined = full canvas (0,0,1920,1080)
}

// Participante WebRTC (cámara activa)
interface CameraParticipant {
  camId: string
  name: string
  socketId: string
  viewerCount: number
  audioEnabled: boolean
  videoEnabled: boolean
  joinedAt: number
}
```

---

## Sistema de escenas y fuentes (`sceneTypes.ts`)

Las escenas se almacenan en **localStorage** bajo la clave `viwerDnp_scenes`.

```typescript
// src/components/control/sceneTypes.ts

type BuiltinSourceType = 'lower-third' | 'pdf' | 'video' | 'camera'
type SourceType = BuiltinSourceType | 'custom'

interface SceneSource {
  id: string
  type: SourceType
  name: string
  visible: boolean
  // Datos por tipo integrado:
  bandera?: BanderaContent
  pdf?: PDFContent
  video?: VideoContent
  camera?: CameraContent
  // Datos para tipo personalizado:
  customTypeId?: string              // ID del CustomSourceType
  customValues?: Record<string, string>
  transform?: SourceTransform        // undefined = full canvas
}

interface Scene {
  id: string
  name: string
  sources: SceneSource[]
}
```

### Tipos de fuentes personalizadas (CustomSourceType)
- Persistidos en `data/source-types.json` (server-side vía API REST)
- Cada tipo define campos editables y un template HTML con placeholders `{{$json.KEY}}`
- Ejemplo de template: `<div style='font-size:{{$json.tamano}}px'>{{$json.mensaje}}</div>`
- CRUD en `/control/types` mediante `CustomTypeManager.tsx`

---

## Eventos Socket.IO

### Cliente → Servidor

| Evento | Payload | Descripción |
|--------|---------|-------------|
| `transmit-content` | `{ type, bandera?, pdf?, video?, text?, slide?, camera? }` | Activar contenido en pantalla |
| `transmit-layers` | `{ layers: ActiveLayer[] }` | Transmitir múltiples capas (modo multi) |
| `cut-transmission` | — | Cortar señal (mode = 'none') |
| `update-pdf-page` | `{ currentPage, sourceId? }` | Cambiar página PDF |
| `update-video` | `Partial<VideoContent>` | Actualizar propiedades de video |
| `show-lower-third` | `{ title, subtitle }` | Lower third legacy |
| `hide-lower-third` | — | Ocultar lower third legacy |
| `show-slide` | `{ content, index }` | Slide legacy |
| `hide-slide` | — | Ocultar slide legacy |
| `cam-join` | `{ camId, name }` | Registrar cámara WebRTC en servidor |
| `cam-leave` | `{ camId }` | Desregistrar cámara |
| `cam-view` | `{ camId }` | Espectador se conecta a cámara |
| `cam-unview` | `{ camId }` | Espectador se desconecta de cámara |
| `cam-offer` | `{ to, offer }` | Relay señalización WebRTC (SDP offer) |
| `cam-answer` | `{ to, answer }` | Relay señalización WebRTC (SDP answer) |
| `cam-ice` | `{ to, candidate }` | Relay señalización WebRTC ICE candidate |
| `cam-media-state` | `{ camId, audio, video }` | Estado audio/video de la cámara |

### Servidor → Cliente

| Evento | Payload | Descripción |
|--------|---------|-------------|
| `display-state-full` | `DisplayState` | Estado completo al conectar |
| `display-sync` | `Partial<DisplayState>` | Sincronización al cambiar modo |
| `display-update` | `Partial<DisplayState>` | Actualización parcial (ej: cambio de página) |
| `cam-list` | `CameraParticipant[]` | Lista de cámaras disponibles |
| `cam-viewer-joined` | `{ viewerSocketId }` | Nuevo espectador conectado |
| `cam-viewer-count` | `{ count }` | Contador de espectadores actualizado |
| `cam-viewer-left` | `{ viewerSocketId }` | Espectador desconectado |
| `cam-offer` | `{ from, offer }` | WebRTC offer (relay) |
| `cam-answer` | `{ from, answer }` | WebRTC answer (relay) |
| `cam-ice` | `{ from, candidate }` | WebRTC ICE candidate (relay) |

---

## API Routes (REST)

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/local-ip` | IPs locales IPv4, `httpsPort`, `caCertUrl` |
| `GET` | `/api/ca-cert` | Descarga `church-obs-ca.crt` para instalar en móviles |
| `GET` | `/api/source-types` | Lista todos los `CustomSourceType[]` |
| `POST` | `/api/source-types` | Crea o actualiza un tipo (upsert por ID) |
| `DELETE` | `/api/source-types/[id]` | Elimina tipo por ID |

---

## Diseño visual — Estilo OBS Studio

### Paleta de colores
```css
--obs-bg:         #111118   /* Fondo principal */
--obs-panel:      #181825   /* Paneles laterales */
--obs-surface:    #1e1e2e   /* Superficies */
--obs-surface-2:  #242436   /* Superficie elevada */
--color-live:     #e94560   /* Rojo EN VIVO */
--color-accent:   #6366f1   /* Indigo acento */
--text-primary:   #e4e4f0
--text-secondary: #64748b
--text-muted:     #3a3a5c
```

### Fuentes
- UI: `Inter` (Google Fonts)
- Monoespaciado (timers, código): `JetBrains Mono`

### Clases CSS OBS personalizadas
- `.obs-dock-header` — Barra superior de cada panel estilo dock
- `.obs-section-label` — Etiqueta de sección 10px uppercase
- `.obs-divider` — Separador 1px con fade en los extremos
- `.obs-panel` — Panel con sombra interna OBS
- `.live-glow` — Glow rojo para elementos EN VIVO
- `.accent-glow` — Glow indigo para elementos de acento
- `.btn-primary` / `.btn-danger` / `.btn-live` — Botones de acción
- `.input-field` — Input estilo OBS

### Layout de `/control`
```
┌──────────────────────────────────────────────────────────────┐
│  Header 52px: Logo OBS · Badge EN VIVO · Socket · Ver display │
├──────────────────┬───────────────────────┬───────────────────┤
│ Panel Izquierdo  │   Panel Central       │  Panel Derecho    │
│ 360px #181825    │   flex-1 #111118      │  280px #181825    │
│ ▣ Tabs:          │   ⏺ Transmisión       │  👁 Preview       │
│  • Bandera       │   [Indicador EN VIVO] │  [iframe display] │
│  • PDF           │   [Timer mono]        │  [Estado actual]  │
│  • Video         │   [Btn CORTAR]        │  [Info Socket]    │
│  • Cámara        │                       │                   │
│  • Escenas       │                       │                   │
│  • Fuentes       │                       │                   │
│ ▣ [Contenido tab]│                       │                   │
├──────────────────┴───────────────────────┴───────────────────┤
│  Status bar 36px: ● EN VIVO / Sin señal · Socket · 1920×1080 │
└──────────────────────────────────────────────────────────────┘
```

---

## Reglas de desarrollo

### NO tocar jamás
- `server.ts` — lógica de Socket.IO, relay WebRTC y estado del servidor
- `src/types/index.ts` — contratos de datos globales
- `src/app/display/page.tsx` — salida Konva (1920×1080)
- `src/components/display/Konva*.tsx` — capas de renderizado canvas
- `src/components/display/CameraLayer.tsx` — capa WebRTC canvas
- `src/components/control/LowerThirdPanel.tsx` — legacy
- `src/components/control/SlidePanel.tsx` — legacy
- `src/components/control/sceneTypes.ts` — contratos de escenas (solo lectura)

### Convenciones
- Estilos con `style={{}}` inline para componentes de control (evita conflictos Tailwind)
- Clases Tailwind solo para utilidades simples (spacing, flex, grid, etc.)
- Variables CSS `--obs-*` y `--color-live` para colores consistentes
- Animaciones vía keyframes en `tailwind.config.ts`
- pdfjs siempre con importación dinámica: `await import('pdfjs-dist')`
- Konva y CameraLayer siempre con `dynamic()` y `{ ssr: false }`
- CustomSourceType se persiste en servidor (API REST), no en localStorage
- Escenas (Scene/SceneSource) se persisten en localStorage del cliente

---

## Problema conocido: SWC corrupto

El binario `node_modules/@next/swc-linux-x64-gnu/next-swc.linux-x64-gnu.node`
puede quedar truncado si la descarga falla (WiFi lento). Síntoma: `pnpm dev` crashea
con exit code 135 (SIGBUS) sin mensaje.

**Solución inmediata (sin internet):**
```bash
rm node_modules/@next/swc-linux-x64-gnu/next-swc.linux-x64-gnu.node
pnpm dev   # Next.js cae back a Babel automáticamente
```

**Solución definitiva (con buena conexión):**
```bash
pnpm add @next/swc-linux-x64-gnu@15.5.12 --force
```

---

## URLs de desarrollo

| URL | Descripción |
|-----|-------------|
| `http://localhost:3000/control` | Interfaz de operador |
| `http://localhost:3000/display` | Salida OBS Browser Source |
| `http://localhost:3000/cam` | Hub de cámaras WebRTC |
| `http://localhost:3000/settings` | Ajustes |
| `https://[IP-LOCAL]:3443/cam/stream` | Captura cámara (móvil, requiere CA instalado) |

**Configuración OBS Browser Source:**
- URL: `http://localhost:3000/display`
- Width: `1920` / Height: `1080`
- Chroma key: `#00FF00`

**Para usar cámaras desde móvil:**
1. Abrir `http://localhost:3000/cam` en el PC
2. Escanear QR con el celular (URL HTTPS con IP local)
3. Instalar el certificado CA descargando desde `/api/ca-cert`
4. Abrir `https://[IP]:3443/cam/stream` en el móvil
