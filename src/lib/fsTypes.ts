import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'

const DATA_DIR  = join(process.cwd(), 'data')
const DATA_FILE = join(DATA_DIR, 'source-types.json')

export function readTypes(): unknown[] {
  if (!existsSync(DATA_FILE)) return []
  return JSON.parse(readFileSync(DATA_FILE, 'utf-8'))
}

export function writeTypes(types: unknown[]) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(DATA_FILE, JSON.stringify(types, null, 2), 'utf-8')
}
