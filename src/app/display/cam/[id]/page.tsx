'use client'

import { useEffect, useRef, useState } from 'react'
import { use } from 'react'
import { io, Socket } from 'socket.io-client'

type ConnectionStatus = 'connecting' | 'waiting' | 'streaming' | 'error'

export default function CamDisplayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: camId } = use(params)

  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const socketRef = useRef<Socket | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)

  useEffect(() => {
    const socket: Socket = io({ path: '/socket.io', transports: ['websocket'] })
    socketRef.current = socket

    socket.on('connect', () => {
      setStatus('waiting')
      socket.emit('cam-view', { camId })
    })

    socket.on('disconnect', () => {
      setStatus('error')
    })

    // Recibir oferta del phone → responder
    socket.on('cam-offer', async ({ from, offer }: { from: string; offer: RTCSessionDescriptionInit }) => {
      const pc = new RTCPeerConnection({
        iceServers:           [],           // LAN: host candidates son suficientes
        bundlePolicy:         'max-bundle', // audio+video en un solo canal ICE
        rtcpMuxPolicy:        'require',    // RTCP en el mismo puerto que RTP
        iceCandidatePoolSize: 10,           // pre-recolectar candidates antes de la oferta
      })
      pcRef.current = pc

      pc.ontrack = (e) => {
        if ('playoutDelayHint' in e.receiver) {
          (e.receiver as unknown as { playoutDelayHint: number }).playoutDelayHint = 0
        }
        if (videoRef.current && e.streams[0]) {
          videoRef.current.srcObject = e.streams[0]
          videoRef.current.play().catch(() => {})
          setStatus('streaming')
        }
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socket.emit('cam-ice', { to: from, candidate: e.candidate })
        }
      }

      await pc.setRemoteDescription(new RTCSessionDescription(offer))
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      socket.emit('cam-answer', { to: from, answer })
    })

    // Recibir ICE candidates del phone
    socket.on('cam-ice', ({ candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = pcRef.current
      if (pc) {
        pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {})
      }
    })

    return () => {
      socket.emit('cam-unview', { camId })
      socket.disconnect()
      socketRef.current = null
      pcRef.current?.close()
      pcRef.current = null
    }
  }, [camId])

  const statusLabel: Record<ConnectionStatus, string> = {
    connecting: 'Conectando...',
    waiting: 'Esperando cámara...',
    streaming: 'En vivo',
    error: 'Sin conexión',
  }

  const statusColor: Record<ConnectionStatus, string> = {
    connecting: '#64748b',
    waiting: '#f59e0b',
    streaming: '#34d399',
    error: '#e94560',
  }

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      background: '#000000',
      overflow: 'hidden',
      position: 'relative',
    }}>
      <video
        ref={videoRef}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
        }}
        autoPlay
        playsInline
        muted={false}
      />

      {/* Indicador de estado en esquina */}
      <div style={{
        position: 'absolute',
        bottom: 12,
        right: 14,
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        background: 'rgba(0,0,0,0.55)',
        backdropFilter: 'blur(6px)',
        borderRadius: 999,
        padding: '4px 10px',
        border: `1px solid ${statusColor[status]}40`,
      }}>
        <span style={{
          width: 6, height: 6,
          borderRadius: '50%',
          background: statusColor[status],
          display: 'inline-block',
          animation: status === 'streaming' ? 'dot-blink 2s ease-in-out infinite' : 'none',
        }} />
        <span style={{
          fontSize: 11,
          fontFamily: "'JetBrains Mono', monospace",
          color: statusColor[status],
          fontWeight: 600,
        }}>
          {camId} · {statusLabel[status]}
        </span>
      </div>

      <style>{`
        @keyframes dot-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  )
}
