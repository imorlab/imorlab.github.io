// Escena three.js de la portada-isla. Se importa de forma diferida: no debe entrar en el bundle
// principal ni ejecutarse durante el SSG.
import * as THREE from 'three'
import { readPalette } from '../three/toonKit'
import { createBuilder } from '../three/builder'
import { buildIsland } from './island'
import { buildPlaces } from './buildings'

const TILT = THREE.MathUtils.degToRad(36)
const MAX_TURN = 0.45
const smooth = (t) => THREE.MathUtils.smootherstep(t, 0, 1)
const NARROW = 640
// Zona del mundo que debe caber en el hueco reservado, en unidades de escena.
const WORLD = { target: new THREE.Vector3(0, 0.6, -0.4), width: 19.6, height: 13.6 }

/** Mancha de luz suave para farolas y ventanas de noche. */
function haloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.35)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

/**
 * @param {HTMLElement} stage  lienzo a sangre, detrás del texto
 * @param {HTMLElement} area   hueco de la maquetación donde debe quedar centrada la isla
 * @param {object} options
 * @param {boolean} options.reducedMotion  sin inercia ni transiciones
 * @param {(places: object) => void} options.onProject  caja y etiqueta en pantalla de cada edificio
 * @param {() => void} options.onLost      el navegador ha retirado el contexto WebGL
 */
export function createScene(stage, area, { reducedMotion = false, onProject = () => {}, onLost = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0' })
  stage.appendChild(renderer.domElement)
  renderer.domElement.addEventListener('webglcontextlost', onLost)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(20, 1, 1, 400)
  const b = createBuilder()
  const { own } = b

  const hemi = new THREE.HemisphereLight()
  const sun = new THREE.DirectionalLight()
  sun.position.set(-11, 17, 9)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 45 })
  sun.shadow.normalBias = 0.05
  scene.add(hemi, sun)

  const island = buildIsland(b, scene)
  const { places, update: updatePlaces } = buildPlaces(b, scene)
  const chimney = places.about.group.localToWorld(new THREE.Vector3(-1.15, 3.8, -0.55))
  const lantern = places.contact.group.localToWorld(new THREE.Vector3(0.5, 5.43, -0.5))

  // --- Luces de noche ---
  const night = new THREE.Group()
  scene.add(night)
  const haloMat = own(new THREE.SpriteMaterial({ map: own(haloTexture()), transparent: true, opacity: 0.5, depthWrite: false }))
  const halo = (position, size) => {
    const sprite = new THREE.Sprite(haloMat)
    sprite.position.copy(position)
    sprite.scale.setScalar(size)
    night.add(sprite)
  }
  island.lampPosts.forEach(([x, z]) => halo(new THREE.Vector3(x, 1.58, z), 1.5))
  halo(lantern, 3.4)
  const warm = [[-4.6, 1.6, 1.6, 7], [0.2, 1.8, -2.4, 9], [2.4, 2.2, 6.6, 7], [3.7, 1.9, 0.9, 5]].map(([x, y, z, reach]) => {
    const light = new THREE.PointLight('#ffffff', 0, reach, 1.2)
    light.position.set(x, y, z)
    scene.add(light)
    return light
  })
  // Haz del faro: se apaga hacia la punta con alfa por vértice.
  const beamGeometry = own(new THREE.ConeGeometry(1.1, 8, 24, 1, true).translate(0, -4, 0).rotateZ(Math.PI / 2))
  const alphas = new Float32Array(beamGeometry.attributes.position.count * 4).fill(1)
  for (let i = 0; i < beamGeometry.attributes.position.count; i++) alphas[i * 4 + 3] = beamGeometry.attributes.position.getX(i) > 4 ? 0 : 1
  beamGeometry.setAttribute('color', new THREE.BufferAttribute(alphas, 4))
  const beamMat = b.flat({ transparent: true, opacity: 0.3, vertexColors: true, depthWrite: false, side: THREE.DoubleSide })
  const beam = new THREE.Mesh(beamGeometry, beamMat)
  beam.position.copy(lantern)
  night.add(beam)

  // --- Edificio destacado: contorno del color de acento y un pequeño salto ---
  const state = {}
  const activeOutline = b.flat({ side: THREE.BackSide })
  // Mismo inflado por normales que el contorno del kit, algo más grueso.
  activeOutline.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.085;')
  }
  for (const key in places) {
    const outlines = places[key].group.children.filter((mesh) => mesh.material?.side === THREE.BackSide)
    state[key] = { level: 0, outlines, idle: outlines[0].material }
  }
  let active = null

  let palette
  function applyTheme() {
    palette = readPalette()
    b.paint(palette)
    island.paint(palette)
    activeOutline.color.copy(palette.highlight)
    haloMat.color.copy(b.bulb.color)
    beamMat.color.copy(b.bulb.color)
    night.visible = palette.dark
    warm.forEach((light) => {
      light.color.copy(palette.highlight)
      light.intensity = palette.dark ? 9 : 0
    })
    hemi.color.copy(palette.dark ? palette.accent : palette.paper).lerp(palette.paper, 0.5)
    hemi.groundColor.copy(palette.leaf)
    hemi.intensity = palette.dark ? 1.1 : 1.7
    sun.color.copy(palette.paper).lerp(palette.dark ? palette.accent : palette.highlight, palette.dark ? 0.35 : 0.06)
    sun.intensity = palette.dark ? 1.3 : 2.3
    wake()
  }

  // --- Cámara: el mundo se encuadra en `area`, aunque el lienzo ocupe toda la portada ---
  const view = { turn: 0, goal: 0, tilt: TILT, target: WORLD.target.clone(), zoom: 1 }
  let flight = null
  let frameInfo = null
  function measure() {
    const s = stage.getBoundingClientRect()
    const a = area.getBoundingClientRect()
    if (!s.width || !s.height) return
    // En móvil sobra alto: la isla se pega al texto y deja libre la franja del chatbot.
    const ah = a.width < NARROW ? Math.min(a.height, a.width) : a.height
    frameInfo = { w: s.width, h: s.height, aw: a.width, ah, left: a.left - s.left, top: a.top - s.top }
    renderer.setSize(s.width, s.height)
    camera.aspect = s.width / s.height
    camera.setViewOffset(s.width, s.height, s.width / 2 - frameInfo.left - a.width / 2, s.height / 2 - frameInfo.top - ah / 2, s.width, s.height)
    wake()
  }
  const baseScale = () => Math.min(frameInfo.aw / WORLD.width, frameInfo.ah / WORLD.height)
  const offset = new THREE.Vector3()
  function aim() {
    const { h } = frameInfo
    const pixelsPerUnit = baseScale() * view.zoom
    const distance = h / pixelsPerUnit / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    camera.position.copy(view.target).add(offset.setFromSphericalCoords(distance, Math.PI / 2 - view.tilt, view.turn))
    camera.near = Math.max(1, distance - 25)
    camera.far = distance + 40
    camera.lookAt(view.target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  const point = new THREE.Vector3()
  const toArea = (vector) => {
    vector.project(camera)
    return { x: ((vector.x + 1) / 2) * frameInfo.w - frameInfo.left, y: ((1 - vector.y) / 2) * frameInfo.h - frameInfo.top }
  }
  let lastPose = ''
  function project() {
    // Los enlaces solo se recolocan si se ha movido la cámara, no en cada fotograma.
    const pose = [...camera.position.toArray(), frameInfo.w, frameInfo.h, frameInfo.left, frameInfo.top].map((n) => n.toFixed(3)).join()
    if (pose === lastPose) return
    lastPose = pose
    const out = {}
    for (const key in places) {
      const { group, size, label, baseY } = places[key]
      const rest = group.matrixWorld.clone().makeRotationY(group.rotation.y).setPosition(group.position.x, baseY, group.position.z)
      let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
      for (let i = 0; i < 8; i++) {
        point.set(i & 1 ? size.max.x : size.min.x, i & 2 ? size.max.y : size.min.y, i & 4 ? size.max.z : size.min.z)
        const { x, y } = toArea(point.applyMatrix4(rest))
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
      const at = toArea(point.copy(label).applyMatrix4(rest))
      out[key] = { left, top, width: right - left, height: bottom - top, labelX: at.x - left, labelY: at.y - top }
    }
    onProject(out)
  }

  // --- Bucle: se para si no hay nada que mover, si la portada no se ve o si la pestaña está oculta ---
  let playing = false
  let onScreen = true
  let frame = 0
  let last = 0
  let clock = 6 // la furgoneta y el velero ya están a la vista en el primer fotograma

  function draw() {
    island.update(clock, chimney)
    updatePlaces(clock)
    beam.rotation.y = clock * 0.5
    for (const key in places) {
      const { group, baseY } = places[key]
      group.scale.setScalar(1 + state[key].level * 0.07)
      group.position.y = baseY + state[key].level * 0.12
      // Las puertas se entreabren al destacar el edificio y se abren del todo al entrar
      if (places[key].leaf) places[key].leaf.rotation.y = -Math.max(state[key].level * 0.4, flight?.key === key ? smooth(flight.t * 1.6) * 1.9 : 0)
    }
    aim()
    renderer.render(scene, camera)
    if (!flight) project()
  }

  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    let moving = playing
    if (playing) clock += dt

    const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 11)
    for (const key in state) {
      const goal = key === active ? 1 : 0
      const gap = goal - state[key].level
      state[key].level = Math.abs(gap) < 0.004 ? goal : state[key].level + gap * ease
      moving ||= state[key].level !== goal
    }
    const turnGap = view.goal - view.turn
    view.turn = Math.abs(turnGap) < 0.0005 ? view.goal : view.turn + turnGap * ease
    moving ||= view.turn !== view.goal

    if (flight) {
      flight.t = Math.min(1, flight.t + dt / flight.duration)
      // Arranca y frena despacio; encara la puerta un poco antes de llegar a ella
      const k = smooth(flight.t * 1.15)
      view.target.lerpVectors(WORLD.target, flight.to, k)
      view.turn = view.goal = flight.turn + (flight.facing - flight.turn) * k
      view.tilt = TILT + (flight.tilt - TILT) * k
      view.zoom = flight.zoom ** smooth(flight.t)
      if (flight.t < 1) moving = true
    }
    draw()
    frame = moving && onScreen && !document.hidden ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (frame || !palette || !frameInfo || !onScreen || document.hidden) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const resizeObserver = new ResizeObserver(measure)
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    wake()
  })
  const themeObserver = new MutationObserver(applyTheme)

  measure()
  applyTheme()
  resizeObserver.observe(stage)
  resizeObserver.observe(area)
  visibility.observe(stage)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', wake)

  return {
    setPlaying(value) {
      playing = value
      wake()
    },
    highlight(key) {
      if (key === active) return
      active = key
      for (const name in state) state[name].outlines.forEach((mesh) => (mesh.material = name === key ? activeOutline : state[name].idle))
      wake()
    },
    turn(delta) {
      view.goal = THREE.MathUtils.clamp(view.goal + delta, -MAX_TURN, MAX_TURN)
      wake()
    },
    flyTo(key, duration) {
      const { door, entry, group } = places[key]
      flight = {
        key,
        t: 0,
        duration,
        to: group.localToWorld(new THREE.Vector3(...door)),
        turn: view.turn,
        facing: entry[0],
        tilt: entry[1],
        // Al llegar, una unidad de escena (la altura de una puerta) ocupa casi media pantalla
        zoom: (window.innerHeight * 0.45) / baseScale()
      }
      wake()
      // Punto de la ventana donde queda la puerta: el centro del hueco de la isla
      const { left, top, width } = area.getBoundingClientRect()
      return { x: left + width / 2, y: top + frameInfo.ah / 2 }
    },
    dispose() {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibility.disconnect()
      themeObserver.disconnect()
      document.removeEventListener('visibilitychange', wake)
      renderer.domElement.removeEventListener('webglcontextlost', onLost)
      b.dispose()
      sun.shadow.map?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
}
