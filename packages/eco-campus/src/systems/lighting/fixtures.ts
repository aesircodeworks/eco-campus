import * as T from 'three'
import { Batch, group, ring, tube } from '../../three/primitives.js'
import { railPath } from '../../architecture/buildings/B01/stairs.js'
import { lamps, railRadii, type Lamp } from './lamps.js'
import { plates, type Mode } from '../../core/site.js'
import { circuits, type Circuit, type Lighting } from './solar.js'
import type { campus } from '../../campus.js'

const span = 64
const channel: Record<Lamp['kind'], number> = {
  Pendant: 1,
  Downlight: 2,
  'Grazing light': 3,
  Uplight: 4,
  Planter: 5,
  Canopy: 6,
  Step: 0,
}

// Bin lights into one-metre cells per storey so the shader samples only the
// fixtures with overlapping footprints. Continuous strips are evaluated separately.
export function lampGrid() {
  const bins = Array.from({ length: span * span * plates.length }, () => [] as Lamp[])
  for (const lamp of lamps) {
    const { x, y, floor, reach } = lamp
    if (!reach) continue
    for (let a = Math.floor(x - reach); a <= Math.floor(x + reach); a++)
      for (let b = Math.floor(y - reach); b <= Math.floor(y + reach); b++) {
        const dx = Math.max(0, Math.abs(a + 0.5 - x) - 0.5),
          dy = Math.max(0, Math.abs(b + 0.5 - y) - 0.5)
        if (dx * dx + dy * dy < reach * reach)
          bins[(floor * span + b + span / 2) * span + a + span / 2].push(lamp)
      }
  }
  const slots = Math.max(...bins.map((bin) => bin.length))
  const data = new Float32Array(bins.length * slots * 4)
  bins.forEach((bin, i) =>
    bin.forEach(({ x, y, z, kind }, j) => data.set([x, y, z, channel[kind]], (i * slots + j) * 4)),
  )
  const map = new T.DataTexture(data, span * slots, span * plates.length, T.RGBAFormat, T.FloatType)
  map.needsUpdate = true
  return { map, slots }
}

function fittings(model: ReturnType<typeof campus>) {
  const materials = new Map<Circuit, T.MeshBasicMaterial>()
  const extras: T.Group[] = []
  const pendants = new Set<T.MeshBasicMaterial>()
  model.root.traverse((n) => {
    if (n instanceof T.Mesh && n.material.name === 'Gallery pendant') pendants.add(n.material)
  })
  for (const circuit of Object.keys(circuits) as Circuit[]) {
    const m = new T.MeshBasicMaterial({ color: 0xfff5cc })
    materials.set(circuit, m)
    for (const [i, level] of model.levels.entries()) {
      const list = lamps.filter((l) => l.floor === i && l.circuit === circuit)
      if (!list.length && circuit !== 'tree') continue
      const p = circuit === 'rooms' ? level.getObjectByName('overhead')! : level
      const g = group(p, 'Lighting · ' + circuit)
      const b = new Batch(g)
      extras.push(g)
      for (const l of list) {
        const { x, y, angle: a } = l,
          z = l.z - plates[i].z
        switch (l.kind) {
          case 'Step':
            b.box(m, x, y, z, 1.71, 0.022, 0.023, a)
            break
          case 'Canopy':
            b.box(m, x, y, z, 0.76, 0.072, 0.024, a)
            break
          case 'Grazing light':
            b.box(m, x, y, z, 0.11, 0.42, 0.042, a)
            break
          case 'Planter':
            b.box(m, x, y, z, 0.04, 0.245, 0.045, a)
            break
          case 'Uplight':
            b.post(m, x, y, z - 0.07, 0.13, 0.074)
            break
          case 'Downlight':
            b.post(m, x, y, z - 0.025, 0.176, 0.035)
            break
        }
      }
      b.finish()
      if (circuit === 'steps')
        for (const r of railRadii) tube(g, m, railPath(r, 0.879, false), 0.015)
      if (circuit === 'tree') ring(g, m, 0, 0, 0.101, 8.201, 0.215, 0.031)
      g.traverse((obj) => {
        obj.castShadow = false
        obj.receiveShadow = false
        obj.raycast = () => {}
      })
      g.userData.circuit = circuit
    }
  }
  const warm = new T.Color().setRGB(3.4, 2.18, 1.07)
  return (s: Lighting, mode: Mode, power: number) => {
    for (const g of extras) {
      const c = g.userData.circuit as Circuit
      g.visible =
        power > 0 &&
        s.enabled[c] &&
        mode !== 'tree' &&
        (c !== 'garden' || mode !== 'landscape' || model.outdoor.state.beds) &&
        (c !== 'entry' || !['orbit', 'plan', 'landscape'].includes(mode))
    }
    for (const [c, m] of materials) {
      m.color.setHex(0x777776).lerp(warm, s.enabled[c] ? power : 0)
    }
    for (const m of pendants) {
      if (s.studio) m.color.setHex(0xfffaf0)
      else m.color.setHex(0x797d80).lerp(warm, s.enabled.rooms ? power : 0)
    }
  }
}

const functions = (slots: number) => `
  varying vec3 ecPosition;
  uniform sampler2D ecGrid;
  uniform vec4 ecCircuits;
  uniform float ecEntries, ecExposure;

  vec3 lampLight(vec3 p, vec3 n) {
    if(max(max(ecCircuits.r,ecCircuits.g),max(ecCircuits.b,ecCircuits.a))+ecEntries<=0.) return vec3(0.);
    float r=length(p.xy);
    if(r>30. || p.z<-.07 || p.z>36.1)return vec3(0.);
    float power=0.;
    float level=clamp(floor((p.z+.06)/5.),0.,4.);
    float h=p.z-level*5.;
    ivec2 tile=ivec2(floor(p.xy)+32.);
    tile.y+=int(level)*64;
    tile.x*=${slots};
    if(p.z<23.)for(int j=0;j<${slots};j++) {
      vec4 lamp=texelFetch(ecGrid,tile+ivec2(j,0),0);
      if(lamp.w<.5) break;
      vec3 toLamp=lamp.xyz-p;
      float d=length(toLamp.xy);
      float facing=max(0.,dot(n,normalize(toLamp)));
      float fall;
      // Pendant and ceiling reflectors, shielded façade grazers and canopies.
      if(lamp.w==1. || lamp.w==2.){
        float radius=lamp.w==1.?4.5:4.6;
        fall=1.-smoothstep(.05,radius/(1.+.65*max(0.,1.-abs(toLamp.z)/3.5)),d);
        power+=ecCircuits.r*fall*fall*(.19+facing*.63)*(.34+.66*smoothstep(-.15,.2,toLamp.z));
      }else if(lamp.w==3. || lamp.w==6.){
        fall=1.-smoothstep(.0,lamp.w==3.?2.35:3.4,d);
        power+=ecEntries*fall*fall*(.26+.84*facing);
      }else if(lamp.w==4.){
        fall=1.-smoothstep(.15,3.1,d);
        power+=ecCircuits.g*fall*fall*(.57+.62*facing);
      }else{
        fall=1.-smoothstep(.08,2.2,d);
        power+=ecCircuits.a*fall*fall*(.52+.8*facing)*(1.-smoothstep(.3,2.,abs(toLamp.z)));
      }
    }
    // Inward grazing light from the gallery edge and uplight on the trunk.
    float rim=exp(-1.75*abs(r-8.1)-1.8*abs(h));
    float wood=(1.-smoothstep(1.1,5.,r))*(1.-smoothstep(2.,22.,p.z));
    float facing=dot(n.xy,p.xy/max(.01,r));
    power+=ecCircuits.g*(.93*rim+wood*(.15+.49*max(0.,facing)) + .18*(1.-smoothstep(2.,13.,r))*smoothstep(16.,22.,p.z));
    // Work in the pitch of the stair, including the extended half landing.
    if(p.x>0. && r>8. && r<11.){
      float t=(atan(p.y,p.x)+.54)*31./1.08;
      float run=t-clamp(t-14.,0.,3.);
      float grade=run*5./28.;
      float z=mod(p.z-grade+2.5,5.)-2.5;
      float across=abs(r-9.41);
      float flight=smoothstep(-1.,.3,t)*(1.-smoothstep(30.7,32.,t))*(1.-smoothstep(.82,1.15,across));
      power+=ecCircuits.b*flight*exp(-2.4*abs(z-.17))*(.39+.52*across);
    }
    return vec3(1.,.665,.334)*power;
  }
`

export function architecturalLighting(model: ReturnType<typeof campus>) {
  const show = fittings(model)
  const { map, slots } = lampGrid()
  const uniforms = {
    ecGrid: { value: map },
    ecCircuits: { value: new T.Vector4(0, 0, 0, 0) },
    ecEntries: { value: 0 },
    ecExposure: { value: 0 },
  }
  // Shader callbacks capture this campus's controls. Keep them off the shared palette.
  const shaders = new Map<T.Material, T.Material>()
  model.root.traverse((n) => {
    if (!(n instanceof T.Mesh)) return
    const source = n.material
    if (!(source instanceof T.MeshLambertMaterial || source instanceof T.MeshPhongMaterial)) return
    const previous = shaders.get(source)
    if (previous) {
      n.material = previous
      return
    }
    const m = source.clone()
    shaders.set(source, m)
    n.material = m
    m.customProgramCacheKey = () => 'eco-light-' + slots
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader =
        'varying vec3 ecPosition;\n' +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `
        #include <worldpos_vertex>
        ecPosition = vec3(worldPosition.x, -worldPosition.z, worldPosition.y);
      `,
        )
      shader.fragmentShader =
        functions(slots) +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        if(ecExposure>.5) {
          float direct=reflectedLight.directDiffuse.g/max(.001,diffuseColor.g);
          vec3 shade=vec3(.205,.325,.43);
          vec3 lit=mix(vec3(.89,.56,.19),vec3(1.,.81,.36),clamp(direct,0.,1.));
          outgoingLight=mix(shade,lit,smoothstep(.012,.12,direct))*(.33+.65*diffuseColor.rgb)*(.72+.28*abs(normal.z));
        }else{
          vec3 wn=inverseTransformDirection(normal,viewMatrix);
          outgoingLight+=diffuseColor.rgb*lampLight(ecPosition,vec3(wn.x,-wn.z,wn.y));
        }
        #include <opaque_fragment>
      `,
        )
    }
  })
  function update(s: Lighting, mode: Mode, power: number) {
    show(s, mode, power)
    const active = (c: Circuit) => (s.enabled[c] ? power : 0)
    const tree = mode === 'tree'
    uniforms.ecCircuits.value.set(
      tree ? 0 : active('rooms'),
      active('tree'),
      tree ? 0 : active('steps'),
      tree || (mode === 'landscape' && !model.outdoor.state.beds) ? 0 : active('garden'),
    )
    uniforms.ecEntries.value = tree ? 0 : active('entry')
    uniforms.ecExposure.value = Number(!s.studio && s.exposure)
  }
  function dispose() {
    map.dispose()
    for (const material of shaders.values()) material.dispose()
    shaders.clear()
  }
  return { update, dispose }
}
