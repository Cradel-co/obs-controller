'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import type { DisplayState, BanderaContent, PDFContent, VideoContent, CameraContent, ActiveLayer, SourceTransform } from '@/types'
import type { Scene, SceneSource, BuiltinSourceType } from '@/components/control/sceneTypes'
import {
  getAllSourceTypes,
  saveSourceType,
  deleteSourceType,
  type CustomSourceType,
} from '@/lib/sourceTypesDB'

// Paneles de contenido
import BanderaPanel from '@/components/control/BanderaPanel'
import PDFPanel from '@/components/control/PDFPanel'
import VideoPanel from '@/components/control/VideoPanel'
import CustomPanel, { renderHtmlTemplate } from '@/components/control/CustomPanel'
import CustomTypeManager from '@/components/control/CustomTypeManager'
import CameraPanel from '@/components/control/CameraPanel'

// Nuevos componentes OBS-style
import TransmitCenter from '@/components/control/TransmitCenter'
import LivePreview from '@/components/control/LivePreview'
import ScenesPanel from '@/components/control/ScenesPanel'
import SourcesPanel from '@/components/control/SourcesPanel'
import ScenePreview from '@/components/control/ScenePreview'
import PanelResizer from '@/components/control/PanelResizer'
import CanvasLayoutEditor from '@/components/control/CanvasLayoutEditor'

// ── Constantes ─────────────────────────────────────────────────

const STORAGE_KEY = 'viwerDnp_scenes'

const BUILTIN_DEFAULT_NAMES: Record<BuiltinSourceType, string> = {
  'lower-third': 'Bandera TV',
  pdf: 'PDF',
  video: 'Video',
  camera: 'Cámara',
}

// Escenas por defecto con IDs estáticos para evitar mismatch de hidratación
const DEFAULT_SCENES: Scene[] = [
  { id: 'scene-inicio', name: 'Inicio', sources: [] },
  {
    id: 'scene-predicacion',
    name: 'Predicación',
    sources: [
      {
        id: 'source-bandera-default',
        type: 'lower-third',
        name: 'Bandera TV',
        visible: true,
      },
    ],
  },
  { id: 'scene-adoracion', name: 'Adoración', sources: [] },
]

function genId(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36)
}

function loadScenes(): Scene[] {
  if (typeof window === 'undefined') return DEFAULT_SCENES
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {}
  return DEFAULT_SCENES
}

function emptyDisplayState(): DisplayState {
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

// ── Componente principal ────────────────────────────────────────

export default function ControlPage() {
  // Estado de Socket.IO y display
  const [displayState, setDisplayState] = useState<DisplayState>(emptyDisplayState())
  const [connected, setConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const [copied, setCopied] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Tipos de fuente personalizados (IndexedDB)
  const [customTypes, setCustomTypes] = useState<CustomSourceType[]>([])
  const [showTypeManager, setShowTypeManager] = useState(false)
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null)

  function handleCopyOBSUrl() {
    navigator.clipboard.writeText('http://localhost:3000/display')
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  // Estado de Escenas y Fuentes (client-side)
  const [scenes, setScenes] = useState<Scene[]>(DEFAULT_SCENES)
  const [activeSceneId, setActiveSceneId] = useState<string>(DEFAULT_SCENES[0].id)
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null)

  // ── Vista Previa: modo tabs ──────────────────────────────────
  const [vistaMode, setVistaMode] = useState<'control' | 'preview'>('control')
  const [showLayoutModal, setShowLayoutModal] = useState(false)

  // ── Studio Mode ─────────────────────────────────────────────
  const [studioMode, setStudioMode] = useState(false)
  const [transitionType, setTransitionType] = useState<'cut' | 'fade'>('cut')
  const [transitionDuration, setTransitionDuration] = useState(500)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [liveRef, setLiveRef] = useState<{ sceneId: string; sourceId: string } | null>(null)

  // ── Tamaños de paneles (redimensionables) ───────────────────
  const [topRowH, setTopRowH] = useState(300)       // altura fila superior (px)
  const [previewW, setPreviewW] = useState(380)     // ancho Vista Previa (px)
  const [transitionW, setTransitionW] = useState(172) // ancho columna Transición (px)
  const [scenesW, setScenesW] = useState(200)       // ancho dock Escenas (px)
  const [sourcesW, setSourcesW] = useState(220)     // ancho dock Fuentes (px)

  // Cargar desde localStorage y IndexedDB tras montar
  useEffect(() => {
    const loaded = loadScenes()
    setScenes(loaded)
    setActiveSceneId(loaded[0].id)
    const mainH = window.innerHeight - 52 - 36
    setTopRowH(Math.floor(mainH * 0.44))
    setPreviewW(Math.floor((window.innerWidth - 172 - 8) / 2))

    // Cargar tipos personalizados desde IndexedDB
    getAllSourceTypes().then(setCustomTypes).catch(() => {})

    // Cargar Studio Mode desde localStorage
    if (localStorage.getItem('viwerDnp_studioMode') === 'true') setStudioMode(true)
  }, [])

  // Persistir escenas en localStorage cuando cambian
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scenes))
    } catch {}
  }, [scenes])

  // Conexión Socket.IO
  useEffect(() => {
    const socket: Socket = io({
      path: '/socket.io',
      transports:           ['websocket'],
      reconnectionDelay:    1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 10,
    })
    socketRef.current = socket
    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))
    socket.on('display-state-full', (data: DisplayState) => setDisplayState(data))
    socket.on('display-sync', (data: Partial<DisplayState>) => {
      setDisplayState(prev => ({ ...emptyDisplayState(), ...prev, ...data }))
    })
    socket.on('display-update', (data: Partial<DisplayState>) => {
      setDisplayState(prev => ({ ...prev, ...data }))
    })
    return () => { socket.disconnect() }
  }, [])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  // ── Derivados ───────────────────────────────────────────────

  const activeScene = scenes.find(s => s.id === activeSceneId) ?? scenes[0]
  const selectedSource = activeScene?.sources.find(s => s.id === selectedSourceId) ?? null

  const canTransmit = (activeScene?.sources ?? [])
    .filter(s => s.visible)
    .some(s =>
      (s.type === 'lower-third' && !!s.bandera) ||
      (s.type === 'pdf' && !!s.pdf) ||
      (s.type === 'video' && !!s.video) ||
      (s.type === 'camera' && !!s.camera) ||
      (s.type === 'custom' && !!customTypes.find(t => t.id === s.customTypeId)?.htmlTemplate)
    )

  const activeSourceIds = displayState.mode === 'multi' && displayState.layers
    ? displayState.layers.map(l => l.sourceId)
    : null

  const [transitionProgress, setTransitionProgress] = useState(0)

  const isLive = displayState.isLive

  function isSourceLive(sourceId: string): boolean {
    if (!displayState.isLive) return false
    if (displayState.mode === 'multi') {
      return (displayState.layers ?? []).some(l => l.sourceId === sourceId)
    }
    return false
  }

  // ── Helpers Socket.IO ───────────────────────────────────────

  const emit = (event: string, data?: unknown) => socketRef.current?.emit(event, data)

  function toggleStudioMode() {
    setStudioMode(prev => {
      const next = !prev
      localStorage.setItem('viwerDnp_studioMode', String(next))
      return next
    })
  }

  function handleTransition() {
    const prevLiveRef = liveRef

    const doTransmit = () => {
      handleTransmitCentral()

      if (selectedSourceId && activeSceneId) {
        setLiveRef({ sceneId: activeSceneId, sourceId: selectedSourceId })
      } else {
        setLiveRef(null)
      }

      if (prevLiveRef) {
        setTimeout(() => {
          setActiveSceneId(prevLiveRef.sceneId)
          setSelectedSourceId(prevLiveRef.sourceId)
        }, 0)
      }
    }

    if (transitionType === 'cut') {
      doTransmit()
    } else {
      setIsTransitioning(true)
      setTimeout(() => {
        doTransmit()
        setIsTransitioning(false)
      }, 150)
    }
  }

  function handleCut() {
    emit('cut-transmission')
    setLiveRef(null)
    setIsTransitioning(false)
  }

  function handlePDFPage(page: number) {
    emit('update-pdf-page', { currentPage: page, sourceId: selectedSourceId ?? undefined })
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
    } else {
      document.exitFullscreen()
    }
  }

  // ── CRUD Escenas ────────────────────────────────────────────

  function handleSelectScene(id: string) {
    setActiveSceneId(id)
    setSelectedSourceId(null)
  }

  function handleAddScene() {
    const newScene: Scene = {
      id: genId(),
      name: `Escena ${scenes.length + 1}`,
      sources: [],
    }
    setScenes(prev => [...prev, newScene])
    setActiveSceneId(newScene.id)
    setSelectedSourceId(null)
  }

  function handleDeleteScene(id: string) {
    if (scenes.length <= 1) return
    setScenes(prev => {
      const filtered = prev.filter(s => s.id !== id)
      if (activeSceneId === id) {
        setActiveSceneId(filtered[0].id)
        setSelectedSourceId(null)
      }
      return filtered
    })
  }

  function handleRenameScene(id: string, name: string) {
    setScenes(prev => prev.map(s => s.id === id ? { ...s, name } : s))
  }

  // ── CRUD Tipos personalizados ────────────────────────────────

  async function handleSaveCustomType(type: CustomSourceType) {
    await saveSourceType(type)
    setCustomTypes(await getAllSourceTypes())
  }

  async function handleDeleteCustomType(id: string) {
    await deleteSourceType(id)
    setCustomTypes(await getAllSourceTypes())
  }

  function openTypeManagerForEdit(typeId: string) {
    setEditingTypeId(typeId)
    setShowTypeManager(true)
  }

  // ── CRUD Fuentes ────────────────────────────────────────────

  function handleAddBuiltinSource(type: BuiltinSourceType) {
    const newSource: SceneSource = {
      id: genId(),
      type,
      name: BUILTIN_DEFAULT_NAMES[type],
      visible: true,
    }
    setScenes(prev =>
      prev.map(scene =>
        scene.id === activeSceneId
          ? { ...scene, sources: [...scene.sources, newSource] }
          : scene
      )
    )
    setSelectedSourceId(newSource.id)
  }

  function handleAddCustomSource(customType: CustomSourceType) {
    const newSource: SceneSource = {
      id: genId(),
      type: 'custom',
      name: customType.name,
      visible: true,
      customTypeId: customType.id,
    }
    setScenes(prev =>
      prev.map(scene =>
        scene.id === activeSceneId
          ? { ...scene, sources: [...scene.sources, newSource] }
          : scene
      )
    )
    setSelectedSourceId(newSource.id)
  }

  function handleDeleteSource(id: string) {
    const sourceToDelete = activeScene?.sources.find(s => s.id === id)
    setScenes(prev =>
      prev.map(scene =>
        scene.id === activeSceneId
          ? { ...scene, sources: scene.sources.filter(s => s.id !== id) }
          : scene
      )
    )
    if (selectedSourceId === id) setSelectedSourceId(null)
    // Si la fuente eliminada coincide con el modo activo, cortar transmisión
    if (sourceToDelete && displayState.isLive) {
      const modeByType: Record<string, string> = {
        'lower-third': 'lower-third',
        pdf: 'pdf',
        video: 'video',
        camera: 'camera',
        custom: 'custom',
      }
      if (modeByType[sourceToDelete.type] === displayState.mode) {
        emit('cut-transmission')
      }
    }
  }

  function handleToggleVisible(id: string) {
    setScenes(prev =>
      prev.map(scene =>
        scene.id === activeSceneId
          ? {
              ...scene,
              sources: scene.sources.map(s =>
                s.id === id ? { ...s, visible: !s.visible } : s
              ),
            }
          : scene
      )
    )
  }

  // ── Guardar transform de una fuente (desde CanvasLayoutEditor) ─

  function updateSourceTransform(sourceId: string, transform: SourceTransform) {
    setScenes(prev => prev.map(scene => {
      if (scene.id !== activeSceneId) return scene
      return {
        ...scene,
        sources: scene.sources.map(s => s.id === sourceId ? { ...s, transform } : s),
      }
    }))
  }

  // ── Guardar config en fuente ────────────────────────────────

  function updateSourceConfig(
    sourceId: string,
    config: Partial<Pick<SceneSource, 'bandera' | 'pdf' | 'video' | 'camera' | 'customValues'>>
  ) {
    setScenes(prev =>
      prev.map(scene =>
        scene.id === activeSceneId
          ? {
              ...scene,
              sources: scene.sources.map(s =>
                s.id === sourceId ? { ...s, ...config } : s
              ),
            }
          : scene
      )
    )
  }

  // ── Handlers de guardado en fuente (sin emit) ───────────────

  function handleSaveBandera(bandera: BanderaContent) {
    if (selectedSource && !selectedSource.visible) return
    if (selectedSourceId) updateSourceConfig(selectedSourceId, { bandera })
  }

  function handleSavePDF(pdf: PDFContent) {
    if (selectedSource && !selectedSource.visible) return
    if (selectedSourceId) updateSourceConfig(selectedSourceId, { pdf })
  }

  function handleSaveVideo(video: VideoContent) {
    if (selectedSource && !selectedSource.visible) return
    if (selectedSourceId) updateSourceConfig(selectedSourceId, { video })
  }

  function handleSaveCamera(camera: CameraContent) {
    if (selectedSource && !selectedSource.visible) return
    if (selectedSourceId) updateSourceConfig(selectedSourceId, { camera })
  }

  function handleSaveCustom(_renderedHtml: string, values: Record<string, string>) {
    if (selectedSource && !selectedSource.visible) return
    if (selectedSourceId) updateSourceConfig(selectedSourceId, { customValues: values })
  }

  function handleSaveCustomValues(values: Record<string, string>) {
    if (selectedSourceId) updateSourceConfig(selectedSourceId, { customValues: values })
  }

  // ── Reordenar fuente en la lista ────────────────────────────

  function handleReorderSource(id: string, direction: 'up' | 'down') {
    setScenes(prev => prev.map(scene => {
      if (scene.id !== activeSceneId) return scene
      const sources = [...scene.sources]
      const idx = sources.findIndex(s => s.id === id)
      if (idx === -1) return scene
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1
      if (targetIdx < 0 || targetIdx >= sources.length) return scene
      ;[sources[idx], sources[targetIdx]] = [sources[targetIdx], sources[idx]]
      return { ...scene, sources }
    }))
  }

  // ── Handler TRANSMITIR central (envía todas las capas visibles) ──

  function handleTransmitCentral() {
    const visibleSources = (activeScene?.sources ?? []).filter(s => s.visible)
    const layers: ActiveLayer[] = []

    visibleSources.forEach((source, idx) => {
      // top de lista = zIndex más alto (frente)
      const zIndex = visibleSources.length - 1 - idx

      if (source.type === 'lower-third' && source.bandera)
        layers.push({ sourceId: source.id, type: 'lower-third', zIndex, bandera: source.bandera, transform: source.transform })
      else if (source.type === 'pdf' && source.pdf)
        layers.push({ sourceId: source.id, type: 'pdf', zIndex, pdf: source.pdf, transform: source.transform })
      else if (source.type === 'video' && source.video)
        layers.push({ sourceId: source.id, type: 'video', zIndex, video: source.video, transform: source.transform })
      else if (source.type === 'camera' && source.camera)
        layers.push({ sourceId: source.id, type: 'camera', zIndex, camera: source.camera, transform: source.transform })
      else if (source.type === 'custom' && source.customTypeId) {
        const ct = customTypes.find(t => t.id === source.customTypeId)
        if (ct) {
          const rendered = renderHtmlTemplate(ct.htmlTemplate, source.customValues ?? {})
          layers.push({ sourceId: source.id, type: 'custom', zIndex, text: { content: rendered }, transform: source.transform })
        }
      }
    })

    if (layers.length === 0) return
    emit('transmit-layers', { layers })
  }

  // ── Render ──────────────────────────────────────────────────

  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        flexDirection: 'row',
        background: '#111118',
        overflow: 'hidden',
      }}
    >
      {/* ── Sidebar vertical ────────────────────────────────── */}
      {!isFullscreen && (
      <header
        style={{
          flexShrink: 0,
          width: 52,
          height: '100vh',
          padding: '12px 0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'rgba(13,13,22,0.96)',
          borderRight: '1px solid rgba(255,255,255,0.06)',
          boxShadow: '1px 0 0 rgba(0,0,0,0.5), 2px 0 30px rgba(0,0,0,0.3)',
          zIndex: 50,
        }}
      >
        {/* Logo */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 6,
              background: 'linear-gradient(135deg, #6366f1, #a855f7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10,
              fontWeight: 700,
              color: '#fff',
              letterSpacing: '0.05em',
            }}
          >
            OBS
          </div>
        </div>

        {/* Botones: acciones */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <button
            onClick={handleCopyOBSUrl}
            title={copied ? '¡Copiado!' : 'Copiar URL Browser Source · 1920×1080 · #00FF00'}
            style={{
              width: 28,
              height: 28,
              borderRadius: 5,
              background: copied ? 'rgba(52,211,153,0.08)' : 'rgba(99,102,241,0.08)',
              border: `1px solid ${copied ? 'rgba(52,211,153,0.2)' : 'rgba(99,102,241,0.2)'}`,
              color: copied ? '#34d399' : '#818cf8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              transition: 'all 0.2s ease',
            }}
          >
            {copied ? '✓' : '⧉'}
          </button>

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            style={{
              width: 28,
              height: 28,
              borderRadius: 5,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.07)',
              color: '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
            }}
          >
            {isFullscreen ? '⊠' : '⛶'}
          </button>

          <a
            href="/settings"
            title="Configuración"
            style={{
              width: 28,
              height: 28,
              borderRadius: 5,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.07)',
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              textDecoration: 'none',
            }}
          >
            ⚙
          </a>

          <a
            href="/display"
            target="_blank"
            rel="noopener noreferrer"
            title="Ver display"
            style={{
              width: 28,
              height: 28,
              borderRadius: 5,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.07)',
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              textDecoration: 'none',
            }}
          >
            ↗
          </a>
        </div>
      </header>
      )}

      {/* ── Área principal (top + docks) ────────────────────── */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          minHeight: 0,
        }}
      >
        {/* ── FILA SUPERIOR: Vista Previa | Transición | Programa ── */}
        <div
          style={{
            height: topRowH,
            flexShrink: 0,
            display: 'flex',
            overflow: 'hidden',
          }}
        >
          {/* Vista Previa (izquierda, ancho redimensionable) */}
          <div
            style={{
              width: previewW,
              flexShrink: 0,
              background: '#181825',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div className="obs-dock-header">
              <span style={{ fontSize: 11 }}>▣</span>
              <span className="obs-section-label">Vista Previa</span>
              {/* Tabs Control / Preview */}
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
                {(['control', 'preview'] as const).map(m => (
                  <button
                    key={m}
                    onClick={() => setVistaMode(m)}
                    style={{
                      fontSize: 9,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      padding: '2px 7px',
                      borderRadius: 3,
                      border: vistaMode === m
                        ? '1px solid rgba(99,102,241,0.5)'
                        : '1px solid rgba(255,255,255,0.06)',
                      background: vistaMode === m
                        ? 'rgba(99,102,241,0.2)'
                        : 'transparent',
                      color: vistaMode === m ? '#818cf8' : '#4a4a6a',
                      cursor: 'pointer',
                      textTransform: 'uppercase',
                    }}
                  >
                    {m === 'control' ? 'Control' : 'Preview'}
                  </button>
                ))}
                {vistaMode === 'preview' && (
                  <button
                    onClick={() => setShowLayoutModal(true)}
                    title="Expandir editor"
                    style={{
                      marginLeft: 4,
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 3,
                      border: '1px solid rgba(255,255,255,0.1)',
                      background: 'transparent',
                      color: '#4a4a6a',
                      cursor: 'pointer',
                      lineHeight: 1,
                    }}
                  >
                    ⛶
                  </button>
                )}
              </div>
            </div>
            <div style={{ flex: 1, overflow: 'hidden', minHeight: 0 }}>
              {vistaMode === 'control' ? (
                <ScenePreview
                  source={selectedSource}
                  onUpdateSource={(config) => {
                    if (selectedSourceId) updateSourceConfig(selectedSourceId, config)
                  }}
                />
              ) : (
                <CanvasLayoutEditor
                  sources={(activeScene?.sources ?? []).filter(s => s.visible)}
                  onUpdateTransform={updateSourceTransform}
                />
              )}
            </div>
          </div>

          {/* Resizer: Vista Previa | Transición */}
          <PanelResizer
            direction="vertical"
            currentSize={previewW}
            min={150}
            max={800}
            onResize={setPreviewW}
          />

          {/* Transición (centro, ancho redimensionable) */}
          <div
            style={{
              width: transitionW,
              flexShrink: 0,
              background: '#111118',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div className="obs-dock-header">
              <span style={{ fontSize: 11, color: '#e94560' }}>⏺</span>
              <span className="obs-section-label">Transición</span>
            </div>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <TransmitCenter
                state={displayState}
                onCut={handleCut}
                onTransmit={studioMode ? handleTransition : handleTransmitCentral}
                canTransmit={canTransmit}
                onTransitionChange={setTransitionProgress}
                studioMode={studioMode}
                onToggleStudioMode={toggleStudioMode}
                transitionType={transitionType}
                transitionDuration={transitionDuration}
                onTransitionTypeChange={setTransitionType}
                onTransitionDurationChange={setTransitionDuration}
              />
            </div>
          </div>

          {/* Resizer: Transición | Programa */}
          <PanelResizer
            direction="vertical"
            currentSize={transitionW}
            min={140}
            max={320}
            onResize={setTransitionW}
          />

          {/* Programa (derecha, flex-1) */}
          <div
            style={{
              flex: 1,
              background: '#181825',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              minWidth: 160,
            }}
          >
            <div className="obs-dock-header">
              <span style={{ fontSize: 11 }}>📺</span>
              <span className="obs-section-label">Programa</span>
              {studioMode && (
                <span style={{
                  marginLeft: 'auto',
                  fontSize: 9,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  color: '#e94560',
                  padding: '2px 6px',
                  borderRadius: 3,
                  background: 'rgba(233,69,96,0.15)',
                  border: '1px solid rgba(233,69,96,0.3)',
                }}>PROGRAM</span>
              )}
            </div>
            <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <LivePreview
                state={displayState}
                transitionProgress={transitionProgress}
                isTransitioning={isTransitioning}
                transitionDuration={transitionDuration}
              />
            </div>
          </div>
        </div>

        {/* Resizer horizontal: Fila superior | Docks */}
        <PanelResizer
          direction="horizontal"
          currentSize={topRowH}
          min={150}
          max={700}
          onResize={setTopRowH}
        />

        {/* ── DOCKS INFERIORES: Escenas | Fuentes | Editor ── */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            overflow: 'hidden',
            minHeight: 0,
            background: '#111118',
          }}
        >
          {/* Dock Escenas */}
          <ScenesPanel
            scenes={scenes}
            activeSceneId={activeSceneId}
            onSelect={handleSelectScene}
            onAdd={handleAddScene}
            onDelete={handleDeleteScene}
            onRename={handleRenameScene}
            width={scenesW}
          />

          {/* Resizer: Escenas | Fuentes */}
          <PanelResizer
            direction="vertical"
            currentSize={scenesW}
            min={120}
            max={320}
            onResize={setScenesW}
          />

          {/* Dock Fuentes */}
          <SourcesPanel
            sources={activeScene?.sources ?? []}
            selectedSourceId={selectedSourceId}
            activeMode={displayState.mode}
            customTypes={customTypes}
            onSelect={setSelectedSourceId}
            onAddBuiltin={handleAddBuiltinSource}
            onAddCustom={handleAddCustomSource}
            onDelete={handleDeleteSource}
            onToggleVisible={handleToggleVisible}
            onOpenTypeManager={() => { setEditingTypeId(null); setShowTypeManager(true) }}
            width={sourcesW}
            activeSourceIds={activeSourceIds ?? undefined}
            onReorder={handleReorderSource}
          />

          {/* Resizer: Fuentes | Editor */}
          <PanelResizer
            direction="vertical"
            currentSize={sourcesW}
            min={150}
            max={400}
            onResize={setSourcesW}
          />

          {/* Editor de Fuente */}
          <div
            style={{
              flex: 1,
              background: '#13131f',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              minWidth: 0,
            }}
          >
            <div className="obs-dock-header">
              <span style={{ fontSize: 11, color: '#6366f1' }}>▣</span>
              <span className="obs-section-label">Editor de Fuente</span>
              {selectedSource && (
                <span
                  style={{
                    marginLeft: 'auto',
                    fontSize: 10,
                    color: '#4a4a6a',
                  }}
                >
                  {selectedSource.type === 'lower-third'
                    ? 'Bandera TV'
                    : selectedSource.type === 'pdf'
                    ? 'PDF'
                    : selectedSource.type === 'video'
                    ? 'Video'
                    : selectedSource.type === 'camera'
                    ? 'Cámara'
                    : customTypes.find(t => t.id === selectedSource.customTypeId)?.name ?? 'Custom'}
                </span>
              )}
            </div>

            <div
              style={{
                flex: 1,
                overflow: 'auto',
                padding: selectedSource ? 12 : 0,
              }}
            >
              {!selectedSource ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    gap: 10,
                    color: '#3a3a5c',
                    textAlign: 'center',
                    padding: 24,
                  }}
                >
                  <span style={{ fontSize: 32, opacity: 0.1 }}>▣</span>
                  <p style={{ fontSize: 13, fontWeight: 600 }}>Sin fuente seleccionada</p>
                  <p style={{ fontSize: 11, color: '#242436' }}>
                    Selecciona una fuente en el dock &ldquo;Fuentes&rdquo; para editarla
                  </p>
                </div>
              ) : (
                <>
                  {selectedSource && !selectedSource.visible && (
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      padding: '8px 12px', marginBottom: 12,
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      color: '#3a3a5c', fontSize: 11,
                    }}>
                      <span>🚫</span>
                      <span>Fuente oculta — activa el ojo en la lista de Fuentes para poder transmitir</span>
                    </div>
                  )}
                  {selectedSource.type === 'lower-third' && (
                    <BanderaPanel
                      key={selectedSourceId!}
                      onSave={handleSaveBandera}
                      isActive={
                        (displayState.mode === 'lower-third' && displayState.isLive) ||
                        (selectedSourceId ? isSourceLive(selectedSourceId) : false)
                      }
                      initialValues={selectedSource.bandera}
                    />
                  )}
                  {selectedSource.type === 'pdf' && (
                    <PDFPanel
                      key={selectedSourceId!}
                      onSave={handleSavePDF}
                      onChangePage={handlePDFPage}
                      isActive={
                        (displayState.mode === 'pdf' && displayState.isLive) ||
                        (selectedSourceId ? isSourceLive(selectedSourceId) : false)
                      }
                      currentPage={
                        displayState.mode === 'pdf'
                          ? displayState.pdf?.currentPage
                          : (displayState.layers ?? []).find(l => l.sourceId === selectedSourceId)?.pdf?.currentPage
                      }
                      initialValues={selectedSource.pdf}
                    />
                  )}
                  {selectedSource.type === 'video' && (
                    <VideoPanel
                      key={selectedSourceId!}
                      onSave={handleSaveVideo}
                      isActive={
                        (displayState.mode === 'video' && displayState.isLive) ||
                        (selectedSourceId ? isSourceLive(selectedSourceId) : false)
                      }
                      initialValues={selectedSource.video}
                    />
                  )}
                  {selectedSource.type === 'camera' && (
                    <CameraPanel
                      key={selectedSourceId!}
                      onSave={handleSaveCamera}
                      isActive={
                        (displayState.mode === 'camera' && displayState.isLive) ||
                        (selectedSourceId ? isSourceLive(selectedSourceId) : false)
                      }
                      initialValues={selectedSource.camera}
                    />
                  )}
                  {selectedSource.type === 'custom' && (() => {
                    const ct = customTypes.find(t => t.id === selectedSource.customTypeId)
                    if (!ct) return (
                      <div style={{ padding: 16, textAlign: 'center', color: '#3a3a5c', fontSize: 12 }}>
                        <p>Tipo no encontrado en la base de datos.</p>
                        <button
                          onClick={() => { setEditingTypeId(null); setShowTypeManager(true) }}
                          style={{ marginTop: 8, background: 'none', border: '1px solid rgba(99,102,241,0.3)', color: '#818cf8', borderRadius: 6, padding: '5px 12px', cursor: 'pointer', fontSize: 11 }}
                        >Gestionar tipos →</button>
                      </div>
                    )
                    return (
                      <CustomPanel
                        key={selectedSourceId!}
                        customType={ct}
                        onSave={handleSaveCustom}
                        onSaveValues={handleSaveCustomValues}
                        onEditType={() => openTypeManagerForEdit(ct.id)}
                        isActive={
                          (displayState.mode === 'custom' && displayState.isLive) ||
                          (selectedSourceId ? isSourceLive(selectedSourceId) : false)
                        }
                        initialValues={selectedSource.customValues}
                      />
                    )
                  })()}
                </>
              )}
            </div>
          </div>
        </div>

      {/* ── Modal: Gestor de Tipos Personalizados ──────────────── */}
      {showTypeManager && (
        <CustomTypeManager
          types={customTypes}
          onSave={handleSaveCustomType}
          onDelete={handleDeleteCustomType}
          onClose={() => { setShowTypeManager(false); setEditingTypeId(null) }}
          initialEditId={editingTypeId}
        />
      )}

      {/* ── Modal: Layout Editor expandido ─────────────────────── */}
      {showLayoutModal && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 1100,
            background: 'rgba(0,0,0,0.82)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(4px)',
          }}
          onClick={e => { if (e.target === e.currentTarget) setShowLayoutModal(false) }}
        >
          <div style={{
            width: '92vw', height: '88vh',
            background: '#13131f',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 6,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}>
            {/* Header del modal */}
            <div className="obs-dock-header" style={{ flexShrink: 0 }}>
              <span style={{ fontSize: 11 }}>▣</span>
              <span className="obs-section-label">Layout Editor — 1920×1080</span>
              <button
                onClick={() => setShowLayoutModal(false)}
                style={{
                  marginLeft: 'auto',
                  fontSize: 14,
                  fontWeight: 700,
                  padding: '0 8px',
                  height: 24,
                  borderRadius: 3,
                  border: '1px solid rgba(255,255,255,0.08)',
                  background: 'transparent',
                  color: '#64748b',
                  cursor: 'pointer',
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            </div>
            {/* Editor a tamaño completo */}
            <div style={{ flex: 1, overflow: 'hidden', minHeight: 0 }}>
              <CanvasLayoutEditor
                sources={(activeScene?.sources ?? []).filter(s => s.visible)}
                onUpdateTransform={updateSourceTransform}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Barra de estado inferior ─────────────────────────── */}
      <div
        style={{
          height: 36,
          flexShrink: 0,
          background: 'rgba(8,8,16,0.95)',
          borderTop: '1px solid rgba(255,255,255,0.04)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          gap: 0,
        }}
      >
        {/* Estado señal */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: isLive ? '#e94560' : '#3a3a5c',
              display: 'inline-block',
            }}
          />
          <span
            style={{
              fontSize: 11,
              fontFamily: "'JetBrains Mono', 'Courier New', monospace",
              color: isLive ? '#e94560' : '#3a3a5c',
            }}
          >
            {isLive ? '● EN VIVO' : '○ Sin señal'}
          </span>
        </div>

        {/* Escena activa */}
        {activeScene && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              padding: '0 16px',
              borderLeft: '1px solid rgba(255,255,255,0.04)',
              borderRight: '1px solid rgba(255,255,255,0.04)',
            }}
          >
            <span style={{ fontSize: 10 }}>🎬</span>
            <span style={{ fontSize: 11, color: '#3a3a5c' }}>{activeScene.name}</span>
          </div>
        )}

        {/* Socket IO estado */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            padding: '0 16px',
            borderRight: '1px solid rgba(255,255,255,0.04)',
          }}
        >
          <span
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: connected ? '#34d399' : '#ef4444',
              display: 'inline-block',
            }}
          />
          <span style={{ fontSize: 11, color: '#3a3a5c' }}>
            Socket.IO: {connected ? 'Conectado' : 'Desconectado'}
          </span>
        </div>

        {/* OBS info */}
        <div
          style={{
            padding: '0 0 0 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontFamily: "'JetBrains Mono', 'Courier New', monospace",
              color: '#3a3a5c',
            }}
          >
            1920×1080
          </span>
          <span style={{ fontSize: 11, color: '#242436' }}>·</span>
          <span
            style={{
              fontSize: 11,
              fontFamily: "'JetBrains Mono', 'Courier New', monospace",
              color: '#2d7a4f',
            }}
          >
            #00FF00
          </span>
        </div>
      </div>

      </div>

    </div>
  )
}
