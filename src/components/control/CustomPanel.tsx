'use client'

import { useState } from 'react'
import type { CustomSourceType } from '@/lib/sourceTypesDB'

// ── Helper público (también usado en page.tsx) ────────────────────────────────

/**
 * Parsea un string CSS que mezcla propiedades inline y reglas con selector.
 * Ej: "position:absolute; .titulo { font-size:56px; }"
 * → { inline: "position:absolute", rules: ".titulo { font-size:56px; }" }
 */
function parseCSSMixed(css: string): { inline: string; rules: string } {
  const inlineProps: string[] = []
  const cssRules: string[] = []
  let pos = 0
  let buffer = ''

  while (pos < css.length) {
    const ch = css[pos]

    if (ch === '{') {
      // Es un bloque de regla CSS: el buffer actual es el selector
      buffer += ch
      pos++
      let depth = 1
      while (pos < css.length && depth > 0) {
        if (css[pos] === '{') depth++
        else if (css[pos] === '}') depth--
        buffer += css[pos]
        pos++
      }
      cssRules.push(buffer.trim())
      buffer = ''
    } else if (ch === ';') {
      const prop = buffer.trim()
      if (prop) inlineProps.push(prop)
      buffer = ''
      pos++
    } else {
      buffer += ch
      pos++
    }
  }

  // Propiedad sin ; al final
  const remaining = buffer.trim()
  if (remaining) inlineProps.push(remaining)

  return {
    inline: inlineProps.join('; '),
    rules: cssRules.join('\n'),
  }
}

/**
 * Busca atributos style="" que contengan reglas con selectores CSS,
 * los extrae y los mueve a un <style> tag al inicio del HTML.
 *
 * Limitación conocida: no procesa style attrs con comillas del mismo tipo
 * en sus valores (edge case improbable en overlays broadcast).
 */
function hoistCSSRulesFromStyleAttr(html: string): string {
  const collectedRules: string[] = []

  const result = html.replace(/style=(['"])([\s\S]*?)\1/g, (match, quote, cssContent) => {
    // Si no hay { en el valor, son sólo propiedades inline → sin cambios
    if (!cssContent.includes('{')) return match

    const { inline, rules } = parseCSSMixed(cssContent)
    if (rules) collectedRules.push(rules)
    return `style=${quote}${inline}${quote}`
  })

  if (collectedRules.length === 0) return html
  return `<style>\n${collectedRules.join('\n')}\n</style>\n${result}`
}

export function renderHtmlTemplate(template: string, values: Record<string, string>): string {
  const html = template.replace(/\{\{\$json\.(\w+)\}\}/g, (_, key) => values[key] ?? '')
  return hoistCSSRulesFromStyleAttr(html)
}

// ── Estilos base ─────────────────────────────────────────────────────────────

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

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  customType: CustomSourceType
  isActive: boolean
  initialValues?: Record<string, string>
  onSave: (renderedHtml: string, values: Record<string, string>) => void
  onSaveValues: (values: Record<string, string>) => void
  onEditType: () => void
}

// ── Componente ────────────────────────────────────────────────────────────────

export default function CustomPanel({
  customType,
  isActive,
  initialValues,
  onSave,
  onSaveValues,
  onEditType,
}: Props) {
  const [values, setValues] = useState<Record<string, string>>(initialValues ?? {})

  function setField(key: string, val: string) {
    const next = { ...values, [key]: val }
    setValues(next)
    onSaveValues(next)
  }

  function handleSave() {
    onSave(renderHtmlTemplate(customType.htmlTemplate, values), values)
  }

  const canSend = !!customType.htmlTemplate.trim()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* ── Cabecera del tipo ───────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 12px', borderRadius: 8,
        background: 'rgba(99,102,241,0.06)',
        border: '1px solid rgba(99,102,241,0.15)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 20 }}>{customType.icon}</span>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: '#e4e4f0', margin: 0 }}>{customType.name}</p>
            <p style={{ fontSize: 10, color: '#3a3a5c', margin: '1px 0 0' }}>
              {customType.fields.length} campo{customType.fields.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <button
          onClick={onEditType}
          style={{
            padding: '4px 10px', borderRadius: 6, border: '1px solid rgba(99,102,241,0.25)',
            background: 'rgba(99,102,241,0.1)', color: '#818cf8',
            fontSize: 10, fontWeight: 600, cursor: 'pointer',
            letterSpacing: '0.05em',
          }}
          title="Editar definición del tipo"
        >Editar tipo ↗</button>
      </div>

      {/* ── Badge EN VIVO ───────────────────────────────────────── */}
      {isActive && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '7px 12px', borderRadius: 8,
          background: 'rgba(233,69,96,0.12)',
          border: '1px solid rgba(233,69,96,0.3)',
        }}>
          <span style={{
            width: 8, height: 8, borderRadius: '50%', background: '#e94560', flexShrink: 0,
            animation: 'dot-blink 1.2s ease-in-out infinite',
          }} />
          <span style={{ fontSize: 12, color: '#f87891' }}>HTML en pantalla</span>
        </div>
      )}

      {/* ── Campos vacíos ───────────────────────────────────────── */}
      {customType.fields.length === 0 && (
        <div style={{
          padding: '16px', borderRadius: 8, textAlign: 'center',
          border: '1px dashed rgba(255,255,255,0.06)',
          color: '#3a3a5c', fontSize: 12,
        }}>
          Este tipo no tiene campos definidos.{' '}
          <button
            onClick={onEditType}
            style={{ background: 'none', border: 'none', color: '#6366f1', cursor: 'pointer', fontSize: 12, textDecoration: 'underline' }}
          >Agregar campos →</button>
        </div>
      )}

      {/* ── Valores de campo ────────────────────────────────────── */}
      {customType.fields.map(f => (
        <div key={f.key}>
          <label style={lbl}>
            {f.label}
            <span style={{ marginLeft: 6, fontFamily: 'monospace', color: '#3a3a5c', fontWeight: 400, textTransform: 'none' }}>
              {`{{$json.${f.key}}}`}
            </span>
          </label>

          {f.type === 'color' ? (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="color"
                value={values[f.key] ?? '#ffffff'}
                onChange={e => setField(f.key, e.target.value)}
                style={{
                  width: 34, height: 30, flexShrink: 0,
                  border: '1px solid rgba(255,255,255,0.12)', borderRadius: 5,
                  background: 'none', cursor: 'pointer', padding: 2,
                }}
              />
              <input
                type="text"
                value={values[f.key] ?? ''}
                onChange={e => setField(f.key, e.target.value)}
                style={{ ...inp, flex: 1, width: 'auto' }}
              />
            </div>
          ) : (
            <input
              type={f.type === 'number' ? 'number' : 'text'}
              value={values[f.key] ?? ''}
              onChange={e => setField(f.key, e.target.value)}
              style={inp}
            />
          )}
        </div>
      ))}

      {/* ── Sin plantilla ───────────────────────────────────────── */}
      {!customType.htmlTemplate.trim() && (
        <p style={{ fontSize: 11, color: '#3a3a5c', textAlign: 'center' }}>
          Este tipo no tiene plantilla HTML.{' '}
          <button onClick={onEditType} style={{ background: 'none', border: 'none', color: '#6366f1', cursor: 'pointer', fontSize: 11, textDecoration: 'underline' }}>
            Agregar plantilla →
          </button>
        </p>
      )}

      {/* ── Botón guardar config ────────────────────────────────── */}
      <button
        onClick={handleSave}
        disabled={!canSend}
        className="btn-live w-full"
      >
        Establecer
      </button>

    </div>
  )
}
