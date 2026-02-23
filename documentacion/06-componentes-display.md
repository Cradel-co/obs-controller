# 06 — Componentes de display (Konva)

**ADVERTENCIA: No modificar ningun archivo de `src/components/display/` sin entender
completamente el sistema de coordenadas Konva y el flujo de Socket.IO.**

Todos los componentes de esta carpeta se importan dinamicamente en `src/app/display/page.tsx`
con `dynamic(..., { ssr: false })` para evitar errores de SSR con canvas.

---

## Sistema de coordenadas

El canvas de Konva opera en coordenadas absolutas `1920x1080`.
El Stage de Konva se escala al tamano real de la ventana manteniendo el aspect ratio.

```typescript
// Escala calculada en display/page.tsx:
const scale = Math.min(windowW / 1920, windowH / 1080)
// Aplicada al Stage de Konva como scaleX/scaleY
```

Todos los componentes posicionan su contenido en coordenadas 1920x1080.

---

## KonvaBandera.tsx

**Proposito:** Renderiza la bandera TV (lower-third animada) en el canvas.

**Implementacion:** Canvas 2D HTML (no Konva internamente, sino un `<canvas>` dentro
de un Group de Konva o como elemento HTML superpuesto).

**Layout de la bandera:**
```
┌──────────────────────────────────────────────────┐
│ ████ TITULO TITULO TITULO              [BADGE]   │
│ ████ Subtitulo subtitulo subtitulo               │
└──────────────────────────────────────────────────┘
  8px  ← barra color primario
       ← linea gradiente acento en el borde superior
```

**Dimensiones:**
- Ancho: 55% del stage (aprox 1056px)
- Alto: ~140px
- Posicion Y: bottom - 60px - 140px (franja inferior izquierda)

**Animacion:**
- Entrada: slide desde izquierda (-ancho → 0) en 700ms cubic-bezier
- Salida: slide hacia izquierda en 400ms
- Implementada con CSS animation o requestAnimationFrame

**Estilos segun BanderaStyle:**
- `news`: Estilo noticioso (colores intensos, tipografia bold)
- `modern`: Estilo minimalista (glassmorphism, gradientes suaves)
- `church`: Estilo eclesiastico (colores elegantes, fuente serif)

**Props recibidas (via DisplayState):**
```typescript
bandera: BanderaContent = {
  title: string
  subtitle: string
  style: 'news' | 'modern' | 'church'
  primaryColor: string
  accentColor: string
  badge?: string
}
```

---

## KonvaPDFViewer.tsx

**Proposito:** Renderiza la pagina actual de un PDF en el canvas.

**Implementacion:**
- Usa `pdfjs-dist` cargado dinamicamente:
  ```typescript
  const pdfjs = await import('/pdf.min.mjs' /* webpackIgnore: true */)
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
  ```
- Renderiza la pagina a un canvas offscreen
- Copia el resultado al canvas de Konva

**Flujo de renderizado:**
1. Recibe `PDFContent.data` (base64) → convierte a Uint8Array
2. `pdfjs.getDocument(data)` → documento
3. `doc.getPage(currentPage)` → pagina
4. Renderiza a canvas offscreen con viewport escalado
5. Dibuja en el canvas de Konva con centrado horizontal/vertical

**Ajuste de escala:**
La pagina se escala para caber en el stage con un margen del 5%:
```typescript
const scale = Math.min(
  (stageW * 0.95) / viewport.width,
  (stageH * 0.95) / viewport.height
)
```

**Actualizacion de pagina:**
Escucha el evento `display-update` de Socket.IO para cambiar `currentPage`
sin remontar el componente completo.

---

## KonvaVideoLayer.tsx

**Proposito:** Reproduce video HTML5 en el canvas.

**Implementacion:**
- Crea un elemento `<video>` HTML
- Configura `src`, `autoplay`, `loop`, `muted` segun `VideoContent`
- Posiciona el video sobre el canvas con CSS absoluto
- El video NO es parte del canvas de Konva (es un elemento DOM superpuesto)

**Props recibidas (via DisplayState):**
```typescript
video: VideoContent = {
  src: string
  type: 'url' | 'local'
  autoplay: boolean
  loop: boolean
}
```

**Dimensiones:** Cubre todo el stage (1920x1080 escalado).

---

## KonvaTextSlide.tsx

**Proposito:** Renderiza texto libre en el canvas.

**Implementacion:** Canvas 2D con:
- Fuente configurable (`TextContent.fontSize`, default 48px)
- Alineacion configurable (`TextContent.textAlign`)
- Color configurable (`TextContent.color`, default blanco)
- Wrap automatico de lineas
- Animacion fade-in 400ms

**Props recibidas (via DisplayState):**
```typescript
text: TextContent = {
  content: string
  fontSize?: number
  textAlign?: 'left' | 'center' | 'right'
  color?: string
}
```

---

## CameraLayer.tsx

**Proposito:** Renderiza el stream WebRTC de una camara movil en el canvas.

**Flujo de negociacion WebRTC:**
```
1. Componente monta → socket.emit('cam-view', { camId })
2. Servidor notifica a la camara: 'cam-viewer-joined'
3. Camara crea RTCPeerConnection → offer → socket.emit('cam-offer')
4. CameraLayer recibe offer → crea RTCPeerConnection → answer
5. socket.emit('cam-answer', { answer, camId })
6. Intercambio de ICE candidates via 'cam-ice'
7. Stream establecido → se asigna a <video>.srcObject
```

**Buffer de ICE candidates:**
Los ICE candidates que llegan antes de que `remoteDescription` este
configurada se guardan en un buffer y se aplican despues.

**Elemento de video:**
Un `<video>` HTML posicionado sobre el canvas, cubriendo todo el stage.
No es parte del Stage de Konva.

**Parametros RTCPeerConnection:**
```typescript
{ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }
```

**Props recibidas (via DisplayState):**
```typescript
camera: CameraContent = {
  camId: string
  label: string
}
```

---

## LowerThird.tsx (LEGACY — NO TOCAR)

Implementacion anterior de bandera TV.
Solo mantener compatibilidad con estados legacy de `mode === 'lower-third'`
si es necesario. No agregar funcionalidad.

---

## SlideView.tsx (LEGACY — NO TOCAR)

Implementacion anterior del sistema de slides.
No modificar. Si hay bugs, documentar pero no reparar sin revision completa.

---

## Modo multi-layer

Cuando `displayState.mode === 'multi'`, `display/page.tsx` renderiza
todas las capas de `displayState.layers` ordenadas por `zIndex`:

```typescript
[...displayState.layers]
  .sort((a, b) => a.zIndex - b.zIndex)
  .map(layer => {
    const style = layer.transform
      ? {
          position: 'absolute',
          left: `${(layer.transform.x / 1920) * containerW}px`,
          top: `${(layer.transform.y / 1080) * containerH}px`,
          width: `${(layer.transform.w / 1920) * containerW}px`,
          height: `${(layer.transform.h / 1080) * containerH}px`,
        }
      : { position: 'absolute', inset: 0 }  // full canvas

    return <div key={layer.sourceId} style={style}>
      {renderLayerByType(layer)}
    </div>
  })
```

---

## Ver tambien

- [01-arquitectura.md](01-arquitectura.md) — Modos de contenido y flujo de datos
- [03-paginas.md](03-paginas.md) — Pagina /display completa
- [09-camaras-webrtc.md](09-camaras-webrtc.md) — Protocolo WebRTC detallado
