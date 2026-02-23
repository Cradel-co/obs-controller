'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import type { CameraContent, CameraParticipant } from '@/types'

interface Props {
  onSave: (camera: CameraContent) => void
  isActive: boolean
  initialValues?: CameraContent
}

export default function CameraPanel({ onSave, isActive, initialValues }: Props) {
  const [cameras, setCameras] = useState<CameraParticipant[]>([])
  const [selectedCamId, setSelectedCamId] = useState<string | null>(initialValues?.camId ?? null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [lanCamUrl, setLanCamUrl] = useState('/cam')
  const socketRef = useRef<Socket | null>(null)

  useEffect(() => {
    fetch('/api/local-ip')
      .then(r => r.json())
      .then((data: { ips: string[]; httpsPort: string }) => {
        if (data.ips.length > 0) {
          const httpsPort = data.httpsPort || '3443'
          setLanCamUrl(`https://${data.ips[0]}:${httpsPort}/cam`)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const socket: Socket = io({ path: '/socket.io' })
    socketRef.current = socket

    socket.on('cam-list', (list: CameraParticipant[]) => {
      setCameras(list)
      // Si la cámara seleccionada ya no está en la lista, deseleccionar
      if (selectedCamId && !list.find(c => c.camId === selectedCamId)) {
        setSelectedCamId(null)
      }
    })

    return () => { socket.disconnect() }
  }, [selectedCamId])

  function handleCopyUrl(camId: string) {
    const url = `${window.location.origin}/cam/view/${camId}`
    navigator.clipboard.writeText(url)
    setCopiedId(camId)
    setTimeout(() => setCopiedId(null), 1500)
  }

  function handleSave() {
    const cam = cameras.find(c => c.camId === selectedCamId)
    if (!cam) return
    onSave({ camId: cam.camId, label: cam.name })
  }

  const selectedCam = cameras.find(c => c.camId === selectedCamId) ?? null
  const canTransmit = selectedCam !== null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, height: '100%', overflow: 'auto' }}>
      {/* Encabezado */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        paddingBottom: 10, borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        <span style={{ fontSize: 16 }}>📹</span>
        <div>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#e4e4f0', margin: 0 }}>
            Fuente de Cámara
          </p>
          <p style={{ fontSize: 10, color: '#3a3a5c', margin: 0 }}>
            WebRTC · tiempo real
          </p>
        </div>
        {isActive && (
          <div style={{
            marginLeft: 'auto',
            display: 'flex', alignItems: 'center', gap: 5,
            background: 'rgba(233,69,96,0.12)',
            border: '1px solid rgba(233,69,96,0.3)',
            borderRadius: 999, padding: '2px 8px',
          }}>
            <span style={{
              width: 5, height: 5, borderRadius: '50%', background: '#e94560',
              display: 'inline-block', animation: 'dot-blink 1.2s ease-in-out infinite',
            }} />
            <span style={{ fontSize: 10, fontWeight: 700, color: '#e94560' }}>EN VIVO</span>
          </div>
        )}
      </div>

      {/* Lista de cámaras */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <p style={{ fontSize: 10, fontWeight: 700, color: '#3a3a5c', letterSpacing: '0.1em', textTransform: 'uppercase', margin: 0 }}>
          Cámaras activas ({cameras.length})
        </p>

        {cameras.length === 0 ? (
          <div style={{
            padding: '24px 16px',
            background: 'rgba(255,255,255,0.02)',
            border: '1px dashed rgba(255,255,255,0.06)',
            borderRadius: 10, textAlign: 'center',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
          }}>
            <span style={{ fontSize: 28, opacity: 0.2 }}>📹</span>
            <p style={{ fontSize: 12, color: '#3a3a5c', margin: 0 }}>
              Sin cámaras activas
            </p>
            <p style={{ fontSize: 11, color: '#242436', margin: 0 }}>
              Abre en el dispositivo del camarógrafo:
            </p>
            <p style={{
              fontFamily: 'monospace', fontSize: 11, color: '#6366f1',
              margin: '4px 0 0', wordBreak: 'break-all',
            }}>
              {lanCamUrl}
            </p>
          </div>
        ) : (
          cameras.map(cam => {
            const isSelected = cam.camId === selectedCamId
            return (
              <div
                key={cam.camId}
                onClick={() => setSelectedCamId(cam.camId)}
                style={{
                  padding: '10px 12px',
                  background: isSelected ? 'rgba(99,102,241,0.12)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${isSelected ? 'rgba(99,102,241,0.4)' : 'rgba(255,255,255,0.06)'}`,
                  borderRadius: 10, cursor: 'pointer',
                  transition: 'all 0.15s',
                  display: 'flex', flexDirection: 'column', gap: 8,
                }}
              >
                {/* Fila principal */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {/* Indicador selección */}
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                    background: isSelected ? '#818cf8' : '#2a2a42',
                    border: `2px solid ${isSelected ? '#6366f1' : '#3a3a5c'}`,
                  }} />

                  {/* Nombre */}
                  <span style={{
                    fontSize: 13, fontWeight: isSelected ? 700 : 400,
                    color: isSelected ? '#e4e4f0' : '#64748b', flex: 1,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {cam.name}
                  </span>

                  {/* Viewer count */}
                  <span style={{ fontSize: 10, color: '#3a3a5c', whiteSpace: 'nowrap' }}>
                    👁 {cam.viewerCount}
                  </span>
                </div>

                {/* Fila: estado A/V + botón copiar URL */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 16 }}>
                  {/* Audio */}
                  <span style={{
                    fontSize: 11,
                    color: cam.audioEnabled ? '#34d399' : '#ef4444',
                    display: 'flex', alignItems: 'center', gap: 3,
                  }}>
                    {cam.audioEnabled ? '🎙' : '🔇'}
                    <span>{cam.audioEnabled ? 'Audio' : 'Mudo'}</span>
                  </span>

                  <span style={{ color: '#242436', fontSize: 10 }}>·</span>

                  {/* Video */}
                  <span style={{
                    fontSize: 11,
                    color: cam.videoEnabled ? '#34d399' : '#ef4444',
                    display: 'flex', alignItems: 'center', gap: 3,
                  }}>
                    {cam.videoEnabled ? '📹' : '📵'}
                    <span>{cam.videoEnabled ? 'Video' : 'Sin video'}</span>
                  </span>

                  {/* Espaciador */}
                  <div style={{ flex: 1 }} />

                  {/* Botón copiar URL */}
                  <button
                    onClick={e => { e.stopPropagation(); handleCopyUrl(cam.camId) }}
                    title="Copiar URL para OBS Browser Source"
                    style={{
                      fontSize: 10, padding: '3px 8px', borderRadius: 5,
                      background: copiedId === cam.camId ? 'rgba(52,211,153,0.1)' : 'rgba(99,102,241,0.1)',
                      border: `1px solid ${copiedId === cam.camId ? 'rgba(52,211,153,0.3)' : 'rgba(99,102,241,0.2)'}`,
                      color: copiedId === cam.camId ? '#34d399' : '#818cf8',
                      cursor: 'pointer', whiteSpace: 'nowrap',
                    }}
                  >
                    {copiedId === cam.camId ? '✓ Copiado' : '⧉ URL OBS'}
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Botón guardar config */}
      <button
        onClick={handleSave}
        disabled={!canTransmit}
        style={{
          padding: '11px 0', borderRadius: 10,
          background: canTransmit
            ? 'linear-gradient(135deg, #6366f1, #a855f7)'
            : '#1a1a2e',
          border: canTransmit ? 'none' : '1px solid rgba(255,255,255,0.05)',
          color: canTransmit ? '#fff' : '#3a3a5c',
          fontSize: 13, fontWeight: 700,
          cursor: canTransmit ? 'pointer' : 'not-allowed',
          transition: 'all 0.2s',
          marginTop: 'auto',
        }}
      >
        {canTransmit
          ? `Establecer cámara · ${selectedCam?.name}`
          : 'Selecciona una cámara'}
      </button>

      {/* Link a /cam/stream */}
      <div style={{ textAlign: 'center', paddingBottom: 4 }}>
        <a
          href={lanCamUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ fontSize: 11, color: '#3a3a5c', textDecoration: 'none' }}
        >
          Abrir publicador de cámara →
        </a>
      </div>
    </div>
  )
}
