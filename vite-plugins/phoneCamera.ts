import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import QRCode from 'qrcode'
import { generate } from 'selfsigned'
import type { Connect, Plugin } from 'vite'

// ---------------------------------------------------------------------------
// 1. IP camera proxy: /phone-cam/<ip:port>/<path>
// ---------------------------------------------------------------------------

// Phone IP cameras (DroidCam app, IP Webcam...) live on the local network or a USB-forwarded
// localhost port. Only those hosts are proxied, so this can't be used to reach the internet.
const PHONE_HOST =
  /^(127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d{1,5})?$/

// Marks every reply from these endpoints so the page can tell them apart from a deployed
// site that has no such server (and answers with the app's own HTML instead)
const MARKER_HEADER = 'x-phone-cam-proxy'

function isFromThisApp(req: http.IncomingMessage, res: http.ServerResponse): boolean {
  if (req.headers['sec-fetch-site'] === 'same-origin') return true
  res.statusCode = 403
  res.end('Solo disponible desde esta app')
  return false
}

// Streams the phone's feed so the page can read the frames same-origin (the phone sends no
// CORS headers, which would block canvas capture)
const phoneCameraProxy: Connect.NextHandleFunction = (req, res) => {
  const [target = '', ...rest] = (req.url ?? '').replace(/^\//, '').split('/')

  if (!isFromThisApp(req, res)) return
  if (!PHONE_HOST.test(target)) {
    res.statusCode = 400
    res.end('IP no válida: usa una IP de tu red local, por ejemplo 192.168.1.50')
    return
  }

  const [hostname, port = '4747'] = target.split(':')
  const upstream = http.get(
    { hostname, port: Number(port), path: '/' + rest.join('/'), timeout: 5000 },
    (phoneRes) => {
      // The video is a never-ending stream, so only the connection attempt is timed
      upstream.setTimeout(0)
      res.writeHead(phoneRes.statusCode ?? 502, {
        'content-type': phoneRes.headers['content-type'] ?? 'application/octet-stream',
        'cache-control': 'no-store',
        [MARKER_HEADER]: '1',
      })
      phoneRes.pipe(res)
    },
  )

  upstream.on('timeout', () => upstream.destroy(new Error('tiempo de espera agotado')))
  upstream.on('error', (err) => {
    if (res.headersSent) {
      res.end()
      return
    }
    res.statusCode = 502
    res.end(`No se pudo conectar al celular en ${target} (${err.message})`)
  })
  res.on('close', () => upstream.destroy())
}

// ---------------------------------------------------------------------------
// 2. QR phone link: the phone opens an HTTPS page, sends its camera over WebRTC,
//    and this server only relays the one-time offer/answer between phone and PC.
// ---------------------------------------------------------------------------

const PHONE_PAGE = fileURLToPath(new URL('./phone-page.html', import.meta.url))
const PREFERRED_PHONE_PORT = 5180
const SESSION_TTL_MS = 30 * 60 * 1000
const MAX_BODY_BYTES = 200_000

interface PhoneSession {
  offer?: string
  answer?: string
  createdAt: number
}

interface PhoneServer {
  port: number
  ips: string[]
  close: () => void
}

function sendJson(res: http.ServerResponse, status: number, data?: unknown) {
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    [MARKER_HEADER]: '1',
  })
  res.end(data === undefined ? '' : JSON.stringify(data))
}

function sendText(res: http.ServerResponse, status: number, text: string) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', [MARKER_HEADER]: '1' })
  res.end(text)
}

function readSdp(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk: string) => {
      body += chunk
      if (body.length > MAX_BODY_BYTES) {
        req.destroy()
        reject(new Error('Mensaje demasiado grande'))
      }
    })
    req.on('end', () => {
      try {
        const { sdp } = JSON.parse(body) as { sdp?: unknown }
        if (typeof sdp !== 'string' || !sdp.startsWith('v=')) throw new Error()
        resolve(sdp)
      } catch {
        reject(new Error('Mensaje de conexión inválido'))
      }
    })
    req.on('error', reject)
  })
}

// LAN IPv4 addresses the phone can reach, real Wi-Fi/Ethernet first and virtual adapters last
function lanAddresses(): string[] {
  const rank = (name: string, ip: string) => {
    let score = ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2
    if (/vethernet|virtualbox|vmware|wsl|hyper-v|bluetooth|docker/i.test(name)) score += 10
    return score
  }
  const found: { ip: string; score: number }[] = []
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      const isIPv4 = String(addr.family) === 'IPv4' || String(addr.family) === '4'
      if (!isIPv4 || addr.internal || addr.address.startsWith('169.254.')) continue
      found.push({ ip: addr.address, score: rank(name, addr.address) })
    }
  }
  return [...new Set(found.sort((a, b) => a.score - b.score).map((f) => f.ip))]
}

// Self-signed certificate, reused across restarts so the phone only has to accept it once
async function loadCertificate(dir: string, ips: string[]): Promise<{ key: string; cert: string }> {
  const keyFile = path.join(dir, 'key.pem')
  const certFile = path.join(dir, 'cert.pem')
  const ipsFile = path.join(dir, 'ips.json')
  try {
    const savedIps = JSON.parse(fs.readFileSync(ipsFile, 'utf8')) as string[]
    if (ips.every((ip) => savedIps.includes(ip))) {
      return { key: fs.readFileSync(keyFile, 'utf8'), cert: fs.readFileSync(certFile, 'utf8') }
    }
  } catch {
    // No saved certificate yet
  }

  const notAfterDate = new Date()
  notAfterDate.setFullYear(notAfterDate.getFullYear() + 2)
  const pems = await generate([{ name: 'commonName', value: 'Aurum Phone Camera' }], {
    keyType: 'ec',
    algorithm: 'sha256',
    notAfterDate,
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      {
        name: 'subjectAltName',
        altNames: [{ type: 2, value: 'localhost' }, ...ips.map((ip) => ({ type: 7 as const, ip }))],
      },
    ],
  })
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(keyFile, pems.private)
  fs.writeFileSync(certFile, pems.cert)
  fs.writeFileSync(ipsFile, JSON.stringify(ips))
  return { key: pems.private, cert: pems.cert }
}

function listen(server: https.Server, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '0.0.0.0', () => {
      server.off('error', reject)
      const address = server.address()
      resolve(typeof address === 'object' && address ? address.port : port)
    })
  })
}

function createPhoneLink(certDir: string) {
  const sessions = new Map<string, PhoneSession>()
  let serverPromise: Promise<PhoneServer> | null = null

  const getSession = (id: string) => {
    const session = sessions.get(id)
    if (session && Date.now() - session.createdAt > SESSION_TTL_MS) {
      sessions.delete(id)
      return undefined
    }
    return session
  }

  // Requests from the phone, over HTTPS on the LAN: the page itself and its signaling calls
  const handlePhone = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    const url = new URL(req.url ?? '/', 'https://phone.local')
    const match = url.pathname.match(/^\/api\/([\w-]+)(\/offer|\/answer)?$/)

    if (url.pathname === '/' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      res.end(fs.readFileSync(PHONE_PAGE, 'utf8'))
      return
    }
    if (!match) {
      sendText(res, 404, 'No encontrado')
      return
    }

    const [, id, action] = match
    const session = getSession(id)
    if (!session) {
      sendText(res, 404, 'Este código QR ya venció. Genera uno nuevo en el PC.')
      return
    }

    if (!action && req.method === 'GET') {
      sendJson(res, 200, { ok: true })
    } else if (action === '/offer' && req.method === 'POST') {
      if (session.answer) {
        sendText(res, 409, 'Este código QR ya se usó. En el PC pulsa "Nuevo código QR" y escanéalo otra vez.')
        return
      }
      try {
        session.offer = await readSdp(req)
        sendJson(res, 200, { ok: true })
      } catch (err) {
        sendText(res, 400, (err as Error).message)
      }
    } else if (action === '/answer' && req.method === 'GET') {
      if (session.answer) sendJson(res, 200, { sdp: session.answer })
      else sendJson(res, 204)
    } else {
      sendText(res, 405, 'Método no permitido')
    }
  }

  const startServer = async (): Promise<PhoneServer> => {
    const ips = lanAddresses()
    if (ips.length === 0) {
      throw new Error('Este PC no está conectado a una red Wi-Fi o LAN.')
    }
    const server = https.createServer(await loadCertificate(certDir, ips), (req, res) => {
      handlePhone(req, res).catch(() => sendText(res, 500, 'Error interno'))
    })
    let port: number
    try {
      port = await listen(server, PREFERRED_PHONE_PORT)
    } catch {
      port = await listen(server, 0)
    }
    return {
      port,
      ips,
      close: () => {
        server.closeAllConnections()
        server.close()
      },
    }
  }

  // Requests from the PC page, on the Vite server: create/poll/answer/cancel a session
  const handlePc: Connect.NextHandleFunction = async (req, res) => {
    if (!isFromThisApp(req, res)) return
    const match = (req.url ?? '').match(/^\/session(?:\/([\w-]+)(\/offer|\/answer)?)?$/)
    if (!match) {
      sendText(res, 404, 'No encontrado')
      return
    }
    const [, id, action] = match

    try {
      if (!id && req.method === 'POST') {
        serverPromise ??= startServer()
        const phoneServer = await serverPromise.catch((err) => {
          serverPromise = null
          throw err
        })

        for (const [key, session] of sessions) {
          if (Date.now() - session.createdAt > SESSION_TTL_MS) sessions.delete(key)
        }
        const sessionId = randomUUID()
        sessions.set(sessionId, { createdAt: Date.now() })

        const links = await Promise.all(
          phoneServer.ips.map(async (ip) => {
            const url = `https://${ip}:${phoneServer.port}/?s=${sessionId}`
            return { url, qr: await QRCode.toDataURL(url, { margin: 1, width: 320 }) }
          }),
        )
        sendJson(res, 200, { id: sessionId, links })
        return
      }

      const session = id ? getSession(id) : undefined
      if (!session) {
        sendText(res, 404, 'Este código QR ya venció. Genera uno nuevo.')
        return
      }

      if (!action && req.method === 'DELETE') {
        sessions.delete(id)
        sendJson(res, 200, { ok: true })
      } else if (action === '/offer' && req.method === 'GET') {
        if (session.offer) sendJson(res, 200, { sdp: session.offer })
        else sendJson(res, 204)
      } else if (action === '/answer' && req.method === 'POST') {
        session.answer = await readSdp(req)
        sendJson(res, 200, { ok: true })
      } else {
        sendText(res, 405, 'Método no permitido')
      }
    } catch (err) {
      sendText(res, 500, (err as Error).message)
    }
  }

  const close = () => {
    serverPromise?.then((s) => s.close()).catch(() => {})
    serverPromise = null
    sessions.clear()
  }

  return { handlePc, close }
}

// ---------------------------------------------------------------------------

function setup(middlewares: Connect.Server, httpServer: http.Server | null, cacheDir: string) {
  const phoneLink = createPhoneLink(path.join(cacheDir, 'phone-camera'))
  middlewares.use('/phone-cam', phoneCameraProxy)
  middlewares.use('/phone-link', phoneLink.handlePc)
  // Vite restarts the server when its config changes: free the phone port with it
  httpServer?.once('close', phoneLink.close)
}

export function phoneCamera(): Plugin {
  return {
    name: 'phone-camera',
    configureServer(server) {
      setup(server.middlewares, server.httpServer as http.Server | null, server.config.cacheDir)
    },
    configurePreviewServer(server) {
      setup(server.middlewares, server.httpServer as http.Server | null, server.config.cacheDir)
    },
  }
}
