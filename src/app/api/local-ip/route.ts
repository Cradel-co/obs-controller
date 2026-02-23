import { NextResponse } from 'next/server'
import os from 'os'

export async function GET() {
  const ifaces = os.networkInterfaces()
  const ips: string[] = []

  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address)
      }
    }
  }

  const httpsPort = process.env.HTTPS_PORT || '3443'
  const port = process.env.PORT || '3000'
  const caCertUrl = ips.length > 0
    ? `http://${ips[0]}:${port}/api/ca-cert`
    : null

  return NextResponse.json({ ips, httpsPort, caCertUrl })
}
