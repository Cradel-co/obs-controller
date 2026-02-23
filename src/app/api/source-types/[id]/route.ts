import { NextResponse } from 'next/server'
import { readTypes, writeTypes } from '@/lib/fsTypes'

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const types = (readTypes() as { id: string }[]).filter(t => t.id !== id)
  writeTypes(types)
  return NextResponse.json({ ok: true })
}
