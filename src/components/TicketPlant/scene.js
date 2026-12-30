// Escena three.js de la planta de entradas. Se importa de forma diferida desde el componente:
// three.js no debe entrar en el bundle principal ni ejecutarse durante el SSG.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createToonKit, readPalette } from '../three/toonKit'
import { STATIONS, BELT, NOTIFICATION_TIME, DROP_TIME } from './simulation'

const BELT_Y = 1
const BELT_Z = 1.2
const BANK = new THREE.Vector3(1.9, 0, -3.6)
const READER = new THREE.Vector3(STATIONS.issue - 2.6, 2.3, BELT_Z - 1.6)

const TRAY_X = 10.4
const AZIMUTH = 20
const TILT = 34

// Encuadres: punto al que mira la cámara y tamaño de la zona que debe caber.
const VIEWS = {
  all: { target: [0.8, 0.5, -1.2], width: 25.5, height: 12.5 },
  // En pantallas estrechas se recortan los bordes del suelo, pero caben las tres estaciones y la bandeja.
  narrow: { target: [1.8, 1, -0.6], width: 19.5, height: 9 },
  checkout: { target: [STATIONS.checkout, 1.9, BELT_Z - 0.8], width: 8.5, height: 6.5 },
  payment: { target: [STATIONS.payment, 2, BELT_Z - 0.8], width: 8.5, height: 6.5 },
  issue: { target: [STATIONS.issue - 0.5, 2.2, BELT_Z - 0.8], width: 9, height: 7 },
  reader: { target: [READER.x + 0.3, 2.5, READER.z], width: 9.5, height: 7.5 }
}
const NARROW = 560

/** Dibujo con aspecto de QR para la entrada: decorativo, no codifica nada. */
function qrTexture() {
  const size = 21
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size + 4
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size + 4, size + 4)
  ctx.fillStyle = '#0b1916'
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if ((x * 7 + y * 13 + x * y * 5) % 11 < 5) ctx.fillRect(x + 2, y + 2, 1, 1)
  }
  for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    ctx.fillStyle = '#fff'
    ctx.fillRect(x + 1, y + 1, 9, 9)
    ctx.fillStyle = '#0b1916'
    ctx.fillRect(x + 2, y + 2, 7, 7)
    ctx.fillStyle = '#fff'
    ctx.fillRect(x + 3, y + 3, 5, 5)
    ctx.fillStyle = '#0b1916'
    ctx.fillRect(x + 4, y + 4, 3, 3)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * @param {HTMLElement} container
 * @param {object} sim             simulación de ./simulation
 * @param {object} options
 * @param {boolean} options.reducedMotion  sin vuelos de cámara
 * @param {(positions: object) => void} options.onProject  posición en pantalla de cada ancla
 * @param {() => void} options.onDrag      el visitante ha girado la maqueta
 */
export function createScene(container, sim, { reducedMotion = false, onProject = () => {}, onDrag = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // Fuera del flujo: un canvas nace con 300 px de ancho y ensancharía la página en móvil.
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0' })
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 200)
  const kit = createToonKit()
  const { own, mats, geometry, add, box, cylinder, ball } = kit

  const hemi = new THREE.HemisphereLight('#ffffff', '#8aa39c', 1.5)
  const sun = new THREE.DirectionalLight('#fff6e6', 2.2)
  sun.position.set(-9, 16, 10)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 45 })
  sun.shadow.normalBias = 0.04
  scene.add(hemi, sun)

  const glow = own(new THREE.MeshBasicMaterial())
  const lamps = {}
  for (const key of ['checkout', 'payment', 'issue']) lamps[key] = own(new THREE.MeshBasicMaterial())
  const shieldMat = own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }))
  const qrMat = own(new THREE.MeshBasicMaterial({ map: own(qrTexture()) }))

  // --- Terreno y cinta ---
  box(scene, [22.4, 0.5, 9], mats.ground, [0.7, -0.25, -1.5])
  box(scene, [22.4, 0.7, 9], mats.soil, [0.7, -0.86, -1.5])
  const beltLength = BELT.end - BELT.start
  box(scene, [beltLength, 0.24, 1.5], mats.belt, [0, BELT_Y - 0.12, BELT_Z])
  for (const z of [-0.8, 0.8]) box(scene, [beltLength, 0.34, 0.1], mats.bodyAlt, [0, BELT_Y - 0.12, BELT_Z + z])
  for (let x = -8.4; x <= 8.4; x += 2.8) box(scene, [0.24, 0.8, 1.3], mats.bodyAlt, [x, 0.38, BELT_Z])
  const slats = []
  const slatGap = beltLength / 26
  for (let i = 0; i < 26; i++) {
    const x = BELT.start + i * slatGap
    slats.push(box(scene, [0.05, 0.03, 1.45], mats.bodyAlt, [x, BELT_Y + 0.005, BELT_Z], { outline: false, cast: false }))
  }

  // Bandeja donde caen las entradas emitidas
  const tray = new THREE.Group()
  tray.position.set(TRAY_X, 0, BELT_Z)
  scene.add(tray)
  box(tray, [1.9, 0.2, 1.5], mats.bodyAlt, [0, 0.1, 0])
  for (const z of [-0.7, 0.7]) box(tray, [1.9, 0.5, 0.1], mats.body, [0, 0.35, z])
  box(tray, [0.1, 0.5, 1.5], mats.body, [0.9, 0.35, 0])
  const pile = Array.from({ length: 6 }, (_, i) => {
    const item = box(tray, [1.5, 0.08, 0.85], mats.accent, [0, 0.25 + i * 0.1, 0])
    item.rotation.y = Math.sin(i * 2.3) * 0.13
    return item
  })

  const lamp = (parent, key, position) => {
    cylinder(parent, [0.05, 0.05, 0.4, 8], mats.bodyAlt, [position[0], position[1] + 0.2, position[2]])
    ball(parent, 0.18, lamps[key], [position[0], position[1] + 0.5, position[2]], { cast: false })
  }

  // --- 1 · Checkout: una pantalla con el carrito ---
  const checkout = new THREE.Group()
  checkout.position.set(STATIONS.checkout, 0, BELT_Z)
  scene.add(checkout)
  box(checkout, [2.6, 0.6, 0.9], mats.bodyAlt, [0, 0.3, -1.5])
  box(checkout, [0.4, 1.4, 0.3], mats.bodyAlt, [0, 1.2, -1.5])
  box(checkout, [3, 2, 0.3], mats.body, [0, 2.6, -1.5])
  box(checkout, [2.7, 1.7, 0.06], mats.belt, [0, 2.6, -1.33], { outline: false })
  const cartLines = [0.45, 0.1, -0.25].map((y, i) =>
    box(checkout, [1.5 - i * 0.3, 0.16, 0.04], mats.paper, [-0.35 + i * -0.15, 2.65 + y, -1.28], { outline: false, cast: false })
  )
  box(checkout, [0.9, 0.3, 0.05], mats.highlight, [0.72, 2.1, -1.27], { outline: false, cast: false })
  lamp(checkout, 'checkout', [1.2, 3.6, -1.5])

  // --- 2 · TPV: túnel de cobro con datáfono ---
  const payment = new THREE.Group()
  payment.position.set(STATIONS.payment, 0, BELT_Z)
  scene.add(payment)
  box(payment, [2.4, 2.9, 0.6], mats.body, [0, 1.45, -1.3])
  // Techos en voladizo: si llegaran al frente taparían el cobro y la impresión.
  box(payment, [2.6, 0.6, 2], mats.accent, [0, 2.8, -0.6])
  const terminal = new THREE.Group()
  terminal.position.set(0, 3.1, -0.3)
  terminal.rotation.x = -0.25
  payment.add(terminal)
  box(terminal, [1.1, 1.5, 0.35], mats.body, [0, 0.75, 0])
  box(terminal, [0.85, 0.5, 0.05], mats.belt, [0, 1.1, 0.19], { outline: false })
  for (let i = 0; i < 9; i++) {
    box(terminal, [0.2, 0.12, 0.05], mats.bodyAlt, [-0.28 + (i % 3) * 0.28, 0.65 - Math.floor(i / 3) * 0.19, 0.19], { outline: false, cast: false })
  }
  const card = box(terminal, [0.7, 0.9, 0.06], mats.highlight, [0, 1.9, 0])
  lamp(payment, 'payment', [1, 3.1, -1])

  // --- 3 · Emisión: imprime la entrada cuando llega el aviso del banco ---
  const issue = new THREE.Group()
  issue.position.set(STATIONS.issue, 0, BELT_Z)
  scene.add(issue)
  box(issue, [2.8, 3, 0.6], mats.body, [0, 1.5, -1.3])
  box(issue, [3, 0.8, 2.1], mats.body, [0, 2.85, -0.55])
  const press = box(issue, [1.3, 0.5, 0.9], mats.accent, [0, 2.2, 0])
  const sign = add(issue, geometry('sign', () => new THREE.BoxGeometry(1.4, 1.4, 0.12)), mats.paper, [0, 4, -0.2])
  const signFace = new THREE.Mesh(own(new THREE.PlaneGeometry(1.2, 1.2)), qrMat)
  signFace.position.z = 0.07
  sign.add(signFace)
  lamp(issue, 'issue', [1.2, 3.2, -1])

  // Lector de avisos y su escudo de idempotencia
  cylinder(scene, [0.09, 0.12, READER.y, 10], mats.bodyAlt, [READER.x, READER.y / 2, READER.z])
  box(scene, [0.7, 0.5, 0.5], mats.body, [READER.x, READER.y, READER.z])
  box(scene, [0.4, 0.1, 0.1], mats.accent, [READER.x, READER.y + 0.28, READER.z], { outline: false })
  const shield = new THREE.Mesh(own(new THREE.SphereGeometry(1.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), shieldMat)
  shield.position.copy(READER)
  scene.add(shield)

  // --- Banco ---
  const bank = new THREE.Group()
  bank.position.copy(BANK)
  bank.scale.setScalar(0.9)
  scene.add(bank)
  box(bank, [4, 0.3, 2.6], mats.bodyAlt, [0, 0.15, 0])
  box(bank, [3.2, 2, 1.6], mats.body, [0, 1.3, -0.2])
  for (const x of [-1.5, -0.5, 0.5, 1.5]) cylinder(bank, [0.16, 0.19, 2, 12], mats.paper, [x, 1.3, 0.95])
  box(bank, [3.9, 0.3, 2.5], mats.bodyAlt, [0, 2.45, 0])
  add(
    bank,
    geometry('roof', () => {
      const shape = new THREE.Shape([new THREE.Vector2(-1.95, 0), new THREE.Vector2(1.95, 0), new THREE.Vector2(0, 0.95)])
      return new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: false })
    }),
    mats.highlight,
    [0, 2.6, -1.2]
  )

  // Trayecto del aviso: del banco al lector
  const from = new THREE.Vector3(BANK.x, 3.4, BANK.z + 0.6)
  const arc = (k, out) => {
    out.lerpVectors(from, READER, k)
    out.y += Math.sin(k * Math.PI) * 2.2
    return out
  }
  const ARC_DOTS = 16
  const dots = own(new THREE.InstancedMesh(own(new THREE.SphereGeometry(0.055, 8, 6)), glow, ARC_DOTS))
  {
    const point = new THREE.Vector3()
    const matrix = new THREE.Matrix4()
    for (let i = 0; i < ARC_DOTS; i++) dots.setMatrixAt(i, matrix.setPosition(arc((i + 1) / (ARC_DOTS + 1), point)))
  }
  scene.add(dots)

  // Vegetación, para dar escala
  for (const [x, z, s] of [[-9.2, -4.6, 1], [-7.4, -5, 0.75], [-2.6, -4.7, 1.05], [-4.2, -5.1, 0.7], [7.2, -4.8, 1.05], [9.2, -4.2, 0.8], [-9.8, 2.4, 0.5]]) {
    const tree = new THREE.Group()
    tree.position.set(x, 0, z)
    tree.scale.setScalar(s)
    cylinder(tree, [0.12, 0.16, 0.8, 8], mats.soil, [0, 0.4, 0])
    ball(tree, 0.8, mats.leaf, [0, 1.4, 0])
    scene.add(tree)
  }

  // --- Piezas móviles, reutilizadas por clave ---
  function makeOrder() {
    const group = new THREE.Group()
    const parcel = new THREE.Group()
    const cube = box(parcel, [0.8, 0.6, 0.8], mats.paper, [0, 0.3, 0])
    const band = box(parcel, [0.84, 0.14, 0.84], mats.bodyAlt, [0, 0.3, 0], { outline: false, cast: false })
    const ticket = new THREE.Group()
    box(ticket, [1.5, 0.85, 0.1], mats.accent, [0, 0.5, 0])
    const face = new THREE.Mesh(signFace.geometry, qrMat)
    face.scale.setScalar(0.55)
    face.position.set(0.3, 0.5, 0.06)
    ticket.add(face)
    ticket.rotation.x = -0.35
    group.add(parcel, ticket)
    group.userData = { parcel, ticket, cube, band }
    return group
  }
  function makeNotification() {
    const group = new THREE.Group()
    box(group, [0.8, 0.52, 0.1], mats.paper, [0, 0, 0])
    const flap = add(group, geometry('flap', () => {
      const shape = new THREE.Shape([new THREE.Vector2(-0.38, 0.25), new THREE.Vector2(0.38, 0.25), new THREE.Vector2(0, -0.08)])
      return new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false })
    }), glow, [0, 0, 0.05], { outline: false, cast: false })
    group.userData = { flap }
    return group
  }
  function pool(make) {
    const used = new Map()
    const free = []
    return (items, keyOf, update) => {
      const alive = new Set(items.map(keyOf))
      for (const [key, object] of used) {
        if (alive.has(key)) continue
        scene.remove(object)
        free.push(object)
        used.delete(key)
      }
      for (const item of items) {
        const key = keyOf(item)
        if (!used.has(key)) {
          const object = free.pop() || make()
          scene.add(object)
          used.set(key, object)
        }
        update(used.get(key), item)
      }
    }
  }
  const syncOrders = pool(makeOrder)
  const syncNotifications = pool(makeNotification)

  let palette
  function applyTheme() {
    palette = readPalette()
    kit.paint(palette)
    glow.color.copy(palette.highlight)
    shieldMat.color.copy(palette.highlight)
    hemi.intensity = palette.dark ? 1.7 : 1.9
    render()
  }

  // --- Cámara ---
  const controls = new OrbitControls(camera, renderer.domElement)
  Object.assign(controls, {
    enableZoom: false, // la rueda debe seguir haciendo scroll en la página
    enablePan: false,
    enableDamping: !reducedMotion,
    minPolarAngle: THREE.MathUtils.degToRad(35),
    maxPolarAngle: THREE.MathUtils.degToRad(75),
    minAzimuthAngle: THREE.MathUtils.degToRad(-50),
    maxAzimuthAngle: THREE.MathUtils.degToRad(60)
  })
  // En táctil, el gesto vertical es scroll y el horizontal gira la maqueta.
  renderer.domElement.style.touchAction = 'pan-y'

  let focused = null
  let flight = null
  const pose = (key) => {
    const view = VIEWS[key || (container.clientWidth < NARROW ? 'narrow' : 'all')]
    const { width, height } = view
    const target = new THREE.Vector3(...view.target)
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const distance = Math.max(height / 2 / half, width / 2 / half / camera.aspect)
    const offset = new THREE.Vector3().setFromSphericalCoords(
      distance,
      THREE.MathUtils.degToRad(90 - TILT),
      THREE.MathUtils.degToRad(AZIMUTH)
    )
    return { target, position: target.clone().add(offset) }
  }
  function focus(key, instant = reducedMotion) {
    focused = key
    const to = pose(key)
    if (instant) {
      flight = null
      controls.target.copy(to.target)
      camera.position.copy(to.position)
      controls.update()
      render()
      return
    }
    flight = { t: 0, from: { target: controls.target.clone(), position: camera.position.clone() }, to }
  }
  controls.addEventListener('start', () => {
    flight = null
    onDrag()
  })
  controls.addEventListener('change', () => !frame && render())

  const anchors = {
    checkout: new THREE.Vector3(STATIONS.checkout - 1.2, 4, BELT_Z - 1.5),
    payment: new THREE.Vector3(STATIONS.payment - 0.9, 4, BELT_Z),
    issue: new THREE.Vector3(STATIONS.issue, 5.1, BELT_Z - 0.2),
    bank: new THREE.Vector3(BANK.x - 0.4, 0.1, BANK.z + 1.7),
    reader: new THREE.Vector3(READER.x, READER.y + 1.5, READER.z)
  }
  const projected = new THREE.Vector3()
  function project() {
    const { clientWidth: w, clientHeight: h } = container
    const out = {}
    for (const key in anchors) {
      projected.copy(anchors[key]).project(camera)
      out[key] = { x: ((projected.x + 1) / 2) * w, y: ((1 - projected.y) / 2) * h }
    }
    onProject(out)
  }

  // --- Dibujo del estado ---
  let clock = 0
  let shieldLevel = 0

  function sync(dt) {
    clock += dt
    slats.forEach((slat, i) => (slat.position.x = BELT.start + ((i * slatGap + clock * 1.2) % beltLength)))
    pile.forEach((item, i) => (item.visible = i < sim.counters.delivered))
    dots.visible = sim.notifications.some((n) => n.status === 'flying')

    const at = (...stages) => sim.orders.find((o) => stages.includes(o.stage))
    const inCheckout = at('checkout')
    const inPayment = at('payment')
    const waiting = at('waiting')
    const issuing = at('issuing')
    const idle = palette.bodyAlt
    lamps.checkout.color.copy(inCheckout ? palette.accent : idle)
    lamps.payment.color.copy(inPayment ? palette.accent : idle)
    lamps.issue.color.copy(issuing ? palette.accent : waiting ? palette.highlight : idle)

    cartLines.forEach((line, i) => (line.visible = !inCheckout || inCheckout.t > i * 0.3))
    card.position.y = 1.9 - (inPayment ? Math.sin(Math.min(1, inPayment.t / 1.6) * Math.PI) * 0.5 : 0)
    press.position.y = 2.2 - (issuing ? Math.sin(Math.min(1, issuing.t / 1.1) * Math.PI) * 0.45 : 0)

    syncOrders(sim.orders, (o) => o.id, (object, order) => {
      const { parcel, ticket, cube, band } = object.userData
      object.position.set(order.x, BELT_Y + 0.02, BELT_Z)
      parcel.visible = !order.ticket
      ticket.visible = order.ticket
      if (order.ticket) {
        const drop = order.stage === 'dropping' ? Math.min(1, order.t / DROP_TIME) : 0
        const top = 0.3 + Math.min(sim.counters.delivered, pile.length) * 0.1
        // La entrada gira sobre su base: el desplazamiento en Z la deja centrada al tumbarse.
        object.position.x += (TRAY_X - BELT.end) * drop
        object.position.y += (top - BELT_Y) * drop * drop
        object.position.z += 0.5 * drop
        ticket.rotation.x = -0.35 - (Math.PI / 2 - 0.35) * drop
        const pop = order.stage === 'toEnd' ? Math.sin(Math.min(1, order.t / 0.35) * Math.PI) * 0.3 : 0
        ticket.scale.setScalar(1 + pop)
      }
      const signed = !['toCheckout', 'checkout'].includes(order.stage)
      band.material = signed ? mats.highlight : mats.bodyAlt
      cube.scale.y = order.stage === 'issuing' ? 1 - Math.sin(Math.min(1, order.t / 1.1) * Math.PI) * 0.3 : 1
    })

    let rejecting = false
    syncNotifications(sim.notifications, (n) => n.key, (object, n) => {
      if (n.status === 'flying') {
        const k = n.t / NOTIFICATION_TIME
        arc(k, object.position)
        object.rotation.set(0, Math.sin(clock * 3) * 0.25, Math.sin(clock * 4) * 0.12)
        object.scale.setScalar(Math.min(1, k * 8))
      } else {
        // Rebota en el escudo y cae
        rejecting = true
        object.position.set(READER.x - n.t * 2.2, READER.y + 1 + n.t * 1.6 - n.t * n.t * 3.4, READER.z + n.t * 0.6)
        object.rotation.z = n.t * 7
        object.scale.setScalar(Math.max(0.01, 1 - n.t / 1.1))
      }
      object.userData.flap.material = n.duplicate ? glow : mats.accent
    })
    shieldLevel = rejecting ? 1 : Math.max(0, shieldLevel - dt * 1.4)
    shieldMat.opacity = shieldLevel * 0.45
    shield.visible = shieldLevel > 0
  }

  function render() {
    if (!palette) return
    renderer.render(scene, camera)
    project()
  }

  // --- Bucle: solo corre con la escena en pantalla y la pestaña visible ---
  let playing = false
  let onScreen = true
  let frame = 0
  let last = 0
  function tick(now) {
    frame = requestAnimationFrame(tick)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 0.9)
      const k = flight.t < 0.5 ? 4 * flight.t ** 3 : 1 - (-2 * flight.t + 2) ** 3 / 2
      controls.target.lerpVectors(flight.from.target, flight.to.target, k)
      camera.position.lerpVectors(flight.from.position, flight.to.position, k)
      if (flight.t >= 1) flight = null
    }
    controls.update()
    if (playing) {
      sim.update(dt)
      sync(dt)
    }
    render()
  }
  function schedule() {
    const run = onScreen && !document.hidden
    if (run && !frame) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    } else if (!run && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container
    if (!w || !h) return
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    focus(focused, true)
  }
  const resizeObserver = new ResizeObserver(resize)
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    schedule()
  })
  const themeObserver = new MutationObserver(applyTheme)

  resize()
  applyTheme()
  sync(0)
  render()
  resizeObserver.observe(container)
  visibility.observe(container)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', schedule)

  return {
    focus,
    setPlaying(value) {
      playing = value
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
