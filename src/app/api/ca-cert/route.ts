import { NextResponse } from 'next/server'
import fs from 'fs'

export async function GET() {
  const caCertPath = process.env.CA_CERT_PATH
  if (!caCertPath || !fs.existsSync(caCertPath)) {
    return new NextResponse('CA cert no disponible', { status: 404 })
  }
  const certBuffer = fs.readFileSync(caCertPath)
  return new NextResponse(certBuffer, {
    headers: {
      'Content-Type': 'application/x-x509-ca-cert',
      'Content-Disposition': 'attachment; filename="church-obs-ca.crt"',
      'Content-Length': certBuffer.length.toString(),
      'Cache-Control': 'no-store',
    },
  })
}
