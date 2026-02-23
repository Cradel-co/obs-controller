'use client'

import { useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import type { CameraContent } from '@/types'

interface Props {
  camera: CameraContent
}

export default function CameraLayer({ camera }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const socketRef = useRef<Socket | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  // Buffer para candidatos que llegan antes de que setRemoteDescription complete
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([])

  const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }]

  useEffect(() => {
    if (!camera?.camId) return

    const socket: Socket = io({ path: '/socket.io' })
    socketRef.current = socket

    socket.on('connect', () => {
      socket.emit('cam-view', { camId: camera.camId })
    })

    socket.on('cam-offer', async ({ from, offer }: { from: string; offer: RTCSessionDescriptionInit }) => {
      // Cerrar conexión anterior y limpiar buffer
      pcRef.current?.close()
      pendingCandidatesRef.current = []

      const pc = new RTCPeerConnection({ iceServers })
      pcRef.current = pc

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socket.emit('cam-ice', { to: from, candidate: e.candidate })
        }
      }

      pc.ontrack = (e) => {
        // Jitter buffer mínimo: reproducir lo antes posible
        if ('playoutDelayHint' in e.receiver) {
          (e.receiver as unknown as { playoutDelayHint: number }).playoutDelayHint = 0
        }
        if (videoRef.current && e.streams[0]) {
          videoRef.current.srcObject = e.streams[0]
          videoRef.current.play().catch(() => {})
        }
      }

      // PRIMERO setear remote description
      await pc.setRemoteDescription(new RTCSessionDescription(offer))

      // Ahora agregar los candidatos que llegaron mientras esperábamos
      const buffered = pendingCandidatesRef.current.splice(0)
      for (const c of buffered) {
        try { await pc.addIceCandidate(new RTCIceCandidate(c)) } catch { /* ignorar */ }
      }

      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      socket.emit('cam-answer', { to: from, answer })
    })

    socket.on('cam-ice', ({ candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = pcRef.current
      // Si la remote description aún no está seteada, bufferear el candidato
      if (!pc || pc.remoteDescription === null) {
        pendingCandidatesRef.current.push(candidate)
        return
      }
      pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => { /* ignorar */ })
    })

    return () => {
      socket.emit('cam-unview', { camId: camera.camId })
      socket.disconnect()
      pcRef.current?.close()
      pcRef.current = null
      pendingCandidatesRef.current = []
    }
  }, [camera.camId]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      background: 'transparent',
    }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
        }}
      />
    </div>
  )
}
