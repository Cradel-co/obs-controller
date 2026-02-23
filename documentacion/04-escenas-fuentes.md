# 04 — Sistema de escenas y fuentes

## Concepto

El sistema de escenas replica el paradigma de OBS Studio:

- **Escena (Scene):** Conjunto de fuentes que se pueden transmitir juntas.
  Ejemplo: "Predicacion", "Adoracion", "Anuncios".
- **Fuente (SceneSource):** Elemento de contenido dentro de una escena.
  Ejemplo: una bandera TV, un PDF, una camara.

El operador navega entre escenas y activa la que desea transmitir.
Las escenas se almacenan en `localStorage` del navegador.

---

## Tipos de datos (src/components/control/sceneTypes.ts)

```typescript
type BuiltinSourceType =
  | 'lower-third'   // Bandera TV
  | 'pdf'           // Presentacion PDF
  | 'video'         // Video por URL
  | 'camera'        // Camara WebRTC
  | 'custom'        // Overlay HTML personalizado
  | 'text'          // Texto libre
  | 'slide'         // Slide legacy (NO TOCAR)

interface SceneSource {
  id: string                  // UUID generado al crear
  type: BuiltinSourceType | string  // string para tipos custom
  name: string                // Nombre visible en UI
  visible: boolean            // Si esta activo para transmitir

  // Contenido segun tipo (solo uno poblado por fuente):
  bandera?: BanderaContent
  pdf?: PDFContent
  video?: VideoContent
  camera?: CameraContent
  text?: TextContent
  custom?: {
    typeId: string            // ID del CustomSourceType
    fields: Record<string, string>  // valores de campos
  }

  // Transformacion para modo multi-layer:
  transform?: {
    x: number   // posicion X en canvas 1920x1080
    y: number   // posicion Y
    w: number   // ancho
    h: number   // alto
  }
  zIndex?: number             // orden de capas (0 = fondo)
}

interface Scene {
  id: string       // UUID
  name: string     // Nombre visible (ej: "Predicacion")
  sources: SceneSource[]
}
```

---

## Persistencia

Las escenas se guardan y cargan de `localStorage` con la clave `viwerDnp_scenes`.

```typescript
// Guardar
localStorage.setItem('viwerDnp_scenes', JSON.stringify(scenes))

// Cargar al montar /control
const saved = localStorage.getItem('viwerDnp_scenes')
if (saved) setScenes(JSON.parse(saved))
```

**Nota:** Los datos de PDF (base64) tambien se guardan en localStorage.
Para PDFs grandes, esto puede acercarse al limite de ~5-10 MB del navegador.

---

## CRUD de escenas

Operaciones realizadas en `src/app/control/page.tsx`:

| Operacion | Descripcion |
|-----------|-------------|
| Crear escena | Genera UUID + nombre por defecto + array sources vacio |
| Renombrar | Edicion inline en ScenesPanel |
| Eliminar | Solo si hay mas de 1 escena |
| Duplicar | (si esta implementado) Copia con nuevo ID |
| Seleccionar | Cambia `activeSceneId`, actualiza `SourcesPanel` |

---

## CRUD de fuentes

Operaciones sobre `Scene.sources`:

| Operacion | Descripcion |
|-----------|-------------|
| Agregar fuente | Crea SceneSource con tipo seleccionado |
| Eliminar fuente | Filtra del array |
| Toggle visible | Cambia `source.visible` |
| Editar contenido | Se refleja via el panel de edicion (BanderaPanel, PDFPanel, etc.) |
| Reordenar | Cambia `zIndex` o posicion en array |

---

## Transmision desde escena activa

Al presionar "Transmitir" en `TransmitCenter`:

```typescript
// Si hay una sola fuente visible:
socket.emit('transmit-content', {
  type: source.type,
  bandera: source.bandera,  // o pdf, video, camera, etc.
})

// Si hay multiples fuentes visibles:
socket.emit('transmit-layers', {
  layers: sources
    .filter(s => s.visible)
    .map(s => ({
      sourceId: s.id,
      type: s.type,
      zIndex: s.zIndex ?? 0,
      bandera: s.bandera,
      pdf: s.pdf,
      video: s.video,
      camera: s.camera,
      text: s.text,
      transform: s.transform,
    }))
})
```

---

## CanvasLayoutEditor

Cuando se activa el modo multi-layer, `CanvasLayoutEditor` muestra
una representacion visual del canvas 1920x1080 con cada fuente como
un rectangulo arrastrable y redimensionable.

Cada fuente tiene:
- Handle de arrastre (posicion x, y)
- Handle de resize (dimensiones w, h)
- Input de zIndex (numero entero)

Los cambios en el editor se reflejan en `SceneSource.transform` y se persisten en localStorage.

---

## Ejemplo de escena completa en localStorage

```json
{
  "id": "scene-predicacion-001",
  "name": "Predicacion",
  "sources": [
    {
      "id": "src-pdf-001",
      "type": "pdf",
      "name": "Diapositivas Mensaje",
      "visible": true,
      "pdf": {
        "data": "JVBERi0xLjQK...",
        "currentPage": 1,
        "totalPages": 24,
        "fileName": "Mensaje-Feb-2026.pdf"
      },
      "transform": { "x": 0, "y": 0, "w": 1920, "h": 1080 },
      "zIndex": 0
    },
    {
      "id": "src-bandera-001",
      "type": "lower-third",
      "name": "Bandera Predicador",
      "visible": true,
      "bandera": {
        "title": "Juan Garcia",
        "subtitle": "Pastor Principal",
        "style": "church",
        "primaryColor": "#6366f1",
        "accentColor": "#a855f7",
        "badge": "VIVO"
      },
      "transform": { "x": 0, "y": 940, "w": 1920, "h": 140 },
      "zIndex": 10
    }
  ]
}
```

---

## Ver tambien

- [05-componentes-control.md](05-componentes-control.md) — ScenesPanel y SourcesPanel en detalle
- [07-tipos-typescript.md](07-tipos-typescript.md) — BanderaContent, PDFContent, VideoContent, etc.
- [10-tipos-personalizados.md](10-tipos-personalizados.md) — CustomSourceType para fuentes custom
