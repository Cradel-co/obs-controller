'use client'

import { useState, useEffect } from 'react'
import type { DisplayState } from '@/types'

interface Props {
  state: DisplayState
  transitionProgress?: number
  isTransitioning?: boolean
  transitionDuration?: number
}

export default function LivePreview({ state, transitionProgress = 0, isTransitioning = false, transitionDuration = 500 }: Props) {
  const isLive = state.isLive && state.mode !== 'none'
  const [displaySrc, setDisplaySrc] = useState('/display')

  useEffect(() => {
    setDisplaySrc(`http://localhost:${window.location.port || '3000'}/display`)
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '8px 8px 0' }}>

      {/* iframe con borde OBS — tamaño fijo 16:9 */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 340,
          aspectRatio: '16 / 9',
          background: '#000',
          borderRadius: 8,
          overflow: 'hidden',
          border: isLive
            ? '2px solid rgba(233,69,96,0.6)'
            : '1px solid rgba(255,255,255,0.08)',
          boxShadow: isLive
            ? '0 0 0 1px rgba(233,69,96,0.2), 0 0 20px rgba(233,69,96,0.15)'
            : 'none',
          transition: 'all 0.3s ease',
          flexShrink: 0,
        }}
      >
        <iframe
          src={displaySrc}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block', pointerEvents: 'none' }}
          title="Display preview"
        />

        {/* Overlay: opaco sin señal, se desvanece al deslizar, invisible en vivo */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: '#111118',
          zIndex: 2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          opacity: isLive ? 0 : 1 - transitionProgress / 100,
          transition: 'opacity 0.15s ease',
          pointerEvents: 'none',
        }}>
          <span style={{ fontSize: 22, opacity: 0.12 }}>📺</span>
          <span style={{ fontSize: 10, color: '#242436', fontWeight: 600, letterSpacing: '0.08em' }}>SIN SEÑAL</span>
        </div>

        {/* Overlay fade de transición */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: '#000',
          zIndex: 4,
          opacity: isTransitioning ? 1 : 0,
          transition: isTransitioning
            ? 'none'
            : `opacity ${transitionDuration}ms ease`,
          pointerEvents: 'none',
        }} />

        {/* Badge EN VIVO encima del iframe */}
        {isLive && (
          <div
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              padding: '3px 8px',
              borderRadius: 4,
              background: 'rgba(233,69,96,0.9)',
              backdropFilter: 'blur(8px)',
              zIndex: 3,
            }}
          >
            <span
              style={{
                width: 5,
                height: 5,
                borderRadius: '50%',
                background: '#fff',
                display: 'inline-block',
                animation: 'dot-blink 1.2s ease-in-out infinite',
              }}
            />
            <span style={{ fontSize: 9, fontWeight: 800, color: '#fff', letterSpacing: '0.1em' }}>
              EN VIVO
            </span>
          </div>
        )}
      </div>

    </div>
  )
}
