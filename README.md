# viwerDnp — Church OBS Controller

Sistema de control de transmision en vivo para iglesias, con interfaz estilo OBS Studio.
Permite enviar senales visuales (bandera TV, PDF, video, camara WebRTC, overlays personalizados)
a una pantalla de proyeccion mediante una interfaz web oscura tipo broadcast.

El operador configura el contenido en `/control`, lo transmite con un clic, y la pagina `/display`
renderiza en canvas 1920x1080 listo para ser capturado por OBS Studio como Browser Source.

---

## Stack tecnologico

| Tecnologia | Version | Rol |
|------------|---------|-----|
| Next.js | 15.x | Framework fullstack (App Router) |
| React | 19.x | UI |
| TypeScript | 5.x | Tipado estatico |
| Socket.IO | 4.x | Comunicacion tiempo real bidireccional |
| Konva / react-konva | 10.x | Renderizado canvas en /display |
| pdfjs-dist | 5.x | Lectura y renderizado de PDFs |
| selfsigned | 5.x | Certificados TLS auto-firmados para camaras moviles |
| Tailwind CSS | 3.x | Estilos utility-first |
| tsx | 4.x | Ejecutor TypeScript para server.ts |
| Electron | 34.x | Empaquetado como app de escritorio (opcional) |

---

## Inicio rapido

```bash
# Instalar dependencias
pnpm install

# Copiar worker de pdfjs (requerido una vez)
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/

# Servidor de desarrollo (Next.js + Socket.IO en puerto 3000)
pnpm dev

# Build produccion
pnpm build

# Servidor produccion
pnpm start

# Modo Electron (desarrollo)
pnpm electron:dev

# Build instalador Electron
pnpm electron:build
```

---

## URLs de acceso

| URL | Descripcion |
|-----|-------------|
| `http://localhost:3000/control` | Interfaz del operador |
| `http://localhost:3000/display` | Salida 1920x1080 para OBS Browser Source |
| `http://localhost:3000/settings` | Configuracion, QR y estado de camaras |
| `http://localhost:3000/cam` | Conexion de camara movil (HTTP local) |
| `https://{IP_LOCAL}:3443/cam` | Conexion de camara movil (HTTPS para permisos de camara en movil) |

**Configuracion OBS Browser Source:**
- URL: `http://localhost:3000/display`
- Width: `1920` / Height: `1080`
- Chroma key: `#00FF00`

---

## Indice de documentacion

| Archivo | Contenido |
|---------|-----------|
| [01-arquitectura.md](documentacion/01-arquitectura.md) | Diagrama del sistema, flujo de datos, modos de contenido |
| [02-servidor.md](documentacion/02-servidor.md) | server.ts: HTTP/HTTPS, Socket.IO, estado global, tabla de eventos |
| [03-paginas.md](documentacion/03-paginas.md) | Todas las paginas Next.js: proposito, audiencia, URL, notas |
| [04-escenas-fuentes.md](documentacion/04-escenas-fuentes.md) | Sistema de escenas y fuentes, localStorage, tipos, CRUD |
| [05-componentes-control.md](documentacion/05-componentes-control.md) | Componentes de src/components/control/ con props y restricciones |
| [06-componentes-display.md](documentacion/06-componentes-display.md) | Capas Konva en src/components/display/ (NO TOCAR) |
| [07-tipos-typescript.md](documentacion/07-tipos-typescript.md) | Todos los tipos en src/types/index.ts y sceneTypes.ts |
| [08-api-routes.md](documentacion/08-api-routes.md) | Rutas API REST: endpoints, metodos, request/response |
| [09-camaras-webrtc.md](documentacion/09-camaras-webrtc.md) | Flujo WebRTC completo, eventos Socket.IO de camaras |
| [10-tipos-personalizados.md](documentacion/10-tipos-personalizados.md) | CustomSourceType: template HTML, campos dinamicos, persistencia |
| [11-certificados-ssl.md](documentacion/11-certificados-ssl.md) | certManager.ts: CA auto-firmada, SANs dinamicos, instalacion movil |
| [12-configuracion.md](documentacion/12-configuracion.md) | next.config.ts, tailwind.config.ts, variables CSS --obs-* |
| [13-electron.md](documentacion/13-electron.md) | electron/main.ts: empaquetado desktop, spawn servidor, confianza CA |
| [14-despliegue-troubleshooting.md](documentacion/14-despliegue-troubleshooting.md) | Produccion, OBS config, problemas conocidos y soluciones |
