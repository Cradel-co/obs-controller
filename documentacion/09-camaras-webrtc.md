# 09 — Camaras WebRTC

## Arquitectura

El sistema de camaras usa WebRTC con un servidor de senializacion basado en Socket.IO.
El servidor actua como relay de mensajes SDP e ICE; el video nunca pasa por el servidor.

```
Camara movil (sender)          Servidor (relay)          /display (receiver)
     |                              |                          |
     |── cam-join ─────────────────►|                          |
     |                              |── cam-list ─────────────►|  (operador actualiza UI)
     |                              |                          |
     |                              |◄──── cam-view ───────────|
     |◄── cam-viewer-joined ────────|                          |
     |                              |                          |
     |── cam-offer ────────────────►|── cam-offer ────────────►|
     |◄── cam-answer ───────────────|◄─── cam-answer ──────────|
     |── cam-ice (dir: cam) ───────►|── cam-ice ──────────────►|
     |◄── cam-ice (dir: viewer) ────|◄─── cam-ice ─────────────|
     |                              |                          |
     |══════════════ Stream WebRTC P2P (sin servidor) ════════►|
```

---

## Flujo detallado

### 1. Conexion de la camara movil

El camarografo abre `https://{IP}:3443/cam` desde su celular y:

```typescript
// /cam/page.tsx
const stream = await navigator.mediaDevices.getUserMedia({
  video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
  audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 48000 }
})

socket.emit('cam-join', { camId: 'cam-principal', name: 'Juan' })
```

El servidor registra la camara en el Map de camaras y emite `cam-list` a todos.

### 2. Operador selecciona la camara

En `CameraPanel`, el operador ve la camara en la lista y presiona "Transmitir":

```typescript
socket.emit('transmit-content', {
  type: 'camera',
  camera: { camId: 'cam-principal', label: 'Camara 1' }
})
```

### 3. Display inicia visualizacion

`CameraLayer` en `/display` recibe el nuevo estado y solicita el stream:

```typescript
// CameraLayer.tsx - al montar o cambiar camId
socket.emit('cam-view', { camId: 'cam-principal' })
```

### 4. Negociacion WebRTC

La camara recibe `cam-viewer-joined` y crea la oferta:

```typescript
// /cam/page.tsx - al recibir cam-viewer-joined
const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
stream.getTracks().forEach(track => pc.addTrack(track, stream))

// Configurar codificacion H264 Baseline
const sender = pc.getSenders().find(s => s.track?.kind === 'video')
const params = sender.getParameters()
params.encodings[0].maxBitrate = 12_000_000  // 12 Mbps
// ...perfil H264 Baseline (sin B-frames, baja latencia)

const offer = await pc.createOffer()
await pc.setLocalDescription(offer)
socket.emit('cam-offer', { camId: 'cam-principal', offer })
```

`CameraLayer` recibe la oferta y responde:

```typescript
// CameraLayer.tsx - al recibir cam-offer
const pc = new RTCPeerConnection({ iceServers: [...] })
pc.ontrack = e => { videoElement.srcObject = e.streams[0] }

await pc.setRemoteDescription(offer)
const answer = await pc.createAnswer()
await pc.setLocalDescription(answer)
socket.emit('cam-answer', { camId: 'cam-principal', answer })
```

### 5. Intercambio ICE

Ambos lados envian candidatos ICE via relay:

```typescript
pc.onicecandidate = e => {
  if (e.candidate) {
    socket.emit('cam-ice', {
      camId: 'cam-principal',
      candidate: e.candidate,
      direction: 'cam'   // o 'viewer'
    })
  }
}
```

### 6. Stream establecido

Una vez conectados los ICE, el stream fluye directamente entre camara y display
(peer-to-peer en la LAN, sin pasar por el servidor).

---

## Tabla de eventos Socket.IO de camaras

### Cliente → Servidor

| Evento | Payload | Descripcion |
|--------|---------|-------------|
| `cam-join` | `{ camId: string, name: string }` | Camara se registra al conectar |
| `cam-leave` | `{ camId: string }` | Camara se desconecta |
| `cam-view` | `{ camId: string }` | Visualizador solicita ver camara |
| `cam-unview` | `{ camId: string }` | Visualizador deja de ver |
| `cam-offer` | `{ camId: string, offer: RTCSessionDescriptionInit }` | Camara envia SDP offer |
| `cam-answer` | `{ camId: string, answer: RTCSessionDescriptionInit }` | Visualizador envia SDP answer |
| `cam-ice` | `{ camId, candidate, direction: 'cam'|'viewer' }` | ICE candidate de cualquier lado |
| `cam-media-state` | `{ camId, audioEnabled, videoEnabled }` | Estado audio/video |

### Servidor → Cliente

| Evento | Payload | Descripcion |
|--------|---------|-------------|
| `cam-list` | `CameraParticipant[]` | Lista actualizada de camaras activas |
| `cam-viewer-joined` | `{ viewerSocketId: string }` | Notifica a camara de nuevo visualizador |
| `cam-offer` | `{ offer, viewerSocketId }` | Relay de offer al visualizador |
| `cam-answer` | `{ answer }` | Relay de answer a la camara |
| `cam-ice` | `{ candidate }` | Relay de ICE candidate |

---

## Buffer de ICE candidates

`CameraLayer.tsx` implementa un buffer para ICE candidates que llegan
antes de que `remoteDescription` este configurada:

```typescript
let pendingCandidates: RTCIceCandidateInit[] = []

socket.on('cam-ice', ({ candidate }) => {
  if (pc.remoteDescription) {
    pc.addIceCandidate(new RTCIceCandidate(candidate))
  } else {
    pendingCandidates.push(candidate)
  }
})

// Despues de setRemoteDescription:
pendingCandidates.forEach(c => pc.addIceCandidate(c))
pendingCandidates = []
```

---

## Multiples visualizadores

Una camara puede tener multiples visualizadores simultaneamente.
El servidor mantiene `viewerCount` y el Map de `RTCPeerConnection` en `/cam`
tiene una entrada por cada visualizador conectado.

---

## Requisitos HTTPS

Los navegadores moviles requieren HTTPS para acceder a `getUserMedia`.
Por eso el servidor expone un HTTPS en el puerto 3443 con certificados auto-firmados.

El CA cert debe instalarse en el dispositivo movil antes de conectar.
Ver [11-certificados-ssl.md](11-certificados-ssl.md) para instrucciones de instalacion.

---

## Ver tambien

- [02-servidor.md](02-servidor.md) — Relay WebRTC en server.ts
- [03-paginas.md](03-paginas.md) — Paginas /cam y /settings
- [05-componentes-control.md](05-componentes-control.md) — CameraPanel
- [06-componentes-display.md](06-componentes-display.md) — CameraLayer en /display
- [11-certificados-ssl.md](11-certificados-ssl.md) — Certificados TLS para HTTPS
