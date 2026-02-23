import { app, BrowserWindow, shell, Menu } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import http from 'http'
import path from 'path'

let mainWindow: BrowserWindow | null = null
let serverProcess: ChildProcess | null = null

function getServerPath(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'server.js')
  }
  return path.join(__dirname, '..', 'dist', 'server.js')
}

function waitForServer(url: string, retries = 40): Promise<void> {
  return new Promise((resolve, reject) => {
    const check = (n: number) => {
      http
        .get(url, () => resolve())
        .on('error', () => {
          if (n <= 0) reject(new Error('Server failed to start'))
          else setTimeout(() => check(n - 1), 500)
        })
    }
    check(retries)
  })
}

function startServer(): void {
  const serverPath = getServerPath()
  const userDataPath = app.getPath('userData')
  serverProcess = spawn(process.execPath, [serverPath], {
    env: { ...process.env, NODE_ENV: 'production', PORT: '3000', APP_DATA_PATH: userDataPath },
  })
  serverProcess.stdout?.on('data', (d) => process.stdout.write(`[Server] ${d}`))
  serverProcess.stderr?.on('data', (d) => process.stderr.write(`[Server] ${d}`))
}

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0f0f1a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: 'Church OBS Controller',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
  })

  // Remove default menu
  Menu.setApplicationMenu(null)

  startServer()

  try {
    await waitForServer('http://localhost:3000')
    mainWindow.loadURL('http://localhost:3000/control')
  } catch {
    mainWindow.loadURL(`data:text/html,<h1>Error al iniciar el servidor</h1>`)
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Open external links in browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

// Confiar en certs de nuestro propio servidor en ventanas Electron
app.on('certificate-error', (event, _webContents, url, _error, certificate, callback) => {
  const isLocal =
    url.startsWith('https://localhost') || url.startsWith('https://127.0.0.1')
  if (isLocal && certificate.issuerName?.includes('Church OBS Controller CA')) {
    event.preventDefault()
    callback(true)
    return
  }
  callback(false)
})

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  if (serverProcess) {
    serverProcess.kill()
    serverProcess = null
  }
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (!mainWindow) createWindow()
})
