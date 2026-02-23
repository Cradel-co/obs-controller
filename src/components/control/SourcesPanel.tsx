'use client'

import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { SceneSource, BuiltinSourceType } from './sceneTypes'
import type { ContentType } from '@/types'
import type { CustomSourceType } from '@/lib/sourceTypesDB'

interface Props {
  sources: SceneSource[]
  selectedSourceId: string | null
  activeMode: ContentType
  customTypes: CustomSourceType[]
  onSelect: (id: string) => void
  onAddBuiltin: (type: BuiltinSourceType) => void
  onAddCustom: (customType: CustomSourceType) => void
  onDelete: (id: string) => void
  onToggleVisible: (id: string) => void
  onOpenTypeManager: () => void
  width?: number
  activeSourceIds?: string[]
  onReorder?: (id: string, direction: 'up' | 'down') => void
}

const BUILTIN_ICONS: Record<BuiltinSourceType, string> = {
  'lower-third': '📺',
  pdf: '📄',
  video: '🎬',
  camera: '📹',
}

const BUILTIN_LABELS: Record<BuiltinSourceType, string> = {
  'lower-third': 'Bandera TV',
  pdf: 'PDF',
  video: 'Video',
  camera: 'Cámara',
}

const BUILTIN_TYPES: BuiltinSourceType[] = ['lower-third', 'pdf', 'video', 'camera']

function sourceIcon(source: SceneSource, customTypes: CustomSourceType[]): string {
  if (source.type === 'custom') {
    return customTypes.find(t => t.id === source.customTypeId)?.icon ?? '</>'
  }
  return BUILTIN_ICONS[source.type as BuiltinSourceType] ?? '▣'
}

export default function SourcesPanel({
  sources,
  selectedSourceId,
  activeMode,
  customTypes,
  onSelect,
  onAddBuiltin,
  onAddCustom,
  onDelete,
  onToggleVisible,
  onOpenTypeManager,
  width = 220,
  activeSourceIds,
  onReorder,
}: Props) {
  const [showAddMenu, setShowAddMenu] = useState(false)
  const addBtnRef = useRef<HTMLButtonElement>(null)
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null)

  useEffect(() => {
    if (showAddMenu && addBtnRef.current) {
      const rect = addBtnRef.current.getBoundingClientRect()
      setMenuPos({
        top: rect.bottom + 4,
        right: window.innerWidth - rect.right,
      })
    }
  }, [showAddMenu])

  const hasCustomTypes = customTypes.length > 0

  return (
    <div
      style={{
        width,
        flexShrink: 0,
        background: '#181825',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 8px 0 12px', height: 32,
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          background: 'rgba(0,0,0,0.25)', flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11 }}>▣</span>
          <span style={{ fontSize: 10, fontWeight: 700, color: '#64748b', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            Fuentes
          </span>
        </div>

        <div style={{ display: 'flex', gap: 3, position: 'relative' }}>
          {/* Botón + con dropdown */}
          <button
            ref={addBtnRef}
            onClick={() => setShowAddMenu(m => !m)}
            title="Agregar fuente"
            style={{
              width: 20, height: 20, borderRadius: 4,
              background: 'rgba(99,102,241,0.15)',
              border: '1px solid rgba(99,102,241,0.25)',
              color: '#818cf8', fontSize: 15, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              lineHeight: 1, padding: 0,
            }}
          >+</button>

          <button
            onClick={() => selectedSourceId && onDelete(selectedSourceId)}
            disabled={!selectedSourceId}
            title="Eliminar fuente"
            style={{
              width: 20, height: 20, borderRadius: 4,
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.07)',
              color: selectedSourceId ? '#64748b' : '#242436',
              fontSize: 10, cursor: selectedSourceId ? 'pointer' : 'not-allowed',
              display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
            }}
          >🗑</button>

          <a
            href="/control/types"
            title="Gestionar tipos de fuente"
            style={{
              width: 20, height: 20, borderRadius: 4,
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.07)',
              color: '#64748b', fontSize: 12,
              cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              textDecoration: 'none',
            }}
          >⚙</a>

        </div>
      </div>

      {/* Lista de fuentes */}
      <div style={{ flex: 1, overflowY: 'auto' }} onClick={() => setShowAddMenu(false)}>
        {sources.length === 0 && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', height: '100%', gap: 8, padding: 16, textAlign: 'center',
          }}>
            <span style={{ fontSize: 22, opacity: 0.2 }}>▣</span>
            <p style={{ fontSize: 11, color: '#3a3a5c' }}>Sin fuentes</p>
            <p style={{ fontSize: 10, color: '#242436' }}>Presiona + para agregar</p>
          </div>
        )}

        {sources.map(source => {
          const isSelected = source.id === selectedSourceId
          const isActive = activeSourceIds
            ? activeSourceIds.includes(source.id)
            : activeMode === source.type
          return (
            <div
              key={source.id}
              onClick={() => onSelect(source.id)}
              style={{
                display: 'flex', alignItems: 'center',
                padding: '6px 8px 6px 0',
                cursor: 'pointer',
                background: isSelected ? 'rgba(255,255,255,0.06)' : 'transparent',
                borderLeft: isSelected ? '2px solid #e4e4f0' : '2px solid transparent',
                transition: 'background 0.1s',
                gap: 6, minHeight: 34,
              }}
            >
              {/* Dot activo */}
              <div style={{ width: 14, paddingLeft: 4, flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
                {isActive && (
                  <span style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: '#e94560', display: 'inline-block',
                    animation: 'dot-blink 1.2s ease-in-out infinite',
                  }} />
                )}
              </div>

              {/* Ícono */}
              <span style={{ fontSize: 13, flexShrink: 0 }}>{sourceIcon(source, customTypes)}</span>

              {/* Nombre */}
              <span style={{
                fontSize: 12,
                color: isSelected ? '#e4e4f0' : '#64748b',
                fontWeight: isSelected ? 600 : 400,
                flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {source.name}
              </span>

              {/* Toggle visibilidad */}
              <button
                onClick={e => { e.stopPropagation(); onToggleVisible(source.id) }}
                title={source.visible ? 'Visible' : 'Oculto'}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 11, opacity: source.visible ? 0.6 : 0.25,
                  padding: '0 4px', flexShrink: 0, lineHeight: 1,
                }}
              >
                {source.visible ? '👁' : '🚫'}
              </button>

              {/* Botones reordenar ▲▼ */}
              {onReorder && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1, flexShrink: 0 }}>
                  <button
                    onClick={e => { e.stopPropagation(); onReorder(source.id, 'up') }}
                    disabled={sources.indexOf(source) === 0}
                    title="Subir capa"
                    style={{
                      width: 16, height: 12, background: 'none', border: 'none',
                      color: '#3a3a5c', cursor: 'pointer', fontSize: 9, padding: 0, lineHeight: 1,
                      opacity: sources.indexOf(source) === 0 ? 0.2 : 0.6,
                    }}
                  >▲</button>
                  <button
                    onClick={e => { e.stopPropagation(); onReorder(source.id, 'down') }}
                    disabled={sources.indexOf(source) === sources.length - 1}
                    title="Bajar capa"
                    style={{
                      width: 16, height: 12, background: 'none', border: 'none',
                      color: '#3a3a5c', cursor: 'pointer', fontSize: 9, padding: 0, lineHeight: 1,
                      opacity: sources.indexOf(source) === sources.length - 1 ? 0.2 : 0.6,
                    }}
                  >▼</button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {showAddMenu && menuPos && createPortal(
        <>
          {/* Backdrop para cerrar al clickar fuera */}
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 199 }}
            onClick={() => setShowAddMenu(false)}
          />
          {/* Dropdown */}
          <div
            style={{
              position: 'fixed',
              top: menuPos.top,
              right: menuPos.right,
              background: '#1e1e2e',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 10,
              overflowY: 'auto',
              overflowX: 'hidden',
              maxHeight: 'min(420px, 70vh)',
              zIndex: 200,
              minWidth: 180,
              boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
            }}
          >
            {/* Tipos integrados */}
            <div style={{ padding: '6px 10px 4px', fontSize: 9, color: '#3a3a5c', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              Tipos integrados
            </div>
            {BUILTIN_TYPES.map(type => (
              <button
                key={type}
                onClick={() => { onAddBuiltin(type); setShowAddMenu(false) }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  width: '100%', padding: '7px 12px',
                  background: 'transparent', border: 'none',
                  color: '#e4e4f0', fontSize: 12, cursor: 'pointer', textAlign: 'left',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.1)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
              >
                <span style={{ fontSize: 14 }}>{BUILTIN_ICONS[type]}</span>
                <span>{BUILTIN_LABELS[type]}</span>
              </button>
            ))}

            {/* Tipos personalizados */}
            {hasCustomTypes && (
              <>
                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '4px 0' }} />
                <div style={{ padding: '4px 10px', fontSize: 9, color: '#3a3a5c', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  Mis tipos
                </div>
                {customTypes.map(ct => (
                  <button
                    key={ct.id}
                    onClick={() => { onAddCustom(ct); setShowAddMenu(false) }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      width: '100%', padding: '7px 12px',
                      background: 'transparent', border: 'none',
                      color: '#e4e4f0', fontSize: 12, cursor: 'pointer', textAlign: 'left',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.1)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                  >
                    <span style={{ fontSize: 14 }}>{ct.icon}</span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ct.name}</span>
                  </button>
                ))}
              </>
            )}

            {/* Gestionar tipos */}
            <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '4px 0' }} />
            <button
              onClick={() => { onOpenTypeManager(); setShowAddMenu(false) }}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                width: '100%', padding: '8px 12px 10px',
                background: 'transparent', border: 'none',
                color: '#6366f1', fontSize: 11, fontWeight: 600, cursor: 'pointer', textAlign: 'left',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.08)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
            >
              <span style={{ fontSize: 14 }}>✦</span>
              <span>{hasCustomTypes ? 'Gestionar mis tipos...' : 'Crear tipo personalizado...'}</span>
            </button>
          </div>
        </>,
        document.body
      )}
    </div>
  )
}
