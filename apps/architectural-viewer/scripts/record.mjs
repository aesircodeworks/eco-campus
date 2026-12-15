import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, createWriteStream } from 'node:fs'
import { once } from 'node:events'
const require = createRequire(resolve('package.json'))
const { chromium } = require('playwright-core')
const dir = resolve('test-results')
mkdirSync(dir, { recursive: true })
const [take = 'test', size = '1920', step = '0'] = process.argv.slice(2)
const isTest = take.startsWith('test'),
  fps = isTest ? 6 : 30,
  width = Number(size),
  height = (width * 9) / 16
const origin = process.env.FILM_ORIGIN || 'http://127.0.0.1:5183'
const browser = await chromium.launch({
  headless: true,
  channel: 'chrome',
  args: [
    '--use-angle=metal',
    '--enable-gpu',
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
  ],
})
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('disabled for recording'))
  })
  page.on('pageerror', (e) => console.error(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  await page.route('**/movie.html', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><style>body{margin:0}</style><canvas></canvas>',
    }),
  )
  await page.goto(origin + '/movie.html')
  const meta = await page.evaluate(
    async ({ width, height, routeJSON }) => {
      const { T, createCampus, studio, world, normalLayers } = await import('/src/rendering/recording.ts')
      await document.fonts.load('620 32px DM')
      await document.fonts.load('400 15px Plex')
      const scene = new T.Scene(),
        model = createCampus()
      scene.add(model.root)
      const src = document.createElement('canvas')
      const light = studio(scene, src)
      light.resize(width, height)
      const camera = new T.PerspectiveCamera(65, width / height, 0.08, 520)
      const gl = light.renderer.getContext(),
        info = gl.getExtension('WEBGL_debug_renderer_info')
      const output = document.querySelector('canvas')
      output.width = width
      output.height = height
      const ctx = output.getContext('2d', { alpha: false })
      const rad = Math.PI / 180,
        polar = (r, a, z) => [r * Math.cos(a * rad), r * Math.sin(a * rad), z]
      const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)
      const routeData = routeJSON
      const meeting = routeData.zones.findIndex((z) => z.name === 'Meeting room 1')
      const tracks = Array.from(
        { length: 4 },
        (_, i) =>
          routeData.paths.find((p) => p.floor === i && p.origin === (i ? 4 : 0) && p.dia === 1.2).to[
            i === 3 ? meeting : 'stair'
          ].line,
      )
      tracks[3].push([12.2, 0])
      const ease = (t) => t * t * (3 - 2 * t)
      const norm = (t) => Math.min(1, Math.max(0, t))
      const projection = new T.OrthographicCamera(-8, 8, 4.5, -4.5, 0.1, 400)
      const xyz = (pts, z) => pts.map((p) => [...p, z])
      const stack = []
      for (let i = 0; i < 4; i++) {
        stack.push(...xyz(tracks[i], i * 13 + 0.2))
        if (i < 3) stack.push(...routeData.arc.map(([x, y], j) => [x, y, 13 * (i + j / 50) + 0.2]))
      }
      const wc = xyz(tracks[3], 16.66)
      function trace(path, t) {
        const len = path.slice(1).map((p, j) => Math.hypot(...p.map((x, i) => x - path[j][i])))
        let d = len.reduce((a, b) => a + b, 0) * norm(t)
        const visible = [path[0]]
        for (let i = 0; i < len.length; i++) {
          if (d <= len[i] || i === len.length - 1) {
            const last = mix(path[i], path[i + 1], d / (len[i] || 1))
            return { last, visible: [...visible, last] }
          }
          d -= len[i]
          visible.push(path[i + 1])
        }
      }
      const shots = [
        [
          4,
          'ECO CAMPUS    /    P03.11',
          'South entrance to east stair',
          'plan',
          (p) => [0, 0, 0, 50 - 2 * p, xyz(tracks[0], 0.16)],
        ],
        [
          7,
          'L00    /    SOUTH ENTRANCE',
          'Lobby gallery',
          'walk',
          (p) => {
            const pos = trace(xyz(tracks[0], 1.66), 0.03 + 0.97 * p).last
            const a = 0.52 - 0.11 * p
            return [pos, [pos[0] + 4 * Math.sin(a), pos[1] + 4 * Math.cos(a), 1.56 + 0.75 * p], 69]
          },
        ],
        [
          6,
          'L00    /    L01',
          'Curved stair',
          'walk',
          (p) => {
            const a = -0.63 + 1.26 * p,
              j = ((a + 0.54) * 31) / 1.08
            const k = norm((j < 14 ? j : j < 17 ? 14 : j - 3) / 28)
            const z = 1.66 + 5 * k
            return [
              polar(9.41, a / rad, z),
              polar(9.41, (a + 0.43) / rad, z + 1.32 - 1.58 * ease(norm((p - 0.66) / 0.34))),
              69,
            ]
          },
        ],
        [
          5,
          'EAST STAIR    /    THREE FLIGHTS',
          'From the lobby to L03',
          'exploded',
          (p) => [0, 0, 25, 72, stack],
        ],
        [
          5,
          'L03    /    1.20 M TEST CIRCLE',
          'East gallery approach',
          'plan',
          (p) => [10.1, 1.6, 15, 16 - 3 * p, wc],
        ],
        [
          8,
          'L03    /    +15 M',
          'Meeting room 1',
          'walk',
          (p) => {
            const f = norm(p * 1.075),
              pos = trace(wc, f).last
            // Smooth the sight line while keeping the camera on the verified centerline.
            const q = trace(wc, norm(f + 0.205)).last
            const back = trace(wc, norm(f - 0.115)).last
            let a = Math.atan2(q[1] - back[1], q[0] - back[0])
            a *= 1 - ease(norm((f - 0.65) / 0.3))
            return [
              pos,
              [
                pos[0] + 3 * Math.cos(a),
                pos[1] + 3 * Math.sin(a),
                16.48 - 0.68 * ease(norm((p - 0.69) / 0.29)),
              ],
              72,
            ]
          },
        ],
        [
          4,
          'L03    /    1.20 M PLAN CHECK',
          '70 of 70 viewpoints linked',
          'plan',
          (p) => [0.55, 0, 15, 35 + 2 * p, wc],
        ],
      ]
      let previous = -1
      window.renderShot = (index, t) => {
        const [seconds, loc, title, mode, move] = shots[index]
        const p = t * 0.52 + ease(t) * 0.48
        const values = move(p)
        const walk = mode === 'walk',
          split = mode === 'exploded',
          floor = index > 3 ? 3 : 0
        if (index !== previous) {
          model.sync(mode, { ...normalLayers, people: walk }, split ? 1 : 0, floor)
          light.relight()
          previous = index
        }
        let pos, aim, fov, path
        const cam = walk ? camera : projection
        if (walk) {
          ;[pos, aim, fov] = values
          cam.fov = fov
        } else {
          const [x, y, z, h, line] = values
          pos = split ? [65 + 12 * p, -98 + 8 * p, 69] : [x, y, 110]
          aim = [x, y, z]
          fov = h
          path = line
          cam.up.set(0, split ? 1 : 0, split ? 0 : -1)
          cam.left = (-h * 8) / 9
          cam.right = (h * 8) / 9
          cam.top = h / 2
          cam.bottom = -h / 2
        }
        cam.position.copy(world(...pos))
        cam.lookAt(world(...aim))
        cam.updateProjectionMatrix()
        light.draw(cam, false)
        ctx.filter = 'contrast(106%) brightness(100%)'
        ctx.drawImage(src, 0, 0)
        ctx.filter = 'none'
        ctx.save()
        const u = width / 1600
        ctx.scale(u, u)
        if (path) {
          const { visible, last } = trace(path, index === 6 ? 1 : norm((t - 0.065) / 0.82))
          const pt = (v) => {
            const a = world(...v).project(cam)
            return [(a.x + 1) * 800, (1 - a.y) * 450]
          }
          const route = (line, sw, color) => {
            ctx.beginPath()
            for (const [i, q] of line.entries()) ctx[i ? 'lineTo' : 'moveTo'](...pt(q))
            ctx.strokeStyle = color
            ctx.lineWidth = sw
            ctx.lineJoin = ctx.lineCap = 'round'
            ctx.stroke()
          }
          const dot = (v, r, color) => {
            ctx.beginPath()
            ctx.arc(...pt(v), r, 0, Math.PI * 2)
            ctx.fillStyle = color
            ctx.fill()
          }
          const band = split ? 11 : (1.2 * 900) / fov
          route(path, 3, '#1c665c66')
          route(visible, band, 'rgba(21,137,102,.23)')
          route(visible, 10, '#ffffffe6')
          route(visible, 5, '#075b44')
          dot(path[0], 10, '#ffffff')
          dot(path[0], 7, '#1b594b')
          dot(last, band / 2, '#06735377')
          dot(last, 10, '#fff')
          dot(last, 7, '#006748')
          if (index === 6)
            for (const z of routeData.zones.filter(
              (z) => z.floor === 3 && z.name !== 'Meeting room 1',
            )) {
              dot([...z.eye, 15], 7, '#fff')
              dot([...z.eye, 15], 4.7, '#0a8059')
            }
        }
        const x = 48,
          y = 754
        ctx.font = '640 33px DM'
        const w = Math.max(
          305,
          ctx.measureText(title).width + 56,
          ctx.measureText(loc).width * 0.58 + 50,
        )
        ctx.fillStyle = 'rgba(251,252,249,0.963)'
        ctx.shadowColor = '#14272127'
        ctx.shadowBlur = 24 * u
        ctx.shadowOffsetY = 3 * u
        ctx.beginPath()
        ctx.roundRect(x, y, w, 104, 13)
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.fillStyle = '#235648'
        ctx.font = '400 16px Plex'
        ctx.fillText(loc, x + 25, y + 34)
        ctx.fillStyle = '#183c30'
        ctx.font = '640 33px DM'
        ctx.fillText(title, x + 24, y + 77)
        ctx.restore()
        return { img: output.toDataURL('image/jpeg', 0.95).split(',')[1], pos, aim, fov }
      }
      return {
        gpu: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
        shots: shots.map(([seconds, loc, title]) => ({ seconds, loc, title })),
      }
    },
    { width, height, routeJSON: JSON.parse(readFileSync('dist/routes.json', 'utf8')) },
  )
  console.log(take, meta.gpu)
  const logfile = createWriteStream(dir + '/' + take + '.jsonl')
  writeFileSync(
    dir + '/' + take + '.json',
    JSON.stringify(
      {
        take,
        width,
        height,
        fps,
        subject: 'P03.11 East gallery circulation, 1.20 m plan trace and eye-level walk',
        recording:
          'Fixed-rate canvas capture with virtual camera in EC-LOCAL metres, no pointer, audio or input events. Each frame is recorded before advancing the camera.',
        ...meta,
      },
      null,
      2,
    ),
  )
  const ff = spawn(
    'ffmpeg',
    [
      '-nostdin',
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      '-vf',
      'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-preset',
      'fast',
      '-threads',
      '5',
      '-colorspace',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_primaries',
      'bt709',
      '-movflags',
      '+faststart',
      dir + '/' + take + '.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const done = once(ff, 'close')
  let frame = 0,
    start = performance.now()
  for (const [i, shot] of meta.shots.entries()) {
    if (isTest && Number(step) && i > 0 && i < 6) continue
    const n = isTest ? 5 : shot.seconds * fps
    for (let j = 0; j < n; j++) {
      const { img, ...pose } = await page.evaluate(([i, t]) => window.renderShot(i, t), [i, j / (n - 1)])
      const buf = Buffer.from(img, 'base64')
      if (isTest) writeFileSync(dir + '/' + take + '-' + String(frame).padStart(2, '0') + '.jpg', buf)
      if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain')
      logfile.write(
        JSON.stringify({
          take,
          frame,
          pts: frame / fps,
          clock: 'constant frame rate, seconds',
          shot: shot.title,
          ...pose,
        }) + '\n',
      )
      frame++
    }
    console.log(shot.title, frame, ((performance.now() - start) / 1000).toFixed(1) + 's')
  }
  logfile.end()
  ff.stdin.end()
  if ((await done)[0]) throw Error('encode failed')
} finally {
  await browser.close()
}
