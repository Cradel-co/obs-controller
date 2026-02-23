'use client'

import { useState } from 'react'
import type { CustomFieldDef } from '@/types'
import type { CustomSourceType } from '@/lib/sourceTypesDB'

// ── Modal: Prompt IA ──────────────────────────────────────────────────────────

function buildPrompt(description: string): string {
  const userLine = description.trim()
    ? `\nRequerimiento específico: ${description.trim()}`
    : '\nCrea un overlay genérico útil para transmisiones de iglesia.'

  return `Eres un asistente de diseño para un sistema de overlay de transmisión en vivo de iglesia (canvas 1920×1080 px).

Crea un tipo de overlay personalizado. Devuelve SOLO un JSON con exactamente esta estructura:
{
  "name": "Nombre descriptivo del tipo",
  "icon": "emoji representativo",
  "fields": [
    { "key": "clave_sin_espacios", "label": "Etiqueta legible", "type": "text|color|number" }
  ],
  "htmlTemplate": "<div style=\\"position:absolute; ...\\">{{$json.clave}}</div>"
}

Reglas:
- Las claves (key): minúsculas, sin espacios, sin caracteres especiales (usa _)
- El HTML usa posicionamiento absoluto dentro de un contenedor 1920×1080 px
- Usa CSS inline; font-family: sans-serif para texto legible
- Inserta valores de campos con {{$json.NombreDeClave}}
- Devuelve SOLO el JSON, sin texto adicional, sin bloques de código markdown
- IMPORTANTE: en htmlTemplate las comillas de atributos HTML deben escaparse como \\"
  Correcto:   "htmlTemplate": "<div style=\\"color:white\\">{{$json.titulo}}</div>"
  Incorrecto: "htmlTemplate": "<div style="color:white">{{$json.titulo}}</div>"
${userLine}`
}

function PromptModal({ onClose }: { onClose: () => void }) {
  const [description, setDescription] = useState('')
  const [copied, setCopied]           = useState(false)

  const prompt = buildPrompt(description)

  function handleCopy() {
    navigator.clipboard.writeText(prompt).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1100,
      background: 'rgba(0,0,0,0.75)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      backdropFilter: 'blur(4px)',
    }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div style={{
        width: 'min(600px, 94vw)',
        background: '#13131f',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 14,
        boxShadow: '0 24px 80px rgba(0,0,0,0.85)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          background: 'rgba(0,0,0,0.3)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18 }}>🤖</span>
            <p style={{ fontSize: 14, fontWeight: 700, color: '#e4e4f0', margin: 0 }}>
              Generar prompt para IA
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 30, height: 30, borderRadius: 6, border: '1px solid rgba(255,255,255,0.08)',
              background: 'rgba(255,255,255,0.04)', color: '#64748b', fontSize: 16,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={lbl}>¿Qué necesitas?</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={2}
              placeholder="ej: overlay con título de sermón, nombre del predicador y versículo bíblico"
              style={{
                ...inp,
                resize: 'vertical',
                lineHeight: 1.5,
              }}
            />
          </div>

          <div>
            <label style={lbl}>Prompt generado (solo lectura)</label>
            <textarea
              value={prompt}
              readOnly
              rows={12}
              style={{
                ...inp,
                fontFamily: "'JetBrains Mono', 'Courier New', monospace",
                fontSize: 11,
                lineHeight: 1.6,
                resize: 'vertical',
                color: '#94a3b8',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={handleCopy}
              style={{
                padding: '8px 20px', borderRadius: 8, border: 'none', cursor: 'pointer',
                background: copied
                  ? 'linear-gradient(135deg, #34d399, #059669)'
                  : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                color: '#fff', fontSize: 13, fontWeight: 700,
                boxShadow: copied ? '0 4px 15px rgba(52,211,153,0.3)' : '0 4px 15px rgba(99,102,241,0.3)',
                transition: 'all 0.2s',
              }}
            >
              {copied ? '✓ Copiado' : 'Copiar prompt'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Helper: Auto-reparar comillas sin escapar en htmlTemplate ─────────────────

function tryRecoverHtmlTemplate(raw: string): string {
  const key = '"htmlTemplate"'
  const keyIdx = raw.indexOf(key)
  if (keyIdx === -1) return raw

  const colonIdx = raw.indexOf(':', keyIdx + key.length)
  if (colonIdx === -1) return raw

  // Apertura del valor string
  const openQ = raw.indexOf('"', colonIdx + 1)
  if (openQ === -1) return raw

  // Contenido desde la apertura hasta el final
  const tail = raw.slice(openQ + 1)

  // La última `"` en el tail es el cierre del valor (htmlTemplate es el último campo)
  const lastQuoteIdx = tail.lastIndexOf('"')
  if (lastQuoteIdx === -1) return raw

  const htmlValue = tail.slice(0, lastQuoteIdx)  // contenido HTML
  const after     = tail.slice(lastQuoteIdx)      // `"\n}` o similar

  // Reemplazar todas las `"` internas con `'` — HTML acepta comillas simples
  const fixedHtml = htmlValue.replace(/"/g, "'")

  return raw.slice(0, openQ + 1) + fixedHtml + after
}

// ── Modal: Importar JSON ──────────────────────────────────────────────────────

function ImportModal({
  onClose,
  onImport,
}: {
  onClose: () => void
  onImport: (type: CustomSourceType) => void
}) {
  const [raw, setRaw]         = useState('')
  const [error, setError]     = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)

  function handleImport() {
    setError(null)
    setWarning(null)
    let parsed: Record<string, unknown>
    let autoFixed = false
    try {
      parsed = JSON.parse(raw)
    } catch {
      // Intentar auto-recuperar: comillas sin escapar en htmlTemplate
      try {
        parsed = JSON.parse(tryRecoverHtmlTemplate(raw))
        autoFixed = true
      } catch {
        setError(
          'JSON inválido — verifica la sintaxis. ' +
          'Si el htmlTemplate tiene comillas en atributos HTML, la IA debería escaparlas como \\".'
        )
        return
      }
    }

    if (autoFixed) {
      setWarning('Las comillas de los atributos HTML fueron convertidas automáticamente a comillas simples.')
    }

    if (typeof parsed.name !== 'string' || !parsed.name.trim()) {
      setError("Falta el campo 'name' (string no vacío).")
      return
    }
    if (!Array.isArray(parsed.fields)) {
      setError("El campo 'fields' debe ser un array.")
      return
    }

    const fields: CustomFieldDef[] = (parsed.fields as Array<Record<string, unknown>>).map(f => ({
      key:   (String(f.key || '').toLowerCase().replace(/[^a-z0-9_]/g, '_')) || 'campo',
      label: String(f.label || f.key || 'Campo'),
      type:  (['text', 'color', 'number'].includes(String(f.type)) ? f.type : 'text') as 'text' | 'color' | 'number',
    }))

    const newType: CustomSourceType = {
      id:           genId(),
      name:         (parsed.name as string).trim(),
      icon:         typeof parsed.icon === 'string' ? parsed.icon : '📝',
      fields,
      htmlTemplate: typeof parsed.htmlTemplate === 'string' ? parsed.htmlTemplate : '',
      createdAt:    Date.now(),
      updatedAt:    Date.now(),
    }

    onImport(newType)
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1100,
      background: 'rgba(0,0,0,0.75)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      backdropFilter: 'blur(4px)',
    }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div style={{
        width: 'min(600px, 94vw)',
        background: '#13131f',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 14,
        boxShadow: '0 24px 80px rgba(0,0,0,0.85)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          background: 'rgba(0,0,0,0.3)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18 }}>📥</span>
            <p style={{ fontSize: 14, fontWeight: 700, color: '#e4e4f0', margin: 0 }}>
              Importar tipo desde JSON
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 30, height: 30, borderRadius: 6, border: '1px solid rgba(255,255,255,0.08)',
              background: 'rgba(255,255,255,0.04)', color: '#64748b', fontSize: 16,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={lbl}>Pega aquí el JSON del tipo</label>
            <textarea
              value={raw}
              onChange={e => { setRaw(e.target.value); setError(null); setWarning(null) }}
              rows={12}
              spellCheck={false}
              placeholder={'{\n  "name": "Mi overlay",\n  "icon": "📺",\n  "fields": [\n    { "key": "titulo", "label": "Título", "type": "text" }\n  ],\n  "htmlTemplate": "<div style=\\"position:absolute;bottom:120px;left:80px;\\"><h1 style=\\"color:white;font-size:48px;font-family:sans-serif;\\">{{$json.titulo}}</h1></div>"\n}'}
              style={{
                ...inp,
                fontFamily: "'JetBrains Mono', 'Courier New', monospace",
                fontSize: 12,
                lineHeight: 1.6,
                resize: 'vertical',
              }}
            />
          </div>

          {error && (
            <div style={{
              padding: '8px 12px', borderRadius: 8,
              background: 'rgba(233,69,96,0.12)',
              border: '1px solid rgba(233,69,96,0.3)',
              color: '#f87891', fontSize: 12,
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span>⚠</span> {error}
            </div>
          )}

          {warning && (
            <div style={{
              padding: '8px 12px', borderRadius: 8,
              background: 'rgba(251,191,36,0.1)',
              border: '1px solid rgba(251,191,36,0.3)',
              color: '#fbbf24', fontSize: 12,
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span>ℹ</span> {warning}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              onClick={onClose}
              style={{
                padding: '8px 18px', borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.08)',
                background: 'transparent', color: '#64748b',
                fontSize: 13, cursor: 'pointer',
              }}
            >Cancelar</button>
            <button
              onClick={handleImport}
              disabled={!raw.trim()}
              style={{
                padding: '8px 20px', borderRadius: 8, border: 'none',
                cursor: raw.trim() ? 'pointer' : 'not-allowed',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                color: '#fff', fontSize: 13, fontWeight: 700,
                boxShadow: '0 4px 15px rgba(99,102,241,0.3)',
                opacity: raw.trim() ? 1 : 0.4,
                transition: 'opacity 0.2s',
              }}
            >Importar →</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function genId() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36)
}

const ICON_PRESETS = ['📺', '🎙', '📢', '📝', '🎨', '⭐', '🔴', '📌', '💬', '🖼', '🎬', '📊']

// ── Estilos compartidos ───────────────────────────────────────────────────────

const inp: React.CSSProperties = {
  background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 6,
  padding: '6px 10px',
  color: '#e4e4f0',
  fontSize: 12,
  outline: 'none',
  width: '100%',
}

const lbl: React.CSSProperties = {
  fontSize: 10,
  color: '#64748b',
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  display: 'block',
  marginBottom: 4,
}

const sec: React.CSSProperties = {
  fontSize: 10,
  color: '#3a3a5c',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  marginBottom: 8,
}

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface Props {
  types: CustomSourceType[]
  onSave: (type: CustomSourceType) => void
  onDelete: (id: string) => void
  onClose: () => void
  initialEditId?: string | null
  embedded?: boolean
}

// ── Editor de un tipo ────────────────────────────────────────────────────────

function TypeEditor({
  initial,
  onSave,
  onDelete,
  isNew,
}: {
  initial: CustomSourceType
  onSave: (t: CustomSourceType) => void
  onDelete: () => void
  isNew: boolean
}) {
  const [name, setName]         = useState(initial.name)
  const [icon, setIcon]         = useState(initial.icon)
  const [fields, setFields]     = useState<CustomFieldDef[]>(initial.fields)
  const [html, setHtml]         = useState(initial.htmlTemplate)
  const [newKey, setNewKey]     = useState('')
  const [newLabel, setNewLabel] = useState('')
  const [newType, setNewType]   = useState<'text' | 'color' | 'number'>('text')
  const [saved, setSaved]       = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)

  function addField() {
    const key = newKey.trim().replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase()
    if (!key || fields.some(f => f.key === key)) return
    setFields(p => [...p, { key, label: newLabel.trim() || key, type: newType }])
    setNewKey(''); setNewLabel('')
  }

  function removeField(key: string) {
    setFields(p => p.filter(f => f.key !== key))
  }

  function handleSave() {
    if (!name.trim()) return
    onSave({
      ...initial,
      name: name.trim(),
      icon: icon.trim() || '</>',
      fields,
      htmlTemplate: html,
      updatedAt: Date.now(),
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, height: '100%', overflowY: 'auto', padding: 20 }}>

      {/* Nombre + Ícono */}
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 1 }}>
          <label style={lbl}>Nombre del tipo</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="ej: Anuncio, Sermón, Bienvenida"
            style={inp}
            autoFocus
          />
        </div>
        <div style={{ width: 72 }}>
          <label style={lbl}>Ícono</label>
          <input
            value={icon}
            onChange={e => setIcon(e.target.value)}
            maxLength={4}
            style={{ ...inp, textAlign: 'center', fontSize: 18 }}
          />
        </div>
      </div>

      {/* Presets de íconos */}
      <div>
        <label style={lbl}>Íconos rápidos</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {ICON_PRESETS.map(ic => (
            <button
              key={ic}
              onClick={() => setIcon(ic)}
              style={{
                width: 32, height: 32, borderRadius: 6, border: 'none', cursor: 'pointer',
                fontSize: 16, background: icon === ic ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.05)',
                outline: icon === ic ? '1px solid rgba(99,102,241,0.6)' : '1px solid transparent',
                transition: 'all 0.1s',
              }}
            >{ic}</button>
          ))}
        </div>
      </div>

      {/* Separador */}
      <div style={{ height: 1, background: 'rgba(255,255,255,0.06)' }} />

      {/* Campos */}
      <div>
        <p style={sec}>Campos · usar como {'{{$json.clave}}'} en el HTML</p>

        {fields.length > 0 && (
          <div style={{ background: 'rgba(0,0,0,0.25)', borderRadius: 8, overflow: 'hidden', marginBottom: 10 }}>
            {fields.map((f, i) => (
              <div
                key={f.key}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px',
                  borderBottom: i < fields.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                }}
              >
                <code style={{
                  fontSize: 11, color: '#6366f1',
                  fontFamily: "'JetBrains Mono', monospace",
                  background: 'rgba(99,102,241,0.1)',
                  padding: '2px 7px', borderRadius: 4, flexShrink: 0,
                }}>{`{{$json.${f.key}}}`}</code>

                <span style={{ fontSize: 12, color: '#94a3b8', flex: 1 }}>{f.label}</span>

                <span style={{
                  fontSize: 9, color: '#3a3a5c',
                  background: 'rgba(255,255,255,0.05)',
                  padding: '1px 5px', borderRadius: 3, flexShrink: 0,
                }}>{f.type}</span>

                <button
                  onClick={() => removeField(f.key)}
                  style={{ background: 'none', border: 'none', color: '#3a3a5c', cursor: 'pointer', fontSize: 13, padding: '0 2px', flexShrink: 0 }}
                  title="Eliminar campo"
                >✕</button>
              </div>
            ))}
          </div>
        )}

        {/* Agregar campo */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label style={lbl}>Clave</label>
            <input
              value={newKey}
              onChange={e => setNewKey(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addField()}
              placeholder="ej: titulo"
              style={{ ...inp, fontFamily: "'JetBrains Mono', monospace" }}
            />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label style={lbl}>Etiqueta</label>
            <input
              value={newLabel}
              onChange={e => setNewLabel(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addField()}
              placeholder="ej: Título"
              style={inp}
            />
          </div>
          <div style={{ width: 80, flexShrink: 0 }}>
            <label style={lbl}>Tipo</label>
            <select
              value={newType}
              onChange={e => setNewType(e.target.value as 'text' | 'color' | 'number')}
              style={{ ...inp, cursor: 'pointer', padding: '6px 4px' }}
            >
              <option value="text">Texto</option>
              <option value="color">Color</option>
              <option value="number">Número</option>
            </select>
          </div>
          <button
            onClick={addField}
            disabled={!newKey.trim()}
            style={{
              flexShrink: 0, width: 34, height: 30, borderRadius: 6, border: 'none', cursor: 'pointer',
              background: newKey.trim() ? 'rgba(99,102,241,0.25)' : 'rgba(255,255,255,0.05)',
              color: newKey.trim() ? '#818cf8' : '#3a3a5c',
              fontSize: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
            title="Agregar campo"
          >+</button>
        </div>
      </div>

      {/* Separador */}
      <div style={{ height: 1, background: 'rgba(255,255,255,0.06)' }} />

      {/* Plantilla HTML */}
      <div>
        <p style={sec}>Plantilla HTML</p>
        <p style={{ fontSize: 10, color: '#242436', marginBottom: 8, lineHeight: 1.5 }}>
          CSS inline permitido · Canvas 1920×1080 · Use <code style={{ color: '#6366f1', fontFamily: 'monospace' }}>{'{{$json.clave}}'}</code> para insertar valores de campo
        </p>
        <textarea
          value={html}
          onChange={e => setHtml(e.target.value)}
          rows={10}
          spellCheck={false}
          placeholder={
            '<div style="position:absolute;bottom:120px;left:80px;">\n' +
            '  <h1 style="color:white;font-size:48px;margin:0;font-family:sans-serif;">{{$json.titulo}}</h1>\n' +
            '  <p style="color:#ccc;font-size:24px;margin:8px 0 0;font-family:sans-serif;">{{$json.subtitulo}}</p>\n' +
            '</div>'
          }
          style={{
            ...inp,
            fontFamily: "'JetBrains Mono', 'Courier New', monospace",
            fontSize: 12, lineHeight: 1.6,
            resize: 'vertical', minHeight: 120,
          }}
        />
      </div>

      {/* Acciones */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>

        {/* Eliminar */}
        {!isNew && (
          <div>
            {confirmDel ? (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: '#f87891' }}>¿Eliminar tipo?</span>
                <button
                  onClick={onDelete}
                  style={{
                    padding: '5px 12px', borderRadius: 6, border: '1px solid rgba(233,69,96,0.4)',
                    background: 'rgba(233,69,96,0.15)', color: '#f87891',
                    fontSize: 11, fontWeight: 600, cursor: 'pointer',
                  }}
                >Sí, eliminar</button>
                <button
                  onClick={() => setConfirmDel(false)}
                  style={{
                    padding: '5px 12px', borderRadius: 6, border: '1px solid rgba(255,255,255,0.08)',
                    background: 'transparent', color: '#64748b',
                    fontSize: 11, cursor: 'pointer',
                  }}
                >Cancelar</button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDel(true)}
                style={{
                  padding: '6px 14px', borderRadius: 6, border: '1px solid rgba(255,255,255,0.07)',
                  background: 'transparent', color: '#3a3a5c',
                  fontSize: 11, cursor: 'pointer',
                }}
              >🗑 Eliminar tipo</button>
            )}
          </div>
        )}

        {isNew && <div />}

        {/* Guardar */}
        <button
          onClick={handleSave}
          disabled={!name.trim()}
          style={{
            padding: '8px 20px', borderRadius: 8, border: 'none', cursor: 'pointer',
            background: saved
              ? 'linear-gradient(135deg, #34d399, #059669)'
              : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            color: '#fff', fontSize: 13, fontWeight: 700,
            boxShadow: saved ? '0 4px 15px rgba(52,211,153,0.3)' : '0 4px 15px rgba(99,102,241,0.3)',
            transition: 'all 0.2s', opacity: name.trim() ? 1 : 0.4,
          }}
        >
          {saved ? '✓ Guardado' : isNew ? '+ Crear tipo' : '💾 Guardar cambios'}
        </button>
      </div>

    </div>
  )
}

// ── Modal principal ───────────────────────────────────────────────────────────

export default function CustomTypeManager({ types, onSave, onDelete, onClose, initialEditId, embedded }: Props) {
  const [selectedId, setSelectedId]       = useState<string | null>(
    initialEditId ?? (types[0]?.id ?? null)
  )
  const [creatingNew, setCreatingNew]     = useState(types.length === 0 && !initialEditId)
  const [showPromptModal, setShowPromptModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)

  const selectedType = types.find(t => t.id === selectedId)

  function emptyType(): CustomSourceType {
    return {
      id: genId(),
      name: '',
      icon: '📝',
      fields: [],
      htmlTemplate: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
  }

  function handleSave(type: CustomSourceType) {
    onSave(type)
    if (creatingNew) {
      setSelectedId(type.id)
      setCreatingNew(false)
    }
  }

  function handleDelete() {
    if (!selectedId) return
    onDelete(selectedId)
    const remaining = types.filter(t => t.id !== selectedId)
    setSelectedId(remaining[0]?.id ?? null)
    if (remaining.length === 0) setCreatingNew(true)
  }

  function handleImport(newType: CustomSourceType) {
    onSave(newType)
    setShowImportModal(false)
    setSelectedId(newType.id)
    setCreatingNew(false)
  }

  const panel = (
      // Panel
      <div style={{
        width: embedded ? '100%' : 'min(960px, 96vw)',
        height: embedded ? '100%' : 'min(680px, 92vh)',
        maxWidth: undefined,
        background: '#13131f',
        border: embedded ? 'none' : '1px solid rgba(255,255,255,0.1)',
        borderRadius: embedded ? 0 : 14,
        boxShadow: embedded ? 'none' : '0 24px 80px rgba(0,0,0,0.8)',
        display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }}>

        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          background: 'rgba(0,0,0,0.3)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{
              width: 24, height: 24, borderRadius: 6,
              background: 'linear-gradient(135deg, #6366f1, #a855f7)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, color: '#fff',
            }}>✦</span>
            <div>
              <p style={{ fontSize: 14, fontWeight: 700, color: '#e4e4f0', margin: 0 }}>
                Tipos de Fuente Personalizados
              </p>
              <p style={{ fontSize: 10, color: '#3a3a5c', margin: '2px 0 0' }}>
                {types.length} tipo{types.length !== 1 ? 's' : ''} creado{types.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Botón Prompt IA */}
            <button
              onClick={() => setShowPromptModal(true)}
              title="Generar prompt para IA"
              style={{
                padding: '5px 10px', borderRadius: 6, border: '1px solid rgba(99,102,241,0.3)',
                background: 'rgba(99,102,241,0.1)', color: '#818cf8',
                fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex',
                alignItems: 'center', gap: 5,
              }}
            >🤖 Prompt IA</button>

            {/* Botón Importar JSON */}
            <button
              onClick={() => setShowImportModal(true)}
              title="Importar desde JSON"
              style={{
                padding: '5px 10px', borderRadius: 6, border: '1px solid rgba(255,255,255,0.08)',
                background: 'rgba(255,255,255,0.04)', color: '#64748b',
                fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex',
                alignItems: 'center', gap: 5,
              }}
            >📥 Importar JSON</button>

            {/* Botón cerrar */}
            <button
              onClick={onClose}
              style={{
                width: 30, height: 30, borderRadius: 6, border: '1px solid rgba(255,255,255,0.08)',
                background: 'rgba(255,255,255,0.04)', color: '#64748b', fontSize: 16,
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >✕</button>
          </div>
        </div>

        {/* Body: lista + editor */}
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

          {/* ── Lista de tipos ──────────────────────────────────── */}
          <div style={{
            width: 220, flexShrink: 0,
            background: '#0e0e1a',
            borderRight: '1px solid rgba(255,255,255,0.06)',
            display: 'flex', flexDirection: 'column',
          }}>
            <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
              {types.length === 0 && !creatingNew && (
                <p style={{ fontSize: 11, color: '#3a3a5c', textAlign: 'center', padding: '20px 12px' }}>
                  Sin tipos creados.<br />Presiona + para empezar.
                </p>
              )}

              {types.map(t => {
                const isSelected = !creatingNew && t.id === selectedId
                return (
                  <button
                    key={t.id}
                    onClick={() => { setSelectedId(t.id); setCreatingNew(false) }}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                      padding: '8px 14px', border: 'none', cursor: 'pointer', textAlign: 'left',
                      background: isSelected ? 'rgba(99,102,241,0.15)' : 'transparent',
                      borderLeft: `2px solid ${isSelected ? '#6366f1' : 'transparent'}`,
                      transition: 'background 0.1s',
                    }}
                  >
                    <span style={{ fontSize: 18, flexShrink: 0 }}>{t.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <p style={{
                        fontSize: 13, fontWeight: isSelected ? 600 : 400,
                        color: isSelected ? '#e4e4f0' : '#64748b',
                        margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>{t.name}</p>
                      <p style={{ fontSize: 10, color: '#3a3a5c', margin: '1px 0 0' }}>
                        {t.fields.length} campo{t.fields.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </button>
                )
              })}

              {creatingNew && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 14px',
                  borderLeft: '2px solid #6366f1', background: 'rgba(99,102,241,0.1)',
                }}>
                  <span style={{ fontSize: 18 }}>📝</span>
                  <p style={{ fontSize: 13, color: '#818cf8', margin: 0, fontStyle: 'italic' }}>Nuevo tipo...</p>
                </div>
              )}
            </div>

            {/* Botón nuevo tipo */}
            <div style={{ padding: 10, borderTop: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
              <button
                onClick={() => { setCreatingNew(true); setSelectedId(null) }}
                style={{
                  width: '100%', padding: '7px 0', borderRadius: 8,
                  border: '1px solid rgba(99,102,241,0.3)',
                  background: 'rgba(99,102,241,0.1)', color: '#818cf8',
                  fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                }}
              >
                <span style={{ fontSize: 16 }}>+</span> Nuevo tipo
              </button>
            </div>
          </div>

          {/* ── Editor ──────────────────────────────────────────── */}
          <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {creatingNew ? (
              <TypeEditor
                key="new"
                initial={emptyType()}
                onSave={handleSave}
                onDelete={() => {}}
                isNew
              />
            ) : selectedType ? (
              <TypeEditor
                key={selectedType.id}
                initial={selectedType}
                onSave={handleSave}
                onDelete={handleDelete}
                isNew={false}
              />
            ) : (
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                height: '100%', flexDirection: 'column', gap: 12, color: '#3a3a5c',
              }}>
                <span style={{ fontSize: 40, opacity: 0.2 }}>✦</span>
                <p style={{ fontSize: 13 }}>Selecciona un tipo o crea uno nuevo</p>
              </div>
            )}
          </div>

        </div>
      </div>
  )

  const modals = (
    <>
      {showPromptModal && (
        <PromptModal onClose={() => setShowPromptModal(false)} />
      )}
      {showImportModal && (
        <ImportModal
          onClose={() => setShowImportModal(false)}
          onImport={handleImport}
        />
      )}
    </>
  )

  if (embedded) {
    return (
      <>
        {panel}
        {modals}
      </>
    )
  }

  return (
    <>
      <div
        style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(4px)',
        }}
        onClick={e => { if (e.target === e.currentTarget) onClose() }}
      >
        {panel}
      </div>
      {modals}
    </>
  )
}
