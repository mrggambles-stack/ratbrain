import { build } from 'esbuild'
import { copyFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const folder = fileURLToPath(new URL('.', import.meta.url))
await mkdir(new URL('dist/', import.meta.url), {recursive: true})
await Promise.all(['index.html', 'desk.css'].map(file =>
  copyFile(new URL(file, import.meta.url), new URL('dist/' + file, import.meta.url))
))
await build({
  absWorkingDir: folder, entryPoints: ['desk.js'], bundle: true, platform: 'browser',
  target: ['chrome115', 'firefox115', 'safari16.4'], format: 'esm', outfile: 'dist/desk.js'
})
