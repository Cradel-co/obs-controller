'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { io, Socket } from 'socket.io-client'

function genCamId(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36)
}

export default function CamStreamPage() {
  const [name, setName] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [viewerCount, setViewerCount] = useState(0)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [camId] = useState(() => genCamId())

  const socketRef = useRef<Socket | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map())

  const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }]

  const createPeerForViewer = useCallback((viewerSocketId: string, socket: Socket) => {
    const pc = new RTCPeerConnection({
      iceServers,
      bundlePolicy:         'max-bundle',
      rtcpMuxPolicy:        'require',
      iceCandidatePoolSize: 10,
    })
    peersRef.current.set(viewerSocketId, pc)

    // Agregar tracks del stream local
    streamRef.current?.getTracks().forEach(track => {
      pc.addTrack(track, streamRef.current!)
    })

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        socket.emit('cam-ice', { to: viewerSocketId, candidate: e.candidate })
      }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        peersRef.current.delete(viewerSocketId)
      }
    }

    pc.createOffer().then(offer => {
      pc.setLocalDescription(offer)
      socket.emit('cam-offer', { to: viewerSocketId, offer })
    }).catch(err => console.error('[WebRTC] offer error', err))

    return pc
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const socket: Socket = io({ path: '/socket.io' })
    socketRef.current = socket

    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))

    socket.on('cam-viewer-joined', ({ viewerSocketId }: { viewerSocketId: string }) => {
      if (streamRef.current) {
        createPeerForViewer(viewerSocketId, socket)
      }
    })

    socket.on('cam-viewer-left', ({ viewerSocketId }: { viewerSocketId: string }) => {
      const pc = peersRef.current.get(viewerSocketId)
      if (pc) { pc.close(); peersRef.current.delete(viewerSocketId) }
    })

    socket.on('cam-answer', ({ from, answer }: { from: string; answer: RTCSessionDescriptionInit }) => {
      const pc = peersRef.current.get(from)
      if (pc) pc.setRemoteDescription(new RTCSessionDescription(answer))
    })

    socket.on('cam-ice', ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = peersRef.current.get(from)
      if (pc) pc.addIceCandidate(new RTCIceCandidate(candidate))
    })

    socket.on('cam-viewer-count', ({ count }: { count: number }) => {
      setViewerCount(count)
    })

    return () => {
      socket.disconnect()
      peersRef.current.forEach(pc => pc.close())
      peersRef.current.clear()
    }
  }, [createPeerForViewer])

  async function handleStart() {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      socketRef.current?.emit('cam-join', { camId, name: name.trim() || 'Cámara' })
      setStreaming(true)
      setViewerCount(0)
    } catch (err) {
      setError('No se pudo acceder a la cámara/micrófono. Verifica los permisos.')
      console.error('[CamStream]', err)
    }
  }

  function handleStop() {
    socketRef.current?.emit('cam-leave', { camId })
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    peersRef.current.forEach(pc => pc.close())
    peersRef.current.clear()
    if (videoRef.current) videoRef.current.srcObject = null
    setStreaming(false)
    setViewerCount(0)
  }

  function handleToggleAudio() {
    const newVal = !audioEnabled
    setAudioEnabled(newVal)
    streamRef.current?.getAudioTracks().forEach(t => { t.enabled = newVal })
    socketRef.current?.emit('cam-media-state', { camId, audio: newVal, video: videoEnabled })
  }

  function handleToggleVideo() {
    const newVal = !videoEnabled
    setVideoEnabled(newVal)
    streamRef.current?.getVideoTracks().forEach(t => { t.enabled = newVal })
    socketRef.current?.emit('cam-media-state', { camId, audio: audioEnabled, video: newVal })
  }

  const viewUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/cam/view/${camId}`
    : `/cam/view/${camId}`

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0d0d14',
      color: '#e4e4f0',
      fontFamily: "'Inter', sans-serif",
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '24px 16px',
      gap: 20,
    }}>
      {/* Header */}
      <div style={{ textAlign: 'center', paddingBottom: 4 }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: 'rgba(99,102,241,0.12)',
          border: '1px solid rgba(99,102,241,0.25)',
          borderRadius: 999, padding: '4px 14px', marginBottom: 12,
        }}>
          <span style={{ fontSize: 12 }}>📹</span>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#818cf8', letterSpacing: '0.08em' }}>PUBLICADOR DE CÁMARA</span>
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0, color: '#e4e4f0' }}>
          Church OBS · Cámara
        </h1>
        <p style={{ fontSize: 12, color: '#3a3a5c', marginTop: 4 }}>
          Transmite tu cámara al sistema de control
        </p>
      </div>

      {/* Estado conexión */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6,
        fontSize: 11, color: connected ? '#34d399' : '#ef4444',
      }}>
        <span style={{
          width: 6, height: 6, borderRadius: '50%',
          background: connected ? '#34d399' : '#ef4444',
          display: 'inline-block',
        }} />
        {connected ? 'Servidor conectado' : 'Conectando...'}
      </div>

      {/* Formulario inicio */}
      {!streaming && (
        <div style={{
          width: '100%', maxWidth: 400,
          background: '#181825',
          border: '1px solid rgba(255,255,255,0.07)',
          borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column', gap: 14,
        }}>
          <label style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
            Nombre de la cámara
          </label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Ej: Cámara Principal"
            onKeyDown={e => e.key === 'Enter' && handleStart()}
            style={{
              background: '#111118', border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 8, padding: '10px 14px', color: '#e4e4f0',
              fontSize: 14, outline: 'none', width: '100%', boxSizing: 'border-box',
            }}
          />
          {error && (
            <p style={{ fontSize: 11, color: '#ef4444', margin: 0 }}>{error}</p>
          )}
          <button
            onClick={handleStart}
            disabled={!connected}
            style={{
              padding: '12px 0', borderRadius: 10,
              background: connected ? 'linear-gradient(135deg, #6366f1, #a855f7)' : '#242436',
              border: 'none', color: '#fff', fontSize: 14, fontWeight: 700,
              cursor: connected ? 'pointer' : 'not-allowed',
              transition: 'opacity 0.2s',
            }}
          >
            Iniciar transmisión
          </button>
        </div>
      )}

      {/* Vista previa y controles */}
      {streaming && (
        <div style={{
          width: '100%', maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 14,
        }}>
          {/* Badge EN VIVO + viewer count */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'rgba(233,69,96,0.12)',
              border: '1px solid rgba(233,69,96,0.35)',
              borderRadius: 999, padding: '4px 12px',
            }}>
              <span style={{
                width: 7, height: 7, borderRadius: '50%', background: '#e94560',
                display: 'inline-block', animation: 'pulse 1.2s ease-in-out infinite',
              }} />
              <span style={{ fontSize: 11, fontWeight: 800, color: '#e94560', letterSpacing: '0.1em' }}>
                EN VIVO
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              👁 {viewerCount} viewer{viewerCount !== 1 ? 's' : ''}
            </div>
          </div>

          {/* Video preview */}
          <div style={{
            position: 'relative', borderRadius: 12, overflow: 'hidden',
            background: '#000', aspectRatio: '16/9',
            border: '2px solid rgba(233,69,96,0.3)',
            boxShadow: '0 0 20px rgba(233,69,96,0.1)',
          }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            {!videoEnabled && (
              <div style={{
                position: 'absolute', inset: 0,
                background: 'rgba(0,0,0,0.85)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 40,
              }}>
                📵
              </div>
            )}
          </div>

          {/* Controles A/V */}
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={handleToggleAudio}
              style={{
                flex: 1, padding: '10px 0', borderRadius: 10,
                background: audioEnabled ? 'rgba(52,211,153,0.1)' : 'rgba(239,68,68,0.1)',
                border: `1px solid ${audioEnabled ? 'rgba(52,211,153,0.3)' : 'rgba(239,68,68,0.3)'}`,
                color: audioEnabled ? '#34d399' : '#ef4444',
                fontSize: 13, fontWeight: 600, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
            >
              <span>{audioEnabled ? '🎙' : '🔇'}</span>
              <span>{audioEnabled ? 'Audio activo' : 'Silenciado'}</span>
            </button>
            <button
              onClick={handleToggleVideo}
              style={{
                flex: 1, padding: '10px 0', borderRadius: 10,
                background: videoEnabled ? 'rgba(52,211,153,0.1)' : 'rgba(239,68,68,0.1)',
                border: `1px solid ${videoEnabled ? 'rgba(52,211,153,0.3)' : 'rgba(239,68,68,0.3)'}`,
                color: videoEnabled ? '#34d399' : '#ef4444',
                fontSize: 13, fontWeight: 600, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
            >
              <span>{videoEnabled ? '📹' : '📷'}</span>
              <span>{videoEnabled ? 'Video activo' : 'Sin video'}</span>
            </button>
          </div>

          {/* URL del viewer */}
          <div style={{
            background: '#111118', border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 10, padding: '12px 14px',
          }}>
            <p style={{ fontSize: 10, color: '#3a3a5c', fontWeight: 700, letterSpacing: '0.08em', marginBottom: 6 }}>
              URL PARA OBS BROWSER SOURCE
            </p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{
                flex: 1, fontSize: 11, color: '#818cf8',
                fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {viewUrl}
              </span>
              <button
                onClick={() => navigator.clipboard.writeText(viewUrl)}
                style={{
                  flexShrink: 0, padding: '5px 10px', borderRadius: 6,
                  background: 'rgba(99,102,241,0.15)',
                  border: '1px solid rgba(99,102,241,0.3)',
                  color: '#818cf8', fontSize: 11, cursor: 'pointer',
                }}
              >
                Copiar
              </button>
            </div>
          </div>

          {/* Detener */}
          <button
            onClick={handleStop}
            style={{
              padding: '12px 0', borderRadius: 10,
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.3)',
              color: '#ef4444', fontSize: 14, fontWeight: 700, cursor: 'pointer',
            }}
          >
            Detener transmisión
          </button>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  )
}
