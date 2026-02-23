# 08 — API Routes

Las rutas API se implementan con Next.js App Router en `src/app/api/`.
Todas las rutas son solo para uso interno del servidor (no requieren autenticacion).

---

## GET /api/local-ip

**Archivo:** `src/app/api/local-ip/route.ts`

Retorna las IPs locales del servidor y el puerto HTTPS.
Usado por `CameraPanel` y `/settings` para generar URLs y QR codes.

**Metodo:** `GET`

**Response exitosa (200):**
```json
{
  "ips": ["192.168.1.100", "10.0.0.50"],
  "httpsPort": "3443",
  "caCertUrl": "http://192.168.1.100:3000/api/ca-cert"
}
```

**Campos:**
- `ips`: Array de IPs IPv4 del servidor (excluye loopback y IPs de virtual interfaces)
- `httpsPort`: Puerto HTTPS donde se aceptan conexiones de camaras moviles
- `caCertUrl`: URL completa para descargar el certificado CA

---

## GET /api/ca-cert

**Archivo:** `src/app/api/ca-cert/route.ts`

Descarga el certificado CA auto-firmado como archivo `.crt`.
El usuario lo instala en su dispositivo movil para confiar en el servidor HTTPS.

**Metodo:** `GET`

**Headers de respuesta:**
```
Content-Type: application/x-x509-ca-cert
Content-Disposition: attachment; filename="church-obs-ca.crt"
```

**Body:** Contenido del archivo `ca.crt` en formato PEM.

**Codigo de error:**
- `404`: Si el certificado CA no existe (servidor aun no inicializado)

**Dependencia:**
Lee el archivo desde la ruta indicada en la variable de proceso `CA_CERT_PATH`,
que es seteada por `server.ts` al iniciar.

---

## GET /api/source-types

**Archivo:** `src/app/api/source-types/route.ts`

Retorna todos los tipos de overlay personalizados.

**Metodo:** `GET`

**Response exitosa (200):**
```json
[
  {
    "id": "abc123def456",
    "name": "Titulo Overlay",
    "icon": "T",
    "fields": [
      { "key": "titulo", "label": "Titulo", "type": "text" },
      { "key": "color_fondo", "label": "Color de fondo", "type": "color" },
      { "key": "tamano", "label": "Tamano fuente", "type": "number" }
    ],
    "htmlTemplate": "<div style='background:{{$json.color_fondo}};font-size:{{$json.tamano}}px'>{{$json.titulo}}</div>",
    "createdAt": 1708500000000,
    "updatedAt": 1708500000000
  }
]
```

---

## POST /api/source-types

**Archivo:** `src/app/api/source-types/route.ts`

Crea o actualiza un tipo personalizado.

**Metodo:** `POST`

**Request body:**
```json
{
  "id": "abc123def456",
  "name": "Titulo Overlay",
  "icon": "T",
  "fields": [
    { "key": "titulo", "label": "Titulo", "type": "text" }
  ],
  "htmlTemplate": "<div>{{$json.titulo}}</div>"
}
```

Si `id` ya existe en la BD, se actualiza. Si es nuevo, se crea.
`createdAt` se establece al crear; `updatedAt` se actualiza siempre.

**Response exitosa (200):**
```json
{ "ok": true, "type": { ...tipo creado/actualizado... } }
```

---

## DELETE /api/source-types/[id]

**Archivo:** `src/app/api/source-types/[id]/route.ts`

Elimina un tipo personalizado por su ID.

**Metodo:** `DELETE`
**Parametro de ruta:** `id` — ID del tipo a eliminar

**Response exitosa (200):**
```json
{ "ok": true }
```

**Codigo de error:**
- `404`: Si el tipo no existe

---

## Persistencia de tipos personalizados

Los tipos personalizados se almacenan en `data/source-types.json` en el
directorio del proyecto. Este archivo es:
- Creado automaticamente si no existe
- Leido y escrito por `src/lib/sourceTypesDB.ts` y `src/lib/fsTypes.ts`
- No sincronizado via Socket.IO (solo via REST)

Ver [10-tipos-personalizados.md](10-tipos-personalizados.md) para detalles del sistema.

---

## Ver tambien

- [10-tipos-personalizados.md](10-tipos-personalizados.md) — Sistema completo de tipos custom
- [11-certificados-ssl.md](11-certificados-ssl.md) — Certificado CA y descarga
- [03-paginas.md](03-paginas.md) — Pagina /settings que usa /api/local-ip
