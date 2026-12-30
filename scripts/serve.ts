/**
 * A plain file server for the built page, as a static host would serve it: files under /social-posting-hq-open/, a 404 for anything else.
 * Usage: node scripts/serve.ts [port]. It is for trying the build and for the browser tests. The page itself needs no server.
 */
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const port = Number(process.argv[2] ?? 4392)
const FOLDER = '/social-posting-hq-open/'
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4',
}

const server = createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname
  const file = path === FOLDER ? 'index.html' : normalize(path.slice(FOLDER.length))
  const body = path.startsWith(FOLDER) && !file.startsWith('..') ? await readFile(join('dist', file)).catch(() => null) : null
  if (!body) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': body.length }).end(body)
})
server.listen(port, '127.0.0.1', () => console.log(`Social Posting HQ on http://localhost:${port}${FOLDER}`))
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { server.closeAllConnections(); server.close(() => process.exit(0)) })
