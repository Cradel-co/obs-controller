# 01 — Arquitectura del sistema

## Diagrama general

```
┌─────────────────────────────────────────────────────────────────┐
│  server.ts  (Node.js: HTTP :3000 + HTTPS :3443 + Socket.IO)     │
│                                                                  │
│  ┌─────────────────────┐    ┌──────────────────────────────┐    │
│  │  Next.js App Router │    │  Socket.IO Server             │    │
│  │                     │    │                              │    │
│  │  /control           │◄──►│  Estado global DisplayState  │    │
│  │  /display           │    │  Eventos tiempo real         │    │
│  │  /cam               │    │  Relay WebRTC (cam)          │    │
│  │  /settings          │    │                              │    │
│  │  /api/*             │    └──────────────────────────────┘    │
│  └─────────────────────┘                                        │
└─────────────────────────────────────────────────────────────────┘

Cliente /control  ────emit────►  Servidor  ────broadcast────►  Cliente /display
  (Operador)                   (DisplayState)               (OBS Browser Source)

Cliente /cam (movil)  ──cam-join──►  Servidor  ──relay──►  Cliente /display
  (Camara WebRTC)                    (ICE relay)          (CameraLayer WebRTC)
```

---

## Flujo de datos principal

```
1. Operador configura contenido en /control
   └── Selecciona escena (localStorage)
   └── Selecciona fuente (BanderaPanel, PDFPanel, VideoPanel, etc.)
   └── Edita parametros del contenido

2. Presiona "Transmitir" (o arrastra slider en studio mode)
   └── socket.emit('transmit-content', { type, bandera?, pdf?, video?, ... })

3. Servidor recibe y actualiza estado global
   └── state.mode = type
   └── state.bandera / pdf / video / camera = payload
   └── socket.broadcast('display-state-full', state)

4. /display recibe estado y renderiza
   └── React reacciona a nuevo DisplayState
   └── Segun mode: activa capa Konva correspondiente
   └── Canvas 1920x1080 visible en pantalla / OBS
```

---

## Modos de contenido (ContentType)

| Modo | Descripcion | Componente en /display |
|------|-------------|------------------------|
| `none` | Sin senial activa | Fondo verde chroma (#00FF00) |
| `lower-third` | Bandera TV (titulo/subtitulo) | KonvaBandera.tsx |
| `pdf` | Presentacion PDF | KonvaPDFViewer.tsx |
| `video` | Video por URL | KonvaVideoLayer.tsx |
| `text` | Texto libre | KonvaTextSlide.tsx |
| `slide` | Slide legacy | SlideView.tsx (NO TOCAR) |
| `camera` | Camara movil WebRTC | CameraLayer.tsx |
| `custom` | Overlay HTML personalizado | dangerouslySetInnerHTML |
| `multi` | Multiples capas simultaneas | Todas las capas por zIndex |

---

## Modo multi-layer

Cuando `mode === 'multi'`, el estado contiene un array `layers: ActiveLayer[]`.
Cada capa tiene su propio tipo, contenido y transformacion (x, y, w, h en coordenadas 1920x1080).

```
layers ordenadas por zIndex (0 = fondo, mayor = encima):

zIndex 0 → video (fondo completo)
zIndex 5 → pdf (esquina superior derecha, 800x600)
zIndex 10 → bandera TV (franja inferior, 1920x140)
```

El operador configura esto en CanvasLayoutEditor en /control.

---

## Puertos

| Puerto | Protocolo | Uso |
|--------|-----------|-----|
| 3000 | HTTP | Next.js + Socket.IO (principal) |
| 3443 | HTTPS | Conexiones desde camaras moviles (requieren HTTPS para getUserMedia) |

---

## Entorno Electron (opcional)

En modo Electron, el proceso principal (`electron/main.ts`) spawnea `server.js`
como proceso hijo y abre una BrowserWindow apuntando a `http://localhost:3000/control`.
El PATH de datos de la app (`userData`) se pasa como `APP_DATA_PATH` para
almacenar certificados TLS de forma persistente.

---

## Ver tambien

- [02-servidor.md](02-servidor.md) — Implementacion de server.ts en detalle
- [03-paginas.md](03-paginas.md) — Descripcion de cada pagina
- [07-tipos-typescript.md](07-tipos-typescript.md) — Tipos ContentType y DisplayState
