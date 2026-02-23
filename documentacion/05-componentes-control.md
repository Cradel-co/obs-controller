# 05 — Componentes de control

Todos los componentes del panel del operador se ubican en `src/components/control/`.

---

## TransmitCenter.tsx

**Proposito:** Panel central de control de transmision.

**Elementos:**
- Indicador "EN VIVO" con punto rojo pulsante (`.live-pulse`)
- Timer en formato `HH:MM:SS` con fuente `JetBrains Mono`
- Slider de transmision (studio mode): arrastra al 98%+ para ir en vivo
- Boton "CORTAR" (rojo) que emite `cut-transmission`

**Props:**
```typescript
{
  isLive: boolean
  onTransmit: () => void
  onCut: () => void
  studioMode: boolean
}
```

**Comportamiento del slider:**
- En modo normal: el boton "Transmitir" envia directamente
- En studio mode: slider requiere llegar al umbral 98% para activar
- Al soltar antes del umbral, regresa animado al inicio

---

## LivePreview.tsx

**Proposito:** Panel derecho — preview del output de `/display`.

**Elementos:**
- `<iframe>` apuntando a `http://localhost:3000/display`
- Overlay "SIN SENAL" semitransparente (desaparece cuando hay senial activa)
- Borde rojo glow cuando `isLive = true`
- Indicador de estado detallado (modo actual, tipo de contenido)
- Boton "Abrir display" que abre `/display` en nueva pestana

**Nota:** El iframe refleja el estado real del display en tiempo real,
incluyendo el canvas Konva renderizado.

---

## ScenesPanel.tsx

**Proposito:** Panel izquierdo — lista de escenas del proyecto.

**Elementos:**
- Lista de `Scene` con nombre editable inline
- Boton `+` para crear nueva escena
- Click en escena → selecciona y cambia `activeSceneId`
- Boton de eliminar (visible en hover, deshabilitado si solo hay 1 escena)
- Indicador de escena actualmente en vivo (borde o badge)

**Props:**
```typescript
{
  scenes: Scene[]
  activeSceneId: string
  onSceneSelect: (id: string) => void
  onSceneAdd: () => void
  onSceneDelete: (id: string) => void
  onSceneRename: (id: string, name: string) => void
}
```

---

## SourcesPanel.tsx

**Proposito:** Panel izquierdo (bajo escenas) — fuentes de la escena activa.

**Elementos:**
- Lista de `SceneSource` de la escena seleccionada
- Checkbox de visibilidad por fuente
- Click en fuente → muestra el editor correspondiente en el tab
- Indicador de tipo de fuente (icono segun `source.type`)
- Boton de agregar fuente con selector de tipo
- Boton de eliminar fuente

**Tabs de tipo de fuente** (aparecen al seleccionar una fuente):
- `lower-third` → BanderaPanel
- `pdf` → PDFPanel
- `video` → VideoPanel
- `camera` → CameraPanel
- `custom` → CustomPanel

---

## BanderaPanel.tsx

**Proposito:** Editor de bandera TV (lower-third).

**Campos editables:**
- Titulo (ej: "Juan Garcia")
- Subtitulo (ej: "Pastor Principal")
- Badge opcional (ej: "VIVO", "ENTREVISTA")
- Selector de estilo: `news` / `modern` / `church`
- Color primario (picker)
- Color acento (picker)

**Presets rapidos:**
Botones con configuraciones predefinidas para contextos comunes de iglesia
(predicador, lider de adoracion, announcer, etc.)

**Badge "EN PROGRAMA":**
Aparece en la cabecera del panel cuando `displayState.mode === 'lower-third'`.

**Props:**
```typescript
{
  content: BanderaContent
  onChange: (content: BanderaContent) => void
  isLive: boolean
}
```

---

## PDFPanel.tsx

**Proposito:** Carga y navegacion de presentaciones PDF.

**Elementos:**
- Zona de drag-and-drop para subir PDF
- Input file como alternativa
- Contador de pagina: "5 / 40"
- Botones Anterior / Siguiente
- Emit `update-pdf-page` al servidor al cambiar pagina
- Badge "EN PROGRAMA" cuando `displayState.mode === 'pdf'`

**Manejo del PDF:**
El archivo se lee como ArrayBuffer y se convierte a base64 para
incluirlo en `PDFContent.data`. El servidor lo retransmite tal cual
al `/display`.

**Props:**
```typescript
{
  content: PDFContent | null
  onChange: (content: PDFContent) => void
  isLive: boolean
  onPageChange: (page: number) => void
}
```

---

## VideoPanel.tsx

**Proposito:** Configuracion de video por URL.

**Campos:**
- Input URL (MP4, WebM, YouTube si implementado)
- Toggle "Autoplay"
- Toggle "Loop"
- Toggle "Silenciar" (muted)

**Badge "EN PANTALLA":**
Aparece cuando `displayState.mode === 'video'`.

**Props:**
```typescript
{
  content: VideoContent | null
  onChange: (content: VideoContent) => void
  isLive: boolean
}
```

---

## CameraPanel.tsx

**Proposito:** Selector de camara WebRTC activa.

**Elementos:**
- Lista de camaras en tiempo real (Socket.IO evento `cam-list`)
- Por cada camara:
  - ID y nombre
  - Indicadores audio/video (verde/rojo)
  - Contador de visualizadores
  - Boton "Seleccionar" para activar en pantalla
  - Boton "Copiar URL visor"
- URL para conectar camara (generada desde `/api/local-ip`)
- QR code (si implementado en este panel)

**Props:**
```typescript
{
  cameras: CameraParticipant[]
  selectedCamId: string | null
  onSelect: (camId: string) => void
  localIp: string
}
```

---

## CustomPanel.tsx

**Proposito:** Editor de overlays HTML personalizados.

**Funcionalidad:**
- Carga la lista de `CustomSourceType` desde la API
- Renderiza inputs dinamicos segun `type.fields`
- Preview en tiempo real del HTML renderizado con valores actuales
- Funcion `renderHtmlTemplate(template, fields)`: sustituye `{{$json.key}}` con valores
- Funcion `hoistCSSRulesFromStyleAttr()`: convierte `style=""` inline a bloque `<style>`

**Props:**
```typescript
{
  typeId: string
  fieldValues: Record<string, string>
  onChange: (fields: Record<string, string>) => void
}
```

---

## CustomTypeManager.tsx

**Proposito:** Interfaz CRUD para tipos de overlay personalizados.

Ver [10-tipos-personalizados.md](10-tipos-personalizados.md) para detalles completos.

---

## ScenePreview.tsx

**Proposito:** Miniatura visual de una escena.

Muestra un representacion en pequenio de las fuentes de la escena,
con sus posiciones y tipos. Util en la lista de escenas para identificacion rapida.

---

## CanvasLayoutEditor.tsx

**Proposito:** Editor visual de layout multi-layer.

Permite al operador posicionar y redimensionar fuentes sobre
una representacion del canvas 1920x1080.

**Interaccion:**
- Arrastrar fuente → cambia `transform.x`, `transform.y`
- Redimensionar → cambia `transform.w`, `transform.h`
- Input de zIndex → cambia el orden de capas
- Botones de alineacion (izquierda, centro, derecha, arriba, abajo)

---

## PanelResizer.tsx

**Proposito:** Componente de redimension entre paneles.

Renders como una barra de 4-8px entre paneles adyacentes.
Al arrastrar, actualiza el tamano del panel correspondiente.
El tamano se persiste en `localStorage`.

---

## LowerThirdPanel.tsx (LEGACY — NO TOCAR)

Implementacion anterior del panel de lower-third. Mantenida por compatibilidad.
Usar `BanderaPanel` para nuevas implementaciones.

---

## SlidePanel.tsx (LEGACY — NO TOCAR)

Implementacion anterior del sistema de slides. Mantenida por compatibilidad.
Usar `PDFPanel` o `VideoPanel` para nuevas implementaciones.

---

## Ver tambien

- [04-escenas-fuentes.md](04-escenas-fuentes.md) — Sistema de escenas y fuentes
- [06-componentes-display.md](06-componentes-display.md) — Capas de renderizado
- [07-tipos-typescript.md](07-tipos-typescript.md) — Props y tipos completos
