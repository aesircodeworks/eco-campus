import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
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
const packages = [
  'three',
  'lucide',
  'lucide-react',
  'react',
  'react-dom',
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
  base: './',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    dedupe: ['three', 'react', 'react-dom'],
  },
  plugins: [
    tailwindcss(),
    viteSingleFile(),
    {
      name: 'include-distribution-notices',
      // The portable entries retain all of the original deep links.
      writeBundle(options) {
        if (!options.dir) return
        const html = readFileSync(join(options.dir, 'index.html'), 'utf8')
        for (const [name, mode] of Object.entries({
          'P03.15': 'coordination',
          'P03.16': 'occupancy',
          'P03.17': 'annual',
          'P03.18': 'building-review',
          P10: 'campus-review',
          P11: 'handoff',
        })) {
          writeFileSync(
            join(options.dir, name + '.html'),
            html.replace('<body>', '<body data-study="' + mode + '">'),
          )
        }
        writeFileSync(
          join(options.dir, 'P03.14.html'),
          html.replace('<body>', '<body data-stormwater>'),
        )
        writeFileSync(
          join(options.dir, 'P03.13.html'),
          html.replace('<body>', '<body data-electrical>'),
        )
        writeFileSync(
          join(options.dir, 'P03.12.html'),
          html.replace('<body>', '<body data-safety>'),
        )
        writeFileSync(
          join(options.dir, 'MP-X02.html'),
          html.replace('<body>', '<body data-terrain>'),
        )
        writeFileSync(
          join(options.dir, 'MP-X01.html'),
          html.replace('<body>', '<body data-master-plan>'),
        )
      },
      transformIndexHtml(html) {
        return html.replace(
          '</body>',
          '<script type="text/plain" id="third-party-licenses">' + notices + '</script></body>',
        )
      },
    },
  ],
  build: {
    target: 'es2022',
    outDir: 'dist',
    reportCompressedSize: false,
    rolldownOptions: {
      onwarn(warning, warn) {
        // The offline viewer has no server-side React bundle.
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && warning.message.includes('"use client"'))
          return
        warn(warning)
      },
    },
  },
})
