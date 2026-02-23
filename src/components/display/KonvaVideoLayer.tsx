'use client'

import { useEffect, useRef } from 'react'
import type { VideoContent } from '@/types'

interface Props {
  video: VideoContent
  stageWidth: number
  stageHeight: number
}

export default function KonvaVideoLayer({ video, stageWidth, stageHeight }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const rafRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Crear elemento de video
    const vid = document.createElement('video')
    vid.src = video.src
    vid.muted = true       // Requerido para autoplay en Chrome/Electron
    vid.loop = video.loop
    vid.crossOrigin = 'anonymous'
    videoRef.current = vid

    function drawFrame() {
      if (!ctx || !canvas || vid.paused || vid.ended) return
      const vw = vid.videoWidth || stageWidth
      const vh = vid.videoHeight || stageHeight
      const scaleX = stageWidth / vw
      const scaleY = stageHeight / vh
      const scale = Math.min(scaleX, scaleY)
      const dw = vw * scale
      const dh = vh * scale
      const dx = (stageWidth - dw) / 2
      const dy = (stageHeight - dh) / 2

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(vid, dx, dy, dw, dh)
      rafRef.current = requestAnimationFrame(drawFrame)
    }

    vid.addEventListener('loadeddata', () => {
      if (video.autoplay) {
        vid.play().catch(() => {
          // Autoplay bloqueado - muted debería haberlo evitado
          console.warn('[KonvaVideoLayer] Autoplay bloqueado')
        })
      }
    })

    vid.addEventListener('play', () => {
      rafRef.current = requestAnimationFrame(drawFrame)
    })

    vid.load()

    return () => {
      cancelAnimationFrame(rafRef.current)
      vid.pause()
      vid.src = ''
      videoRef.current = null
    }
  }, [video, stageWidth, stageHeight])

  return (
    <canvas
      ref={canvasRef}
      width={stageWidth}
      height={stageHeight}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        pointerEvents: 'none',
        backgroundColor: '#000',
      }}
    />
  )
}
