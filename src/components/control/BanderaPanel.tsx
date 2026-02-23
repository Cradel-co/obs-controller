'use client'

import { useState } from 'react'
import type { BanderaContent, BanderaStyle } from '@/types'

interface Props {
  onSave: (bandera: BanderaContent) => void
  isActive: boolean
  initialValues?: BanderaContent
}

const STYLES: { id: BanderaStyle; label: string; primary: string; accent: string }[] = [
  { id: 'news',    label: 'Noticias',  primary: '#c0392b', accent: '#e74c3c' },
  { id: 'modern',  label: 'Moderno',   primary: '#4f46e5', accent: '#818cf8' },
  { id: 'church',  label: 'Iglesia',   primary: '#6366f1', accent: '#a855f7' },
]

const PRESETS: BanderaContent[] = [
  { title: 'Juan García',    subtitle: 'Pastor Principal', style: 'church', primaryColor: '#6366f1', accentColor: '#a855f7' },
  { title: 'Tiempo de Adoración', subtitle: 'Equipo de Alabanza', style: 'church', primaryColor: '#6366f1', accentColor: '#a855f7' },
  { title: 'Bienvenidos',    subtitle: 'Nos alegra tenerte aquí', style: 'modern', primaryColor: '#4f46e5', accentColor: '#818cf8' },
]

export default function BanderaPanel({ onSave, isActive, initialValues }: Props) {
  const [title, setTitle] = useState(initialValues?.title ?? '')
  const [subtitle, setSubtitle] = useState(initialValues?.subtitle ?? '')
  const [badge, setBadge] = useState(initialValues?.badge ?? '')
  const [style, setStyle] = useState<BanderaStyle>(initialValues?.style ?? 'church')

  const selectedStyle = STYLES.find(s => s.id === style)!

  const build = (): BanderaContent => ({
    title: title.trim(),
    subtitle: subtitle.trim(),
    style,
    primaryColor: selectedStyle.primary,
    accentColor: selectedStyle.accent,
    badge: badge.trim() || undefined,
  })

  const apply = (preset: BanderaContent) => {
    setTitle(preset.title)
    setSubtitle(preset.subtitle)
    setStyle(preset.style)
    setBadge(preset.badge || '')
  }

  return (
    <div className="space-y-5">
      {/* Encabezado de sección sutil */}
      <div>
        <p style={{ fontSize: 10, color: '#3a3a5c', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', borderLeft: '2px solid #3a3a5c', paddingLeft: 8 }}>
          Configuración de Bandera
        </p>
        <div className="obs-divider" />
      </div>

      {isActive && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{
            background: 'linear-gradient(135deg, rgba(233,69,96,0.15), rgba(199,54,82,0.15))',
            border: '1px solid rgba(233,69,96,0.4)',
          }}
        >
          <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: '#e94560' }} />
          <span className="text-sm font-medium" style={{ color: '#f87891' }}>Bandera activa en pantalla</span>
        </div>
      )}

      {/* Estilos */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Estilo</p>
        <div className="flex gap-2">
          {STYLES.map(s => (
            <button
              key={s.id}
              onClick={() => setStyle(s.id)}
              className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
              style={style === s.id
                ? { background: s.primary, color: '#fff', boxShadow: `0 4px 12px ${s.primary}66` }
                : { background: 'rgba(255,255,255,0.05)', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.08)' }
              }
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Campos */}
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Título *</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Ej: Juan García"
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Subtítulo</label>
          <input
            type="text"
            value={subtitle}
            onChange={e => setSubtitle(e.target.value)}
            placeholder="Ej: Pastor Principal"
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Badge (etiqueta pequeña)</label>
          <input
            type="text"
            value={badge}
            onChange={e => setBadge(e.target.value)}
            placeholder="Ej: EN VIVO"
            className="input-field"
          />
        </div>
      </div>

      {/* Botón guardar config */}
      <button
        onClick={() => onSave(build())}
        disabled={!title.trim()}
        className="btn-live w-full"
      >
        Establecer bandera
      </button>

      {/* Presets */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Presets</p>
        <div className="space-y-1.5">
          {PRESETS.map((p, i) => (
            <button
              key={i}
              onClick={() => apply(p)}
              className="glass glass-hover w-full text-left px-3 py-2.5 rounded-xl transition-all"
            >
              <p className="text-slate-200 font-medium text-sm">{p.title}</p>
              <p className="text-slate-500 text-xs mt-0.5">{p.subtitle}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
