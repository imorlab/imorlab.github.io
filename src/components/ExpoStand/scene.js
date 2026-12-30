// Escena three.js del stand por capas. Se importa de forma diferida desde el componente:
// three.js no debe entrar en el bundle principal ni ejecutarse durante el SSG.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createToonKit, readPalette } from '../three/toonKit'

const { degToRad, clamp, lerp } = THREE.MathUtils

const WALL = 3.4
const AZIMUTH = 43
const TILT = 31

// De abajo arriba. `lift`: altura con las capas separadas. `anchor`: sitio de su número.
// `view`: a qué mira la cámara al elegirla y qué ancho y alto deben caber.
const LAYERS = {
  base: { lift: 0, anchor: [4.2, 0, 4.2], view: { target: [0, 0, 0], width: 12.6, height: 9.5 } },
  web: { lift: 1.3, anchor: [-3.95, WALL + 0.2, 3.9], view: { target: [-2.6, 2.3, 0], width: 9.5, height: 8 } },
  tickets: { lift: 7.2, anchor: [-3, 1.9, 2.4], view: { target: [-1.5, 1, 2.4], width: 6, height: 6 } },
  map: { lift: 8, anchor: [3.7, 1.35, -0.5], view: { target: [1.7, 0.9, 0.7], width: 6.6, height: 6.2 } },
  office: { lift: 7.1, anchor: [4, WALL + 1.7, -3.4], view: { target: [0.2, WALL + 1, -2.6], width: 9.5, height: 7 } }
}
const KEYS = Object.keys(LAYERS)

// Cuánto sube cada capa al elegir una, para que la pieza quede despejada incluso con el stand montado.
const RISE = {
  base: { web: 1.3, tickets: 1.3, map: 1.3, office: 1.3 },
  web: { web: 0.4, office: 2.4 },
  tickets: { tickets: 0.6 },
  map: { map: 0.6 },
  office: { office: 0.9 }
}

const easeOut = (t) => 1 - (1 - t) ** 3
/** Avance de la pieza `i` de `n` dentro de una animación escalonada (0 a 1). */
const stagger = (t, i, n) => clamp(t * 2 - i / n, 0, 1)
/** Altura relativa de la capa `i`: se posan de una en una, de abajo arriba, y caen acelerando. */
function fall(explode, i) {
  if (i === 0) return 0
  const x = clamp((explode - 0.6 + (i - 1) * 0.2) / 0.4, 0, 1)
  return 1 - (1 - x) ** 2
}

/** Banda en zigzag para el rótulo. */
function zigzagGeometry(length, height, thickness, peaks) {
  const line = Array.from({ length: peaks * 2 + 1 }, (_, i) => [(i / (peaks * 2) - 0.5) * length, i % 2 ? height : 0])
  const points = [...line.map(([x, y]) => new THREE.Vector2(x, y + thickness)), ...line.reverse().map(([x, y]) => new THREE.Vector2(x, y))]
  return new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: 0.24, bevelEnabled: false })
}

/** Entrada con sus dos muescas laterales. */
function ticketGeometry() {
  const [w, h, r] = [0.5, 0.31, 0.09]
  const shape = new THREE.Shape()
  shape.moveTo(-w, -h).lineTo(w, -h).lineTo(w, -r)
  shape.absarc(w, 0, r, -Math.PI / 2, Math.PI / 2, true)
  shape.lineTo(w, h).lineTo(-w, h).lineTo(-w, r)
  shape.absarc(-w, 0, r, Math.PI / 2, -Math.PI / 2, true)
  return new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 6 })
}

/**
 * @param {HTMLElement} container
 * @param {object} options
 * @param {boolean} options.reducedMotion  los cambios se aplican al instante
 * @param {number} options.explode         0 = montado, 1 = separado
 * @param {(positions: object) => void} options.onProject  posición en pantalla del número de cada capa
 * @param {(value: number) => void} options.onExplode      separación actual durante una animación
 * @param {() => void} options.onDrag      el visitante ha girado la maqueta
 */
export function createScene(container, { reducedMotion = false, explode = 0, onProject = () => {}, onExplode = () => {}, onDrag = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // Fuera del flujo: un canvas nace con 300 px de ancho y ensancharía la página en móvil.
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0' })
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(18, 1, 1, 200)
  const kit = createToonKit()
  const { own, mats, geometry, add, box, cylinder, ball } = kit

  const hemi = new THREE.HemisphereLight('#ffffff', '#8aa39c', 1.6)
  const sun = new THREE.DirectionalLight('#fff6e6', 2.2)
  sun.position.set(6, 24, 13)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 11, bottom: -9, near: 1, far: 45 })
  sun.shadow.normalBias = 0.04
  scene.add(hemi, sun)

  const layers = {}
  for (const key of KEYS) {
    layers[key] = new THREE.Group()
    scene.add(layers[key])
  }
  const flat = { outline: false, cast: false }

  // --- 1 · Tarima ---
  const { base } = layers
  box(base, [8.4, 0.3, 8.4], mats.accent, [0, -0.25, 0])
  box(base, [8, 0.35, 8], mats.soil, [0, -0.57, 0])
  const tiles = []
  for (let x = 0; x < 4; x++) {
    for (let z = 0; z < 4; z++) {
      const tile = box(base, [2, 0.1, 2], (x + z) % 2 ? mats.ground : mats.bodyAlt, [x * 2 - 3, -0.05, z * 2 - 3], { cast: false })
      tile.userData.order = x + z
      tiles.push(tile)
    }
  }
  box(base, [2.6, 0.3, 0.8], mats.bodyAlt, [2.2, -0.6, 4.6])

  // --- 2 · Paredes, rótulo y un panel por idioma ---
  const { web } = layers
  box(web, [0.2, WALL, 7.9], mats.body, [-3.85, WALL / 2, 0])
  box(web, [7.7, WALL, 0.2], mats.body, [0.1, WALL / 2, -3.85])
  box(web, [0.06, 0.24, 7.6], mats.accent, [-3.73, 0.14, 0.1], flat)
  box(web, [7.5, 0.24, 0.06], mats.accent, [0.1, 0.14, -3.73], flat)
  // El pilar es de esta capa: así la oficina se separa como una bandeja limpia.
  box(web, [0.2, WALL, 0.2], mats.bodyAlt, [3.8, WALL / 2, -1.75])
  const panels = Array.from({ length: 5 }, (_, i) => {
    const panel = new THREE.Group()
    panel.position.set(-3.7, 1.85, 3.2 - i * 1.12)
    web.add(panel)
    box(panel, [0.1, 2.1, 0.92], mats.paper, [0, 0, 0])
    box(panel, [0.04, 0.22, 0.92], mats.belt, [0.06, 0.94, 0], flat)
    box(panel, [0.04, 0.7, 0.72], i % 2 ? mats.accent : mats.highlight, [0.06, 0.38, 0], flat)
    for (const [y, w] of [[-0.18, 0.72], [-0.4, 0.72], [-0.62, 0.4]]) box(panel, [0.04, 0.09, w], mats.bodyAlt, [0.06, y, (0.72 - w) / 2], flat)
    return panel
  })
  const sign = add(web, geometry('zigzag', () => zigzagGeometry(5.4, 0.65, 0.42, 5)), mats.highlight, [-3.97, WALL + 0.3, 0.9])
  sign.rotation.y = Math.PI / 2
  for (const z of [-1.2, 0.9, 3]) box(web, [0.1, 0.5, 0.1], mats.belt, [-3.85, WALL + 0.2, z])
  // Expositor con el dossier y el manual
  box(web, [1.5, 1.9, 0.3], mats.bodyAlt, [-1.4, 1, -3.55])
  for (const y of [0.5, 1.05, 1.6]) for (const x of [-1.85, -1.4, -0.95]) box(web, [0.32, 0.4, 0.05], y === 1.05 ? mats.accent : mats.paper, [x, y, -3.37], flat)
  box(web, [1.2, 2.3, 0.1], mats.bodyAlt, [1.6, 1.15, -3.72])
  ball(web, 0.08, mats.highlight, [2, 1.15, -3.62], flat)

  // --- 3 · Mostrador, TPV y las tres modalidades de entrada ---
  const tickets = new THREE.Group()
  tickets.position.set(-1.55, 0, 2.55)
  layers.tickets.add(tickets)
  box(tickets, [3.3, 1, 0.9], mats.body, [0, 0.5, 0])
  box(tickets, [3.6, 0.16, 1.2], mats.accent, [0, 1.08, 0])
  const ticket = geometry('ticket', ticketGeometry)
  const front = add(tickets, ticket, mats.highlight, [0, 0.5, 0.45])
  box(front, [0.03, 0.4, 0.03], mats.paper, [0.22, 0, 0.07], flat)
  const samples = [mats.highlight, mats.paper, mats.accent].map((material, i) => {
    const sample = add(tickets, ticket, material, [-1.42 + i * 0.64, 1.43, 0.38 - i * 0.42])
    sample.rotation.y = 0.7
    sample.scale.setScalar(0.76)
    box(sample, [0.03, 0.4, 0.03], mats.belt, [0.22, 0, 0.07], flat)
    return sample
  })
  const terminal = new THREE.Group()
  terminal.position.set(1.35, 1.16, -0.05)
  terminal.rotation.set(-0.35, 0.5, 0, 'YXZ')
  tickets.add(terminal)
  box(terminal, [0.62, 0.95, 0.24], mats.body, [0, 0.48, 0])
  box(terminal, [0.46, 0.3, 0.03], mats.belt, [0, 0.72, 0.13], flat)
  for (let i = 0; i < 9; i++) box(terminal, [0.11, 0.08, 0.03], mats.bodyAlt, [-0.15 + (i % 3) * 0.15, 0.44 - Math.floor(i / 3) * 0.13, 0.13], flat)
  const card = box(terminal, [0.42, 0.5, 0.04], mats.highlight, [0, 1.05, 0])

  // --- 4 · Mesa con el plano: 47 stands ---
  const map = new THREE.Group()
  map.position.set(1.75, 0, 0.75)
  layers.map.add(map)
  for (const x of [-1.6, 1.6]) for (const z of [-1.15, 1.15]) box(map, [0.16, 0.9, 0.16], mats.belt, [x, 0.45, z])
  box(map, [3.9, 0.16, 3], mats.bodyAlt, [0, 0.92, 0])
  box(map, [3.7, 0.04, 2.8], mats.paper, [0, 1.02, 0], flat)
  const stands = []
  for (const [z, count] of [[-1.12, 10], [-0.42, 9], [-0.02, 9], [0.68, 9], [1.08, 10]]) {
    for (let i = 0; i < count; i++) {
      const n = stands.length
      const material = n === 24 ? mats.highlight : (n * 7) % 5 < 2 ? mats.bodyAlt : mats.accent
      const stand = box(map, [0.29, 1, 0.33], material, [(i - (count - 1) / 2) * 0.355, 1.04, z], { cast: false })
      stand.userData.height = 0.2 + ((n * 5) % 4) * 0.08
      stands.push(stand)
    }
  }

  // --- 5 · Oficina: panel de administración y archivo de facturas ---
  const office = new THREE.Group()
  office.position.set(0, WALL, -2.8)
  layers.office.add(office)
  box(office, [8.1, 0.24, 2.5], mats.accent, [0, 0.12, 0])
  box(office, [7.8, 0.06, 2.2], mats.ground, [0, 0.26, 0], flat)
  for (let x = -3.9; x <= 3.95; x += 1.3) box(office, [0.07, 0.6, 0.07], mats.bodyAlt, [x, 0.54, 1.15])
  box(office, [7.9, 0.08, 0.1], mats.bodyAlt, [0, 0.86, 1.15])
  box(office, [3.6, 1.9, 0.16], mats.body, [-1.4, 1.5, -0.85])
  box(office, [3.3, 1.6, 0.04], mats.belt, [-1.4, 1.5, -0.76], flat)
  for (const x of [-2.7, -0.1]) box(office, [0.14, 0.4, 0.14], mats.bodyAlt, [x, 0.42, -0.85])
  const bars = [0.45, 0.7, 0.55, 0.9, 1.15].map((height, i) => {
    const bar = box(office, [0.24, 1, 0.05], i === 4 ? mats.highlight : mats.accent, [-1.55 + i * 0.36, 0.85, -0.73], flat)
    bar.userData.height = height
    return bar
  })
  for (const [y, w] of [[2, 0.9], [1.75, 0.65], [1.5, 0.8], [1.25, 0.5]]) box(office, [w, 0.1, 0.05], mats.paper, [-2.85 + w / 2, y, -0.73], flat)
  box(office, [1.7, 0.1, 0.7], mats.paper, [-1.4, 0.95, 0.3])
  for (const x of [-2.1, -0.7]) box(office, [0.1, 0.65, 0.6], mats.bodyAlt, [x, 0.6, 0.3])
  box(office, [0.6, 0.06, 0.4], mats.belt, [-1.4, 1.03, 0.3])
  box(office, [1.5, 1.3, 0.9], mats.bodyAlt, [2.4, 0.94, -0.5])
  for (const y of [0.62, 1.03, 1.42]) {
    box(office, [1.3, 0.32, 0.05], mats.body, [2.4, y, -0.04], flat)
    box(office, [0.4, 0.06, 0.06], mats.belt, [2.4, y + 0.04, 0], flat)
  }
  const invoice = new THREE.Group()
  invoice.position.set(2.4, 1.6, -0.5)
  invoice.rotation.y = 0.3
  office.add(invoice)
  box(invoice, [0.95, 1.2, 0.08], mats.paper, [0, 0.62, 0])
  box(invoice, [0.35, 0.16, 0.03], mats.highlight, [-0.2, 1, 0.05], flat)
  for (const [y, w] of [[0.75, 0.7], [0.57, 0.7], [0.39, 0.7]]) box(invoice, [w, 0.06, 0.03], mats.bodyAlt, [0, y, 0.05], flat)
  box(invoice, [0.3, 0.1, 0.03], mats.accent, [0.2, 0.18, 0.05], flat)

  // Planta, para dar escala
  cylinder(web, [0.3, 0.22, 0.5, 12], mats.highlight, [3.2, 0.25, -3])
  ball(web, 0.5, mats.leaf, [3.2, 0.95, -3])

  // Suelo del pabellón: solo recoge la sombra
  const shadowMat = own(new THREE.ShadowMaterial({ opacity: 0.2 }))
  const floor = new THREE.Mesh(own(new THREE.PlaneGeometry(40, 40)), shadowMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.76
  floor.receiveShadow = true
  scene.add(floor)

  // Contorno grueso en color de resalte para la capa elegida. toonKit pone el casco como primer hijo.
  const markMat = own(new THREE.MeshBasicMaterial({ side: THREE.BackSide }))
  markMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.075;')
  }
  const hulls = Object.fromEntries(KEYS.map((key) => [key, []]))
  let outlineMat
  for (const key of KEYS) {
    layers[key].traverse((object) => {
      if (object.material?.side !== THREE.BackSide) return
      outlineMat = object.material
      hulls[key].push(object)
    })
  }

  // --- Gesto propio de cada capa al elegirla (t de 0 a 1; en 1 queda en reposo) ---
  const hop = (t) => Math.sin(t * Math.PI)
  const gestures = {
    base: (t) => tiles.forEach((tile) => (tile.position.y = -0.05 + hop(stagger(t, tile.userData.order, 7)) * 0.3)),
    web: (t) => panels.forEach((panel, i) => (panel.position.x = -3.7 + hop(stagger(t, i, 5)) * 0.45)),
    tickets(t) {
      samples.forEach((sample, i) => (sample.position.y = 1.43 + hop(stagger(t, i, 3)) * 0.45))
      card.position.y = 1.05 - hop(t) * 0.25
    },
    // El plano pasa de 2D a 3D
    map: (t) =>
      stands.forEach((stand, i) => {
        const height = lerp(0.03, stand.userData.height, easeOut(stagger(t, i, stands.length)))
        stand.scale.y = height
        stand.position.y = 1.04 + height / 2
      }),
    office(t) {
      bars.forEach((bar, i) => {
        const height = Math.max(0.02, bar.userData.height * easeOut(stagger(t, i, 5)))
        bar.scale.y = height
        bar.position.y = 0.85 + height / 2
      })
      invoice.position.y = 1.6 + hop(t) * 0.35
    }
  }
  for (const key of KEYS) gestures[key](1)

  // --- Estado: lo actual persigue a lo pedido ---
  let explodeTarget = explode
  let explodeSpeed = 1
  let selected = null
  let gesture = null
  const rise = Object.fromEntries(KEYS.map((key) => [key, 0]))
  const landing = Object.fromEntries(KEYS.map((key) => [key, 1]))
  const view = { target: new THREE.Vector3(), distance: 0 }

  const controls = new OrbitControls(camera, renderer.domElement)
  Object.assign(controls, {
    enableZoom: false, // la rueda debe seguir haciendo scroll en la página
    enablePan: false,
    enableDamping: !reducedMotion,
    // Sin pasar por detrás de las paredes, que taparían el interior
    minAzimuthAngle: degToRad(3),
    maxAzimuthAngle: degToRad(87),
    minPolarAngle: degToRad(35),
    maxPolarAngle: degToRad(80)
  })
  // En táctil, el gesto vertical es scroll y el horizontal gira la maqueta.
  renderer.domElement.style.touchAction = 'pan-y'
  camera.position.setFromSphericalCoords(1, degToRad(90 - TILT), degToRad(AZIMUTH))

  const goalTarget = new THREE.Vector3()
  function goalDistance() {
    let width
    let height
    if (selected) {
      const { view: close } = LAYERS[selected]
      goalTarget.set(...close.target)
      goalTarget.y += layers[selected].position.y
      ;({ width, height } = close)
    } else {
      const open = fall(explode, KEYS.length - 1)
      goalTarget.set(0, lerp(1.9, 5.3, open), 0)
      width = 12.6
      height = lerp(12.8, 18.8, open)
    }
    const half = Math.tan(degToRad(camera.fov / 2))
    return Math.max(height / 2 / half, width / 2 / half / camera.aspect)
  }

  function arrange() {
    KEYS.forEach((key, i) => {
      const open = fall(explode, i)
      layers[key].position.y = LAYERS[key].lift * open + rise[key]
      layers[key].scale.y = 1 - hop(landing[key]) * 0.05
    })
  }

  /** Avanza el estado `dt` segundos (Infinity = de golpe). Devuelve si algo sigue en movimiento. */
  function step(dt) {
    const instant = dt === Infinity
    const ease = instant ? 1 : 1 - Math.exp(-dt * 6)
    let moving = false

    if (explode !== explodeTarget) {
      const before = explode
      const delta = explodeTarget - explode
      explode = instant ? explodeTarget : explode + Math.sign(delta) * Math.min(Math.abs(delta), dt * explodeSpeed)
      KEYS.forEach((key, i) => {
        if (!instant && fall(before, i) > 0 && fall(explode, i) === 0) landing[key] = 0
      })
      onExplode(explode)
      moving = true
    }

    KEYS.forEach((key, i) => {
      // Con las capas separadas basta con apartar las que quedan por encima de la elegida.
      const above = selected && i > KEYS.indexOf(selected) ? 2.5 : 0
      const goal = lerp(RISE[selected]?.[key] ?? 0, above, fall(explode, i))
      if (Math.abs(goal - rise[key]) > 0.002) {
        rise[key] += (goal - rise[key]) * ease
        moving = true
      } else rise[key] = goal
      if (landing[key] < 1) {
        landing[key] = Math.min(1, landing[key] + dt / 0.28)
        moving = true
      }
    })
    arrange()

    if (gesture) {
      gesture.t = instant ? 1 : Math.min(1, gesture.t + dt / 1.1)
      gestures[gesture.key](gesture.t)
      if (gesture.t === 1) gesture = null
      moving = true
    }

    // La cámara cambia de centro y de distancia, pero conserva el giro que le haya dado el visitante.
    const distance = goalDistance()
    if (view.target.distanceTo(goalTarget) + Math.abs(view.distance - distance) > 0.01) {
      const direction = camera.position.clone().sub(controls.target).normalize()
      view.target.lerp(goalTarget, ease)
      view.distance = lerp(view.distance, distance, ease)
      controls.target.copy(view.target)
      camera.position.copy(view.target).addScaledVector(direction, view.distance)
      moving = true
    }
    return moving
  }

  let palette
  const projected = new THREE.Vector3()
  function render() {
    if (!palette) return
    renderer.render(scene, camera)
    const { clientWidth: w, clientHeight: h } = container
    const out = {}
    for (const key of KEYS) {
      layers[key].localToWorld(projected.set(...LAYERS[key].anchor)).project(camera)
      out[key] = { x: ((projected.x + 1) / 2) * w, y: ((1 - projected.y) / 2) * h }
    }
    onProject(out)
  }

  // --- Bucle: se para solo cuando no queda nada por mover, fuera de pantalla o con la pestaña oculta ---
  let onScreen = true
  let frame = 0
  let last = 0
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const moving = step(dt)
    // `frame` sigue a 1 durante update() para que su evento change no pida otro fotograma.
    const turning = controls.update()
    render()
    frame = moving || turning ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (frame || !onScreen || document.hidden) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  function schedule() {
    if (onScreen && !document.hidden) return wake()
    cancelAnimationFrame(frame)
    frame = 0
  }
  /** Aplica el estado pedido: animado o, con movimiento reducido, de golpe. */
  function update() {
    if (!reducedMotion) return wake()
    step(Infinity)
    controls.update()
    render()
  }

  controls.addEventListener('start', onDrag)
  controls.addEventListener('change', wake)

  function applyTheme() {
    palette = readPalette()
    kit.paint(palette)
    markMat.color.copy(palette.highlight)
    hemi.intensity = palette.dark ? 1.7 : 1.9
    shadowMat.opacity = palette.dark ? 0.35 : 0.16
    render()
  }

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container
    if (!w || !h) return
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // Encuadre directo, sin tocar el resto de animaciones en curso
    const distance = goalDistance()
    const direction = camera.position.clone().sub(controls.target).normalize()
    view.target.copy(goalTarget)
    view.distance = distance
    controls.target.copy(goalTarget)
    camera.position.copy(goalTarget).addScaledVector(direction, distance)
    controls.update()
    render()
  }

  arrange()
  resize()
  applyTheme()
  const resizeObserver = new ResizeObserver(resize)
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    schedule()
  })
  const themeObserver = new MutationObserver(applyTheme)
  resizeObserver.observe(container)
  visibility.observe(container)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', schedule)

  return {
    /** Lleva la separación a `value` en unos `seconds` segundos. */
    explodeTo(value, seconds) {
      explodeTarget = value
      explodeSpeed = 1 / seconds
      update()
    },
    /** Destaca una capa, o ninguna con null. */
    select(key) {
      if (gesture) gestures[gesture.key](1)
      for (const name of KEYS) hulls[name].forEach((hull) => (hull.material = name === key ? markMat : outlineMat))
      selected = key
      gesture = key && !reducedMotion ? { key, t: 0 } : null
      update()
    },
    dispose() {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibility.disconnect()
      themeObserver.disconnect()
      document.removeEventListener('visibilitychange', schedule)
      controls.dispose()
      kit.dispose()
      sun.shadow.map?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
}
