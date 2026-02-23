# 11 — Certificados SSL (certManager.ts)

## Proposito

El servidor necesita HTTPS en el puerto 3443 para que los navegadores moviles
permitan el acceso a camara y microfono (`getUserMedia` requiere HTTPS o localhost).

Como el sistema es de uso local (LAN), se generan certificados auto-firmados
usando una CA propia. El operador instala el CA cert en los dispositivos moviles
para que confien en el servidor.

---

## Archivo

**Ubicacion:** `src/lib/certManager.ts`

---

## Funcion principal: ensureCerts(dataDir)

```typescript
async function ensureCerts(dataDir: string): Promise<{
  key: Buffer
  cert: Buffer
  caCertPath: string
}>
```

**Parametro:** `dataDir` — Directorio donde se almacenan los certificados.
- En modo CLI/dev: `process.cwd()`
- En Electron: `app.getPath('userData')`

**Retorna:** Buffers del certificado de servidor y ruta al CA cert.

---

## Flujo de generacion

```
ensureCerts(dataDir)
  │
  ├── ¿Existen .cert/ca.crt y .cert/server.key y .cert/server.crt?
  │     NO → Generar (ver paso 2)
  │     SI → Leer SANs del cert existente
  │            ¿Cambiaron las IPs locales?
  │              SI → Regenerar
  │              NO → Retornar certs existentes
  │
  └── Generar:
        1. Obtener IPs locales del sistema (interfaces de red IPv4 no-loopback)
        2. Generar CA: clave RSA 2048 + cert auto-firmado (3650 dias)
        3. Generar server cert: firmado por CA, SANs = localhost + IPs locales
        4. Guardar en {dataDir}/.cert/:
             ca.key, ca.crt
             server.key, server.crt
        5. Retornar buffers
```

---

## Directorio de certificados

```
{dataDir}/
└── .cert/
    ├── ca.key          # Clave privada del CA (no distribuir)
    ├── ca.crt          # Certificado del CA (instalar en moviles)
    ├── server.key      # Clave privada del servidor
    └── server.crt      # Certificado del servidor (firmado por CA)
```

---

## SANs (Subject Alternative Names)

El certificado del servidor incluye SANs para todas las IPs locales actuales:

```
DNS: localhost
IP: 127.0.0.1
IP: 192.168.1.100   (IP LAN wifi)
IP: 10.0.0.50       (IP LAN ethernet)
... (todas las interfaces activas)
```

La regeneracion automatica ocurre cuando las IPs cambian (ej: el servidor
se conecta a una nueva red).

---

## Dependencia: selfsigned

Se usa el paquete `selfsigned` para generar los certificados:

```typescript
import selfsigned from 'selfsigned'

const attrs = [{ name: 'commonName', value: 'Church OBS Controller CA' }]
const pems = selfsigned.generate(attrs, {
  days: 3650,
  keySize: 2048,
  extensions: [
    { name: 'subjectAltName', altNames: [...] }
  ]
})
```

---

## Instalacion del CA cert en dispositivos moviles

El CA cert se descarga desde `http://{IP}:3000/api/ca-cert`.
El codigo QR en `/settings` facilita el acceso.

### iOS / iPadOS

1. Descargar `church-obs-ca.crt` desde `/api/ca-cert`
2. Ir a **Ajustes → Perfil descargado** → Instalar
3. Ir a **Ajustes → General → Acerca de → Configuracion de confianza de certificado**
4. Activar el interruptor para "Church OBS Controller CA"

### Android (Chrome)

1. Descargar `church-obs-ca.crt`
2. Ir a **Ajustes → Seguridad → Cifrado y credenciales → Instalar un certificado**
3. Seleccionar "Certificado de CA"
4. Localizar y seleccionar el archivo descargado
5. Confirmar la instalacion

### Android (Samsung)

1. Ajustes → Biometria y seguridad → Otros ajustes de seguridad → Instalar desde almacenamiento del dispositivo

---

## Uso en server.ts

```typescript
const { key, cert, caCertPath } = await ensureCerts(dataDir)

// Exponer ruta del CA para la API
process.env.CA_CERT_PATH = caCertPath

// Crear servidor HTTPS
const httpsServer = https.createServer({ key, cert }, nextHandler)
httpsServer.listen(3443)
```

---

## Confianza en Electron

En el modo Electron, `electron/main.ts` configura el app para confiar
automaticamente en los certificados auto-firmados del propio servidor:

```typescript
app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  if (certificate.issuerName === 'Church OBS Controller CA') {
    event.preventDefault()
    callback(true)  // Confiar en el certificado
  } else {
    callback(false)
  }
})
```

Esto aplica solo para localhost y la IP local del servidor.

---

## Ver tambien

- [02-servidor.md](02-servidor.md) — Uso de ensureCerts en server.ts
- [03-paginas.md](03-paginas.md) — Pagina /settings con descarga de cert
- [08-api-routes.md](08-api-routes.md) — Endpoint /api/ca-cert
- [09-camaras-webrtc.md](09-camaras-webrtc.md) — Por que se necesita HTTPS para camaras
- [13-electron.md](13-electron.md) — Confianza automatica en Electron
