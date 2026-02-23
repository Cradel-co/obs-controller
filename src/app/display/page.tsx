'use client'

import React, { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import type { DisplayState } from '@/types'
import dynamic from 'next/dynamic'

// Importar dinámicamente para evitar crash SSR (window is not defined)
const KonvaBandera = dynamic(() => import('@/components/display/KonvaBandera'), { ssr: false })
const KonvaPDFViewer = dynamic(() => import('@/components/display/KonvaPDFViewer'), { ssr: false })
const KonvaVideoLayer = dynamic(() => import('@/components/display/KonvaVideoLayer'), { ssr: false })
const KonvaTextSlide = dynamic(() => import('@/components/display/KonvaTextSlide'), { ssr: false })
const CameraLayer = dynamic(() => import('@/components/display/CameraLayer'), { ssr: false })

const STAGE_W = 1920
const STAGE_H = 1080

function emptyState(): DisplayState {
  return {
    mode: 'none',
    isLive: false,
    bandera: null,
    pdf: null,
    video: null,
    text: null,
    slide: null,
    camera: null,
    lastUpdated: 0,
  }
}

export default function DisplayPage() {
  const [state, setState] = useState<DisplayState>(emptyState())
  const [connected, setConnected] = useState(false)
  const [scale, setScale] = useState({ x: 1, y: 1 })
  const containerRef = useRef<HTMLDivElement>(null)

  // Escalar el stage a cualquier resolución manteniendo coordenadas 1920×1080
  useEffect(() => {
    function updateScale() {
      const vw = window.innerWidth
      const vh = window.innerHeight
      setScale({ x: vw / STAGE_W, y: vh / STAGE_H })
    }
    updateScale()
    window.addEventListener('resize', updateScale)
    return () => window.removeEventListener('resize', updateScale)
  }, [])

  useEffect(() => {
    const socket: Socket = io({ path: '/socket.io' })

    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))

    // Evento nuevo: estado completo
    socket.on('display-state-full', (data: DisplayState) => setState(data))

    // Eventos legacy: compatibilidad con clientes existentes
    socket.on('display-sync', (data: Partial<DisplayState>) => {
      setState(prev => ({ ...emptyState(), ...prev, ...data }))
    })
    socket.on('display-update', (data: Partial<DisplayState>) => {
      setState(prev => ({ ...prev, ...data }))
    })

    return () => { socket.disconnect() }
  }, [])

  const showBandera = state.isLive && !!state.bandera && state.mode === 'lower-third'
  const showPDF     = state.isLive && !!state.pdf    && state.mode === 'pdf'
  const showVideo   = state.isLive && !!state.video  && state.mode === 'video'
  const showSlide   = state.isLive && !!state.slide  && state.mode === 'slide'
  const showText    = state.isLive && !!state.text   && state.mode === 'text'
  const showCustom  = state.isLive && !!state.text   && state.mode === 'custom'
  const showCamera  = state.isLive && !!state.camera && state.mode === 'camera'

  return (
    // Fondo verde puro para chroma key en OBS
    <div
      style={{
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: '#00FF00',
        position: 'relative',
      }}
    >
      {/* Stage escalado — coordenadas siempre en 1920×1080 */}
      <div
        ref={containerRef}
        style={{
          width: STAGE_W,
          height: STAGE_H,
          position: 'absolute',
          top: 0,
          left: 0,
          transformOrigin: 'top left',
          transform: `scale(${scale.x}, ${scale.y})`,
        }}
      >
        {/* Modo multi-layer: renderiza todas las capas en z-order */}
        {state.mode === 'multi' && state.isLive && (state.layers ?? [])
          .slice()
          .sort((a, b) => a.zIndex - b.zIndex)
          .map(layer => {
            const t = layer.transform ?? { x: 0, y: 0, w: STAGE_W, h: STAGE_H }
            const wrapperStyle: React.CSSProperties = {
              position: 'absolute',
              left: t.x,
              top: t.y,
              width: t.w,
              height: t.h,
              zIndex: layer.zIndex,
              overflow: 'hidden',
            }
            if (layer.type === 'camera' && layer.camera)
              return <div key={layer.sourceId} style={wrapperStyle}><CameraLayer camera={layer.camera} /></div>
            if (layer.type === 'video' && layer.video)
              return <div key={layer.sourceId} style={wrapperStyle}><KonvaVideoLayer video={layer.video} stageWidth={t.w} stageHeight={t.h} /></div>
            if (layer.type === 'pdf' && layer.pdf)
              return <div key={layer.sourceId} style={wrapperStyle}><KonvaPDFViewer pdf={layer.pdf} stageWidth={t.w} stageHeight={t.h} /></div>
            if (layer.type === 'lower-third' && layer.bandera)
              return <div key={layer.sourceId} style={wrapperStyle}><KonvaBandera bandera={layer.bandera} stageWidth={t.w} stageHeight={t.h} /></div>
            if ((layer.type === 'text' || layer.type === 'slide') && layer.text)
              return <div key={layer.sourceId} style={wrapperStyle}><KonvaTextSlide content={layer.text} stageWidth={t.w} stageHeight={t.h} /></div>
            if (layer.type === 'custom' && layer.text)
              return (
                <div key={layer.sourceId}
                  style={{ ...wrapperStyle, pointerEvents: 'none' }}
                  dangerouslySetInnerHTML={{ __html: layer.text.content }}
                />
              )
            return null
          })}

        {/* Capa 0a: Cámara WebRTC */}
        {showCamera && (
          <CameraLayer camera={state.camera!} />
        )}

        {/* Capa 0: Video */}
        {showVideo && (
          <KonvaVideoLayer
            video={state.video!}
            stageWidth={STAGE_W}
            stageHeight={STAGE_H}
          />
        )}

        {/* Capa 1: PDF */}
        {showPDF && (
          <KonvaPDFViewer
            pdf={state.pdf!}
            stageWidth={STAGE_W}
            stageHeight={STAGE_H}
          />
        )}

        {/* Capa 2: Texto / Slide */}
        {showSlide && (
          <KonvaTextSlide
            key={`slide-${state.slide!.index}`}
            content={state.slide!}
            stageWidth={STAGE_W}
            stageHeight={STAGE_H}
          />
        )}
        {showText && (
          <KonvaTextSlide
            key={`text-${state.lastUpdated}`}
            content={state.text!}
            stageWidth={STAGE_W}
            stageHeight={STAGE_H}
          />
        )}

        {/* Capa 3: HTML Custom (overlay absoluto sobre el canvas) */}
        {showCustom && (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 20,
            }}
            // El HTML ya viene sanitizado del operador local — uso interno de confianza
            dangerouslySetInnerHTML={{ __html: state.text!.content }}
          />
        )}

        {/* Capa 4: Bandera TV (siempre encima) */}
        {showBandera && (
          <KonvaBandera
            key={`bandera-${state.lastUpdated}`}
            bandera={state.bandera!}
            stageWidth={STAGE_W}
            stageHeight={STAGE_H}
          />
        )}
      </div>

      {/* Indicador de conexión */}
      {!connected && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'rgba(0,0,0,0.65)',
            padding: '6px 12px',
            borderRadius: 999,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: '#ef4444',
              display: 'inline-block',
            }}
          />
          <span style={{ color: '#fff', fontSize: 12, fontWeight: 500 }}>Sin conexión</span>
        </div>
      )}
    </div>
  )
}
