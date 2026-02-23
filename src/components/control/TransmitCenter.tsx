'use client'

import { useState, useRef, useEffect } from 'react'
import type { DisplayState } from '@/types'

interface Props {
  state: DisplayState
  onCut: () => void
  onTransmit?: () => void
  canTransmit?: boolean
  onTransitionChange?: (progress: number) => void
  studioMode?: boolean
  onToggleStudioMode?: () => void
  transitionType?: 'cut' | 'fade'
  transitionDuration?: number
  onTransitionTypeChange?: (t: 'cut' | 'fade') => void
  onTransitionDurationChange?: (ms: number) => void
}

export default function TransmitCenter({
  state,
  onCut,
  onTransmit,
  canTransmit = false,
  onTransitionChange,
  studioMode = false,
  onToggleStudioMode,
  transitionType = 'cut',
  transitionDuration = 500,
  onTransitionTypeChange,
  onTransitionDurationChange,
}: Props) {
  const isLive = state.isLive
  const [isCutting, setIsCutting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)

  function handleCut() {
    if (isCutting || !isLive) return
    setIsCutting(true)
    setTimeout(() => {
      onCut()
      setIsCutting(false)
    }, 700)
  }

  function calcProgress(clientX: number, el: HTMLElement | null): number {
    if (!el) return 0
    const rect = el.getBoundingClientRect()
    const raw = ((clientX - rect.left) / rect.width) * 100
    return Math.max(0, Math.min(100, raw))
  }

  function handleTrackMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if (!canTransmit || isLive) return
    e.preventDefault()
    setIsDragging(true)
    const p = calcProgress(e.clientX, e.currentTarget)
    setProgress(p)
    onTransitionChange?.(p)
  }

  useEffect(() => {
    if (!isDragging) return

    function handleMove(e: MouseEvent) {
      const p = calcProgress(e.clientX, trackRef.current)
      setProgress(p)
      onTransitionChange?.(p)
    }

    function handleUp(e: MouseEvent) {
      setIsDragging(false)
      const final = calcProgress(e.clientX, trackRef.current)
      if (final >= 98) {
        onTransmit?.()
      }
      setProgress(0)
      onTransitionChange?.(0)
    }

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
  }, [isDragging, onTransmit, onTransitionChange])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        gap: 10,
        padding: '14px 12px',
      }}
    >
      {/* ── Toggle Studio Mode ── */}
      <button
        onClick={onToggleStudioMode}
        style={{
          width: '100%',
          height: 28,
          borderRadius: 8,
          background: studioMode
            ? 'rgba(99,102,241,0.15)'
            : 'rgba(255,255,255,0.03)',
          border: studioMode
            ? '1px solid rgba(99,102,241,0.4)'
            : '1px solid rgba(255,255,255,0.06)',
          color: studioMode ? '#818cf8' : 'rgba(255,255,255,0.2)',
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: '0.1em',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
      >
        {studioMode ? '● ESTUDIO  ON' : '○ ESTUDIO  OFF'}
      </button>

      {/* ── Selector CUT / FADE (solo Studio Mode ON) ── */}
      {studioMode && (
        <div style={{ width: '100%' }}>
          <div style={{
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: '0.1em',
            color: '#3a3a5c',
            textTransform: 'uppercase',
            marginBottom: 4,
          }}>
            MODO TRANSICIÓN
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['cut', 'fade'] as const).map(t => (
              <button
                key={t}
                onClick={() => onTransitionTypeChange?.(t)}
                style={{
                  flex: 1,
                  height: 26,
                  borderRadius: 6,
                  background: transitionType === t
                    ? 'rgba(99,102,241,0.2)'
                    : 'rgba(255,255,255,0.03)',
                  border: transitionType === t
                    ? '1px solid rgba(99,102,241,0.5)'
                    : '1px solid rgba(255,255,255,0.06)',
                  color: transitionType === t ? '#818cf8' : 'rgba(255,255,255,0.3)',
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  cursor: 'pointer',
                }}
              >
                {t.toUpperCase()}
              </button>
            ))}
          </div>
          {transitionType === 'fade' && (
            <div style={{ marginTop: 6 }}>
              <input
                type="range"
                min={100}
                max={2000}
                step={100}
                value={transitionDuration}
                onChange={e => onTransitionDurationChange?.(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#6366f1' }}
              />
              <span style={{ fontSize: 9, color: '#4a4a6a' }}>{transitionDuration}ms</span>
            </div>
          )}
        </div>
      )}

      {/* ── Botón TRANSMITIR / TRANSICIÓN ── */}
      <button
        onClick={onTransmit}
        disabled={!canTransmit}
        style={{
          width: '100%',
          height: 40,
          borderRadius: 10,
          border: canTransmit
            ? 'none'
            : '1px solid rgba(255,255,255,0.08)',
          cursor: canTransmit ? 'pointer' : 'not-allowed',
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: '0.12em',
          color: canTransmit ? '#fff' : 'rgba(255,255,255,0.2)',
          background: canTransmit
            ? 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)'
            : 'rgba(255,255,255,0.03)',
          boxShadow: canTransmit
            ? '0 0 0 1px rgba(99,102,241,0.5), 0 4px 16px rgba(99,102,241,0.4)'
            : 'none',
          transition: 'all 0.2s ease',
          textTransform: 'uppercase',
        }}
        onMouseEnter={e => {
          if (!canTransmit) return
          e.currentTarget.style.transform = 'translateY(-1px)'
          e.currentTarget.style.boxShadow =
            '0 0 0 1px rgba(99,102,241,0.7), 0 6px 24px rgba(99,102,241,0.6)'
        }}
        onMouseLeave={e => {
          e.currentTarget.style.transform = 'translateY(0)'
          e.currentTarget.style.boxShadow = canTransmit
            ? '0 0 0 1px rgba(99,102,241,0.5), 0 4px 16px rgba(99,102,241,0.4)'
            : 'none'
        }}
      >
        {studioMode ? '● TRANSICIÓN' : '● TRANSMITIR'}
      </button>

      {/* ── Botón CORTAR ── */}
      <button
        onClick={handleCut}
        disabled={!isLive || isCutting}
        style={{
          width: '100%',
          height: 40,
          borderRadius: 10,
          border: isCutting
            ? '1px solid rgba(245,158,11,0.3)'
            : isLive
            ? 'none'
            : '1px solid rgba(255,255,255,0.08)',
          cursor: isLive && !isCutting ? 'pointer' : 'not-allowed',
          fontSize: 12,
          fontWeight: 900,
          letterSpacing: '0.16em',
          color: isCutting ? 'rgba(245,158,11,0.8)' : isLive ? '#fff' : 'rgba(255,255,255,0.2)',
          background: isCutting
            ? 'rgba(245,158,11,0.08)'
            : isLive
            ? 'linear-gradient(135deg, #e94560 0%, #c73652 100%)'
            : 'rgba(255,255,255,0.03)',
          boxShadow: isCutting
            ? 'none'
            : isLive
            ? '0 0 0 1px rgba(233,69,96,0.5), 0 4px 16px rgba(233,69,96,0.4)'
            : 'none',
          transition: 'all 0.25s ease',
          textTransform: 'uppercase',
        }}
        onMouseEnter={e => {
          if (!isLive || isCutting) return
          e.currentTarget.style.transform = 'translateY(-1px)'
          e.currentTarget.style.boxShadow =
            '0 0 0 1px rgba(233,69,96,0.7), 0 6px 24px rgba(233,69,96,0.6)'
        }}
        onMouseLeave={e => {
          e.currentTarget.style.transform = 'translateY(0)'
          e.currentTarget.style.boxShadow =
            isLive && !isCutting
              ? '0 0 0 1px rgba(233,69,96,0.5), 0 4px 16px rgba(233,69,96,0.4)'
              : 'none'
        }}
      >
        {isCutting ? '■ CORTANDO...' : isLive ? '■ CORTAR' : 'CORTAR'}
      </button>

      {/* ── Barra de transición deslizable ── */}
      <div
        ref={trackRef}
        onMouseDown={handleTrackMouseDown}
        style={{
          width: '100%',
          height: 28,
          borderRadius: 14,
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
          position: 'relative',
          cursor: canTransmit && !isLive ? 'pointer' : 'not-allowed',
          overflow: 'hidden',
          userSelect: 'none',
          flexShrink: 0,
        }}
      >
        {/* Fill indigo proporcional al progress */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
            borderRadius: 14,
            transition: isDragging ? 'none' : 'width 0.4s cubic-bezier(0.25,0.46,0.45,0.94)',
            opacity: canTransmit && !isLive ? 1 : 0.3,
          }}
        />
        {/* Texto centrado */}
        <span
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.1em',
            color:
              canTransmit && !isLive ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.15)',
            zIndex: 2,
            userSelect: 'none',
            pointerEvents: 'none',
          }}
        >
          {progress > 0 ? `${Math.round(progress)}%` : '← DESLIZAR →'}
        </span>
      </div>
    </div>
  )
}
