/** The app on a PC: a window with the screens inside it. docs/adr/004-pc-app.md */
import { app, BrowserWindow, Menu, net, protocol, shell } from 'electron'
import { join } from 'node:path'
import process from 'node:process'
import { inAnagnosis, isOutside, screenAt } from './screens.js'

const SERVER = process.env.OIKOS_SERVER ?? 'https://oikos.yalt8826.com'
const HOME = 'app://oikos'
const SCREENS = join(import.meta.dirname, 'screens')

// Its login and its own copy of the data. Kept away from ~/.config/oikos, the signing key, and ~/.local/share/oikos, the backups.
const data = process.env.XDG_DATA_HOME || join(app.getPath('home'), '.local', 'share')
app.setPath('userData', join(data, 'oikos-pc', 'profile'))

// Makes the address count as a real, safe site, which storage and the page's own paths need.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

/** @type {BrowserWindow | undefined} */
let window

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', bringForward)
  app.on('window-all-closed', () => app.quit())
  // Not awaited: Electron is only ready once this file has run to its end.
  void app.whenReady().then(() => {
    protocol.handle('app', answer)
    Menu.setApplicationMenu(shortcuts())
    open()
  })
}

function bringForward() {
  if (window?.isMinimized()) window.restore()
  window?.focus()
}

/** The screens come from here, and only what is under /api from the server. */
async function answer(request) {
  const { host, pathname, search } = new URL(request.url)
  if (host !== 'oikos') return new Response('', { status: 404 })
  if (pathname.startsWith('/api/')) return askServer(request, pathname + search)
  if (pathname === '/window/forward') {
    bringForward() // a notification was clicked: client/src/notify.ts
    return new Response(null, { status: 204 })
  }
  const screen = await screenAt(SCREENS, pathname)
  return screen ? new Response(screen.body, screen) : new Response('', { status: 404 })
}

async function askServer(request, path) {
  const headers = {}
  for (const name of ['Authorization', 'Content-Type']) {
    const value = request.headers.get(name)
    if (value) headers[name] = value
  }
  const reads = request.method === 'GET' || request.method === 'HEAD'
  try {
    const answered = await net.fetch(SERVER + path, {
      method: request.method,
      headers,
      credentials: 'omit',
      signal: request.signal,
      ...(reads ? {} : { body: await request.arrayBuffer() }),
    })
    // Taken out of its wrapping here: it arrives unpacked, but its headers still say it is packed.
    const type = answered.headers.get('Content-Type') ?? ''
    return new Response(await answered.arrayBuffer(), { status: answered.status, headers: { 'Content-Type': type } })
  } catch {
    return Response.error() // no connection: the page keeps the change and tries again
  }
}

function open() {
  window = new BrowserWindow({
    title: 'OIKOS',
    icon: join(SCREENS, 'icons', 'icon-512.png'),
    width: 1360,
    height: 900,
    minWidth: 380,
    minHeight: 480,
    backgroundColor: '#000000',
    show: false,
    // The spelling check would fetch its word lists from Google.
    webPreferences: { spellcheck: false },
  })
  window.setMenuBarVisibility(false)
  window.once('ready-to-show', () => window?.show())
  window.on('closed', () => (window = undefined))

  const page = window.webContents
  // A link in a note opens in the browser, never in a window of the app. One to Anagnosis opens that, if it is on this PC.
  page.setWindowOpenHandler(({ url }) => {
    const note = inAnagnosis(url)
    if (note && app.getApplicationNameForProtocol(note)) void shell.openExternal(note)
    else if (isOutside(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  page.on('will-navigate', (event) => {
    if (!event.url.startsWith(`${HOME}/`)) event.preventDefault()
  })
  // All the page ever asks for: that its copy of the data is not cleared, and to say when a round is over.
  const allowed = ['persistent-storage', 'notifications']
  page.session.setPermissionRequestHandler((_, wanted, decide) => decide(allowed.includes(wanted)))
  page.on('context-menu', (_, { isEditable, selectionText }) => {
    if (isEditable) Menu.buildFromTemplate(['cut', 'copy', 'paste', 'selectAll'].map((role) => ({ role }))).popup()
    else if (selectionText) Menu.buildFromTemplate([{ role: 'copy' }]).popup()
  })
  void window.loadURL(`${HOME}/`)
}

/** Never shown. It is what makes Ctrl+Q, Ctrl+W, Ctrl+R, F11 and Ctrl with plus and minus work. */
function shortcuts() {
  const roles = ['quit', 'close', 'reload', 'togglefullscreen', 'zoomIn', 'zoomOut', 'resetZoom']
  return Menu.buildFromTemplate([{ label: 'OIKOS', submenu: roles.map((role) => ({ role })) }])
}
