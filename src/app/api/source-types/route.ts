import { NextResponse } from 'next/server'
import { readTypes, writeTypes } from '@/lib/fsTypes'

export async function GET() {
  return NextResponse.json(readTypes())
}

export async function POST(req: Request) {
  const type = await req.json()
  const types = readTypes() as { id: string }[]
  const idx = types.findIndex(t => t.id === type.id)
  if (idx >= 0) types[idx] = type
  else types.push(type)
  writeTypes(types)
  return NextResponse.json(type)
}
