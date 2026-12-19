import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig, normalizePath } from 'vite'
import { activeBuild } from './scripts/page-release.ts'
import { browserChecks } from './scripts/page-checks.ts'

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
function license(name: string) {
  let path = dirname(require.resolve(name))
  while (path !== dirname(path)) {
    try {
      const manifest = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'))
      if (manifest.name === name) {
        const file = readdirSync(path).find((file) => /^license(\.md|\.txt)?$/i.test(file))
        if (file) return readFileSync(join(path, file), 'utf8')
        break
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    path = dirname(path)
  }
  throw new Error('License missing for ' + name)
}
const checksPath = normalizePath(fileURLToPath(new URL('./src/pages/checks.ts', import.meta.url)))
const packages = [
  'ajv',
  'fast-deep-equal',
  'three',
  'lucide-react',
  'react',
  'react-dom',
  'react-router',
  'cookie',
  'set-cookie-parser',
  'scheduler',
  'tailwindcss',
  'tailwind-merge',
  'clsx',
  'class-variance-authority',
  '@radix-ui/react-dialog',
  '@radix-ui/react-slot',
  'react-remove-scroll',
  'react-remove-scroll-bar',
  'react-style-singleton',
  'get-nonce',
  'use-sidecar',
  'use-callback-ref',
  'detect-node-es',
  'tslib',
  '@fontsource/ibm-plex-mono',
  '@fontsource-variable/dm-sans',
]
const stationNotice = `INMET A101 hourly weather. Iporã Possantti and Rafael Barbedo.
https://doi.org/10.5281/zenodo.14925215
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
Hourly records and three 48-hour excerpts selected from 2024, converted to UTC-04 and rounded to one decimal.
Hourly precipitation is allocated evenly over six time steps.`
const notices = [
  stationNotice,
  'shadcn/ui\n' + readFileSync(new URL('./src/components/ui/LICENSE.md', import.meta.url), 'utf8'),
  ...packages.map((name) => name + '\n' + license(name)),
].join('\n')
export default defineConfig({
  define: { __PAGE_BUILD__: JSON.stringify(activeBuild()) },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    dedupe: ['three', 'react', 'react-dom'],
  },
  plugins: [
    tailwindcss(),
    {
      name: 'frozen-page-checks',
      enforce: 'pre',
      load(id) {
        if (normalizePath(id.split('?')[0]) === checksPath) return browserChecks()
      },
    },
    {
      name: 'include-distribution-notices',
      configureServer(server) {
        server.middlewares.use('/notices.txt', (_request, response) => {
          response.setHeader('Content-Type', 'text/plain; charset=utf-8')
          response.end(notices)
        })
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'notices.txt', source: notices })
      },
    },
  ],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rolldownOptions: {
      // Cache the shared libraries independently of changes to individual studies.
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js/ },
            { name: 'three', test: /[\\/]three[\\/]build[\\/]three\.module\.js/ },
            {
              name: 'react',
              test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler|react-router)[\\/]/,
            },
            { name: 'icons', test: /[\\/]lucide-react[\\/]/ },
          ],
        },
      },
      onwarn(warning, warn) {
        // Client-only bundles don't need React server component directives.
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && warning.message.includes('"use client"'))
          return
        warn(warning)
      },
    },
  },
})
