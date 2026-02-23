'use client'

import { useEffect, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import type { CameraParticipant } from '@/types'

interface CamerasPanelProps {
  socket: Socket | null
}

export default function CamerasPanel({ socket }: CamerasPanelProps) {
  const [cameras, setCameras] = useState<CameraParticipant[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [copiedMobile, setCopiedMobile] = useState(false)
  const [copiedCaCert, setCopiedCaCert] = useState(false)
  const [lanIp, setLanIp] = useState<string | null>(null)
  const [httpsPort, setHttpsPort] = useState('3443')
  const [caCertUrl, setCaCertUrl] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/local-ip')
      .then(r => r.json())
      .then((data: { ips: string[]; httpsPort: string; caCertUrl: string | null }) => {
        if (data.ips.length > 0) setLanIp(data.ips[0])
        if (data.httpsPort) setHttpsPort(data.httpsPort)
        if (data.caCertUrl) setCaCertUrl(data.caCertUrl)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!socket) return

    function handleCamList(list: CameraParticipant[]) {
      setCameras(list)
    }

    socket.on('cam-list', handleCamList)
    return () => {
      socket.off('cam-list', handleCamList)
    }
  }, [socket])

  function getPort() {
    if (typeof window === 'undefined') return '3000'
    return window.location.port || '3000'
  }

  function getBaseUrl() {
    if (typeof window === 'undefined') return ''
    return `${window.location.protocol}//${window.location.hostname}:${window.location.port}`
  }

  function getLanBaseUrl() {
    if (!lanIp) return getBaseUrl()
    return `http://${lanIp}:${getPort()}`
  }

  function getMobileUrl() {
    // HTTPS es requerido para acceder a cámara/micrófono desde dispositivos móviles
    if (lanIp) return `https://${lanIp}:${httpsPort}/cam`
    return `${getBaseUrl()}/cam`
  }

  function getCamDisplayUrl(camId: string) {
    return `${getBaseUrl()}/display/cam/${camId}`
  }

  async function copyToClipboard(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(key)
      setTimeout(() => setCopiedId(null), 1800)
    } catch {
      // fallback silencioso
    }
  }

  async function copyMobile() {
    await navigator.clipboard.writeText(getMobileUrl()).catch(() => {})
    setCopiedMobile(true)
    setTimeout(() => setCopiedMobile(false), 1800)
  }

  async function copyCaCertUrl() {
    if (!caCertUrl) return
    await navigator.clipboard.writeText(caCertUrl).catch(() => {})
    setCopiedCaCert(true)
    setTimeout(() => setCopiedCaCert(false), 1800)
  }

  const sectionLabel: React.CSSProperties = {
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: '0.09em',
    textTransform: 'uppercase',
    color: '#3a3a5c',
    marginBottom: 10,
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Encabezado */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 16 }}>📹</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#e4e4f0' }}>
          Cámaras Conectadas
        </span>
        <span style={{
          background: cameras.length > 0 ? 'rgba(99,102,241,0.2)' : 'rgba(255,255,255,0.05)',
          border: `1px solid ${cameras.length > 0 ? 'rgba(99,102,241,0.4)' : 'rgba(255,255,255,0.08)'}`,
          borderRadius: 999,
          padding: '1px 8px',
          fontSize: 11,
          fontWeight: 700,
          color: cameras.length > 0 ? '#a5b4fc' : '#3a3a5c',
        }}>
          {cameras.length}
        </span>
      </div>

      {/* Lista de cámaras */}
      {cameras.length === 0 ? (
        <div style={{
          padding: '20px 16px',
          background: 'rgba(255,255,255,0.02)',
          border: '1px dashed rgba(255,255,255,0.06)',
          borderRadius: 10,
          textAlign: 'center',
        }}>
          <p style={{ fontSize: 12, color: '#3a3a5c', margin: 0 }}>
            Sin cámaras conectadas
          </p>
          <p style={{ fontSize: 11, color: '#242436', margin: '4px 0 0' }}>
            Conecta desde el celular usando el enlace de abajo
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {cameras.map(cam => {
            const displayUrl = getCamDisplayUrl(cam.camId)
            const copyKey = `cam-${cam.camId}`
            return (
              <div
                key={cam.camId}
                style={{
                  background: '#1e1e2e',
                  border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: 10,
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                {/* Nombre y estado */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{
                      width: 7, height: 7, borderRadius: '50%',
                      background: '#34d399', display: 'inline-block',
                      boxShadow: '0 0 6px rgba(52,211,153,0.5)',
                    }} />
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#e4e4f0' }}>
                      {cam.name}
                    </span>
                    <span style={{ fontSize: 11, color: '#3a3a5c', fontFamily: 'monospace' }}>
                      ({cam.camId})
                    </span>
                  </div>
                  <span style={{
                    fontSize: 10, color: '#64748b',
                    background: 'rgba(255,255,255,0.04)',
                    padding: '2px 7px', borderRadius: 999,
                  }}>
                    {cam.viewerCount} {cam.viewerCount === 1 ? 'obs.' : 'obs.'}
                  </span>
                </div>

                {/* Badges audio/video */}
                <div style={{ display: 'flex', gap: 6 }}>
                  <span style={{
                    fontSize: 10, padding: '2px 8px', borderRadius: 999,
                    background: cam.audioEnabled ? 'rgba(52,211,153,0.12)' : 'rgba(239,68,68,0.12)',
                    color: cam.audioEnabled ? '#34d399' : '#ef4444',
                    border: `1px solid ${cam.audioEnabled ? 'rgba(52,211,153,0.3)' : 'rgba(239,68,68,0.3)'}`,
                  }}>
                    🎤 {cam.audioEnabled ? 'Audio' : 'Muted'}
                  </span>
                  <span style={{
                    fontSize: 10, padding: '2px 8px', borderRadius: 999,
                    background: cam.videoEnabled ? 'rgba(52,211,153,0.12)' : 'rgba(239,68,68,0.12)',
                    color: cam.videoEnabled ? '#34d399' : '#ef4444',
                    border: `1px solid ${cam.videoEnabled ? 'rgba(52,211,153,0.3)' : 'rgba(239,68,68,0.3)'}`,
                  }}>
                    📷 {cam.videoEnabled ? 'Video' : 'Apagado'}
                  </span>
                </div>

                {/* URL del display */}
                <div style={{
                  background: '#13131f',
                  border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 6,
                  padding: '6px 10px',
                  fontFamily: 'monospace',
                  fontSize: 10,
                  color: '#6366f1',
                  wordBreak: 'break-all',
                }}>
                  {displayUrl}
                </div>

                {/* Botones */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => copyToClipboard(displayUrl, copyKey)}
                    style={{
                      flex: 1,
                      padding: '7px 0',
                      background: copiedId === copyKey ? 'rgba(52,211,153,0.15)' : 'rgba(99,102,241,0.15)',
                      border: `1px solid ${copiedId === copyKey ? 'rgba(52,211,153,0.35)' : 'rgba(99,102,241,0.35)'}`,
                      borderRadius: 7,
                      color: copiedId === copyKey ? '#34d399' : '#a5b4fc',
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {copiedId === copyKey ? '✓ Copiado' : 'Copiar URL'}
                  </button>
                  <a
                    href={displayUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      flex: 1,
                      padding: '7px 0',
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.07)',
                      borderRadius: 7,
                      color: '#64748b',
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                      textDecoration: 'none',
                      textAlign: 'center',
                    }}
                  >
                    Abrir ↗
                  </a>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Divisor */}
      <div style={{ height: 1, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent)' }} />

      {/* Sección instalar cert en móvil */}
      {caCertUrl && (
        <div style={{
          background: 'rgba(99,102,241,0.06)',
          border: '1px solid rgba(99,102,241,0.18)',
          borderRadius: 10,
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}>
          <p style={{ ...sectionLabel, color: '#6366f1', marginBottom: 0 }}>
            Instalar certificado en móvil (una sola vez)
          </p>
          <p style={{ fontSize: 11, color: '#64748b', margin: 0, lineHeight: 1.5 }}>
            1. Abre esta URL en tu celular:
          </p>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}>
            <div style={{
              flex: 1,
              background: '#13131f',
              border: '1px solid rgba(99,102,241,0.2)',
              borderRadius: 6,
              padding: '6px 10px',
              fontFamily: 'monospace',
              fontSize: 10,
              color: '#a5b4fc',
              wordBreak: 'break-all',
            }}>
              {caCertUrl}
            </div>
            <button
              onClick={copyCaCertUrl}
              style={{
                flexShrink: 0,
                padding: '6px 10px',
                background: copiedCaCert ? 'rgba(52,211,153,0.15)' : 'rgba(99,102,241,0.15)',
                border: `1px solid ${copiedCaCert ? 'rgba(52,211,153,0.35)' : 'rgba(99,102,241,0.35)'}`,
                borderRadius: 7,
                color: copiedCaCert ? '#34d399' : '#a5b4fc',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {copiedCaCert ? '✓ Copiado' : 'Copiar'}
            </button>
          </div>
          <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.6 }}>
            <span style={{ color: '#94a3b8' }}>iOS:</span> Ajustes → Perfil descargado → Instalar
            <br />
            <span style={{ color: '#94a3b8' }}>Android:</span> Ajustes → Seguridad → Instalar cert
          </div>
          <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>
            2. Luego abre:{' '}
            <span style={{ fontFamily: 'monospace', color: '#a5b4fc' }}>
              {getMobileUrl()}
            </span>
          </p>
        </div>
      )}

      {/* Divisor */}
      <div style={{ height: 1, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent)' }} />

      {/* Sección enlace móvil */}
      <div>
        <p style={sectionLabel}>Unirse como cámara desde celular</p>
        <div style={{
          background: '#13131f',
          border: '1px solid rgba(255,255,255,0.05)',
          borderRadius: 7,
          padding: '8px 10px',
          fontFamily: 'monospace',
          fontSize: 11,
          color: '#6366f1',
          marginBottom: 8,
          wordBreak: 'break-all',
        }}>
          {getMobileUrl()}
        </div>
        <button
          onClick={copyMobile}
          style={{
            width: '100%',
            padding: '9px 0',
            background: copiedMobile ? 'rgba(52,211,153,0.12)' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${copiedMobile ? 'rgba(52,211,153,0.3)' : 'rgba(255,255,255,0.07)'}`,
            borderRadius: 8,
            color: copiedMobile ? '#34d399' : '#64748b',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {copiedMobile ? '✓ Enlace copiado' : 'Copiar enlace'}
        </button>
      </div>
    </div>
  )
}
