# 14 — Despliegue y troubleshooting

## Despliegue en produccion (sin Electron)

### 1. Instalar dependencias

```bash
pnpm install
```

### 2. Copiar worker de pdfjs

Si no se configuro el script `postinstall`:

```bash
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/
```

### 3. Build

```bash
pnpm build
```

Genera:
- `.next/standalone/` — Servidor Next.js autocontenido
- `.next/static/` — Assets estaticos
- `server.js` — Servidor compilado (segun `tsconfig.server.json`)

### 4. Iniciar servidor

```bash
pnpm start
# equivalente a: NODE_ENV=production node .next/standalone/server.js
```

El servidor inicia en:
- HTTP: `http://localhost:3000`
- HTTPS: `https://localhost:3443`

---

## Configuracion de OBS Studio

Para capturar la salida del sistema en OBS:

### Agregar Browser Source

1. En OBS: **Fuentes → + → Fuente de navegador**
2. Configurar:

| Campo | Valor |
|-------|-------|
| URL | `http://localhost:3000/display` |
| Ancho | `1920` |
| Alto | `1080` |
| FPS personalizado | (dejar en default o 60) |
| CSS personalizado | (dejar vacio) |
| Actualizar cuando la escena se active | Activado |

### Chroma Key

Agregar filtro "Chroma Key" al Browser Source:
- **Color clave:** Verde (`#00FF00`)
- **Similitud:** 400
- **Suavidad:** 80

El fondo verde de `/display` desaparecera, dejando solo los overlays visibles.

### Configuracion alternativa (sin chroma)

Si no se usa chroma key, `/display` puede usarse como fuente completa
(con fondo negro configurando `--display-bg: #000000` en CSS).

---

## Problemas conocidos

### Problema 1: SWC corrupto (SIGBUS, exit code 135)

**Sintoma:**
```
pnpm dev  →  proceso muere silenciosamente con exit code 135
```

O bien:
```
SIGBUS (Bus error) al cargar el modulo SWC
```

**Causa:**
El binario nativo de SWC (compilador de Next.js) quedo truncado durante la descarga.
Ocurre con conexiones lentas o inestables.

**Archivo afectado:**
```
node_modules/@next/swc-linux-x64-gnu/next-swc.linux-x64-gnu.node
```

**Solucion inmediata (sin internet):**
```bash
rm node_modules/@next/swc-linux-x64-gnu/next-swc.linux-x64-gnu.node
pnpm dev
# Next.js detecta que SWC no esta disponible y usa Babel como fallback
# El build es mas lento pero funcional
```

**Solucion definitiva (con buena conexion):**
```bash
pnpm add @next/swc-linux-x64-gnu@15.5.12 --force
# Reemplaza el binario con una descarga fresca
```

**Verificar version correcta:**
```bash
node -e "console.log(require('./node_modules/next/package.json').version)"
# Asegurarse de que la version de @next/swc coincida
```

---

### Problema 2: PDF no renderiza (worker no encontrado)

**Sintoma:**
- Al subir un PDF, `/display` muestra pantalla verde
- Console error: `Cannot find worker at /pdf.worker.min.mjs`
- O: `Setting up fake worker failed`

**Causa:**
El archivo `public/pdf.worker.min.mjs` no existe.

**Solucion:**
```bash
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/
```

Para que esto no falle tras cada reinstalacion, agregar a `package.json`:
```json
{
  "scripts": {
    "postinstall": "cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/ || true"
  }
}
```

---

### Problema 3: Error de webpack con pdfjs-dist

**Sintoma:**
```
TypeError: Cannot read properties of undefined (reading 'call')
  at pdfjs-dist/build/pdf.min.mjs
```

**Causa:**
Conflicto entre el sistema de modulos de pdfjs y webpack 5.

**Solucion:**
Verificar que `next.config.ts` tiene la configuracion de webpack para pdfjs.
Ver [12-configuracion.md](12-configuracion.md) seccion "Configuracion webpack para pdfjs-dist".

---

### Problema 4: Camara movil no puede conectar (HTTPS)

**Sintoma:**
- El movil abre `https://{IP}:3443/cam` y muestra error de certificado
- No se puede pasar la advertencia del navegador
- `getUserMedia` falla con error de permisos

**Causa:**
El CA cert no esta instalado en el dispositivo movil.

**Solucion:**
1. En `/settings`, descargar el CA cert o escanear el QR
2. Instalar el `.crt` en el dispositivo (ver instrucciones en [11-certificados-ssl.md](11-certificados-ssl.md))
3. Reabrir la URL HTTPS

---

### Problema 5: Socket.IO no conecta desde la LAN

**Sintoma:**
- `/display` en otro dispositivo muestra "Desconectado" permanentemente
- No recibe actualizaciones del operador

**Causa posible A:** El firewall bloquea el puerto 3000.

**Solucion A:**
```bash
# Linux (ufw)
sudo ufw allow 3000/tcp
sudo ufw allow 3443/tcp

# Windows: Agregar regla entrante en Windows Defender Firewall
```

**Causa posible B:** El operador accede por `localhost` y el display por IP, pero el
iframe en LivePreview apunta a `localhost` (que el display no puede resolver).

**Solucion B:**
Acceder a `/control` usando la IP de la maquina, no `localhost`:
```
http://192.168.1.100:3000/control
```

---

### Problema 6: Escenas perdidas tras recargar

**Sintoma:**
Las escenas creadas en `/control` desaparecen al recargar la pagina.

**Causa:**
El navegador tiene `localStorage` deshabilitado o fue limpiado.

**Solucion:**
Verificar en DevTools → Application → Local Storage que `viwerDnp_scenes` existe.
En modo privado/incognito, localStorage no persiste entre sesiones.

---

### Problema 7: PDF grande no carga en localStorage

**Sintoma:**
Al subir un PDF, aparece error `QuotaExceededError` o la pagina se congela.

**Causa:**
El PDF codificado en base64 supera el limite de ~5-10 MB de localStorage.

**Solucion actual:**
No hay solucion implementada. Usar PDFs comprimidos o con pocas paginas.

**Solucion futura:**
Implementar almacenamiento de PDFs en el servidor (upload via API) y
referenciar por URL en lugar de base64.

---

## Puertos y red

| Puerto | Uso | Requerido para |
|--------|-----|----------------|
| 3000 | HTTP (Next.js + Socket.IO) | Operador, display, settings |
| 3443 | HTTPS | Camaras moviles (getUserMedia) |

Para que `/display` funcione en una pantalla diferente a la del servidor,
ambas maquinas deben estar en la misma red LAN.

---

## Inicio automatico del servidor

### Linux (systemd)

```ini
# /etc/systemd/system/viwerdnp.service
[Unit]
Description=Church OBS Controller
After=network.target

[Service]
Type=simple
User=kheiron
WorkingDirectory=/home/kheiron/viwerDnp
ExecStart=/usr/bin/node .next/standalone/server.js
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=HTTPS_PORT=3443
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable viwerdnp
sudo systemctl start viwerdnp
```

---

## Ver tambien

- [01-arquitectura.md](01-arquitectura.md) — Puertos y arquitectura general
- [11-certificados-ssl.md](11-certificados-ssl.md) — Instalacion de CA cert en moviles
- [12-configuracion.md](12-configuracion.md) — next.config.ts y configuracion webpack
- [13-electron.md](13-electron.md) — Despliegue como app de escritorio
