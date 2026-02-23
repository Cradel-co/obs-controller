# 02 — Servidor (server.ts)

## Responsabilidades

`server.ts` es el punto de entrada de la aplicacion. Combina en un unico proceso:

1. Servidor HTTP en el puerto 3000 (Next.js + Socket.IO)
2. Servidor HTTPS en el puerto 3443 (para camaras moviles que necesitan `getUserMedia`)
3. Instancia Socket.IO sobre ambos servidores
4. Estado global `DisplayState` (en memoria)
5. Relay de senializacion WebRTC para camaras

---

## Estado global (en memoria)

```typescript
let state: DisplayState = {
  mode: 'none',
  isLive: false,
  bandera: null,
  pdf: null,
  video: null,
  text: null,
  slide: null,
  camera: null,
  layers: undefined,   // solo cuando mode === 'multi'
  lastUpdated: Date.now(),
}
```

Este objeto se mantiene en RAM. Al reinicar el servidor, el estado vuelve a `mode: 'none'`.
No hay persistencia del estado de transmision entre reinicios.

---

## Registro de camaras WebRTC (en memoria)

```typescript
const cameras: Map<string, CameraParticipant> = new Map()
// clave: camId (string definido por el operador)
// valor: { camId, name, socketId, viewerCount, audioEnabled, videoEnabled, joinedAt }
```

---

## Tabla de eventos Socket.IO recibidos (cliente → servidor)

### Eventos de transmision de contenido

| Evento | Payload | Accion del servidor |
|--------|---------|---------------------|
| `transmit-content` | `{ type: ContentType, bandera?, pdf?, video?, text?, slide?, camera? }` | Actualiza `state` con el tipo y contenido, broadcast completo |
| `transmit-layers` | `{ layers: ActiveLayer[] }` | `state.mode = 'multi'`, `state.layers = layers`, broadcast |
| `cut-transmission` | — | `state.mode = 'none'`, `state.isLive = false`, broadcast |
| `update-pdf-page` | `{ currentPage: number, sourceId?: string }` | Actualiza pagina PDF en estado, `display-update` parcial |
| `update-video` | `Partial<VideoContent>` | Actualiza propiedades de video en estado |
| `show-lower-third` | `{ title: string, subtitle: string }` | Legacy: activa lower-third |
| `hide-lower-third` | — | Legacy: oculta lower-third |
| `show-slide` | `{ content: string, index: number }` | Legacy: activa slide |
| `hide-slide` | — | Legacy: oculta slide |

### Eventos de camaras WebRTC

| Evento | Payload | Accion del servidor |
|--------|---------|---------------------|
| `cam-join` | `{ camId: string, name: string }` | Registra camara en `cameras` Map |
| `cam-leave` | `{ camId: string }` | Elimina camara del Map |
| `cam-view` | `{ camId: string }` | Incrementa `viewerCount`, reenvio de offer al visualizador |
| `cam-unview` | `{ camId: string }` | Decrementa `viewerCount` |
| `cam-offer` | `{ camId: string, offer: RTCSessionDescriptionInit }` | Relay offer camara → visualizador |
| `cam-answer` | `{ camId: string, answer: RTCSessionDescriptionInit }` | Relay answer visualizador → camara |
| `cam-ice` | `{ camId: string, candidate: RTCIceCandidateInit, direction: 'cam'|'viewer' }` | Relay ICE candidate en direccion correcta |
| `cam-media-state` | `{ camId: string, audioEnabled: boolean, videoEnabled: boolean }` | Actualiza estado audio/video de camara, broadcast `cam-list` |

---

## Tabla de eventos Socket.IO emitidos (servidor → cliente)

| Evento | Payload | Cuando |
|--------|---------|--------|
| `display-state-full` | `DisplayState` | Al conectar un nuevo cliente, y tras cada cambio de modo |
| `display-sync` | `Partial<DisplayState>` | Compatibilidad legacy (enviado junto con `display-state-full`) |
| `display-update` | `Partial<DisplayState>` | Updates incrementales (ej: cambio de pagina PDF sin cambio de modo) |
| `cam-list` | `CameraParticipant[]` | Tras cam-join, cam-leave o cam-media-state: lista de camaras activas |
| `cam-viewer-joined` | `{ viewerSocketId: string }` | A la camara: un nuevo visualizador solicito el stream |
| `cam-offer` | `{ offer: RTCSessionDescriptionInit, viewerSocketId: string }` | Relay al visualizador |
| `cam-answer` | `{ answer: RTCSessionDescriptionInit }` | Relay a la camara |
| `cam-ice` | `{ candidate: RTCIceCandidateInit }` | Relay ICE candidate |

---

## Certificados TLS

Al iniciar, el servidor invoca `ensureCerts(dataDir)` de `src/lib/certManager.ts`.
Esta funcion:

1. Verifica si existen certificados en `{dataDir}/.cert/`
2. Si no existen o las IPs locales cambiaron → regenera CA + server cert
3. El HTTPS server usa `key` y `cert` del cert de servidor
4. La ruta al CA cert se expone como `CA_CERT_PATH` (variable de proceso)

`dataDir` es:
- En Electron: `userData` del sistema operativo
- En modo CLI/dev: directorio actual (`process.cwd()`)

---

## Puertos y variables de entorno

| Variable | Default | Descripcion |
|----------|---------|-------------|
| `PORT` | 3000 | Puerto HTTP |
| `HTTPS_PORT` | 3443 | Puerto HTTPS |
| `APP_DATA_PATH` | `process.cwd()` | Directorio de datos (certificados, etc.) |
| `CA_CERT_PATH` | (set internamente) | Path al CA cert .crt para la API `/api/ca-cert` |

---

## Ver tambien

- [01-arquitectura.md](01-arquitectura.md) — Diagrama del sistema completo
- [07-tipos-typescript.md](07-tipos-typescript.md) — DisplayState y tipos de eventos
- [09-camaras-webrtc.md](09-camaras-webrtc.md) — Flujo WebRTC detallado
- [11-certificados-ssl.md](11-certificados-ssl.md) — certManager.ts en detalle
