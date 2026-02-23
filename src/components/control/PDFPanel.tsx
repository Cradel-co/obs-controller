'use client'

import { useRef, useState } from 'react'
import type { PDFContent } from '@/types'

interface Props {
  onSave: (pdf: PDFContent) => void
  onChangePage: (page: number) => void
  isActive: boolean
  currentPage?: number
  initialValues?: PDFContent
}

export default function PDFPanel({ onSave, onChangePage, isActive, currentPage = 1, initialValues }: Props) {
  const [pdfData, setPdfData] = useState<PDFContent | null>(initialValues ?? null)
  const [loading, setLoading] = useState(false)
  const [previewPage, setPreviewPage] = useState(initialValues?.currentPage ?? 1)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    setLoading(true)
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve((reader.result as string).split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      let totalPages = 1
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        const pdfjsLib = await import(/* webpackIgnore: true */ '/pdf.min.mjs') as typeof import('pdfjs-dist')
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
        const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
        const doc = await pdfjsLib.getDocument({ data: bytes }).promise
        totalPages = doc.numPages
      } catch {
        console.warn('[PDFPanel] No se pudo contar páginas con pdfjs')
      }
      setPdfData({ data: base64, currentPage: 1, totalPages, fileName: file.name })
      setPreviewPage(1)
    } catch (err) {
      console.error('[PDFPanel] Error leyendo PDF:', err)
    } finally {
      setLoading(false)
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file?.type === 'application/pdf') handleFile(file)
  }

  function goToPage(page: number) {
    if (!pdfData) return
    const clamped = Math.max(1, Math.min(page, pdfData.totalPages))
    setPreviewPage(clamped)
  }

  return (
    <div className="space-y-4">

      {/* Badge EN PROGRAMA — solo si hay PDF vivo */}
      {isActive && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ background: 'rgba(233,69,96,0.12)', border: '1px solid rgba(233,69,96,0.4)' }}
        >
          <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: '#e94560' }} />
          <span className="text-sm font-medium" style={{ color: '#f87891' }}>
            En programa — pág. {currentPage} / {pdfData?.totalPages ?? '?'}
          </span>
        </div>
      )}

      {/* Selector de archivo (siempre visible) */}
      <div
        onDrop={handleDrop}
        onDragOver={e => e.preventDefault()}
        onClick={() => inputRef.current?.click()}
        className="glass rounded-2xl p-6 text-center cursor-pointer transition-all"
        style={{
          border: '2px dashed rgba(255,255,255,0.1)',
          minHeight: 120,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 8,
        }}
      >
        <input ref={inputRef} type="file" accept=".pdf" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }}
        />
        {loading ? (
          <p className="text-slate-400 text-sm">Cargando PDF...</p>
        ) : pdfData ? (
          <>
            <span className="text-2xl">📄</span>
            <p className="text-slate-200 font-semibold text-sm">{pdfData.fileName}</p>
            <p className="text-slate-500 text-xs">{pdfData.totalPages} páginas — clic para cambiar</p>
          </>
        ) : (
          <>
            <span className="text-2xl text-slate-600">📁</span>
            <p className="text-slate-400 text-sm">Arrastra un PDF o haz clic para seleccionar</p>
          </>
        )}
      </div>

      {/* Controles de navegación + Establecer (solo si hay PDF cargado) */}
      {pdfData && (
        <>
          <div className="flex items-center gap-3">
            <button
              onClick={() => goToPage(previewPage - 1)}
              disabled={previewPage <= 1}
              className="flex-none w-10 h-10 rounded-xl font-bold text-slate-300 transition-all disabled:opacity-30"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
            >‹</button>
            <div className="flex-1 text-center">
              <span className="text-slate-200 font-semibold">{previewPage}</span>
              <span className="text-slate-500"> / {pdfData.totalPages}</span>
            </div>
            <button
              onClick={() => goToPage(previewPage + 1)}
              disabled={previewPage >= pdfData.totalPages}
              className="flex-none w-10 h-10 rounded-xl font-bold text-slate-300 transition-all disabled:opacity-30"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
            >›</button>
          </div>

          <button
            onClick={() => {
              onSave({ ...pdfData, currentPage: previewPage })
              if (isActive) onChangePage(previewPage)
            }}
            className="btn-live w-full"
          >
            Establecer →
          </button>
        </>
      )}

    </div>
  )
}
