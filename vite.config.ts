import http from 'node:http'
import { defineConfig } from 'vite'
import type { Connect, Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Phone IP cameras (DroidCam app, IP Webcam...) live on the local network or a USB-forwarded
// localhost port. Only those hosts are proxied, so this can't be used to reach the internet.
const PHONE_HOST =
  /^(127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d{1,5})?$/

// Streams /phone-cam/<ip:port>/<path> from the phone so the page can read the frames
// same-origin (the phone sends no CORS headers, which would block canvas capture).
const phoneCameraProxy: Connect.NextHandleFunction = (req, res) => {
  const [target = '', ...rest] = (req.url ?? '').replace(/^\//, '').split('/')

  if (req.headers['sec-fetch-site'] !== 'same-origin') {
    res.statusCode = 403
    res.end('Solo disponible desde esta app')
    return
  }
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
        // Lets the page tell a phone reply apart from a deployed site that has no proxy
        'x-phone-cam-proxy': '1',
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

function phoneCamera(): Plugin {
  return {
    name: 'phone-camera-proxy',
    configureServer(server) {
      server.middlewares.use('/phone-cam', phoneCameraProxy)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/phone-cam', phoneCameraProxy)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), phoneCamera()],
})
