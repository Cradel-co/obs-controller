'use client'

import { useState } from 'react'
import type { Scene } from './sceneTypes'

interface Props {
  scenes: Scene[]
  activeSceneId: string
  onSelect: (id: string) => void
  onAdd: () => void
  onDelete: (id: string) => void
  onRename: (id: string, name: string) => void
  width?: number
}

export default function ScenesPanel({
  scenes,
  activeSceneId,
  onSelect,
  onAdd,
  onDelete,
  onRename,
  width = 200,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')

  function startEdit(scene: Scene) {
    setEditingId(scene.id)
    setEditValue(scene.name)
  }

  function commitEdit(id: string) {
    if (editValue.trim()) onRename(id, editValue.trim())
    setEditingId(null)
  }

  const canDelete = scenes.length > 1

  return (
    <div
      style={{
        width,
        flexShrink: 0,
        background: '#181825',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 8px 0 12px',
          height: 32,
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          background: 'rgba(0,0,0,0.25)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11 }}>🎬</span>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: '#64748b',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
            }}
          >
            Escenas
          </span>
        </div>
        <div style={{ display: 'flex', gap: 3 }}>
          <button
            onClick={onAdd}
            title="Nueva escena"
            style={{
              width: 20,
              height: 20,
              borderRadius: 4,
              background: 'rgba(99,102,241,0.15)',
              border: '1px solid rgba(99,102,241,0.25)',
              color: '#818cf8',
              fontSize: 15,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1,
              padding: 0,
            }}
          >
            +
          </button>
          <button
            onClick={() => canDelete && onDelete(activeSceneId)}
            disabled={!canDelete}
            title="Eliminar escena"
            style={{
              width: 20,
              height: 20,
              borderRadius: 4,
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.07)',
              color: canDelete ? '#64748b' : '#242436',
              fontSize: 10,
              cursor: canDelete ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
            }}
          >
            🗑
          </button>
        </div>
      </div>

      {/* Lista */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {scenes.map(scene => {
          const isActive = scene.id === activeSceneId
          return (
            <div
              key={scene.id}
              onClick={() => onSelect(scene.id)}
              onDoubleClick={() => startEdit(scene)}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '7px 10px 7px 0',
                cursor: 'pointer',
                background: isActive ? 'rgba(255,255,255,0.05)' : 'transparent',
                borderLeft: isActive ? '2px solid #6366f1' : '2px solid transparent',
                transition: 'background 0.1s',
                gap: 7,
                minHeight: 34,
              }}
            >
              <span style={{ fontSize: 11, paddingLeft: 10, flexShrink: 0, opacity: 0.6 }}>
                🎬
              </span>
              {editingId === scene.id ? (
                <input
                  autoFocus
                  value={editValue}
                  onChange={e => setEditValue(e.target.value)}
                  onBlur={() => commitEdit(scene.id)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') commitEdit(scene.id)
                    if (e.key === 'Escape') setEditingId(null)
                  }}
                  onClick={e => e.stopPropagation()}
                  style={{
                    flex: 1,
                    background: 'rgba(99,102,241,0.1)',
                    border: '1px solid rgba(99,102,241,0.4)',
                    borderRadius: 4,
                    color: '#e4e4f0',
                    fontSize: 12,
                    padding: '2px 6px',
                    outline: 'none',
                  }}
                />
              ) : (
                <span
                  style={{
                    fontSize: 12,
                    color: isActive ? '#e4e4f0' : '#64748b',
                    fontWeight: isActive ? 600 : 400,
                    flex: 1,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    paddingRight: 6,
                  }}
                >
                  {scene.name}
                </span>
              )}
            </div>
          )
        })}
      </div>

      <div
        style={{
          padding: '6px 10px',
          borderTop: '1px solid rgba(255,255,255,0.04)',
          flexShrink: 0,
        }}
      >
        <p style={{ fontSize: 9, color: '#242436' }}>Doble-clic para renombrar</p>
      </div>
    </div>
  )
}
