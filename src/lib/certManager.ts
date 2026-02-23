import fs from 'fs'
import path from 'path'
import os from 'os'
import crypto from 'crypto'
import selfsigned from 'selfsigned'

export interface CertResult {
  key: Buffer
  cert: Buffer
  caCertPath: string
}

function getLocalIPs(): string[] {
  const ips: string[] = ['127.0.0.1']
  for (const iface of Object.values(os.networkInterfaces()).flat()) {
    if (iface?.family === 'IPv4' && !iface.internal) ips.push(iface.address)
  }
  return [...new Set(ips)]
}

function getCertSANIPs(certPem: string): string[] {
  // crypto.X509Certificate es nativo desde Node 15.6 — disponible en Electron 34
  const x509 = new crypto.X509Certificate(certPem)
  const san = x509.subjectAltName ?? ''
  return san
    .split(',')
    .map(s => s.trim())
    .filter(s => s.startsWith('IP Address:'))
    .map(s => s.replace('IP Address:', '').trim())
}

function ipsMatch(a: string[], b: string[]): boolean {
  const sa = new Set(a)
  const sb = new Set(b)
  if (sa.size !== sb.size) return false
  for (const ip of sa) if (!sb.has(ip)) return false
  return true
}

async function generateCA(certDir: string) {
  const attrs = [{ name: 'commonName', value: 'Church OBS Controller CA' }]
  const pems = await selfsigned.generate(attrs, {
    days: 3650,
    algorithm: 'sha256',
    keySize: 2048,
    extensions: [
      { name: 'basicConstraints', cA: true, pathLenConstraint: 0, critical: true },
      { name: 'keyUsage', keyCertSign: true, cRLSign: true, critical: true },
    ],
  })
  fs.writeFileSync(path.join(certDir, 'ca-key.pem'), pems.private, { mode: 0o600 })
  fs.writeFileSync(path.join(certDir, 'ca.crt'), pems.cert)
  console.log('  [HTTPS] CA generado en', certDir)
  return { caKey: pems.private, caCert: pems.cert }
}

async function generateServerCert(
  certDir: string,
  ips: string[],
  caKey: string,
  caCert: string
) {
  const attrs = [{ name: 'commonName', value: 'church-obs-local' }]
  const pems = await selfsigned.generate(attrs, {
    days: 3650,
    algorithm: 'sha256',
    keySize: 2048,
    extensions: [
      { name: 'basicConstraints', cA: false, critical: true },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, critical: true },
      { name: 'extKeyUsage', serverAuth: true },
      {
        name: 'subjectAltName',
        altNames: [
          { type: 2, value: 'localhost' },
          ...ips.map(ip => ({ type: 7, ip })),
        ],
      },
    ],
    ca: { key: caKey, cert: caCert },
  })
  fs.writeFileSync(path.join(certDir, 'key.pem'), pems.private, { mode: 0o600 })
  fs.writeFileSync(path.join(certDir, 'cert.pem'), pems.cert)
  console.log('  [HTTPS] Server cert generado con IPs:', ips.join(', '))
}

export async function ensureCerts(dataDir: string): Promise<CertResult> {
  const certDir = path.join(dataDir, '.cert')
  fs.mkdirSync(certDir, { recursive: true })

  const caKeyPath = path.join(certDir, 'ca-key.pem')
  const caCertPath = path.join(certDir, 'ca.crt')
  const keyPath = path.join(certDir, 'key.pem')
  const certPath = path.join(certDir, 'cert.pem')

  const caExists = fs.existsSync(caKeyPath) && fs.existsSync(caCertPath)
  const serverExists = fs.existsSync(keyPath) && fs.existsSync(certPath)

  let caKey: string, caCert: string

  if (!caExists) {
    const ca = await generateCA(certDir)
    caKey = ca.caKey
    caCert = ca.caCert
  } else {
    caKey = fs.readFileSync(caKeyPath, 'utf8')
    caCert = fs.readFileSync(caCertPath, 'utf8')
  }

  const currentIPs = getLocalIPs()
  let needsRegen = !serverExists

  if (!needsRegen) {
    try {
      const certIPs = getCertSANIPs(fs.readFileSync(certPath, 'utf8'))
      needsRegen = !ipsMatch(currentIPs, certIPs)
      if (needsRegen) console.log('  [HTTPS] IP de red cambió, regenerando cert...')
    } catch {
      needsRegen = true
    }
  }

  if (needsRegen) {
    await generateServerCert(certDir, currentIPs, caKey, caCert)
  }

  return {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
    caCertPath,
  }
}
