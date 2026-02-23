# 12 — Configuracion del proyecto

## next.config.ts

**Archivo:** `next.config.ts`

### output: standalone

```typescript
output: 'standalone'
```

Genera un build autocontenido en `.next/standalone/` con todas las dependencias
necesarias para ejecutar el servidor. Requerido para Electron.

### Ignorar errores ESLint en build

```typescript
eslint: { ignoreDuringBuilds: true }
```

Permite hacer build sin que los warnings de ESLint lo interrumpan.

### Configuracion webpack para pdfjs-dist

`pdfjs-dist` v5 es un paquete pre-compilado (ESM bundle) que causa conflictos
con el proceso de empaquetado de webpack 5. La configuracion resuelve esto:

```typescript
webpack: (config) => {
  // Excluir pdfjs de las reglas ESM estandar
  config.module.rules = config.module.rules.map(rule => {
    if (rule.test?.toString().includes('mjs')) {
      return {
        ...rule,
        exclude: /pdfjs-dist/,
      }
    }
    return rule
  })

  // Agregar regla explicita para archivos pdfjs como javascript/auto
  config.module.rules.push({
    test: /pdfjs-dist.*\.mjs$/,
    type: 'javascript/auto',
  })

  // Alias de canvas (dependencia opcional de pdfjs, no disponible en browser)
  config.resolve.alias['canvas'] = false

  return config
}
```

**Por que es necesario:**
- pdfjs tiene su propio sistema de modulos
- webpack intenta re-procesarlo con `__webpack_require__`, causando errores en runtime
- La directiva `/* webpackIgnore: true */` en la importacion complementa esta config

---

## tailwind.config.ts

**Archivo:** `tailwind.config.ts`

### Paleta de colores OBS

```typescript
colors: {
  obs: {
    bg:        '#111118',   // Fondo principal de la app
    panel:     '#181825',   // Paneles laterales
    surface:   '#1e1e2e',   // Superficie de elementos
    'surface-2': '#242436', // Superficie elevada (inputs, cards)
    border:    '#2a2a3e',   // Bordes entre elementos
  },
  live: {
    DEFAULT: '#e94560',     // Rojo EN VIVO
    hover:   '#ff6b80',
    dim:     '#7a1f2e',
  },
  accent: {
    DEFAULT: '#6366f1',     // Indigo acento
    hover:   '#818cf8',
    dim:     '#312e81',
  },
}
```

### Fuentes

```typescript
fontFamily: {
  sans: ['Inter', 'sans-serif'],            // Interfaz principal
  mono: ['JetBrains Mono', 'monospace'],    // Timers, codigo, valores tecnicos
}
```

### Animaciones

Keyframes y animaciones definidas en `tailwind.config.ts`:

| Nombre | Duracion | Uso |
|--------|----------|-----|
| `slide-up` | 0.5s | Entrada desde abajo (paneles, toasts) |
| `slide-down` | 0.4s | Entrada desde arriba |
| `fade-in` | 0.4s | Fade de entrada general |
| `glow` | 2s infinite | Glow pulsante en elementos activos |
| `flag-slide` | 0.7s | Animacion de entrada de bandera TV |
| `live-pulse` | 1.5s infinite | Pulsacion del punto EN VIVO |
| `live-timer` | 1s | Flash del timer al iniciar |
| `dot-blink` | 1.2s infinite | Parpadeo del badge EN VIVO |

---

## src/app/globals.css

### Variables CSS --obs-*

```css
:root {
  --obs-bg:         #111118;
  --obs-panel:      #181825;
  --obs-surface:    #1e1e2e;
  --obs-surface-2:  #242436;
  --obs-border:     #2a2a3e;
  --color-live:     #e94560;
  --color-live-dim: #7a1f2e;
  --color-accent:   #6366f1;
  --color-accent-dim: #312e81;
  --text-primary:   #e4e4f0;
  --text-secondary: #64748b;
  --text-muted:     #3a3a5c;
}
```

### Clases utilitarias OBS

```css
/* Barra superior de cada panel dock */
.obs-dock-header {
  background: var(--obs-panel);
  border-bottom: 1px solid var(--obs-border);
  padding: 6px 12px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-secondary);
}

/* Etiqueta de seccion */
.obs-section-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
  font-weight: 600;
}

/* Separador con fade en extremos */
.obs-divider {
  height: 1px;
  background: linear-gradient(
    to right,
    transparent,
    var(--obs-border),
    transparent
  );
  margin: 8px 0;
}

/* Panel con sombra interna */
.obs-panel {
  background: var(--obs-surface);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.03);
}

/* Glow rojo EN VIVO */
.live-glow {
  box-shadow: 0 0 12px rgba(233, 69, 96, 0.4);
}

/* Glow indigo acento */
.accent-glow {
  box-shadow: 0 0 12px rgba(99, 102, 241, 0.4);
}

/* Glassmorphism */
.glass {
  backdrop-filter: blur(12px);
  background: rgba(24, 24, 37, 0.7);
  border: 1px solid rgba(255,255,255,0.06);
}
```

### Clases de botones

```css
.btn-primary { background: var(--color-accent); color: white; ... }
.btn-danger  { background: var(--color-live); color: white; ... }
.btn-live    { background: var(--color-live); ... } /* con glow animado */
.input-field { background: var(--obs-surface-2); border: 1px solid var(--obs-border); ... }
```

---

## package.json — Scripts

```json
{
  "scripts": {
    "dev":              "tsx server.ts",
    "build":            "next build && tsc -p tsconfig.server.json",
    "start":            "NODE_ENV=production node .next/standalone/server.js",
    "electron:dev":     "tsx electron/main.ts",
    "electron:build":   "electron-builder",
    "postinstall":      "cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/ || true"
  }
}
```

**Notas:**
- `dev`: Usa `tsx` para ejecutar `server.ts` con TypeScript directamente
- `build`: Compila Next.js + compila `server.ts` a `server.js` para produccion
- `start`: Ejecuta el servidor compilado en modo produccion
- `postinstall`: Copia el worker de pdfjs automaticamente tras `pnpm install`

---

## tsconfig.json / tsconfig.server.json

El proyecto usa dos configuraciones TypeScript:
- `tsconfig.json`: Para el codigo Next.js (frontend + API routes)
- `tsconfig.server.json`: Para compilar `server.ts` y `electron/main.ts` como CommonJS

---

## Ver tambien

- [14-despliegue-troubleshooting.md](14-despliegue-troubleshooting.md) — Problemas conocidos con pdfjs y SWC
- [13-electron.md](13-electron.md) — Build de Electron y uso de standalone
