'use client'

import { useState } from 'react'

interface Props {
  onShow: (title: string, subtitle: string) => void
  onHide: () => void
  isActive: boolean
}

const QUICK_PRESETS = [
  { title: 'Predicador', subtitle: 'Pastor Principal' },
  { title: 'Alabanza', subtitle: 'Tiempo de Adoración' },
  { title: 'Bienvenidos', subtitle: 'Nos alegra tenerte aquí' },
]

export default function LowerThirdPanel({ onShow, onHide, isActive }: Props) {
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')

  const handleShow = () => {
    if (!title.trim()) return
    onShow(title.trim(), subtitle.trim())
  }

  const applyPreset = (preset: { title: string; subtitle: string }) => {
    setTitle(preset.title)
    setSubtitle(preset.subtitle)
  }

  return (
    <div className="max-w-2xl space-y-6">
      {/* Preview badge */}
      {isActive && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{
            background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(168,85,247,0.15))',
            border: '1px solid rgba(99,102,241,0.35)',
          }}
        >
          <span
            className="w-2.5 h-2.5 rounded-full animate-pulse"
            style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
          />
          <span className="text-indigo-300 text-sm font-medium">
            Lower Third activo en pantalla
          </span>
        </div>
      )}

      {/* Fields */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-2">
            Título <span className="text-indigo-400">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleShow()}
            placeholder="Ej: Juan García"
            className="input-field text-lg"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-400 mb-2">
            Subtítulo <span className="text-slate-600">(opcional)</span>
          </label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleShow()}
            placeholder="Ej: Pastor Principal"
            className="input-field text-lg"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button onClick={handleShow} disabled={!title.trim()} className="btn-primary flex-1 text-lg">
          Mostrar
        </button>
        <button onClick={onHide} disabled={!isActive} className="btn-danger flex-1 text-lg">
          Quitar
        </button>
      </div>

      {/* Quick presets */}
      <div>
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
          Presets rápidos
        </p>
        <div className="grid grid-cols-1 gap-2">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.title}
              onClick={() => applyPreset(preset)}
              className="glass glass-hover text-left px-4 py-3 rounded-xl transition-all duration-200"
            >
              <p className="text-slate-200 font-medium text-sm">{preset.title}</p>
              <p className="text-slate-500 text-xs mt-0.5">{preset.subtitle}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
