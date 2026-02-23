'use client'

import { useEffect, useRef } from 'react'
import { use } from 'react'
import { io, Socket } from 'socket.io-client'

interface Props {
  params: Promise<{ camId: string }>
}

export default function CamViewPage({ params }: Props) {
  const { camId } = use(params)
  const videoRef = useRef<HTMLVideoElement>(null)
  const socketRef = useRef<Socket | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([])

  const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }]

  useEffect(() => {
    if (!camId) return

    const socket: Socket = io({ path: '/socket.io', transports: ['websocket'] })
    socketRef.current = socket

    socket.on('connect', () => {
      socket.emit('cam-view', { camId })
    })

    socket.on('cam-offer', async ({ from, offer }: { from: string; offer: RTCSessionDescriptionInit }) => {
      const pc = new RTCPeerConnection({ iceServers })
      pcRef.current = pc
      pendingCandidatesRef.current = []

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socket.emit('cam-ice', { to: from, candidate: e.candidate })
        }
      }

      pc.ontrack = (e) => {
        if ('playoutDelayHint' in e.receiver) {
          (e.receiver as unknown as { playoutDelayHint: number }).playoutDelayHint = 0
        }
        if (videoRef.current && e.streams[0]) {
          videoRef.current.srcObject = e.streams[0]
        }
      }

      await pc.setRemoteDescription(new RTCSessionDescription(offer))

      // Vaciar candidatos ICE que llegaron antes de setRemoteDescription
      const buffered = pendingCandidatesRef.current.splice(0)
      for (const c of buffered) {
        try { await pc.addIceCandidate(new RTCIceCandidate(c)) } catch {}
      }

      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      socket.emit('cam-answer', { to: from, answer })
    })

    socket.on('cam-ice', ({ candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = pcRef.current
      if (!pc || pc.remoteDescription === null) {
        pendingCandidatesRef.current.push(candidate)
        return
      }
      pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {})
    })

    return () => {
      socket.emit('cam-unview', { camId })
      socket.disconnect()
      pcRef.current?.close()
      pcRef.current = null
    }
  }, [camId]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      background: '#000000',
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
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
