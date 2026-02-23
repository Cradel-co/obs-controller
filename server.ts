import { createServer as createHttpServer } from 'http'
import { createServer as createHttpsServer } from 'https'
import { parse } from 'url'
import next from 'next'
import { Server as SocketIOServer } from 'socket.io'
import os from 'os'
import type { DisplayState, BanderaContent, PDFContent, VideoContent, TextContent, SlideData, CameraContent, CameraParticipant, ActiveLayer } from './src/types'
import { ensureCerts } from './src/lib/certManager'

const dev = process.env.NODE_ENV !== 'production'
const port = parseInt(process.env.PORT || '3000', 10)
const httpsPort = parseInt(process.env.HTTPS_PORT || '3443', 10)

const app = next({ dev, hostname: '0.0.0.0', port })
const handle = app.getRequestHandler()

function getLocalIP(): string {
  const interfaces = os.networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address
      }
    }
  }
  return 'localhost'
}

app.prepare().then(async () => {
  async function requestHandler(req: Parameters<typeof handle>[0], res: Parameters<typeof handle>[1]) {
    try {
      const parsedUrl = parse(req.url!, true)
      await handle(req, res, parsedUrl)
    } catch (err) {
      console.error('Error handling request:', req.url, err)
      res.statusCode = 500
      res.end('Internal server error')
    }
  }

  const httpServer = createHttpServer(requestHandler)

  // Certificado TLS con CA propia y SANs de IP local — se regenera si cambia la red
  const dataDir = process.env.APP_DATA_PATH || process.cwd()
  const { key: tlsKey, cert: tlsCert, caCertPath } = await ensureCerts(dataDir)
  process.env.CA_CERT_PATH = caCertPath   // lo lee la API route /api/ca-cert

  const httpsServer = createHttpsServer({ key: tlsKey, cert: tlsCert }, requestHandler)

  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
    // 50 MB para soportar PDF base64 (~13 MB por cada 10 MB de PDF)
    maxHttpBufferSize: 50 * 1024 * 1024,
  })
  // Compartir Socket.IO en el servidor HTTPS también
  io.attach(httpsServer)

  // ── Registro de cámaras WebRTC ────────────────────────────────────────────
  const cameras = new Map<string, CameraParticipant & { socketId: string }>()

  function broadcastCamList() {
    io.emit('cam-list', Array.from(cameras.values()))
  }

  let state: DisplayState = {
    mode: 'none',
    isLive: true,
    bandera: null,
    pdf: null,
    video: null,
    text: null,
    slide: null,
    camera: null,
    lastUpdated: Date.now(),
    layers: [],
  }

  function broadcast() {
    state = { ...state, lastUpdated: Date.now() }
    io.emit('display-state-full', state)
    // Compatibilidad con clientes legacy
    io.emit('display-update', state)
  }

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`)

    // Sincronizar estado completo al nuevo cliente
    socket.emit('display-state-full', state)
    socket.emit('display-sync', state)
    socket.emit('cam-list', Array.from(cameras.values()))

    // ─── Eventos nuevos ────────────────────────────────────────────────────────

    socket.on('transmit-content', (data: {
      type: DisplayState['mode']
      bandera?: BanderaContent
      pdf?: PDFContent
      video?: VideoContent
      text?: TextContent
      slide?: SlideData
      camera?: CameraContent
    }) => {
      state = {
        ...state,
        mode: data.type,
        isLive: true,
        bandera: data.bandera ?? state.bandera,
        pdf: data.pdf ?? state.pdf,
        video: data.video ?? state.video,
        text: data.text ?? state.text,
        slide: data.slide ?? state.slide,
        camera: data.camera ?? state.camera,
      }
      broadcast()
    })

    socket.on('transmit-layers', (data: { layers: ActiveLayer[] }) => {
      state = { ...state, mode: 'multi', isLive: true, layers: data.layers }
      broadcast()
    })

    socket.on('cut-transmission', () => {
      state = { ...state, mode: 'none', layers: [] }
      broadcast()
    })

    socket.on('update-pdf-page', (data: { currentPage: number; sourceId?: string }) => {
      if (state.pdf) {
        state = {
          ...state,
          pdf: { ...state.pdf, currentPage: data.currentPage },
        }
      }
      if (state.mode === 'multi' && state.layers) {
        state = {
          ...state,
          layers: state.layers.map(l =>
            l.pdf && (data.sourceId ? l.sourceId === data.sourceId : l.type === 'pdf')
              ? { ...l, pdf: { ...l.pdf, currentPage: data.currentPage } }
              : l
          ),
        }
      }
      broadcast()
    })

    socket.on('update-video', (data: Partial<VideoContent>) => {
      if (state.video) {
        state = {
          ...state,
          video: { ...state.video, ...data },
        }
        broadcast()
      }
    })

    // ─── Eventos legacy (LowerThirdPanel / SlidePanel existentes) ─────────────

    socket.on('show-lower-third', (data: { title: string; subtitle: string }) => {
      state = {
        ...state,
        mode: 'lower-third',
        isLive: true,
        bandera: {
          title: data.title,
          subtitle: data.subtitle,
          style: 'church',
          primaryColor: '#6366f1',
          accentColor: '#a855f7',
        },
      }
      broadcast()
    })

    socket.on('hide-lower-third', () => {
      state = { ...state, mode: 'none' }
      broadcast()
    })

    socket.on('show-slide', (data: { content: string; index: number }) => {
      state = {
        ...state,
        mode: 'slide',
        isLive: true,
        slide: data,
      }
      broadcast()
    })

    socket.on('hide-slide', () => {
      state = { ...state, mode: 'none' }
      broadcast()
    })

    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`)
      // Limpiar cámara si era un phone
      const entry = Array.from(cameras.entries()).find(([, cam]) => cam.socketId === socket.id)
      if (entry) {
        const [camId] = entry
        cameras.delete(camId)
        // Auto-cortar si esta cámara estaba en vivo
        if (state.mode === 'camera' && state.camera?.camId === camId) {
          state = { ...state, mode: 'none' }
          broadcast()
        }
        broadcastCamList()
      }
    })

    // ── Cámaras WebRTC ──────────────────────────────────────────────────────

    socket.on('cam-join', ({ camId, name }: { camId: string; name: string }) => {
      cameras.set(camId, {
        camId, name, socketId: socket.id,
        viewerCount: 0, audioEnabled: true, videoEnabled: true, joinedAt: Date.now(),
      })
      broadcastCamList()
    })

    socket.on('cam-leave', ({ camId }: { camId: string }) => {
      cameras.delete(camId)
      // Auto-cortar si esta cámara estaba en vivo
      if (state.mode === 'camera' && state.camera?.camId === camId) {
        state = { ...state, mode: 'none' }
        broadcast()
      }
      broadcastCamList()
    })

    socket.on('cam-view', ({ camId }: { camId: string }) => {
      const cam = cameras.get(camId)
      if (!cam) return
      cam.viewerCount++
      socket.to(cam.socketId).emit('cam-viewer-joined', { viewerSocketId: socket.id })
      socket.to(cam.socketId).emit('cam-viewer-count', { count: cam.viewerCount })
      broadcastCamList()
    })

    socket.on('cam-unview', ({ camId }: { camId: string }) => {
      const cam = cameras.get(camId)
      if (!cam) return
      cam.viewerCount = Math.max(0, cam.viewerCount - 1)
      socket.to(cam.socketId).emit('cam-viewer-left', { viewerSocketId: socket.id })
      socket.to(cam.socketId).emit('cam-viewer-count', { count: cam.viewerCount })
      broadcastCamList()
    })

    // Relay de señalización WebRTC (sin inspeccionar el payload)
    socket.on('cam-offer',  ({ to, offer }: { to: string; offer: unknown })     => socket.to(to).emit('cam-offer',  { from: socket.id, offer }))
    socket.on('cam-answer', ({ to, answer }: { to: string; answer: unknown })   => socket.to(to).emit('cam-answer', { from: socket.id, answer }))
    socket.on('cam-ice',    ({ to, candidate }: { to: string; candidate: unknown }) => socket.to(to).emit('cam-ice', { from: socket.id, candidate }))

    socket.on('cam-media-state', ({ camId, audio, video }: { camId: string; audio: boolean; video: boolean }) => {
      const cam = cameras.get(camId)
      if (cam) {
        cam.audioEnabled = audio
        cam.videoEnabled = video
        broadcastCamList()
      }
    })
  })

  httpServer.listen(port, '0.0.0.0', () => {
    const localIP = getLocalIP()
    console.log(`\n  ✓ Church OBS Controller`)
    console.log(`  Local:   http://localhost:${port}/control`)
    console.log(`  Red:     http://${localIP}:${port}/control`)
    console.log(`  Display: http://localhost:${port}/display`)
    console.log(`  Cámara:  https://${localIP}:${httpsPort}/cam  ← celular\n`)
  })

  httpsServer.listen(httpsPort, '0.0.0.0', () => {
    const localIP = getLocalIP()
    console.log(`  HTTPS:   https://${localIP}:${httpsPort} (cámara móvil)`)
  })
})
