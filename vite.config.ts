import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { FOLDER, NAME, TITLE } from './src/site.ts'

/** What the built page may load: its own files and nothing else. The browser refuses every other address, whatever the code asks for. */
const RULES = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' blob: data:", "media-src 'self' blob:",
  "connect-src 'self'", "manifest-src 'self'", "form-action 'none'", "base-uri 'none'",
].join('; ')

const rules: Plugin = {
  name: 'page-rules',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: RULES }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
}

const name: Plugin = { name: 'page-name', transformIndexHtml: (html) => html.replaceAll('%NAME%', NAME).replaceAll('%TITLE%', TITLE) }

export default defineConfig({
  plugins: [react(), name, rules],
  base: FOLDER,
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900 },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', maxWorkers: 2 },
})
