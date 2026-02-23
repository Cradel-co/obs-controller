'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { SourceTransform } from '@/types'
import type { SceneSource } from './sceneTypes'

// ── Constantes ─────────────────────────────────────────────────────────────

const CANVAS_W = 1920
const CANVAS_H = 1080
const HANDLE_SIZE = 8
const MIN_SIZE = 40

// ── Tipos internos ──────────────────────────────────────────────────────────

type HandlePos = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

interface DragState {
  sourceId: string
  startCanvasX: number   // posición del mouse al inicio, en coords canvas
  startCanvasY: number
  startT: SourceTransform
}

interface ResizeState {
  sourceId: string
  handle: HandlePos
  startCanvasX: number
  startCanvasY: number
  startT: SourceTransform
}

// ── Utilidades ──────────────────────────────────────────────────────────────

const SOURCE_COLORS: Record<string, string> = {
  'lower-third': '#6366f1',
  pdf: '#f97316',
  video: '#22c55e',
  camera: '#14b8a6',
  custom: '#ec4899',
}

const HANDLE_CURSORS: Record<HandlePos, string> = {
  nw: 'nw-resize', n: 'n-resize', ne: 'ne-resize',
  e: 'e-resize', se: 'se-resize', s: 's-resize',
  sw: 'sw-resize', w: 'w-resize',
}

function defaultTransform(): SourceTransform {
  return { x: 0, y: 0, w: CANVAS_W, h: CANVAS_H }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

// ── Props ───────────────────────────────────────────────────────────────────

interface Props {
  sources: SceneSource[]
  onUpdateTransform: (sourceId: string, transform: SourceTransform) => void
}

// ── Componente ──────────────────────────────────────────────────────────────

export default function CanvasLayoutEditor({ sources, onUpdateTransform }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  const [stageOffsetX, setStageOffsetX] = useState(0)

  const [selected, setSelected] = useState<string | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [resize, setResize] = useState<ResizeState | null>(null)

  // Transformaciones locales mientras se arrastra (antes de confirmar con onUpdateTransform)
  const [localTransforms, setLocalTransforms] = useState<Record<string, SourceTransform>>({})

  const [hoveredLayer, setHoveredLayer] = useState<string | null>(null)

  // Actualizar escala según el contenedor
  const updateLayout = useCallback(() => {
    if (!containerRef.current) return
    const w = containerRef.current.clientWidth - 32 - 140
    const h = containerRef.current.clientHeight - 48  // tip 24 + padding 8 + 16 buffer
    if (w <= 0 || h <= 0) return
    const s = Math.min(w / CANVAS_W, h / CANVAS_H)
    setScale(s)
    // Centrar el stage horizontalmente dentro del área izquierda
    setStageOffsetX(Math.max(0, (containerRef.current.clientWidth - 140 - CANVAS_W * s) / 2))
  }, [])

  useLayoutEffect(() => {
    updateLayout()
  }, [updateLayout])

  useEffect(() => {
    const obs = new ResizeObserver(updateLayout)
    if (containerRef.current) obs.observe(containerRef.current)
    return () => obs.disconnect()
  }, [updateLayout])

  // Convertir coords de cliente → coords canvas (1920×1080)
  function toCanvas(clientX: number, clientY: number): [number, number] {
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect) return [0, 0]
    return [
      (clientX - rect.left) / scale,
      (clientY - rect.top) / scale,
    ]
  }

  function getVisualTransform(source: SceneSource, idx: number): SourceTransform {
    if (source.transform) return source.transform
    const offset = idx * 40
    const vOffset = Math.round(offset * (CANVAS_H / CANVAS_W))
    return {
      x: offset,
      y: vOffset,
      w: CANVAS_W - offset * 2,
      h: CANVAS_H - vOffset * 2,
    }
  }

  // ── Mouse move en el stage ──────────────────────────────────────────────

  function handleMouseMove(e: React.MouseEvent) {
    const [cx, cy] = toCanvas(e.clientX, e.clientY)

    if (drag) {
      const ddx = cx - drag.startCanvasX
      const ddy = cy - drag.startCanvasY
      const newX = clamp(drag.startT.x + ddx, 0, CANVAS_W - drag.startT.w)
      const newY = clamp(drag.startT.y + ddy, 0, CANVAS_H - drag.startT.h)
      setLocalTransforms(prev => ({
        ...prev,
        [drag.sourceId]: { ...drag.startT, x: Math.round(newX), y: Math.round(newY) },
      }))
      return
    }

    if (resize) {
      const ddx = cx - resize.startCanvasX
      const ddy = cy - resize.startCanvasY
      const { startT, handle } = resize
      let { x, y, w, h } = startT

      switch (handle) {
        case 'nw':
          x = clamp(startT.x + ddx, 0, startT.x + startT.w - MIN_SIZE)
          y = clamp(startT.y + ddy, 0, startT.y + startT.h - MIN_SIZE)
          w = startT.x + startT.w - x
          h = startT.y + startT.h - y
          break
        case 'n':
          y = clamp(startT.y + ddy, 0, startT.y + startT.h - MIN_SIZE)
          h = startT.y + startT.h - y
          break
        case 'ne':
          w = clamp(startT.w + ddx, MIN_SIZE, CANVAS_W - startT.x)
          y = clamp(startT.y + ddy, 0, startT.y + startT.h - MIN_SIZE)
          h = startT.y + startT.h - y
          break
        case 'e':
          w = clamp(startT.w + ddx, MIN_SIZE, CANVAS_W - startT.x)
          break
        case 'se':
          w = clamp(startT.w + ddx, MIN_SIZE, CANVAS_W - startT.x)
          h = clamp(startT.h + ddy, MIN_SIZE, CANVAS_H - startT.y)
          break
        case 's':
          h = clamp(startT.h + ddy, MIN_SIZE, CANVAS_H - startT.y)
          break
        case 'sw':
          x = clamp(startT.x + ddx, 0, startT.x + startT.w - MIN_SIZE)
          w = startT.x + startT.w - x
          h = clamp(startT.h + ddy, MIN_SIZE, CANVAS_H - startT.y)
          break
        case 'w':
          x = clamp(startT.x + ddx, 0, startT.x + startT.w - MIN_SIZE)
          w = startT.x + startT.w - x
          break
      }

      setLocalTransforms(prev => ({
        ...prev,
        [resize.sourceId]: {
          x: Math.round(x), y: Math.round(y),
          w: Math.round(w), h: Math.round(h),
        },
      }))
    }
  }

  function commitInteraction() {
    if (drag) {
      const t = localTransforms[drag.sourceId]
      if (t) onUpdateTransform(drag.sourceId, t)
      setDrag(null)
    }
    if (resize) {
      const t = localTransforms[resize.sourceId]
      if (t) onUpdateTransform(resize.sourceId, t)
      setResize(null)
    }
  }

  // ── Mousedown en fuente (mover) ─────────────────────────────────────────

  function handleSourceMouseDown(e: React.MouseEvent, source: SceneSource, visualT: SourceTransform) {
    e.stopPropagation()
    setSelected(source.id)
    const [cx, cy] = toCanvas(e.clientX, e.clientY)
    setDrag({
      sourceId: source.id,
      startCanvasX: cx,
      startCanvasY: cy,
      startT: localTransforms[source.id] ?? visualT,
    })
  }

  // ── Mousedown en handle (redimensionar) ────────────────────────────────

  function handleHandleMouseDown(e: React.MouseEvent, source: SceneSource, handle: HandlePos, visualT: SourceTransform) {
    e.stopPropagation()
    const [cx, cy] = toCanvas(e.clientX, e.clientY)
    setResize({
      sourceId: source.id,
      handle,
      startCanvasX: cx,
      startCanvasY: cy,
      startT: localTransforms[source.id] ?? visualT,
    })
  }

  // ── Posición de cada handle ─────────────────────────────────────────────

  function getHandleStyle(handle: HandlePos, sw: number, sh: number): React.CSSProperties {
    const hs = HANDLE_SIZE
    const half = hs / 2
    const positions: Record<HandlePos, { left: number; top: number }> = {
      nw: { left: -half, top: -half },
      n:  { left: sw / 2 - half, top: -half },
      ne: { left: sw - half, top: -half },
      e:  { left: sw - half, top: sh / 2 - half },
      se: { left: sw - half, top: sh - half },
      s:  { left: sw / 2 - half, top: sh - half },
      sw: { left: -half, top: sh - half },
      w:  { left: -half, top: sh / 2 - half },
    }
    const pos = positions[handle]
    return {
      position: 'absolute',
      left: pos.left,
      top: pos.top,
      width: hs,
      height: hs,
      background: '#ffffff',
      border: '1px solid rgba(0,0,0,0.6)',
      borderRadius: 2,
      cursor: HANDLE_CURSORS[handle],
      zIndex: 10,
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  const stageW = CANVAS_W * scale
  const stageH = CANVAS_H * scale
  const isInteracting = !!drag || !!resize

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'row',
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Left area: canvas + tip */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

      {/* Stage container centrado */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'flex-start',
          paddingLeft: stageOffsetX > 0 ? stageOffsetX - 4 : 0,
          paddingTop: 8,
          paddingBottom: 4,
          paddingRight: 4,
          overflow: 'visible',
        }}
        onMouseMove={handleMouseMove}
        onMouseUp={commitInteraction}
        onMouseLeave={commitInteraction}
      >
        {/* Stage 1920×1080 escalado */}
        <div
          ref={stageRef}
          style={{
            position: 'relative',
            flexShrink: 0,
            width: stageW,
            height: stageH,
            background: '#0a0a14',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 2,
            overflow: 'visible',
            cursor: isInteracting ? 'grabbing' : 'default',
          }}
          onClick={(e) => { if (e.target === e.currentTarget) setSelected(null) }}
        >
          {/* Cuadrícula tenue */}
          <div style={{
            position: 'absolute', inset: 0, pointerEvents: 'none',
            backgroundImage: [
              'linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px)',
              'linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)',
            ].join(', '),
            backgroundSize: `${stageW / 8}px ${stageH / 6}px`,
          }} />

          {/* Label resolución */}
          <div style={{
            position: 'absolute', top: 4, left: 5,
            fontSize: 8, color: 'rgba(255,255,255,0.18)',
            fontFamily: 'monospace', pointerEvents: 'none',
          }}>
            1920×1080
          </div>

          {/* Mensaje vacío */}
          {sources.length === 0 && (
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'rgba(255,255,255,0.15)', fontSize: 11,
              fontStyle: 'italic', pointerEvents: 'none',
            }}>
              Sin fuentes visibles en esta escena
            </div>
          )}

          {/* Fuentes */}
          {sources.map((source, idx) => {
            const visualT = getVisualTransform(source, idx)
            const t = localTransforms[source.id] ?? visualT
            const hasExplicitTransform = !!source.transform
            const color = SOURCE_COLORS[source.type] ?? '#818cf8'
            const isSel = selected === source.id
            const isDragging = drag?.sourceId === source.id
            const isResizing = resize?.sourceId === source.id

            const sx = t.x * scale
            const sy = t.y * scale
            const sw = t.w * scale
            const sh = t.h * scale

            const borderStyle = hasExplicitTransform ? 'solid' : 'dashed'

            return (
              <div
                key={source.id}
                style={{
                  position: 'absolute',
                  left: sx,
                  top: sy,
                  width: sw,
                  height: sh,
                  border: `${isSel ? 2 : 1}px ${borderStyle} ${isSel ? color : color + 'aa'}`,
                  background: isSel ? color + '28' : color + '0f',
                  boxSizing: 'border-box',
                  cursor: isDragging || isResizing ? 'grabbing' : 'grab',
                  zIndex: isSel ? 5 : 1,
                  transition: isDragging || isResizing ? 'none' : 'border-color 0.1s',
                }}
                onMouseDown={e => handleSourceMouseDown(e, source, visualT)}
              >
                {/* Nombre de la fuente */}
                <div style={{
                  position: 'absolute',
                  top: 3,
                  left: 4,
                  fontSize: Math.max(7, Math.round(9 * scale)),
                  color: color,
                  fontWeight: 700,
                  fontFamily: 'monospace',
                  letterSpacing: '0.04em',
                  pointerEvents: 'none',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  maxWidth: sw - 10,
                  textShadow: '0 1px 3px rgba(0,0,0,1)',
                }}>
                  {source.name}
                </div>

                {/* Coordenadas al seleccionar */}
                {isSel && sw > 50 && sh > 24 && (
                  <div style={{
                    position: 'absolute',
                    bottom: 3,
                    right: 4,
                    fontSize: Math.max(6, Math.round(8 * scale)),
                    color: color + 'cc',
                    fontFamily: 'monospace',
                    pointerEvents: 'none',
                    textShadow: '0 1px 3px rgba(0,0,0,1)',
                  }}>
                    {t.x},{t.y} · {t.w}×{t.h}
                  </div>
                )}

                {/* 8 handles de resize (solo fuente seleccionada) */}
                {isSel && (['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as HandlePos[]).map(handle => (
                  <div
                    key={handle}
                    style={getHandleStyle(handle, sw, sh)}
                    onMouseDown={e => handleHandleMouseDown(e, source, handle, visualT)}
                  />
                ))}
              </div>
            )
          })}
        </div>
      </div>

      {/* Tip */}
      <div style={{
        flexShrink: 0,
        height: 24,
        display: 'flex',
        alignItems: 'center',
        paddingLeft: stageOffsetX + 2,
        fontSize: 9,
        color: '#3a3a5c',
        fontStyle: 'italic',
      }}>
        Arrastra para mover · Handles para redimensionar · Click fuera para deseleccionar
      </div>

      </div>{/* end left-area */}

      {/* LAYERS PANEL */}
      <div style={{
        flexShrink: 0,
        width: 140,
        display: 'flex',
        flexDirection: 'column',
        background: '#181825',
        borderLeft: '1px solid rgba(255,255,255,0.06)',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          flexShrink: 0,
          height: 28,
          display: 'flex',
          alignItems: 'center',
          paddingLeft: 10,
          paddingRight: 8,
          borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}>
          <span style={{
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: '#64748b',
          }}>Capas</span>
          <span style={{ marginLeft: 'auto', fontSize: 9, color: '#3a3a5c', fontFamily: 'monospace' }}>
            {sources.length}
          </span>
        </div>

        {/* Lista de capas */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          {sources.length === 0 && (
            <div style={{ padding: '12px 10px', fontSize: 9, color: '#3a3a5c', fontStyle: 'italic' }}>
              Sin fuentes
            </div>
          )}
          {[...sources].reverse().map((source) => {
            const color = SOURCE_COLORS[source.type] ?? '#818cf8'
            const isSel = selected === source.id
            const isHov = hoveredLayer === source.id
            return (
              <div
                key={source.id}
                onMouseEnter={() => setHoveredLayer(source.id)}
                onMouseLeave={() => setHoveredLayer(null)}
                onClick={() => setSelected(source.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  paddingLeft: 10,
                  paddingRight: 8,
                  height: 30,
                  cursor: 'pointer',
                  background: isSel ? color + '22' : isHov ? 'rgba(255,255,255,0.04)' : 'transparent',
                  borderLeft: isSel ? `2px solid ${color}` : '2px solid transparent',
                  transition: 'background 0.1s',
                  boxSizing: 'border-box',
                }}
              >
                <span style={{
                  flexShrink: 0, width: 6, height: 6, borderRadius: '50%',
                  background: color, opacity: isSel ? 1 : 0.7,
                }} />
                <span style={{
                  flex: 1, fontSize: 10,
                  color: isSel ? '#e4e4f0' : '#64748b',
                  fontWeight: isSel ? 600 : 400,
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                }}>
                  {source.name}
                </span>
              </div>
            )
          })}
        </div>
      </div>

    </div>
  )
}
