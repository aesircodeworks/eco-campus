import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
function license(name: string) {
  let path = dirname(require.resolve(name))
  while (path !== dirname(path)) {
    try {
      const manifest = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'))
      if (manifest.name === name) return readFileSync(join(path, 'LICENSE'), 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    path = dirname(path)
  }
  throw new Error('License missing for ' + name)
}
const packages = ['three', 'lucide', '@fontsource/ibm-plex-mono', '@fontsource-variable/dm-sans']
const notices = packages
  .map((name) => name + '\n' + license(name))
  .join('\n')
export default defineConfig({
  base: './',
  resolve: { dedupe: ['three'] },
  plugins: [
    viteSingleFile(),
    {
      name: 'include-distribution-notices',
      transformIndexHtml(html) {
        return html.replace(
          '</body>',
          '<script type="text/plain" id="third-party-licenses">' + notices + '</script></body>',
        )
      },
    },
  ],
  build: { target: 'es2022', outDir: 'dist', reportCompressedSize: false },
})
