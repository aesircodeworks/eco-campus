import * as T from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'

export function campusScene(canvas: HTMLCanvasElement) {
  const scene = new T.Scene()
  const light = studio(scene, canvas)
  const model = createCampus()
  scene.add(model.root)
  return { scene, light, model }
}

export function studio(scene: T.Scene, canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const fill = new T.HemisphereLight(0xf2f7ff, 0xe2dfd6, 1.87)
  const sun = new T.DirectionalLight(0xfff7ed, 2.05)
  sun.position.set(-82, 114, 49)
  sun.castShadow = true
  const mobile = matchMedia('(pointer:coarse)').matches
  const quality = Math.min(mobile ? 2048 : 4096, renderer.capabilities.maxTextureSize)
  sun.shadow.mapSize.set(quality, quality)
  Object.assign(sun.shadow.camera, {
    left: -124,
    right: 124,
    top: 124,
    bottom: -124,
    near: 1,
    far: 320,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00016
  sun.shadow.normalBias = 0.061
  sun.shadow.radius = 3
  scene.add(fill, sun)
  scene.background = new T.Color(0xe8ecea)
  const fog = new T.FogExp2(0xf0f2f1, 0)
  scene.fog = fog
  // A depth-based contact pass gives the untextured clay model recess shadows.
  // Opposed samples cancel on flat and sloping faces. Convert the linear color once.
  const depthTexture = new T.DepthTexture(1, 1, T.UnsignedInt248Type)
  depthTexture.format = T.DepthStencilFormat
  const surface = new T.WebGLRenderTarget(1, 1, { depthTexture, stencilBuffer: true, samples: 4 })
  const sky = { value: new T.Vector2() }
  const uniforms = {
    sky,
    colorMap: { value: surface.texture },
    depthMap: { value: surface.depthTexture },
    texel: { value: new T.Vector2() },
    unit: { value: 1 },
    clip: { value: new T.Vector2() },
    perspective: { value: false },
  }
  const post = new T.Scene()
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec2 vUv;
   void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 vUv;
    uniform sampler2D colorMap,depthMap;
    uniform vec2 texel,clip,sky;
    uniform float unit;
    uniform bool perspective;
    float eye(vec2 p){
      float z=texture2D(depthMap,p).x;
      if(perspective)return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
      return mix(clip.x,clip.y,z);
    }
    float pairOcclusion(float a,float b,float radius){
      // Suppress false contacts across the silhouette of a foreground object.
      float distanceFalloff=1.-smoothstep(1.,3.4,max(abs(a),abs(b)));
      return max(0.,clamp(a/radius,-1.,1.)+clamp(b/radius,-1.,1.)-.125)*distanceFalloff;
    }
    void main(){
     vec3 base=texture2D(colorMap,vUv).rgb;
     float distanceZ=eye(vUv);
     float px=unit*(perspective?distanceZ:1.);
     float occ=0.;
     float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
     for(int i=0;i<16;i++){
       float t=(float(i)+.5)/16.;
       float angle=t*61.7+jitter*3.14159;
       float radius=clamp(2.28*t*t/px,1.35,32.);
       vec2 offset=texel*vec2(cos(angle),sin(angle))*radius;
       float u=distanceZ-eye(vUv+offset);
       float v=distanceZ-eye(vUv-offset);
       occ+=pairOcclusion(u,v,px*radius);
     }
     // The sky changes with solar time but stays uniform across the viewport.
     if(texture2D(depthMap,vUv).x>=.999999) {
       base += vec3(.028,.039,.07)*sky.x*.5 + vec3(.36,.134,.04)*sky.y*.25;
     }
     gl_FragColor=vec4(base*exp(-.079*occ),1.);
     #include <colorspace_fragment>
    }`,
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), material))
  function resize(w: number, h: number) {
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt((mobile ? 1500000 : 3400000) / (w * h)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    surface.setSize(canvas.width, canvas.height)
    uniforms.texel.value.set(1 / canvas.width, 1 / canvas.height)
  }
  let prepass: (() => void) | undefined
  function draw(
    camera: T.PerspectiveCamera | T.OrthographicCamera,
    fullSite: boolean,
    siteSpan = 124,
  ) {
    const span = fullSite
      ? siteSpan
      : camera instanceof T.PerspectiveCamera
        ? 64
        : camera.top > 40
          ? 82
          : 42
    if (sun.shadow.camera.right !== span) {
      Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span })
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.normalBias = span * 0.00048
      sun.shadow.bias = -span * 0.00000135
      renderer.shadowMap.needsUpdate = true
    }
    const perspective = camera instanceof T.PerspectiveCamera
    fog.density = perspective ? 0.0045 : 0
    uniforms.clip.value.set(camera.near, camera.far)
    uniforms.perspective.value = perspective
    uniforms.unit.value =
      (perspective
        ? 2 * Math.tan((camera.fov * Math.PI) / 360)
        : (camera.top - camera.bottom) / camera.zoom) / surface.height
    if (renderer.shadowMap.needsUpdate) prepass?.()
    renderer.setRenderTarget(surface)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(post, ortho)
  }
  return {
    renderer,
    fill,
    fog,
    sky,
    beforeShadow: (fn?: () => void) => {
      prepass = fn
    },
    sun,
    resize,
    draw,
    dispose() {
      surface.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
    relight: () => {
      renderer.shadowMap.needsUpdate = true
    },
  }
}
