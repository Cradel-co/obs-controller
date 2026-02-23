'use client'

import { useState } from 'react'
import type { VideoContent } from '@/types'

interface Props {
  onSave: (video: VideoContent) => void
  isActive: boolean
  initialValues?: VideoContent
}

export default function VideoPanel({ onSave, isActive, initialValues }: Props) {
  const [src, setSrc] = useState(initialValues?.src ?? '')
  const [autoplay, setAutoplay] = useState(initialValues?.autoplay ?? true)
  const [loop, setLoop] = useState(initialValues?.loop ?? false)

  const build = (): VideoContent => ({
    src: src.trim(),
    type: 'url',
    autoplay,
    loop,
  })

  return (
    <div className="space-y-5">
      {/* Encabezado de sección sutil */}
      <div>
        <p style={{ fontSize: 10, color: '#3a3a5c', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', borderLeft: '2px solid #3a3a5c', paddingLeft: 8 }}>
          Configuración de Video
        </p>
        <div className="obs-divider" />
      </div>

      {isActive && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{
            background: 'rgba(233,69,96,0.12)',
            border: '1px solid rgba(233,69,96,0.4)',
          }}
        >
          <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: '#e94560' }} />
          <span className="text-sm font-medium" style={{ color: '#f87891' }}>Video en pantalla</span>
        </div>
      )}

      {/* URL del video */}
      <div>
        <label className="block text-xs font-medium text-slate-400 mb-1.5">URL del video</label>
        <input
          type="url"
          value={src}
          onChange={e => setSrc(e.target.value)}
          placeholder="https://ejemplo.com/video.mp4"
          className="input-field"
        />
        <p className="text-xs text-slate-600 mt-1.5">Soporta MP4, WebM. Para video local usa la ruta completa.</p>
      </div>

      {/* Opciones */}
      <div className="space-y-3">
        <label className="flex items-center gap-3 cursor-pointer">
          <div
            onClick={() => setAutoplay(a => !a)}
            className="w-10 h-5 rounded-full relative transition-colors cursor-pointer"
            style={{ background: autoplay ? '#e94560' : 'rgba(255,255,255,0.1)' }}
          >
            <div
              className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
              style={{ transform: autoplay ? 'translateX(22px)' : 'translateX(2px)' }}
            />
          </div>
          <span className="text-slate-300 text-sm">Reproducción automática</span>
        </label>

        <label className="flex items-center gap-3 cursor-pointer">
          <div
            onClick={() => setLoop(l => !l)}
            className="w-10 h-5 rounded-full relative transition-colors cursor-pointer"
            style={{ background: loop ? '#e94560' : 'rgba(255,255,255,0.1)' }}
          >
            <div
              className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
              style={{ transform: loop ? 'translateX(22px)' : 'translateX(2px)' }}
            />
          </div>
          <span className="text-slate-300 text-sm">Repetir en bucle</span>
        </label>
      </div>

      {/* Nota sobre audio */}
      <div
        className="rounded-xl px-4 py-3"
        style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)' }}
      >
        <p className="text-xs text-yellow-400">
          ⚠ El video se reproduce en silencio en el display. Para audio, usa la fuente de audio del video directamente en OBS.
        </p>
      </div>

      <button
        onClick={() => onSave(build())}
        disabled={!src.trim()}
        className="btn-live w-full"
      >
        Establecer video
      </button>
    </div>
  )
}
