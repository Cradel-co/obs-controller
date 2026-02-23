'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { io, Socket } from 'socket.io-client'

export default function CamPage() {
  const [joined, setJoined] = useState(false)
  const [camId, setCamId] = useState('')
  const [name, setName] = useState('')
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment')
  const [viewerCount, setViewerCount] = useState(0)
  const [error, setError] = useState('')
  const [showMenu, setShowMenu] = useState(false)
  const [torchEnabled, setTorchEnabled] = useState(false)
  const [showLinkModal, setShowLinkModal] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)

  const socketRef = useRef<Socket | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map())

  // Setear srcObject cuando el video element aparece en el DOM (joined → true)
  useEffect(() => {
    if (joined && videoRef.current && localStreamRef.current) {
      videoRef.current.srcObject = localStreamRef.current
    }
  }, [joined])

  const createPeer = useCallback((viewerSocketId: string) => {
    const pc = new RTCPeerConnection({
      iceServers:           [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
      bundlePolicy:         'max-bundle',
      rtcpMuxPolicy:        'require',
      iceCandidatePoolSize: 10,
    })

    const stream = localStreamRef.current
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0]
      const videoTrack = stream.getVideoTracks()[0]

      if (audioTrack) {
        pc.addTransceiver(audioTrack, {
          direction: 'sendonly',
          sendEncodings: [{ maxBitrate: 32_000 }],
          streams: [stream],
        })
      }

      if (videoTrack) {
        videoTrack.contentHint = 'motion'
        const vt = pc.addTransceiver(videoTrack, {
          direction: 'sendonly',
          sendEncodings: [{
            maxBitrate:      12_000_000,
            maxFramerate:    60,
            priority:        'high',
            networkPriority: 'high',
          }],
          streams: [stream],
        })

        try {
          const caps = RTCRtpSender.getCapabilities('video')
          if (caps) {
            // Baseline (42e0xx) → sin B-frames → menor latencia de encoder
            const h264Base = caps.codecs.filter(
              c => c.mimeType === 'video/H264' && /profile-level-id=42e0/i.test(c.sdpFmtpLine ?? '')
            )
            const rest = caps.codecs.filter(c => c.mimeType !== 'video/H264')
            // Si hay baseline disponible, usarlo primero; si no, dejar browser elegir
            if (h264Base.length) vt.setCodecPreferences([...h264Base, ...rest])
          }
        } catch { /* browser sin soporte */ }
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        socketRef.current?.emit('cam-ice', { to: viewerSocketId, candidate: e.candidate })
      }
    }

    peersRef.current.set(viewerSocketId, pc)
    return pc
  }, [])

  useEffect(() => {
    if (!joined) return

    const socket: Socket = io({ path: '/socket.io', transports: ['websocket'] })
    socketRef.current = socket

    socket.emit('cam-join', { camId, name })

    socket.on('cam-viewer-joined', async ({ viewerSocketId }: { viewerSocketId: string }) => {
      const pc = createPeer(viewerSocketId)
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      socket.emit('cam-offer', { to: viewerSocketId, offer })
    })

    socket.on('cam-viewer-left', ({ viewerSocketId }: { viewerSocketId: string }) => {
      const pc = peersRef.current.get(viewerSocketId)
      if (pc) {
        pc.close()
        peersRef.current.delete(viewerSocketId)
      }
    })

    socket.on('cam-answer', async ({ from, answer }: { from: string; answer: RTCSessionDescriptionInit }) => {
      const pc = peersRef.current.get(from)
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(answer))
    })

    socket.on('cam-ice', async ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = peersRef.current.get(from)
      if (pc) await pc.addIceCandidate(new RTCIceCandidate(candidate))
    })

    socket.on('cam-viewer-count', ({ count }: { count: number }) => {
      setViewerCount(count)
    })

    return () => {
      socket.emit('cam-leave', { camId })
      socket.disconnect()
      socketRef.current = null
      peersRef.current.forEach(pc => pc.close())
      peersRef.current.clear()
    }
  }, [joined, camId, name, createPeer])

  async function handleConnect() {
    if (!camId.trim() || !name.trim()) {
      setError('Ingresa un ID de cámara y un nombre.')
      return
    }
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width:     { ideal: 1920 },
          height:    { ideal: 1080 },
          frameRate: { ideal: 30  },
        },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl:  false,
          channelCount:     1,
        },
      })
      localStreamRef.current = stream
      setJoined(true)
    } catch (err) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Tu browser bloqueó el acceso porque la URL es HTTP. Usá la URL HTTPS que aparece en el panel de Cámaras del control (puerto 3443).')
        return
      }
      const e = err as DOMException
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        setError('Permiso denegado — tocá "Permitir" cuando el browser pida acceso a cámara/micrófono.')
      } else if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
        setError('No se encontró cámara o micrófono en este dispositivo.')
      } else if (e.name === 'NotReadableError' || e.name === 'TrackStartError') {
        setError('La cámara está siendo usada por otra app. Cerrá las otras apps y volvé a intentar.')
      } else if (e.name === 'OverconstrainedError') {
        setError('La cámara no soporta la resolución pedida. Intentá desde otro navegador.')
      } else {
        setError(`Error: ${e.name} — ${e.message}`)
      }
    }
  }

  function handleDisconnect() {
    localStreamRef.current?.getTracks().forEach(t => t.stop())
    localStreamRef.current = null
    setJoined(false)
    setViewerCount(0)
  }

  function toggleAudio() {
    const stream = localStreamRef.current
    if (!stream) return
    const track = stream.getAudioTracks()[0]
    if (track) {
      track.enabled = !audioEnabled
      setAudioEnabled(!audioEnabled)
      socketRef.current?.emit('cam-media-state', { camId, audio: !audioEnabled, video: videoEnabled })
    }
  }

  function toggleVideo() {
    const stream = localStreamRef.current
    if (!stream) return
    const track = stream.getVideoTracks()[0]
    if (track) {
      track.enabled = !videoEnabled
      setVideoEnabled(!videoEnabled)
      socketRef.current?.emit('cam-media-state', { camId, audio: audioEnabled, video: !videoEnabled })
    }
  }

  function getViewLink(): string {
    if (typeof window === 'undefined') return ''
    return `${window.location.origin}/cam/view/${camId}`
  }

  async function shareLink() {
    const url = getViewLink()
    if (navigator.share) {
      try {
        await navigator.share({ title: `Cámara ${name}`, url })
        return
      } catch { /* usuario canceló */ }
    }
    // fallback: copiar al portapapeles
    try {
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    } catch { /* ignorar */ }
  }

  async function toggleTorch() {
    const stream = localStreamRef.current
    if (!stream) return
    const track = stream.getVideoTracks()[0]
    if (!track) return
    try {
      const next = !torchEnabled
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] })
      setTorchEnabled(next)
    } catch {
      // Linterna no soportada en este dispositivo
    }
  }

  async function switchCamera() {
    const newFacing = facingMode === 'user' ? 'environment' : 'user'
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: newFacing,
          width:     { ideal: 1920, min: 1280 },
          height:    { ideal: 1080, min: 720  },
          frameRate: { ideal: 60,   min: 30   },
        },
        audio: false,
      })
      const newVideoTrack = newStream.getVideoTracks()[0]
      peersRef.current.forEach(pc => {
        const sender = pc.getSenders().find(s => s.track?.kind === 'video')
        if (sender && newVideoTrack) sender.replaceTrack(newVideoTrack)
      })
      localStreamRef.current?.getVideoTracks().forEach(t => t.stop())
      const combinedStream = new MediaStream([
        ...( localStreamRef.current?.getAudioTracks() ?? [] ),
        ...newStream.getVideoTracks(),
      ])
      localStreamRef.current = combinedStream
      if (videoRef.current) videoRef.current.srcObject = combinedStream
      setFacingMode(newFacing)
    } catch {
      setError('No se pudo cambiar de cámara.')
    }
  }

  // ─── Estilos del formulario de login ───────────────────────────────────────
  const s = {
    root: {
      minHeight: '100dvh',
      background: '#0d0d14',
      color: '#e4e4f0',
      fontFamily: "'Inter', system-ui, sans-serif",
      display: 'flex',
      flexDirection: 'column' as const,
      alignItems: 'center',
      justifyContent: 'flex-start',
      padding: '24px 16px',
      gap: 20,
    },
    card: {
      width: '100%',
      maxWidth: 420,
      background: '#181825',
      borderRadius: 16,
      border: '1px solid rgba(255,255,255,0.07)',
      padding: 20,
    },
    label: {
      fontSize: 11,
      fontWeight: 600,
      color: '#64748b',
      textTransform: 'uppercase' as const,
      letterSpacing: '0.08em',
      marginBottom: 6,
      display: 'block',
    },
    input: {
      width: '100%',
      background: '#13131f',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 8,
      padding: '10px 12px',
      color: '#e4e4f0',
      fontSize: 15,
      outline: 'none',
      boxSizing: 'border-box' as const,
      marginBottom: 14,
    },
    btnPrimary: {
      width: '100%',
      padding: '13px 0',
      background: 'linear-gradient(135deg, #6366f1, #a855f7)',
      border: 'none',
      borderRadius: 10,
      color: '#fff',
      fontSize: 15,
      fontWeight: 700,
      cursor: 'pointer',
      marginTop: 4,
    },
  }

  // ─── Botón circular ────────────────────────────────────────────────────────
  function circleBtn(bg: string, size = 60) {
    return {
      width: size,
      height: size,
      borderRadius: '50%',
      background: bg,
      border: 'none',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 24,
      flexShrink: 0,
      WebkitTapHighlightColor: 'transparent',
    } as React.CSSProperties
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  if (joined) {
    return (
      <div style={{
        position: 'fixed',
        inset: 0,
        background: '#000',
        overflow: 'hidden',
        fontFamily: "'Inter', system-ui, sans-serif",
      }}>
        {/* Video fullscreen */}
        <video
          ref={videoRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
          autoPlay
          playsInline
          muted
        />

        {/* Modal Ver Enlace */}
        {showLinkModal && (
          <div
            onClick={() => setShowLinkModal(false)}
            style={{
              position: 'absolute', inset: 0, zIndex: 30,
              display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start',
              padding: '80px 20px 0',
            }}
          >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                background: 'rgba(18,18,28,0.96)',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 18,
                padding: '18px 18px 16px',
                width: '100%',
                maxWidth: 340,
                boxShadow: '0 8px 40px rgba(0,0,0,0.7)',
              }}
            >
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <span style={{ fontSize: 16, fontWeight: 700, color: '#e4e4f0' }}>Ver Enlace</span>
                <button
                  onClick={() => setShowLinkModal(false)}
                  style={{
                    background: 'rgba(255,255,255,0.08)', border: 'none',
                    borderRadius: '50%', width: 28, height: 28,
                    color: '#94a3b8', fontSize: 16, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >×</button>
              </div>

              {/* URL box */}
              <div style={{
                background: '#0d0d14',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 10,
                padding: '14px 48px 14px 14px',
                position: 'relative',
              }}>
                <p style={{
                  fontFamily: 'monospace', fontSize: 14, color: '#e4e4f0',
                  wordBreak: 'break-all', margin: 0, lineHeight: 1.5,
                }}>
                  {getViewLink()}
                </p>
                {/* Botón compartir */}
                <button
                  onClick={shareLink}
                  style={{
                    position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                    background: linkCopied ? 'rgba(52,211,153,0.15)' : 'rgba(99,102,241,0.15)',
                    border: linkCopied ? '1px solid rgba(52,211,153,0.4)' : '1px solid rgba(99,102,241,0.4)',
                    borderRadius: 8, width: 32, height: 32,
                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  {linkCopied ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#818cf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
                      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
                      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
                    </svg>
                  )}
                </button>
              </div>

              {/* Hint */}
              <p style={{ fontSize: 11, color: '#3a3a5c', marginTop: 10, textAlign: 'center' }}>
                Abrí este enlace en OBS Browser Source para ver la cámara
              </p>
            </div>
          </div>
        )}

        {/* Badge EN VIVO / STANDBY — parte superior */}
        <div style={{
          position: 'absolute',
          top: 24,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          zIndex: 10,
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 14px',
            borderRadius: 999,
            background: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(10px)',
            border: viewerCount > 0
              ? '1px solid rgba(233,69,96,0.4)'
              : '1px solid rgba(255,255,255,0.12)',
          }}>
            <span style={{
              width: 7, height: 7, borderRadius: '50%',
              background: viewerCount > 0 ? '#e94560' : '#3a3a5c',
              display: 'inline-block',
              animation: viewerCount > 0 ? 'dot-blink 1.2s ease-in-out infinite' : 'none',
            }} />
            <span style={{
              fontSize: 12, fontWeight: 700,
              color: viewerCount > 0 ? '#e94560' : '#64748b',
            }}>
              {viewerCount > 0 ? 'EN VIVO' : 'STANDBY'}
            </span>
            {viewerCount > 0 && (
              <span style={{ fontSize: 12, color: '#94a3b8' }}>
                · {viewerCount} obs.
              </span>
            )}
          </div>
        </div>

        {/* Overlay inferior: nombre + botones */}
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 10,
          background: 'linear-gradient(to bottom, transparent, rgba(0,0,0,0.8))',
          padding: '60px 24px 44px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
        }}>
          {/* Nombre / ID */}
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>
            <span style={{ color: '#a5b4fc', fontWeight: 600 }}>{name}</span>
            {' · '}
            <span style={{ fontFamily: 'monospace', color: '#6366f1' }}>/{camId}</span>
          </p>

          {/* Botones circulares */}
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>

            {/* Menú desplegable (aparece encima) */}
            {showMenu && (
              <div style={{
                position: 'absolute',
                bottom: 'calc(100% + 12px)',
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'rgba(15,15,25,0.97)',
                backdropFilter: 'blur(16px)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 16,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                minWidth: 220,
                boxShadow: '0 -8px 32px rgba(0,0,0,0.6)',
              }}>
                <p style={{ fontSize: 10, fontWeight: 700, color: '#3a3a5c', letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 8px' }}>
                  Configuración
                </p>

                {/* Linterna */}
                <button
                  onClick={() => { toggleTorch(); setShowMenu(false) }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '12px 14px', borderRadius: 10,
                    background: torchEnabled ? 'rgba(251,191,36,0.12)' : 'rgba(255,255,255,0.04)',
                    border: torchEnabled ? '1px solid rgba(251,191,36,0.3)' : '1px solid rgba(255,255,255,0.07)',
                    cursor: 'pointer', width: '100%', textAlign: 'left',
                  }}
                >
                  <span style={{ fontSize: 22 }}>🔦</span>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: torchEnabled ? '#fbbf24' : '#e4e4f0', margin: 0 }}>
                      Linterna
                    </p>
                    <p style={{ fontSize: 11, color: '#3a3a5c', margin: 0 }}>
                      {torchEnabled ? 'Encendida' : 'Apagada'}
                    </p>
                  </div>
                  {/* Toggle visual */}
                  <div style={{
                    width: 38, height: 22, borderRadius: 999, position: 'relative',
                    background: torchEnabled ? '#fbbf24' : 'rgba(255,255,255,0.1)',
                    border: torchEnabled ? '1px solid rgba(251,191,36,0.6)' : '1px solid rgba(255,255,255,0.15)',
                    transition: 'background 0.2s',
                    flexShrink: 0,
                  }}>
                    <span style={{
                      position: 'absolute',
                      top: 2, left: torchEnabled ? 18 : 2,
                      width: 16, height: 16, borderRadius: '50%',
                      background: '#fff',
                      transition: 'left 0.2s',
                      display: 'block',
                    }} />
                  </div>
                </button>

                {/* Cambiar cámara */}
                <button
                  onClick={() => { switchCamera(); setShowMenu(false) }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '12px 14px', borderRadius: 10,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    cursor: 'pointer', width: '100%', textAlign: 'left',
                  }}
                >
                  <span style={{ fontSize: 22 }}>🔄</span>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#e4e4f0', margin: 0 }}>
                      Cambiar cámara
                    </p>
                    <p style={{ fontSize: 11, color: '#3a3a5c', margin: 0 }}>
                      {facingMode === 'environment' ? 'Usando trasera → cambiar a frontal' : 'Usando frontal → cambiar a trasera'}
                    </p>
                  </div>
                </button>

                {/* Ver enlace */}
                <button
                  onClick={() => { setShowMenu(false); setShowLinkModal(true) }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '12px 14px', borderRadius: 10,
                    background: 'rgba(99,102,241,0.06)',
                    border: '1px solid rgba(99,102,241,0.15)',
                    cursor: 'pointer', width: '100%', textAlign: 'left',
                  }}
                >
                  <span style={{ fontSize: 22 }}>🔗</span>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#a5b4fc', margin: 0 }}>
                      Ver enlace
                    </p>
                    <p style={{ fontSize: 11, color: '#3a3a5c', margin: 0 }}>
                      Compartir URL de esta cámara
                    </p>
                  </div>
                </button>
              </div>
            )}

            {/* Fila de botones */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              {/* Micrófono */}
              <button
                style={circleBtn(audioEnabled ? '#22c55e' : 'rgba(255,255,255,0.18)')}
                onClick={toggleAudio}
                title={audioEnabled ? 'Silenciar mic' : 'Activar mic'}
              >
                {audioEnabled ? '🎙' : '🔇'}
              </button>

              {/* Cámara ON/OFF */}
              <button
                style={circleBtn(videoEnabled ? '#22c55e' : 'rgba(255,255,255,0.18)')}
                onClick={toggleVideo}
                title={videoEnabled ? 'Apagar cámara' : 'Encender cámara'}
              >
                📹
              </button>

              {/* Tres puntos */}
              <button
                style={circleBtn(showMenu ? 'rgba(99,102,241,0.7)' : 'rgba(255,255,255,0.14)')}
                onClick={() => setShowMenu(m => !m)}
                title="Más opciones"
              >
                <span style={{ fontSize: 20, letterSpacing: 1, color: '#fff', lineHeight: 1 }}>···</span>
              </button>

              {/* Desconectar */}
              <button
                style={circleBtn('#e94560')}
                onClick={handleDisconnect}
                title="Desconectar"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.42 19.42 0 0 1 4.43 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.34 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.3 9.91"/>
                  <line x1="23" y1="1" x2="1" y2="23"/>
                </svg>
              </button>
            </div>
          </div>
        </div>

        <style>{`
          @keyframes dot-blink {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
          }
        `}</style>
      </div>
    )
  }

  return (
    <div style={s.root}>
      {/* Cabecera */}
      <div style={{ textAlign: 'center', width: '100%', maxWidth: 420 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 4 }}>
          <div style={{
            width: 24, height: 24, borderRadius: 6,
            background: 'linear-gradient(135deg, #6366f1, #a855f7)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 9, fontWeight: 700, color: '#fff',
          }}>OBS</div>
          <span style={{ fontSize: 14, fontWeight: 700, color: '#e4e4f0' }}>Church OBS — Cámara</span>
        </div>
        <p style={{ fontSize: 12, color: '#3a3a5c' }}>Transmisión móvil en vivo</p>
      </div>

      {/* Formulario de conexión */}
      <div style={s.card}>
        <label style={s.label}>ID de cámara</label>
        <input
          style={s.input}
          placeholder="ej: camara1, camara-principal"
          value={camId}
          onChange={e => setCamId(e.target.value.replace(/\s/g, '-').toLowerCase())}
          autoCapitalize="none"
          autoCorrect="off"
        />
        <label style={s.label}>Nombre del ayudante</label>
        <input
          style={s.input}
          placeholder="ej: Juan"
          value={name}
          onChange={e => setName(e.target.value)}
        />
        {error && (
          <p style={{ fontSize: 12, color: '#e94560', marginBottom: 10, marginTop: -8 }}>{error}</p>
        )}
        <button style={s.btnPrimary} onClick={handleConnect}>
          ▶ Conectar como cámara
        </button>
      </div>

      <style>{`
        @keyframes dot-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  )
}
