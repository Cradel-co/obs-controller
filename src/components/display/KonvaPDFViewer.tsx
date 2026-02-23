'use client'

import { useEffect, useRef } from 'react'
import type { PDFContent } from '@/types'

interface Props {
  pdf: PDFContent
  stageWidth: number
  stageHeight: number
}

export default function KonvaPDFViewer({ pdf, stageWidth, stageHeight }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let cancelled = false

    async function render() {
      const canvas = canvasRef.current
      if (!canvas || !pdf.data) return

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      try {
        // Importar pdfjs como módulo ES nativo desde /public (webpackIgnore evita
        // que webpack re-empaquete pdf.mjs y colisione con su __webpack_require__ interno)
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore — ruta pública, tipos provistos por el cast
        const pdfjsLib = await import(/* webpackIgnore: true */ '/pdf.min.mjs') as typeof import('pdfjs-dist')
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

        // Convertir base64 → Uint8Array
        const binaryStr = atob(pdf.data)
        const bytes = new Uint8Array(binaryStr.length)
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i)
        }

        const pdfDoc = await pdfjsLib.getDocument({ data: bytes }).promise
        if (cancelled) return

        const pageNum = Math.max(1, Math.min(pdf.currentPage, pdfDoc.numPages))
        const page = await pdfDoc.getPage(pageNum)
        if (cancelled) return

        const viewport = page.getViewport({ scale: 1 })

        // Escalar para caber en el stage
        const scaleX = stageWidth / viewport.width
        const scaleY = stageHeight / viewport.height
        const scale = Math.min(scaleX, scaleY) * 0.95 // 5% de margen

        const scaledViewport = page.getViewport({ scale })

        // Renderizar a canvas offscreen (API v5: canvas es requerido)
        const offscreen = document.createElement('canvas')
        offscreen.width = scaledViewport.width
        offscreen.height = scaledViewport.height

        await page.render({ canvas: offscreen, viewport: scaledViewport }).promise
        if (cancelled) return

        // Dibujar en el canvas principal centrado
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        const x = (stageWidth - scaledViewport.width) / 2
        const y = (stageHeight - scaledViewport.height) / 2

        // Fondo negro para el PDF
        ctx.fillStyle = '#000000'
        ctx.fillRect(x, y, scaledViewport.width, scaledViewport.height)
        ctx.drawImage(offscreen, x, y)
      } catch (err) {
        console.error('[KonvaPDFViewer] Error renderizando PDF:', err)
      }
    }

    render()
    return () => { cancelled = true }
  }, [pdf, stageWidth, stageHeight])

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
