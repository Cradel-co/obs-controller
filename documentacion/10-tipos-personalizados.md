# 10 — Tipos de overlay personalizados (CustomSourceType)

## Concepto

El sistema de tipos personalizados permite al operador crear overlays HTML
completamente a medida, sin tocar codigo. Un "tipo" define:

1. Una plantilla HTML con variables (`{{$json.campo}}`)
2. Los campos que el operador llenara en la UI (`fields`)
3. Un nombre e icono para identificarlo en la lista de fuentes

---

## Tipo de datos

### CustomFieldDefinition

Define un campo del formulario dinamico del tipo.

```typescript
interface CustomFieldDefinition {
  key: string           // Identificador del campo (ej: 'titulo')
  label: string         // Texto visible en la UI (ej: 'Titulo del overlay')
  type: 'text' | 'color' | 'number' | 'select'
  options?: string[]    // Solo para type='select': lista de opciones
  defaultValue?: string // Valor inicial
}
```

### CustomSourceType

```typescript
interface CustomSourceType {
  id: string                        // UUID generado al crear
  name: string                      // Nombre visible (ej: 'Cuenta regresiva')
  icon: string                      // Caracter o emoji para icono
  fields: CustomFieldDefinition[]   // Campos del formulario
  htmlTemplate: string              // Plantilla HTML con {{$json.key}}
  createdAt: number                 // Timestamp de creacion (ms)
  updatedAt: number                 // Timestamp de ultima edicion (ms)
}
```

---

## Plantillas HTML

### Sintaxis de variables

Las variables en la plantilla se definen con la sintaxis: `{{$json.nombreCampo}}`

```html
<!-- Ejemplo de plantilla -->
<div style="
  position: absolute;
  bottom: 80px;
  left: 60px;
  background: {{$json.color_fondo}};
  color: {{$json.color_texto}};
  font-size: {{$json.tamano}}px;
  padding: 20px 40px;
  border-radius: 8px;
">
  {{$json.titulo}}
</div>
```

### Interpolacion de variables

La funcion `renderHtmlTemplate` en `CustomPanel.tsx` sustituye las variables:

```typescript
function renderHtmlTemplate(
  template: string,
  fields: Record<string, string>
): string {
  return template.replace(/\{\{\$json\.(\w+)\}\}/g, (_, key) => {
    return fields[key] ?? ''
  })
}
```

### Extraccion de CSS inline

La funcion `hoistCSSRulesFromStyleAttr` convierte atributos `style=""` complejos
a bloques `<style>` en el head, para evitar problemas de CSS injection:

```typescript
function hoistCSSRulesFromStyleAttr(html: string): string {
  // Extrae reglas CSS de style="" y las convierte a clases en <style>
  // Util para plantillas que usan @keyframes u otras reglas no inline
}
```

---

## Persistencia

Los tipos personalizados se persisten en el servidor como JSON:

**Archivo:** `data/source-types.json`

```json
[
  {
    "id": "type-001",
    "name": "Titulo Superior",
    "icon": "T",
    "fields": [
      { "key": "texto", "label": "Texto", "type": "text" },
      { "key": "color", "label": "Color", "type": "color", "defaultValue": "#ffffff" }
    ],
    "htmlTemplate": "<div class='titulo-top'>{{$json.texto}}</div>",
    "createdAt": 1708500000000,
    "updatedAt": 1708500000000
  }
]
```

**Modulos de acceso:**
- `src/lib/fsTypes.ts`: Lectura y escritura del archivo JSON
- `src/lib/sourceTypesDB.ts`: Logica de negocio (CRUD con validacion)

---

## API REST

| Metodo | Endpoint | Descripcion |
|--------|----------|-------------|
| `GET` | `/api/source-types` | Listar todos los tipos |
| `POST` | `/api/source-types` | Crear o actualizar tipo |
| `DELETE` | `/api/source-types/[id]` | Eliminar tipo |

Ver [08-api-routes.md](08-api-routes.md) para detalles de request/response.

---

## Interfaz de gestion: /control/types

**Archivo:** `src/app/control/types/page.tsx`
**Componente:** `CustomTypeManager.tsx`

**Funcionalidades:**
1. Listar tipos existentes con nombre, icono y cantidad de campos
2. Crear nuevo tipo:
   - Ingresar nombre e icono
   - Agregar campos dinamicamente (tipo text/color/number/select)
   - Escribir plantilla HTML en editor de texto
   - Preview en tiempo real del HTML renderizado
3. Editar tipo existente
4. Eliminar tipo

---

## Uso en el flujo de transmision

1. Operador crea tipo en `/control/types`
2. En una escena, agrega fuente de tipo "custom"
3. Selecciona el CustomSourceType de la lista
4. Llena los campos en `CustomPanel`
5. Presiona "Transmitir"

El servidor recibe:
```typescript
socket.emit('transmit-content', {
  type: 'custom',
  custom: {
    typeId: 'type-001',
    html: renderHtmlTemplate(type.htmlTemplate, fieldValues),
    // El HTML ya interpolado se envia para que /display lo muestre
  }
})
```

En `/display`, el HTML interpolado se renderiza con `dangerouslySetInnerHTML`
en un `<div>` superpuesto sobre el fondo del canvas.

---

## Seguridad

El HTML personalizado se renderiza con `dangerouslySetInnerHTML` en `/display`.

- Riesgo: XSS si alguien con acceso al sistema inserta scripts maliciosos
- Contexto: Sistema interno de iglesia, red cerrada, usuarios de confianza
- Recomendacion: No conectar el sistema a internet publica sin sanitizacion del HTML

---

## Ver tambien

- [05-componentes-control.md](05-componentes-control.md) — CustomPanel y CustomTypeManager
- [07-tipos-typescript.md](07-tipos-typescript.md) — CustomSourceType y CustomFieldDefinition
- [08-api-routes.md](08-api-routes.md) — Endpoints de la API de tipos
