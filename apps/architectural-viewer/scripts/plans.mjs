import { chromium } from 'playwright-core'
import esbuild from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const images = []
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--use-angle=swiftshader',
    '--disable-gpu-compositing',
    '--enable-unsafe-swiftshader',
  ],
})
try {
  const build = await esbuild.build({
    bundle: true,
    format: 'iife',
    write: false,
    stdin: {
      resolveDir: resolve('src'),
      contents: `
 import * as T from 'three'
 import {studio} from './rendering/studio.ts'
 import {createCampus} from '@aesircodeworks/eco-campus'
 import {normalLayers} from '@aesircodeworks/eco-campus/spatial'
 import {plates} from '@aesircodeworks/eco-campus/core'
 import {world} from '@aesircodeworks/eco-campus/three'
 const m=createCampus(),s=new T.Scene(), canvas=document.createElement('canvas')
 const light=studio(s,canvas)
 light.resize(1632,1632)
 s.add(m.root)
 window.plan=i=>{
  const p=plates[i],d=p.radius+3.5
  const camera=new T.OrthographicCamera(-d,d,d,-d,.1,300)
  camera.position.copy(world(...p.center,112))
  camera.up.set(0,0,-1);camera.lookAt(world(...p.center,p.z))
  m.sync('plan',{...normalLayers,people:false},0,i)
  light.relight()
  light.draw(camera,false)
  return canvas.toDataURL('image/webp',.93).split(',')[1]
 }
 `,
    },
  })
  const page = await browser.newPage()
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('disabled'))
  })
  await page.goto('about:blank')
  await page.addScriptTag({ content: build.outputFiles[0].text })
  for (const i of [0, 1, 2, 3, 4]) {
    const b64 = await page.evaluate((i) => window.plan(i), i)
    images.push(b64)
  }
  await page.close()
} finally {
  await browser.close()
}
const logo = readFileSync('index.html', 'utf8')
  .match(/<svg[\s\S]+?<\/svg>/)[0]
  .replace('class="mark"', 'width="33" height="33"')
const fontRoot = fileURLToPath(new URL('.', import.meta.resolve('@fontsource-variable/dm-sans')))
const font = readFileSync(fontRoot + 'files/dm-sans-latin-wght-normal.woff2').toString('base64')
const license = readFileSync(fontRoot + 'LICENSE', 'utf8')
const html = readFileSync('scripts/circulation.html', 'utf8')
  .replace('LOGO', () => logo)
  .replace('FONTDATA', () => font)
  .replace('DATASET', () => readFileSync('dist/routes.json', 'utf8'))
  .replace('IMAGES', () => JSON.stringify(images))
  .replace('</html>', () => '<script type="text/plain" id="license">' + license + '</script></html>')
writeFileSync('dist/EC-P03.11-Circulation.html', html)
