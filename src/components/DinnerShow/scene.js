// Escena three.js de la sala. Se importa de forma diferida: no debe entrar en el bundle principal
// ni ejecutarse durante el SSG.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { readPalette } from '../three/toonKit'
import { createBuilder } from '../three/builder'
import { createGuests } from './guests'
import { buildRoom, TABLES } from './room'
import { buildShow } from './show'

const { degToRad } = THREE.MathUtils
const TARGET = new THREE.Vector3(0, 1.7, 0.4)

/**
 * La sala es de noche en los dos temas: se conserva el matiz de los tokens y se fija la luminosidad.
 * En claro, con la luz de sala algo más alta.
 */
function nightPalette() {
  const { accent, highlight, dark } = readPalette()
  const tone = (color, saturation, lightness) => {
    const { h } = color.getHSL({}, THREE.SRGBColorSpace)
    return new THREE.Color().setHSL(h, saturation, lightness, THREE.SRGBColorSpace)
  }
  const green = (s, l) => tone(accent, s, l)
  const warm = (s, l) => tone(highlight, s, l)
  const paper = warm(0.55, 0.93)
  return {
    accent: green(0.62, 0.56),
    highlight: warm(0.95, 0.6),
    leaf: green(0.4, 0.42),
    ground: green(0.38, dark ? 0.17 : 0.25),
    soil: green(0.4, dark ? 0.09 : 0.15),
    body: green(0.36, dark ? 0.22 : 0.32),
    bodyAlt: green(0.32, dark ? 0.33 : 0.42),
    belt: green(0.4, 0.09),
    paper,
    curtain: warm(0.95, 0.42),
    velvet: warm(0.8, 0.27),
    wood: warm(0.42, 0.3),
    gold: warm(0.9, 0.68),
    skin: [warm(0.75, 0.82), warm(0.55, 0.68), warm(0.42, 0.42)],
    hair: [warm(0.4, 0.14), warm(0.5, 0.26), warm(0.8, 0.45), green(0.2, 0.12)],
    outfit: [green(0.62, 0.56), warm(0.95, 0.6), paper, green(0.45, 0.38), warm(0.8, 0.78), green(0.5, 0.78)],
    clothOff: green(0.25, dark ? 0.3 : 0.4),
    lampOff: green(0.2, 0.2),
    bulbOn: warm(1, 0.88),
    outline: green(0.5, 0.045),
    dark
  }
}

/**
 * @param {HTMLElement} container
 * @param {object} options
 * @param {object} options.room            estado inicial de simulation.js
 * @param {boolean} options.reducedMotion  los grupos aparecen ya sentados y el escenario no celebra
 * @param {(positions: object) => void} options.onProject  posición en pantalla de cada mesa y de la cola
 * @param {() => void} options.onDrag      el visitante ha girado la maqueta
 */
export function createScene(container, { room, reducedMotion = false, onProject = () => {}, onDrag = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // Fuera del flujo: un canvas nace con 300 px de ancho y ensancharía la página en móvil.
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0' })
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 120)
  const b = createBuilder()
  // Colores que solo usa la sala; paint() del kit los repinta con los demás.
  for (const name of ['curtain', 'velvet', 'wood', 'gold', 'skin']) {
    b.mats[name] = b.own(new THREE.MeshToonMaterial({ gradientMap: b.mats.body.gradientMap }))
  }

  const hemi = new THREE.HemisphereLight()
  const key = new THREE.DirectionalLight()
  key.position.set(-5, 15, 12)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 40 })
  key.shadow.normalBias = 0.05
  scene.add(hemi, key)

  // El contorno del kit no se exporta: se toma de una pieza cualquiera.
  const outlineMat = b.ball(new THREE.Group(), 0.1, b.mats.gold, [0, 0, 0]).children[0].material
  const decor = buildRoom(b, scene)
  const show = buildShow(b, scene, decor.glow)
  const guests = createGuests(b, scene, outlineMat)

  const controls = new OrbitControls(camera, renderer.domElement)
  Object.assign(controls, {
    enableZoom: false, // la rueda debe seguir haciendo scroll en la página
    enablePan: false,
    enableDamping: !reducedMotion,
    // El público mira al escenario: no se puede pasar por detrás de él
    minAzimuthAngle: degToRad(-42),
    maxAzimuthAngle: degToRad(42),
    minPolarAngle: degToRad(35),
    maxPolarAngle: degToRad(78)
  })
  // En táctil, el gesto vertical es scroll y el horizontal gira la maqueta.
  renderer.domElement.style.touchAction = 'pan-y'
  controls.target.copy(TARGET)

  // --- Estado de las mesas ---
  const lit = room.tables.map(({ group }) => (group ? 1 : 0))
  const goals = [...lit]
  let palette
  const paintTables = () => decor.tables.forEach((table, i) => table.light(lit[i], palette))

  let playing = false
  let beat = 1.2 // tiempo ambiental, en segundos
  /** Avanza `dt` segundos. Devuelve si queda algo en movimiento. */
  function step(dt) {
    if (playing) beat += dt
    let moving = guests.update(dt, beat)
    moving = show.update(dt, beat) || moving
    lit.forEach((level, i) => {
      if (level === goals[i]) return
      lit[i] = reducedMotion ? goals[i] : level + Math.sign(goals[i] - level) * Math.min(Math.abs(goals[i] - level), dt * 2.5)
      moving = true
    })
    paintTables()
    // Dos encendidos por segundo como mucho: sin destellos rápidos.
    const flip = Math.floor(beat * 1.6) % 2
    decor.chase.forEach((material, i) => material.color.copy(palette.bulbOn).lerp(palette.curtain, i === flip ? 0 : 0.55))
    return moving
  }

  const anchors = Object.fromEntries(TABLES.map(({ x, z }, i) => [i + 1, new THREE.Vector3(x, 1.5, z)]))
  anchors.queue = new THREE.Vector3(7.76, 4.3, -2.5) // sobre la puerta
  const projected = new THREE.Vector3()
  let lastPose = ''
  function render() {
    renderer.render(scene, camera)
    const { clientWidth: w, clientHeight: h } = container
    // Las etiquetas solo se recolocan si se ha movido la cámara, no en cada fotograma.
    const pose = [...camera.position.toArray(), w, h].map((n) => n.toFixed(3)).join()
    if (pose === lastPose) return
    lastPose = pose
    const out = {}
    for (const name in anchors) {
      projected.copy(anchors[name]).project(camera)
      out[name] = { x: ((projected.x + 1) / 2) * w, y: ((1 - projected.y) / 2) * h }
    }
    out.queue.x = Math.min(out.queue.x, w - 64) // la etiqueta no debe salirse por la derecha
    onProject(out)
  }

  // --- Bucle: se para solo en pausa y sin nada por mover, fuera de pantalla o con la pestaña oculta ---
  let onScreen = true
  let frame = 0
  let last = 0
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const moving = step(dt)
    // `frame` sigue activo durante update() para que su evento change no pida otro fotograma.
    const turning = controls.update()
    render()
    frame = playing || moving || turning ? requestAnimationFrame(tick) : 0
  }
  function schedule() {
    if (!onScreen || document.hidden) {
      cancelAnimationFrame(frame)
      frame = 0
    } else if (!frame) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  controls.addEventListener('start', onDrag)
  controls.addEventListener('change', schedule)

  function applyTheme() {
    palette = nightPalette()
    const { skin, ...rest } = palette
    // `dark` siempre: las bombillas del kit van encendidas en los dos temas
    b.paint({ ...rest, skin: skin[0], dark: true })
    show.paint(palette)
    guests.paint(palette)
    hemi.color.copy(palette.paper).lerp(palette.accent, 0.35)
    hemi.groundColor.copy(palette.leaf)
    hemi.intensity = palette.dark ? 1.35 : 1.7
    key.color.copy(palette.paper)
    key.intensity = palette.dark ? 1.35 : 1.6
    schedule()
  }

  let framed = false
  function resize() {
    const { clientWidth: w, clientHeight: h } = container
    if (!w || !h) return
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // En pantallas estrechas se mira desde más arriba: la sala ocupa mejor el alto.
    const narrow = camera.aspect < 1.5
    const tilt = narrow ? 37 : 27
    const width = narrow ? 21.6 : 20
    const half = Math.tan(degToRad(camera.fov / 2))
    const distance = Math.max(10.7 / 2 / half, width / 2 / half / camera.aspect)
    const direction = framed
      ? camera.position.clone().sub(TARGET).normalize()
      : new THREE.Vector3().setFromSphericalCoords(1, degToRad(90 - tilt), 0)
    framed = true
    camera.position.copy(TARGET).addScaledVector(direction, distance)
    controls.update()
    if (palette) render() // setSize vacía el lienzo
  }

  guests.sync(room, true)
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
    /**
     * Refleja el estado de la simulación.
     * @param {object} options
     * @param {number} options.confirmed  número de la mesa recién confirmada, que el escenario celebra
     * @param {boolean} options.instant   sin recorridos (al volver a empezar)
     */
    sync(state, { confirmed, instant = false } = {}) {
      state.tables.forEach(({ group }, i) => (goals[i] = group ? 1 : 0))
      guests.sync(state, instant || reducedMotion)
      if (instant) show.calm()
      if (confirmed && !reducedMotion) show.celebrate(TABLES[confirmed - 1].x, TABLES[confirmed - 1].z)
      schedule()
    },
    /** Movimiento ambiental: focos, actuación y público. */
    setPlaying(value) {
      playing = value
      schedule()
    },
    dispose() {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibility.disconnect()
      themeObserver.disconnect()
      document.removeEventListener('visibilitychange', schedule)
      controls.dispose()
      guests.dispose()
      show.dispose()
      b.dispose()
      key.shadow.map?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
}
