import { createCampus } from '@aesircodeworks/eco-campus'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const campus = createCampus({ people: false })
const scene = new THREE.Scene()
const sun = new THREE.DirectionalLight(0xfff7ed, 2.05)
sun.position.set(-82, 114, 49)
scene.background = new THREE.Color(0xe8ecea)
scene.add(campus.root, sun, new THREE.HemisphereLight(0xf2f7ff, 0xe2dfd6, 1.87))

const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 500)
camera.position.set(65, 48, 87)
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
document.body.append(renderer.domElement)
const controls = new OrbitControls(camera, renderer.domElement)
controls.target.set(0, 9, 0)
controls.maxPolarAngle = Math.PI * 0.48
controls.update()
const render = () => renderer.render(scene, camera)
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  render()
}
controls.addEventListener('change', render)
window.addEventListener('resize', resize)
resize()
window.addEventListener('pagehide', event => {
  if (event.persisted) return
  window.removeEventListener('resize', resize)
  controls.dispose()
  campus.dispose()
  renderer.dispose()
})
