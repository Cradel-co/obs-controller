'use client'

import { useEffect, useRef, useState } from 'react'
import type { SceneSource } from './sceneTypes'

interface Props {
  source: SceneSource | null
  onUpdateSource?: (config: Partial<Pick<SceneSource, 'bandera' | 'pdf' | 'video'>>) => void
}

export default function ScenePreview({ source, onUpdateSource }: Props) {
  const [previewPage, setPreviewPage] = useState(1)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null)

  // Resetear página al cambiar de fuente
  useEffect(() => {
    if (source?.pdf) setPreviewPage(source.pdf.currentPage)
    else setPreviewPage(1)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source?.id])

  // Renderizar PDF en canvas cuando cambia data o página
  useEffect(() => {
    if (source?.type !== 'pdf' || !source.pdf?.data || !canvasRef.current) return

    // Cancelar render anterior si existe
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel()
      renderTaskRef.current = null
    }

    let cancelled = false
    renderTaskRef.current = { cancel: () => { cancelled = true } }

    const renderPDF = async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        const pdfjsLib = await import(/* webpackIgnore: true */ '/pdf.min.mjs') as typeof import('pdfjs-dist')
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

        const base64 = source.pdf!.data
        const raw = atob(base64.includes(',') ? base64.split(',')[1] : base64)
        const bytes = new Uint8Array(raw.length)
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)

        const doc = await pdfjsLib.getDocument({ data: bytes }).promise
        if (cancelled) return

        const page = await doc.getPage(previewPage)
        if (cancelled) return

        const canvas = canvasRef.current
        if (!canvas) return

        const containerWidth = containerRef.current?.clientWidth ?? 240
        const viewport = page.getViewport({ scale: 1 })
        const scale = (containerWidth - 4) / viewport.width
        const scaledViewport = page.getViewport({ scale })

        canvas.width = scaledViewport.width
        canvas.height = scaledViewport.height

        const ctx = canvas.getContext('2d')
        if (!ctx || cancelled) return

        await page.render({ canvasContext: ctx, viewport: scaledViewport, canvas }).promise
      } catch {
        // silenciar errores de render
      }
    }

    renderPDF()

    return () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
        renderTaskRef.current = null
      }
    }
  }, [source?.pdf?.data, previewPage, source?.type])

  function goPage(delta: number) {
    if (!source?.pdf) return
    const next = Math.max(1, Math.min(previewPage + delta, source.pdf.totalPages))
    setPreviewPage(next)
    onUpdateSource?.({ pdf: { ...source.pdf, currentPage: next } })
  }

  if (!source) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          color: '#3a3a5c',
          textAlign: 'center',
          padding: 24,
        }}
      >
        <span style={{ fontSize: 36, opacity: 0.15 }}>▣</span>
        <p style={{ fontSize: 13, fontWeight: 600, color: '#3a3a5c' }}>Sin fuente seleccionada</p>
        <p style={{ fontSize: 11, color: '#242436' }}>
          Selecciona una fuente en el dock inferior
        </p>
      </div>
    )
  }

  const icon =
    source.type === 'lower-third' ? '📺'
    : source.type === 'pdf' ? '📄'
    : source.type === 'camera' ? '📹'
    : '🎬'
  const hasConfig =
    (source.type === 'lower-third' && !!source.bandera) ||
    (source.type === 'pdf' && !!source.pdf) ||
    (source.type === 'video' && !!source.video) ||
    (source.type === 'camera' && !!source.camera)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        padding: '10px 12px',
        gap: 8,
        overflow: 'hidden',
      }}
    >
      {/* Área visual */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          minHeight: 0,
        }}
      >
        {!hasConfig ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              gap: 8,
              background: 'rgba(0,0,0,0.18)',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.05)',
            }}
          >
            <span style={{ fontSize: 20, opacity: 0.2 }}>{icon}</span>
            <p style={{ fontSize: 11, color: '#3a3a5c', textAlign: 'center' }}>
              Sin configuración guardada.
              <br />
              Edita en el panel inferior.
            </p>
          </div>
        ) : source.type === 'lower-third' && source.bandera ? (
          /* Bandera TV: frame 16:9 negro con lower-third al fondo */
          <div
            style={{
              flex: 1,
              position: 'relative',
              background: '#000',
              borderRadius: 8,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.08)',
              aspectRatio: '16/9',
              maxHeight: '100%',
            }}
          >
            {/* Fondo simulado (checkerboard oscuro) */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'repeating-conic-gradient(#1a1a2e 0% 25%, #111118 0% 50%) 0 0 / 20px 20px',
                opacity: 0.6,
              }}
            />

            {/* Badge (si existe) */}
            {source.bandera.badge && (
              <div
                style={{
                  position: 'absolute',
                  top: '8%',
                  left: '3%',
                  padding: '2px 8px',
                  background: source.bandera.accentColor ?? '#6366f1',
                  borderRadius: 999,
                  fontSize: 8,
                  fontWeight: 700,
                  color: '#fff',
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                {source.bandera.badge}
              </div>
            )}

            {/* Lower-third en la zona inferior */}
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                height: '26%',
                background: source.bandera.primaryColor,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                padding: '0 8px',
              }}
            >
              <p
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#fff',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  lineHeight: 1.2,
                }}
              >
                {source.bandera.title || 'Título'}
              </p>
              <p
                style={{
                  fontSize: 8,
                  color: 'rgba(255,255,255,0.7)',
                  marginTop: 2,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  lineHeight: 1.2,
                }}
              >
                {source.bandera.subtitle || 'Subtítulo'}
              </p>
            </div>

            {/* Etiqueta de estilo */}
            <div
              style={{
                position: 'absolute',
                top: 6,
                right: 6,
                padding: '2px 6px',
                background: 'rgba(0,0,0,0.5)',
                borderRadius: 4,
                fontSize: 8,
                color: 'rgba(255,255,255,0.4)',
                fontFamily: 'monospace',
              }}
            >
              {source.bandera.style}
            </div>
          </div>
        ) : source.type === 'pdf' && source.pdf ? (
          /* PDF: canvas + controles de página */
          <>
            <div
              style={{
                flex: 1,
                overflow: 'auto',
                background: '#1a1a1a',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.05)',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
                padding: 2,
                minHeight: 0,
              }}
            >
              <canvas
                ref={canvasRef}
                style={{
                  display: 'block',
                  maxWidth: '100%',
                }}
              />
            </div>

            {/* Controles de navegación */}
            <div
              style={{
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '4px 0',
              }}
            >
              <button
                onClick={() => goPage(-1)}
                disabled={previewPage <= 1}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  background: previewPage <= 1 ? 'rgba(255,255,255,0.03)' : 'rgba(99,102,241,0.15)',
                  border: `1px solid ${previewPage <= 1 ? 'rgba(255,255,255,0.05)' : 'rgba(99,102,241,0.3)'}`,
                  color: previewPage <= 1 ? '#3a3a5c' : '#818cf8',
                  fontSize: 14,
                  cursor: previewPage <= 1 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ‹
              </button>

              <span
                style={{
                  fontSize: 11,
                  color: '#64748b',
                  fontFamily: "'JetBrains Mono', monospace",
                  minWidth: 60,
                  textAlign: 'center',
                }}
              >
                {previewPage} / {source.pdf.totalPages}
              </span>

              <button
                onClick={() => goPage(1)}
                disabled={previewPage >= source.pdf.totalPages}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  background:
                    previewPage >= source.pdf.totalPages
                      ? 'rgba(255,255,255,0.03)'
                      : 'rgba(99,102,241,0.15)',
                  border: `1px solid ${previewPage >= source.pdf.totalPages ? 'rgba(255,255,255,0.05)' : 'rgba(99,102,241,0.3)'}`,
                  color: previewPage >= source.pdf.totalPages ? '#3a3a5c' : '#818cf8',
                  fontSize: 14,
                  cursor: previewPage >= source.pdf.totalPages ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ›
              </button>
            </div>
          </>
        ) : source.type === 'camera' && source.camera ? (
          /* Cámara WebRTC: placeholder con info de la cámara */
          <div
            style={{
              width: '26rem',
              height: '19rem',
              background: '#000',
              borderRadius: 8,
              overflow: 'hidden',
              border: '1px solid rgba(99,102,241,0.25)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <span style={{ fontSize: 28, opacity: 0.6 }}>📹</span>
            <p style={{ fontSize: 12, fontWeight: 700, color: '#a5b4fc', margin: 0 }}>
              {source.camera.label}
            </p>
            <p style={{
              fontSize: 10, color: '#3a3a5c', margin: 0,
              fontFamily: 'monospace',
            }}>
              ID: {source.camera.camId}
            </p>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 5,
              padding: '3px 10px', borderRadius: 999,
              background: 'rgba(52,211,153,0.1)',
              border: '1px solid rgba(52,211,153,0.25)',
            }}>
              <span style={{
                width: 5, height: 5, borderRadius: '50%',
                background: '#34d399', display: 'inline-block',
              }} />
              <span style={{ fontSize: 10, color: '#34d399', fontWeight: 600 }}>Lista</span>
            </div>
          </div>
        ) : source.type === 'video' && source.video ? (
          /* Video: elemento <video> 16:9 */
          <div
            style={{
              flex: 1,
              background: '#000',
              borderRadius: 8,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              aspectRatio: '16/9',
              maxHeight: '100%',
            }}
          >
            {source.video.src ? (
              <video
                src={source.video.src}
                muted
                autoPlay
                loop
                controls
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  color: '#3a3a5c',
                }}
              >
                <span style={{ fontSize: 24, opacity: 0.3 }}>🎬</span>
                <p style={{ fontSize: 11 }}>Sin URL de video</p>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
