'use client'
import { useEffect, useState, useCallback } from 'react'
import { getAllSourceTypes, saveSourceType, deleteSourceType } from '@/lib/sourceTypesDB'
import type { CustomSourceType } from '@/lib/sourceTypesDB'
import CustomTypeManager from '@/components/control/CustomTypeManager'

export default function TypesPage() {
  const [types, setTypes] = useState<CustomSourceType[]>([])

  const reload = useCallback(() => {
    getAllSourceTypes().then(setTypes)
  }, [])

  useEffect(() => { reload() }, [reload])

  async function handleSave(type: CustomSourceType) {
    await saveSourceType(type)
    reload()
  }

  async function handleDelete(id: string) {
    await deleteSourceType(id)
    reload()
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column',
                  overflow: 'hidden', background: '#111118' }}>

      {/* Header */}
      <div style={{ height: 48, flexShrink: 0, display: 'flex', alignItems: 'center',
                    padding: '0 20px', borderBottom: '1px solid rgba(255,255,255,0.05)',
                    background: 'rgba(0,0,0,0.3)' }}>
        <a href="/control"
          style={{ color: '#64748b', fontSize: 13, textDecoration: 'none',
                   display: 'flex', alignItems: 'center', gap: 6 }}>
          ← Volver al control
        </a>
      </div>

      {/* Manager ocupa el resto */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <CustomTypeManager
          types={types}
          onSave={handleSave}
          onDelete={handleDelete}
          onClose={() => { window.location.href = '/control' }}
          embedded
        />
      </div>
    </div>
  )
}
