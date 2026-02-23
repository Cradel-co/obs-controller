/**
 * sourceTypesDB.ts
 * Capa de persistencia para tipos de fuente personalizados.
 * Usa la API REST del servidor (data/source-types.json).
 */

import type { CustomFieldDef } from '@/types'

// ── Modelo ────────────────────────────────────────────────────────────────────

export interface CustomSourceType {
  id: string
  name: string
  icon: string
  fields: CustomFieldDef[]
  htmlTemplate: string
  createdAt: number
  updatedAt: number
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

export async function getAllSourceTypes(): Promise<CustomSourceType[]> {
  const res = await fetch('/api/source-types')
  if (!res.ok) return []
  const data = await res.json()
  return (data as CustomSourceType[]).sort((a, b) => a.createdAt - b.createdAt)
}

export async function getSourceType(id: string): Promise<CustomSourceType | undefined> {
  return (await getAllSourceTypes()).find(t => t.id === id)
}

export async function saveSourceType(type: CustomSourceType): Promise<void> {
  await fetch('/api/source-types', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(type),
  })
}

export async function deleteSourceType(id: string): Promise<void> {
  await fetch(`/api/source-types/${id}`, { method: 'DELETE' })
}
