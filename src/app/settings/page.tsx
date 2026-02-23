'use client'

import { useEffect, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import type { CameraParticipant } from '@/types'

interface LocalIPResponse {
  ips: string[]
  httpsPort: string
  caCertUrl: string | null
}

// ── QR Code component ────────────────────────────────────────────────────────

function QRImage({ url, size = 200 }: { url: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!url) return
    import('qrcode').then(QRCode => {
      QRCode.toDataURL(url, { width: size, margin: 1 })
        .then(setDataUrl)
        .catch(() => setDataUrl(null))
    })
  }, [url, size])

  if (!dataUrl) {
    return (
      <div
        style={{
          width: size,
          height: size,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#3a3a5c',
          fontSize: 12,
        }}
      >
        Generando QR…
      </div>
    )
  }

  return (
    <img
      src={dataUrl}
      alt={`QR: ${url}`}
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        display: 'block',
        imageRendering: 'pixelated',
      }}
    />
  )
}

// ── Sección reutilizable ─────────────────────────────────────────────────────

function Section({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <section
      style={{
        background: '#181825',
        border: '1px solid rgba(255,255,255,0.07)',
        borderRadius: 10,
        overflow: 'hidden',
        marginBottom: 24,
      }}
    >
      <div
        style={{
          padding: '10px 16px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          background: 'rgba(255,255,255,0.02)',
        }}
      >
        <span style={{ fontSize: 13 }}>{icon}</span>
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#64748b',
          }}
        >
          {title}
        </span>
      </div>
      <div style={{ padding: 20 }}>{children}</div>
    </section>
  )
}

// ── Tabla de protocolo ───────────────────────────────────────────────────────

interface ProtoRow {
  event: string
  payload: string
  desc: string
}

function ProtoTable({ rows }: { rows: ProtoRow[] }) {
  const cellStyle: React.CSSProperties = {
    padding: '8px 12px',
    borderBottom: '1px solid rgba(255,255,255,0.04)',
    fontSize: 12,
    verticalAlign: 'top',
  }

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          {['Evento', 'Payload', 'Descripción'].map(h => (
            <th
              key={h}
              style={{
                ...cellStyle,
                textAlign: 'left',
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#3a3a5c',
                background: 'rgba(255,255,255,0.02)',
              }}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} style={{ background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)' }}>
            <td style={{ ...cellStyle, color: '#818cf8', fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>
              {r.event}
            </td>
            <td style={{ ...cellStyle, color: '#64748b', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}>
              {r.payload}
            </td>
            <td style={{ ...cellStyle, color: '#94a3b8' }}>{r.desc}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ── Página principal ─────────────────────────────────────────────────────────

export default function SettingsPage() {
  const [ipData, setIpData] = useState<LocalIPResponse | null>(null)
  const [cameras, setCameras] = useState<CameraParticipant[]>([])
  const [connected, setConnected] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  // Cargar IPs locales
  useEffect(() => {
    fetch('/api/local-ip')
      .then(r => r.json())
      .then(setIpData)
      .catch(() => {})
  }, [])

  // Socket.IO para cam-list
  useEffect(() => {
    const socket: Socket = io({ path: '/socket.io', transports: ['websocket'] })
    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))
    socket.on('cam-list', (list: CameraParticipant[]) => setCameras(list))
    return () => { socket.disconnect() }
  }, [])

  function copyToClipboard(text: string, key: string) {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 1500)
  }

  const primaryIp = ipData?.ips?.[0] ?? null
  const httpUrl = primaryIp ? `http://${primaryIp}:3000` : null
  const httpsPort = ipData?.httpsPort ?? '3443'
  const httpsUrl = primaryIp ? `https://${primaryIp}:${httpsPort}` : null
  const camUrl = httpsUrl ? `${httpsUrl}/cam` : null

  // ── Protocolo — eventos ──────────────────────────────────────────────────
  const emitRows: ProtoRow[] = [
    { event: 'cam-join', payload: '{ camId, name }', desc: 'Conectar como cámara' },
    { event: 'cam-leave', payload: '{ camId }', desc: 'Desconectar del servidor' },
    { event: 'cam-answer', payload: '{ to, answer }', desc: 'WebRTC SDP answer al visor' },
    { event: 'cam-ice', payload: '{ to, candidate }', desc: 'ICE candidate al visor' },
    { event: 'cam-media-state', payload: '{ camId, audio, video }', desc: 'Actualizar estado audio/video' },
  ]

  const receiveRows: ProtoRow[] = [
    { event: 'cam-viewer-joined', payload: '{ viewerSocketId }', desc: 'Un visor nuevo se conectó — iniciar negociación WebRTC' },
    { event: 'cam-viewer-left', payload: '{ viewerSocketId }', desc: 'Un visor se desconectó' },
    { event: 'cam-offer', payload: '{ from, offer }', desc: 'SDP offer del visor — responder con cam-answer' },
    { event: 'cam-ice', payload: '{ from, candidate }', desc: 'ICE candidate del visor' },
    { event: 'cam-viewer-count', payload: '{ count }', desc: 'Cantidad actual de visualizadores' },
  ]

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#111118',
        color: '#e4e4f0',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <header
        style={{
          height: 52,
          background: 'rgba(13,13,22,0.96)',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 20px',
          gap: 12,
          position: 'sticky',
          top: 0,
          zIndex: 50,
        }}
      >
        <a
          href="/control"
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
            flexShrink: 0,
          }}
          title="Volver al control"
        >
          ←
        </a>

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
            flexShrink: 0,
          }}
        >
          OBS
        </div>

        <span
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: '#e4e4f0',
            letterSpacing: '0.02em',
          }}
        >
          Configuración
        </span>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: connected ? '#34d399' : '#ef4444',
              display: 'inline-block',
            }}
          />
          <span style={{ fontSize: 11, color: '#3a3a5c' }}>
            Socket.IO: {connected ? 'Conectado' : 'Desconectado'}
          </span>
        </div>
      </header>

      {/* ── Contenido ───────────────────────────────────────────────────────── */}
      <main style={{ maxWidth: 820, margin: '0 auto', padding: '28px 20px' }}>

        {/* ── Sección 1: Conexión desde app móvil ─────────────────────────── */}
        <Section title="Conexión desde app móvil" icon="📱">
          {!ipData ? (
            <p style={{ color: '#3a3a5c', fontSize: 13 }}>Cargando IPs de red…</p>
          ) : ipData.ips.length === 0 ? (
            <p style={{ color: '#ef4444', fontSize: 13 }}>
              No se detectaron interfaces de red activas.
            </p>
          ) : (
            <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              {/* URLs */}
              <div style={{ flex: 1, minWidth: 260 }}>
                {/* IPs disponibles */}
                {ipData.ips.length > 1 && (
                  <div style={{ marginBottom: 16 }}>
                    <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#3a3a5c', marginBottom: 6 }}>
                      IPs detectadas
                    </p>
                    {ipData.ips.map(ip => (
                      <span
                        key={ip}
                        style={{
                          display: 'inline-block',
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 12,
                          color: '#818cf8',
                          background: 'rgba(99,102,241,0.1)',
                          border: '1px solid rgba(99,102,241,0.2)',
                          borderRadius: 4,
                          padding: '2px 8px',
                          marginRight: 6,
                          marginBottom: 4,
                        }}
                      >
                        {ip}
                      </span>
                    ))}
                  </div>
                )}

                {/* URL HTTP (app nativa) */}
                <div style={{ marginBottom: 16 }}>
                  <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#3a3a5c', marginBottom: 6 }}>
                    URL HTTP — app nativa (Socket.IO)
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      background: '#13131f',
                      border: '1px solid rgba(255,255,255,0.07)',
                      borderRadius: 6,
                      padding: '8px 12px',
                    }}
                  >
                    <span
                      style={{
                        flex: 1,
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 13,
                        color: '#94a3b8',
                        wordBreak: 'break-all',
                      }}
                    >
                      {httpUrl ?? '—'}
                    </span>
                    {httpUrl && (
                      <button
                        onClick={() => copyToClipboard(httpUrl, 'http')}
                        style={{
                          flexShrink: 0,
                          padding: '4px 10px',
                          borderRadius: 4,
                          border: '1px solid rgba(255,255,255,0.08)',
                          background: copied === 'http' ? 'rgba(52,211,153,0.1)' : 'rgba(255,255,255,0.04)',
                          color: copied === 'http' ? '#34d399' : '#64748b',
                          cursor: 'pointer',
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        {copied === 'http' ? '✓' : 'Copiar'}
                      </button>
                    )}
                  </div>
                </div>

                {/* URL HTTPS (browser-based /cam) */}
                <div style={{ marginBottom: 16 }}>
                  <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#3a3a5c', marginBottom: 6 }}>
                    URL HTTPS — browser móvil (/cam)
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      background: '#13131f',
                      border: '1px solid rgba(255,255,255,0.07)',
                      borderRadius: 6,
                      padding: '8px 12px',
                    }}
                  >
                    <span
                      style={{
                        flex: 1,
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 13,
                        color: '#94a3b8',
                        wordBreak: 'break-all',
                      }}
                    >
                      {camUrl ?? '—'}
                    </span>
                    {camUrl && (
                      <button
                        onClick={() => copyToClipboard(camUrl, 'https')}
                        style={{
                          flexShrink: 0,
                          padding: '4px 10px',
                          borderRadius: 4,
                          border: '1px solid rgba(255,255,255,0.08)',
                          background: copied === 'https' ? 'rgba(52,211,153,0.1)' : 'rgba(255,255,255,0.04)',
                          color: copied === 'https' ? '#34d399' : '#64748b',
                          cursor: 'pointer',
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        {copied === 'https' ? '✓' : 'Copiar'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* QR Code de la URL /cam */}
              {camUrl && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <QRImage url={camUrl} size={180} />
                  <p style={{ fontSize: 11, color: '#3a3a5c', textAlign: 'center', maxWidth: 180 }}>
                    Escanear para abrir la cámara en el celular
                  </p>
                </div>
              )}
            </div>
          )}
        </Section>

        {/* ── Sección 2: Cámaras conectadas ───────────────────────────────── */}
        <Section title="Cámaras conectadas" icon="📹">
          {cameras.length === 0 ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                padding: '24px 0',
                color: '#3a3a5c',
              }}
            >
              <span style={{ fontSize: 28, opacity: 0.2 }}>📷</span>
              <p style={{ fontSize: 13 }}>Sin cámaras conectadas</p>
              <p style={{ fontSize: 11, color: '#242436' }}>Escanea el QR desde el celular para conectar una cámara</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {cameras.map(cam => (
                <div
                  key={cam.camId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 14px',
                    background: '#13131f',
                    border: '1px solid rgba(255,255,255,0.06)',
                    borderRadius: 8,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: '#34d399',
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#e4e4f0', margin: 0 }}>{cam.name}</p>
                    <p
                      style={{
                        fontSize: 11,
                        color: '#3a3a5c',
                        margin: '2px 0 0',
                        fontFamily: "'JetBrains Mono', monospace",
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      ID: {cam.camId}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 7px',
                        borderRadius: 4,
                        background: cam.videoEnabled ? 'rgba(52,211,153,0.1)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${cam.videoEnabled ? 'rgba(52,211,153,0.3)' : 'rgba(255,255,255,0.07)'}`,
                        color: cam.videoEnabled ? '#34d399' : '#3a3a5c',
                      }}
                    >
                      📹 {cam.videoEnabled ? 'ON' : 'OFF'}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 7px',
                        borderRadius: 4,
                        background: cam.audioEnabled ? 'rgba(52,211,153,0.1)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${cam.audioEnabled ? 'rgba(52,211,153,0.3)' : 'rgba(255,255,255,0.07)'}`,
                        color: cam.audioEnabled ? '#34d399' : '#3a3a5c',
                      }}
                    >
                      🎙 {cam.audioEnabled ? 'ON' : 'OFF'}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 7px',
                        borderRadius: 4,
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        color: '#64748b',
                      }}
                    >
                      👁 {cam.viewerCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* ── Sección 3: Protocolo Socket.IO ──────────────────────────────── */}
        <Section title="Protocolo — Eventos Socket.IO" icon="⚡">
          <div style={{ marginBottom: 20 }}>
            <p
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#6366f1',
                marginBottom: 10,
              }}
            >
              Eventos que la app móvil emite →
            </p>
            <ProtoTable rows={emitRows} />
          </div>

          <div
            style={{
              height: 1,
              background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.06), transparent)',
              margin: '20px 0',
            }}
          />

          <div>
            <p
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#e94560',
                marginBottom: 10,
              }}
            >
              Eventos que la app móvil recibe ←
            </p>
            <ProtoTable rows={receiveRows} />
          </div>

          <div
            style={{
              marginTop: 16,
              padding: '10px 14px',
              background: 'rgba(99,102,241,0.06)',
              border: '1px solid rgba(99,102,241,0.2)',
              borderRadius: 6,
              fontSize: 12,
              color: '#818cf8',
            }}
          >
            <strong>Conexión:</strong>{' '}
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}>
              io(&#39;{httpUrl ?? 'http://IP:3000'}&#39;, &#123; path: &#39;/socket.io&#39;, transports: [&#39;websocket&#39;] &#125;)
            </span>
          </div>
        </Section>

        {/* ── Sección 4: Certificado SSL ───────────────────────────────────── */}
        <Section title="Certificado SSL" icon="🔐">
          {!ipData?.caCertUrl ? (
            <p style={{ fontSize: 13, color: '#3a3a5c' }}>
              No se encontró certificado CA disponible. Inicia el servidor con HTTPS habilitado para
              acceder a la cámara desde el navegador móvil.
            </p>
          ) : (
            <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 16, lineHeight: 1.6 }}>
                  Instala el certificado CA en el dispositivo móvil para que el navegador confíe en
                  la conexión HTTPS y pueda acceder a la cámara y micrófono.
                </p>

                {/* URL del cert */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: '#13131f',
                    border: '1px solid rgba(255,255,255,0.07)',
                    borderRadius: 6,
                    padding: '8px 12px',
                    marginBottom: 16,
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 12,
                      color: '#94a3b8',
                      wordBreak: 'break-all',
                    }}
                  >
                    {ipData.caCertUrl}
                  </span>
                  <button
                    onClick={() => copyToClipboard(ipData.caCertUrl!, 'cert')}
                    style={{
                      flexShrink: 0,
                      padding: '4px 10px',
                      borderRadius: 4,
                      border: '1px solid rgba(255,255,255,0.08)',
                      background: copied === 'cert' ? 'rgba(52,211,153,0.1)' : 'rgba(255,255,255,0.04)',
                      color: copied === 'cert' ? '#34d399' : '#64748b',
                      cursor: 'pointer',
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {copied === 'cert' ? '✓' : 'Copiar'}
                  </button>
                </div>

                {/* Instrucciones */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <p
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: '#3a3a5c',
                      marginBottom: 4,
                    }}
                  >
                    Instrucciones de instalación
                  </p>
                  {[
                    ['iOS / iPadOS', 'Abre el QR en Safari → descarga el perfil → Ajustes → General → VPN y gestión del dispositivo → Confiar'],
                    ['Android', 'Abre el QR en Chrome → descarga el cert → Ajustes → Seguridad → Instalar certificado → Certificado de CA'],
                  ].map(([os, steps]) => (
                    <div
                      key={os}
                      style={{
                        padding: '8px 12px',
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.05)',
                        borderRadius: 6,
                      }}
                    >
                      <p style={{ fontSize: 12, fontWeight: 600, color: '#64748b', margin: '0 0 4px' }}>{os}</p>
                      <p style={{ fontSize: 12, color: '#3a3a5c', margin: 0, lineHeight: 1.5 }}>{steps}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* QR del certificado */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <QRImage url={ipData.caCertUrl} size={180} />
                <p style={{ fontSize: 11, color: '#3a3a5c', textAlign: 'center', maxWidth: 180 }}>
                  Escanear para descargar e instalar el certificado CA
                </p>
              </div>
            </div>
          )}
        </Section>

      </main>
    </div>
  )
}
