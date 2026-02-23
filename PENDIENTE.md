# viwerDnp — Estado y Pendientes

## Problema actual: SWC corrupto

El binario nativo de Next.js se descargó incompleto durante la instalación con WiFi lento.

**Archivo corrupto:**
```
node_modules/@next/swc-linux-x64-gnu/next-swc.linux-x64-gnu.node
Tamaño en disco: 119 MB
Tamaño esperado: ~140 MB (headers ELF apuntan a offset 143144840)
```

**Síntoma:** `pnpm dev` crashea con exit code 135 (SIGBUS) sin ningún mensaje de error.

---

## Solución inmediata (sin internet)

Borrar el binario corrupto. Next.js cae back a Babel automáticamente.

```bash
rm ~/viwerDnp/node_modules/@next/swc-linux-x64-gnu/next-swc.linux-x64-gnu.node
pnpm dev
```

Abrír en el browser: `http://localhost:3000/control`

> Next.js mostrará un warning sobre SWC deshabilitado — es normal, no afecta funcionalidad.

---

## Solución definitiva (con buena conexión)

```bash
pnpm add @next/swc-linux-x64-gnu@15.5.12 --force
```

---

## Estado del rediseño visual OBS

Todos los archivos visuales están implementados y listos para probar.

| Archivo | Estado | Cambios |
|---------|--------|---------|
| `src/app/globals.css` | ✅ Completo | Paleta OBS, clases `obs-dock-header`, `obs-divider`, `live-glow`, scrollbar oscura, font JetBrains Mono |
| `tailwind.config.ts` | ✅ Completo | Colores `obs.*`, animaciones `live-timer` y `dot-blink` |
| `src/app/control/page.tsx` | ✅ Completo | Header 52px glass, 3 paneles dock, status bar inferior 36px |
| `src/components/control/TransmitCenter.tsx` | ✅ Completo | Indicador rectangular, timer `00:00:00` mono, botón CORTAR full-width dramático |
| `src/components/control/LivePreview.tsx` | ✅ Completo | Badge EN VIVO sobre iframe, rows de estado, terminal OBS |
| `src/components/control/BanderaPanel.tsx` | ✅ Completo | Header de sección sutil |
| `src/components/control/PDFPanel.tsx` | ✅ Completo | Header de sección sutil |
| `src/components/control/VideoPanel.tsx` | ✅ Completo | Header de sección sutil |

**Archivos NO tocados (según plan):**
- `server.ts`
- `types/index.ts`
- `display/page.tsx`
- `LowerThirdPanel.tsx`
- `SlidePanel.tsx`
- Todos los componentes Konva

---

## Worker de PDF

Ya copiado a `public/`:
```bash
# Ya ejecutado:
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/
```

---

## Verificación cuando levante el servidor

```
http://localhost:3000/control   ← interfaz de control OBS
http://localhost:3000/display   ← salida para OBS Browser Source (1920×1080, chroma #00FF00)
```

**Qué debería verse:**
- Fondo `#111118` con glows indigo (esquina superior izquierda) y rojo (esquina inferior derecha)
- Header 52px con logo OBS, badge EN VIVO pulsante, indicador de socket
- Panel izquierdo `#181825` con dock header "▣ Editor de Contenido" + tabs
- Panel central `#111118` con dock header "⏺ Centro de Transmisión" + indicador rectangular
- Panel derecho `#181825` con dock header "👁 Preview en Vivo" + iframe
- Barra inferior 36px monoespacio con estado de señal, socket y resolución
- Al transmitir: timer `00:00:00` en JetBrains Mono que incrementa cada segundo
- Botón "● CORTAR SEÑAL" full-width con glow rojo cuando hay señal activa
