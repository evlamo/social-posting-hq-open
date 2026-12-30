/** Gathers the license texts of the open source code inside the page into one file. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const USED = ['react', 'react-dom', 'scheduler', 'mediabunny']
const out = ['Social Posting HQ includes this open source software, unmodified.', '']
for (const name of USED) {
  const dir = `node_modules/${name}`
  const pkg = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')) as { version: string; license?: string; repository?: { url?: string } | string }
  const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f))
  if (!file) throw new Error(`${name} has no license file`)
  // The source, not only the project's own site: the license of Mediabunny asks for it.
  const from = (typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url)?.replace(/^git\+/, '').replace(/\.git$/, '')
  if (!from?.startsWith('https://')) throw new Error(`${name} does not say where its source is`)
  out.push('='.repeat(72), `${name} ${pkg.version}   ${pkg.license ?? ''}`, `Source: ${from}`, '='.repeat(72), '', readFileSync(`${dir}/${file}`, 'utf8').trim(), '')
}
writeFileSync('public/licenses.txt', out.join('\n'))
