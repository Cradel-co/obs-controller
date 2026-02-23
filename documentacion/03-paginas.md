# 03 — Paginas Next.js

## Resumen de paginas

| Ruta | Archivo | Audiencia | Descripcion |
|------|---------|-----------|-------------|
| `/` | `src/app/page.tsx` | — | Redirect a `/control` |
| `/control` | `src/app/control/page.tsx` | Operador | Interfaz principal estilo OBS |
| `/control/types` | `src/app/control/types/page.tsx` | Operador | Gestion de tipos custom |
| `/display` | `src/app/display/page.tsx` | OBS / Pantalla | Salida canvas 1920x1080 |
| `/display/cam/[id]` | `src/app/display/cam/[id]/page.tsx` | (interno) | Visor WebRTC de camara |
| `/cam` | `src/app/cam/page.tsx` | Camarografo movil | Formulario de conexion + stream |
| `/settings` | `src/app/settings/page.tsx` | Operador | Config, QR, camaras, protocolo |

---

## /control — Interfaz del operador

**Archivo:** `src/app/control/page.tsx`
**Audiencia:** Operador de transmision
**URL:** `http://localhost:3000/control`

Layout de tres paneles redimensionables:

```
┌──────────────────────────────────────────────────────────────────┐
│ Header 52px: Logo · Badge EN VIVO · Estado Socket · Ver display  │
├────────────┬──────────────────────────┬──────────────────────────┤
│ Izquierda  │  Centro                  │  Derecha                 │
│ ~200px     │  flex-1                  │  ~380px                  │
│            │                          │                          │
│ ScenesPanel│  TransmitCenter          │  LivePreview             │
│ (escenas)  │  (indicador EN VIVO      │  (iframe /display)       │
│            │   timer, slider)         │                          │
│ SourcesPanel│ CanvasLayoutEditor      │                          │
│ (fuentes   │  (editor layout          │                          │
│  de escena)│   multi-layer)           │                          │
├────────────┴──────────────────────────┴──────────────────────────┤
│ StatusBar 36px: ● EN VIVO / Sin senial · Socket · 1920x1080      │
└──────────────────────────────────────────────────────────────────┘
```

**Estado React principal:**
- `scenes`: Array de Scene (localStorage, clave `viwerDnp_scenes`)
- `activeSceneId`: ID de la escena actualmente seleccionada
- `selectedSourceId`: Fuente seleccionada en la escena activa
- `displayState`: Estado recibido del servidor via Socket.IO
- `studioMode`: Booleano (localStorage, activa modo preview/live)
- `transitionType` / `transitionDuration`: Config de transiciones

**Panel sizes redimensionables:**
Todos persisten en `localStorage`. Se ajustan con `PanelResizer`.

**Tabs de edicion de fuente:**
Cuando el operador selecciona una fuente en `SourcesPanel`, aparece en el
panel izquierdo el editor correspondiente: `BanderaPanel`, `PDFPanel`,
`VideoPanel`, `CameraPanel`, o `CustomPanel`.

**Studio mode:**
Cuando `studioMode = true`, aparece un slider en `TransmitCenter`.
El operador prepara contenido y lo "empuja" a vivo arrastrando el slider
al 98%+. Esto permite preparar la siguiente escena sin interrumpir la actual.

---

## /display — Salida canvas para OBS

**Archivo:** `src/app/display/page.tsx`
**Audiencia:** OBS Studio (Browser Source) o pantalla de proyeccion
**URL:** `http://localhost:3000/display`
**Resolucion:** 1920x1080 (coordenadas internas Konva)

**ADVERTENCIA: No modificar este archivo ni sus componentes hijo.**

Caracteristicas:
- Fondo verde chroma `#00FF00` cuando no hay senial
- Escalado automatico al tamanio de ventana (mantiene aspect ratio 16:9)
- Recibe `DisplayState` via Socket.IO y renderiza la capa correspondiente
- Todos los componentes Konva se importan con `dynamic(..., { ssr: false })`

**Logica de capas segun modo:**
```typescript
if (mode === 'none')         // fondo verde
if (mode === 'lower-third')  // KonvaBandera
if (mode === 'pdf')          // KonvaPDFViewer
if (mode === 'video')        // KonvaVideoLayer
if (mode === 'text')         // KonvaTextSlide
if (mode === 'camera')       // CameraLayer
if (mode === 'custom')       // div con dangerouslySetInnerHTML
if (mode === 'multi')        // todas las capas ordenadas por zIndex
```

---

## /display/cam/[id] — Visor de camara

**Archivo:** `src/app/display/cam/[id]/page.tsx`
**Audiencia:** Renderizado interno cuando `/display` activa CameraLayer
**URL:** (parametro dinamico, ej: `/display/cam/cam-principal`)

Pagina de visor WebRTC que negocia la conexion con la camara movil
usando el relay Socket.IO de `server.ts`. Se carga en un iframe o
directamente segun la implementacion.

---

## /cam — Conexion de camara movil

**Archivo:** `src/app/cam/page.tsx`
**Audiencia:** Camarografo con dispositivo movil
**URL HTTP:** `http://{IP_LOCAL}:3000/cam` (solo para pruebas)
**URL HTTPS:** `https://{IP_LOCAL}:3443/cam` (produccion, requerida para `getUserMedia`)

**Flujo de usuario:**
1. Escanear QR desde `/settings`
2. Instalar certificado CA en el movil (ver [11-certificados-ssl.md](11-certificados-ssl.md))
3. Abrir URL HTTPS
4. Ingresar ID de camara y nombre del camarografo
5. Aceptar permisos de camara y microfono
6. Presionar "Conectar"

**Controles disponibles:**
- Cambio de camara (frontal / trasera)
- Toggle audio (mute/unmute)
- Toggle video (activar/desactivar)
- Control de linterna (torch, si el dispositivo lo soporta)
- Boton "Ver enlace" para copiar la URL del visor

**Indicador de estado:**
- Badge rojo "EN VIVO" con parpadeo cuando `viewerCount > 0`
- Badge gris "STANDBY" cuando nadie ve el stream

**Parametros de codificacion WebRTC:**
```typescript
videoConstraints: {
  width: { ideal: 1920 },
  height: { ideal: 1080 },
  frameRate: { ideal: 30 },
  facingMode: 'environment'
}
// Codificacion H264 Baseline profile (baja latencia, sin B-frames)
// Bitrate video: 12 Mbps max
// Bitrate audio: 32 kbps (mono)
```

---

## /settings — Configuracion

**Archivo:** `src/app/settings/page.tsx`
**Audiencia:** Operador (configuracion inicial y diagnostico)
**URL:** `http://localhost:3000/settings`

**Secciones:**

1. **Conexion desde app movil**
   - Muestra IPs locales del servidor
   - URL HTTP y HTTPS para `/cam`
   - Codigo QR para escanear desde movil

2. **Camaras conectadas**
   - Lista en tiempo real via Socket.IO evento `cam-list`
   - Por cada camara: ID, nombre, estado audio/video, cantidad de visualizadores

3. **Protocolo Socket.IO**
   - Tabla de todos los eventos del sistema (emision y recepcion)
   - Util para debugging

4. **Certificado SSL**
   - Boton de descarga del CA cert (`.crt`)
   - Instrucciones de instalacion para iOS y Android

---

## /control/types — Gestion de tipos personalizados

**Archivo:** `src/app/control/types/page.tsx`
**Audiencia:** Operador (administracion avanzada)
**URL:** `http://localhost:3000/control/types`

Interfaz CRUD para tipos de overlay personalizados.
Ver [10-tipos-personalizados.md](10-tipos-personalizados.md) para detalles.

---

## Ver tambien

- [04-escenas-fuentes.md](04-escenas-fuentes.md) — Sistema de escenas y fuentes en /control
- [05-componentes-control.md](05-componentes-control.md) — Componentes del panel de control
- [06-componentes-display.md](06-componentes-display.md) — Capas de renderizado en /display
- [09-camaras-webrtc.md](09-camaras-webrtc.md) — Flujo completo de camaras WebRTC
