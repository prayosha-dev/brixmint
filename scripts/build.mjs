// Builds the app UI into ./dist (JS with esbuild, CSS with Tailwind).
// Usage: node scripts/build.mjs          -> one production build
//        node scripts/build.mjs --watch  -> rebuild on every change (development)
import * as esbuild from 'esbuild'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const watch = process.argv.includes('--watch')

await mkdir(path.join(dist, 'assets'), { recursive: true })

// Static files (icons, web app manifest): public/* -> dist/*
const publicDir = path.join(root, 'public')
if (existsSync(publicDir)) await cp(publicDir, dist, { recursive: true })

// index.html: point it at the built files
const html = (await readFile(path.join(root, 'index.html'), 'utf8'))
  .replace('<script type="module" src="/src/main.tsx"></script>', '<link rel="stylesheet" href="/assets/app.css" />\n    <script type="module" src="/assets/app.js"></script>')
await writeFile(path.join(dist, 'index.html'), html)

// CSS (Tailwind v4)
const tailwindBin = path.join(root, 'node_modules', '@tailwindcss', 'cli', 'dist', 'index.mjs')
const cssArgs = [tailwindBin, '-i', path.join(root, 'src', 'index.css'), '-o', path.join(dist, 'assets', 'app.css'), ...(watch ? ['--watch=always'] : ['--minify'])]
const css = spawn(process.execPath, cssArgs, { cwd: root, stdio: 'inherit' })
const cssDone = new Promise((resolve, reject) => css.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('Tailwind exited with ' + code)))))

// JS (React + TypeScript)
const ctx = await esbuild.context({
  entryPoints: [path.join(root, 'src', 'main.tsx')],
  outfile: path.join(dist, 'assets', 'app.js'),
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  target: 'es2022',
  minify: !watch,
  sourcemap: watch,
  define: { 'process.env.NODE_ENV': watch ? '"development"' : '"production"' },
  logLevel: 'info',
})
if (watch) {
  await ctx.watch()
} else {
  await ctx.rebuild()
  await ctx.dispose()
  await cssDone
  console.log('Build complete -> dist/')
}
