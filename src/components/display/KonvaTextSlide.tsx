'use client'

import { useEffect, useRef } from 'react'
import type { SlideData, TextContent } from '@/types'

interface Props {
  content: SlideData | TextContent
  stageWidth: number
  stageHeight: number
}

function isSlideData(c: SlideData | TextContent): c is SlideData {
  return 'index' in c
}

export default function KonvaTextSlide({ content, stageWidth, stageHeight }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const opacityRef = useRef(0)
  const rafRef = useRef<number>(0)

  const text = isSlideData(content) ? content.content : content.content
  const fontSize = (!isSlideData(content) && content.fontSize) ? content.fontSize : 64
  const color = (!isSlideData(content) && content.color) ? content.color : '#ffffff'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    opacityRef.current = 0
    const startTime = performance.now()
    const duration = 400

    function draw(opacity: number) {
      if (!ctx || !canvas) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const padding = 80
      const maxW = stageWidth - padding * 2
      const lineH = fontSize * 1.35

      // Medir y hacer word-wrap manual
      ctx.font = `bold ${fontSize}px Inter, system-ui, sans-serif`
      const words = text.split(' ')
      const lines: string[] = []
      let current = ''

      for (const word of words) {
        const test = current ? `${current} ${word}` : word
        if (ctx.measureText(test).width > maxW && current) {
          lines.push(current)
          current = word
        } else {
          current = test
        }
      }
      if (current) lines.push(current)
      // Soporte saltos de línea explícitos
      const finalLines: string[] = []
      for (const line of lines) {
        finalLines.push(...line.split('\n'))
      }

      const totalH = finalLines.length * lineH + padding * 2
      const boxY = (stageHeight - totalH) / 2
      const boxX = padding

      // Fondo semi-transparente con bordes redondeados
      ctx.globalAlpha = opacity * 0.88
      ctx.fillStyle = 'rgba(8, 8, 20, 0.88)'
      roundRect(ctx, boxX - 20, boxY - 10, maxW + 40, totalH + 20, 24)
      ctx.fill()

      // Línea superior de acento
      ctx.globalAlpha = opacity * 0.6
      const lineGrad = ctx.createLinearGradient(boxX, 0, boxX + maxW, 0)
      lineGrad.addColorStop(0, '#6366f1')
      lineGrad.addColorStop(1, '#a855f7')
      ctx.fillStyle = lineGrad
      roundRect(ctx, boxX - 20, boxY - 10, maxW + 40, 3, 2)
      ctx.fill()

      // Texto
      ctx.globalAlpha = opacity
      ctx.fillStyle = color
      ctx.font = `bold ${fontSize}px Inter, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'

      finalLines.forEach((line, i) => {
        const y = boxY + padding + i * lineH
        ctx.fillText(line, stageWidth / 2, y)
      })

      ctx.globalAlpha = 1
      ctx.textAlign = 'left'
    }

    function animate(now: number) {
      const elapsed = now - startTime
      const raw = Math.min(elapsed / duration, 1)
      const opacity = 1 - Math.pow(1 - raw, 2) // EaseOut quad
      draw(opacity)
      if (raw < 1) {
        rafRef.current = requestAnimationFrame(animate)
      }
    }

    rafRef.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(rafRef.current)
  }, [content, stageWidth, stageHeight, text, fontSize, color])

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

// Helper para rectángulos redondeados (compatible con todos los navegadores)
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  w: number, h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}
