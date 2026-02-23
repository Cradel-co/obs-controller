'use client'

import { useEffect, useRef } from 'react'
import type { BanderaContent } from '@/types'

// KonvaBandera usa Konva directamente (no react-konva) para evitar problemas de SSR.
// Este componente se monta sobre un canvas overlay encima del Stage principal.

const STYLE_PRESETS = {
  news: { primary: '#c0392b', accent: '#e74c3c' },
  modern: { primary: '#4f46e5', accent: '#818cf8' },
  church: { primary: '#6366f1', accent: '#a855f7' },
}

interface Props {
  bandera: BanderaContent
  stageWidth: number
  stageHeight: number
}

export default function KonvaBandera({ bandera, stageWidth, stageHeight }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)
  const progressRef = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const preset = STYLE_PRESETS[bandera.style] || STYLE_PRESETS.church
    const primary = bandera.primaryColor || preset.primary
    const accent = bandera.accentColor || preset.accent

    // Dimensiones de la bandera
    const W = stageWidth * 0.55
    const H = 140
    const Y = stageHeight - H - 60
    const DIAGONAL = 60  // corte diagonal en esquina superior derecha

    // Resetear progreso de animación
    progressRef.current = 0

    const startTime = performance.now()
    const duration = 700 // ms

    function draw(progress: number) {
      if (!ctx || !canvas) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const xOffset = (progress - 1) * (W + 20)

      ctx.save()
      ctx.translate(xOffset, 0)

      // Sombra (forma paralela con offset)
      ctx.beginPath()
      ctx.moveTo(20, Y + 8)
      ctx.lineTo(20 + W - DIAGONAL + 8, Y + 8)
      ctx.lineTo(20 + W + 8, Y + DIAGONAL + 8)
      ctx.lineTo(20 + W + 8, Y + H + 8)
      ctx.lineTo(20, Y + H + 8)
      ctx.closePath()
      ctx.fillStyle = 'rgba(0,0,0,0.35)'
      ctx.fill()

      // Forma trapezoidal principal
      ctx.beginPath()
      ctx.moveTo(20, Y)
      ctx.lineTo(20 + W - DIAGONAL, Y)
      ctx.lineTo(20 + W, Y + DIAGONAL)
      ctx.lineTo(20 + W, Y + H)
      ctx.lineTo(20, Y + H)
      ctx.closePath()

      // Gradiente de fondo
      const grad = ctx.createLinearGradient(20, Y, 20 + W, Y + H)
      grad.addColorStop(0, 'rgba(8,8,20,0.93)')
      grad.addColorStop(1, 'rgba(15,15,35,0.90)')
      ctx.fillStyle = grad
      ctx.fill()

      // Barra de acento vertical izquierda (8px)
      ctx.fillStyle = primary
      ctx.fillRect(20, Y, 8, H)

      // Línea de acento horizontal superior
      ctx.globalAlpha = 0.7
      const lineGrad = ctx.createLinearGradient(28, Y + 3, 28 + W - DIAGONAL - 8, Y + 3)
      lineGrad.addColorStop(0, accent)
      lineGrad.addColorStop(1, 'transparent')
      ctx.fillStyle = lineGrad
      ctx.fillRect(28, Y + 3, W - DIAGONAL - 8, 3)
      ctx.globalAlpha = 1

      // Badge (si existe)
      if (bandera.badge) {
        ctx.font = 'bold 13px Inter, system-ui, sans-serif'
        ctx.fillStyle = accent
        ctx.fillText(bandera.badge.toUpperCase(), 36, Y + 32)
      }

      // Título
      ctx.font = `bold ${bandera.badge ? '36px' : '40px'} Inter, system-ui, sans-serif`
      ctx.fillStyle = '#ffffff'
      ctx.fillText(bandera.title, 36, Y + (bandera.badge ? 72 : 70))

      // Subtítulo
      if (bandera.subtitle) {
        ctx.font = '500 24px Inter, system-ui, sans-serif'
        // Gradiente de texto para subtítulo
        const textGrad = ctx.createLinearGradient(36, 0, 36 + 300, 0)
        textGrad.addColorStop(0, '#c4b5fd')
        textGrad.addColorStop(1, '#a78bfa')
        ctx.fillStyle = textGrad
        ctx.fillText(bandera.subtitle, 36, Y + (bandera.badge ? 106 : 110))
      }

      ctx.restore()
    }

    function animate(now: number) {
      const elapsed = now - startTime
      const raw = Math.min(elapsed / duration, 1)
      // EaseOut cubic
      const progress = 1 - Math.pow(1 - raw, 3)
      draw(progress)
      if (raw < 1) {
        animRef.current = requestAnimationFrame(animate)
      }
    }

    animRef.current = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(animRef.current)
    }
  }, [bandera, stageWidth, stageHeight])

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
      }}
    />
  )
}
