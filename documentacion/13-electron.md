# 13 — Electron (empaquetado desktop)

## Proposito

Electron permite distribuir viwerDnp como una aplicacion de escritorio instalable,
sin que el usuario tenga que instalar Node.js, pnpm ni abrir terminales.
La app incluye un servidor web embebido que se inicia automaticamente.

---

## Archivo principal

**Ubicacion:** `electron/main.ts`

---

## Flujo de inicio

```
Usuario abre la app
  │
  ├── app.ready
  │     │
  │     ├── Determinar APP_DATA_PATH = app.getPath('userData')
  │     │     (ej: /home/user/.config/viwerDnp)
  │     │
  │     ├── Crear BrowserWindow (800x600, invisible inicialmente)
  │     │
  │     └── Spawnear proceso hijo: node server.js
  │           con env: { APP_DATA_PATH, NODE_ENV: 'production', PORT: '3000', HTTPS_PORT: '3443' }
  │
  ├── Esperar servidor disponible
  │     │
  │     └── Reintentos: GET http://localhost:3000/api/local-ip
  │           Max 40 intentos × 500ms = 20 segundos
  │           Si falla: mostrar dialog de error
  │
  └── Servidor listo
        │
        ├── BrowserWindow carga http://localhost:3000/control
        └── Ventana se hace visible
```

---

## BrowserWindow

```typescript
const win = new BrowserWindow({
  width: 1400,
  height: 900,
  minWidth: 1024,
  minHeight: 600,
  show: false,                  // Oculta hasta que servidor este listo
  webPreferences: {
    nodeIntegration: false,
    contextIsolation: true,
  },
  backgroundColor: '#111118',   // Color OBS mientras carga
  titleBarStyle: 'default',
})

win.once('ready-to-show', () => win.show())
```

---

## Proceso hijo del servidor

```typescript
import { spawn } from 'child_process'
import path from 'path'

const serverPath = path.join(__dirname, '../.next/standalone/server.js')

const serverProcess = spawn('node', [serverPath], {
  env: {
    ...process.env,
    PORT: '3000',
    HTTPS_PORT: '3443',
    APP_DATA_PATH: app.getPath('userData'),
    NODE_ENV: 'production',
  },
  stdio: 'pipe',
})
```

**Manejo de salida del proceso:**
- Los logs del servidor se redirigen a la consola de Electron Developer Tools
- Si el servidor muere inesperadamente, se muestra un dialog de error

**Al cerrar la ventana principal:**
```typescript
app.on('before-quit', () => {
  serverProcess.kill('SIGTERM')
})
```

---

## Certificados TLS en Electron

El servidor genera certificados auto-firmados al iniciar.
Electron necesita confiar en ellos para cargar URLs HTTPS del propio servidor:

```typescript
app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  const trustedIssuer = 'Church OBS Controller CA'
  const isLocalUrl = url.startsWith('http://localhost') ||
                     url.startsWith('https://localhost') ||
                     url.includes(':3443')

  if (certificate.issuerName === trustedIssuer && isLocalUrl) {
    event.preventDefault()
    callback(true)   // Confiar en el cert
  } else {
    callback(false)  // Rechazar otros certs desconocidos
  }
})
```

---

## Build y distribucion

### Comandos

```bash
# Desarrollo con ventana Electron
pnpm electron:dev

# Build del instalador
pnpm electron:build
```

### Proceso de build

1. `pnpm build` — Compila Next.js a `.next/standalone/` y compila `server.ts`
2. `electron-builder` — Empaqueta todo usando la config en `package.json` o `electron-builder.yml`

### Plataformas soportadas

`electron-builder` genera instaladores para:
- **Windows:** `.exe` (NSIS installer) o `.msi`
- **macOS:** `.dmg`
- **Linux:** `.AppImage` o `.deb`

### Configuracion electron-builder (package.json)

```json
{
  "build": {
    "appId": "com.church.viwerDnp",
    "productName": "Church OBS Controller",
    "files": [
      ".next/standalone/**",
      ".next/static/**",
      "electron/**",
      "public/**",
      "data/**"
    ],
    "extraResources": [
      { "from": "public/", "to": "public/" },
      { "from": "data/", "to": "data/" }
    ],
    "win": { "target": "nsis" },
    "mac": { "target": "dmg" },
    "linux": { "target": "AppImage" }
  }
}
```

---

## Acceso a camara desde Electron

La BrowserWindow de Electron puede solicitar acceso a camara y microfono.
Sin configuracion adicional, el sistema operativo puede bloquear esto.

Si se necesita captura desde el propio escritorio (no desde movil),
puede configurarse `webPreferences.session` para permisos de media.

En la arquitectura actual, la captura de video se hace desde dispositivos moviles
via WebRTC, no desde la ventana Electron.

---

## Notas de desarrollo

- En `electron:dev`, `electron/main.ts` se ejecuta con `tsx` directamente
- El servidor se inicia como proceso `tsx server.ts` en modo dev (no `server.js` compilado)
- Las rutas de archivos deben usar `path.join` para compatibilidad entre OS

---

## Ver tambien

- [12-configuracion.md](12-configuracion.md) — next.config.ts con output standalone
- [11-certificados-ssl.md](11-certificados-ssl.md) — Certificados TLS y confianza
- [14-despliegue-troubleshooting.md](14-despliegue-troubleshooting.md) — Troubleshooting de produccion
