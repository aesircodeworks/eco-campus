import * as T from 'three'
import {
  domeImage,
  domePlan,
  type createPresentationDome,
} from '@aesircodeworks/eco-campus/destination'

// Flying rivers. Sample the dome direction in local space so the drawing stays registered
// to the shell under a camera move. Periodic functions of x/y keep the seam invisible.
const sky = `
uniform float seconds;
varying vec3 vPoint;
void main() {
  vec3 p = normalize(vPoint);
  vec2 u = p.xy;
  float z = p.z;
  float t = seconds*.16;
  vec3 deep = vec3(.011,.048,.063);
  vec3 haze = vec3(.47,.73,.67);
  vec3 col = mix(haze,deep,smoothstep(.18,.98,z));
  float sun = length(p - normalize(vec3(-.69,.38,.65)));
  col += vec3(.93,.85,.61)*(1.-smoothstep(.112,.115,sun)+.18*exp(-sun*6.));
  // Forest ridges, successively darker towards the garden.
  for(int i=0;i<5;i++) {
    float k=float(i);
    float edge=.47-.063*k + .047*sin(7.*u.x + k*4. + 6.*u.y)
              + .036*cos(12.*u.y-4.*u.x+k)+.014*sin(37.*u.x+29.*u.y+k*4.);
    col=mix(col,mix(vec3(.18,.39,.34),deep,k*.24),1.-smoothstep(edge-.002,edge+.002,z));
  }
  // A band of vapour moves over the canopy. The leading pulses follow the same streamlines.
  float elevation=z+.085*cos(u.x*4.5+t)+.052*sin(6.*u.y+u.x-t);
  for(int i=0;i<14;i++){
    float k=float(i);
    float y=elevation-.58-.018*k+.033*sin(4.*u.x-3.*u.y-t+.31*k);
    float line=1.-smoothstep(.0004,max(.0018,fwidth(y)*1.4),abs(y));
    float pulse=pow(.5+.5*cos(10.*u.y+6.*u.x-4.*t+k*.54),18.);
    col+=vec3(.63,.9,.89)*line*(.24+pulse);
  }
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`
const floor = `
uniform float seconds;
varying vec3 vPoint;
void main(){
  vec2 p=vPoint.xy/${domePlan.stage};
  float v=p.x+.14*cos(4.*p.y)+.07*sin(8.*p.y-.8)+.018*cos(15.*p.y);
  float channel=abs(v)-.063-.018*sin(12.*p.y);
  float trace=abs(fract(9.*channel+.22*cos(7.*p.y-5.*p.x))-.5);
  vec3 earth=mix(vec3(.13,.29,.27),vec3(.63,.79,.69),smoothstep(.04,.93,channel));
  earth+=.24*(1.-smoothstep(.0,.085,trace));
  float ripple=pow(.5+.5*sin(p.y*31.-seconds*3.+v*16.),3.);
  vec3 river=vec3(.4,.82,.94)+.28*ripple;
  gl_FragColor=vec4(mix(river,earth,smoothstep(-.006,.006,channel)),1.);
  #include <colorspace_fragment>
}`

export function projection(dome: ReturnType<typeof createPresentationDome>) {
  const seconds = { value: 0 }
  const material = (fragmentShader: string, side: T.Side) =>
    new T.ShaderMaterial({
      uniforms: { seconds },
      side,
      fragmentShader,
      vertexShader: `varying vec3 vPoint;
    void main(){ vPoint=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    })
  const screen = material(sky, T.BackSide)
  const films = [dome.front, dome.rear].map((group, i) => {
    const shape = new T.SphereGeometry(
      domeImage.shell,
      48,
      24,
      i * Math.PI,
      Math.PI,
      0,
      Math.acos(domeImage.spring),
    ).rotateX(Math.PI / 2)
    const film = new T.Mesh(shape, screen)
    group.add(film)
    return film
  })
  const map = new T.Mesh(new T.CircleGeometry(domeImage.floor, 120), material(floor, T.FrontSide))
  map.position.z = domeImage.height
  dome.root.add(map)
  function show(on: boolean) {
    for (const film of films) film.visible = on
    map.visible = on
    dome.pane.color.set(on ? 0x556e69 : 0xcce0dd)
    dome.pane.opacity = on ? 0.77 : 0.15
  }
  return {
    show,
    seconds,
    dispose() {
      for (const m of [...films, map]) {
        m.removeFromParent()
        m.geometry.dispose()
      }
      map.material.dispose()
      screen.dispose()
    },
  }
}
