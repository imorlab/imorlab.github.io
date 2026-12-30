// Estilo común de las maquetas 3D: paleta del tema, sombreado por escalones y contorno dibujado.
// Importa three.js: solo debe cargarse desde escenas con import() diferido.
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const COLORS = ['accent', 'highlight', 'leaf', 'ground', 'soil', 'body', 'bodyAlt', 'belt', 'paper']

/** Resuelve los tokens HSL de main.css (llevan calc()) a colores que three.js entiende. */
export function readPalette() {
  const probe = document.createElement('span')
  probe.style.transition = 'none' // main.css anima `color` en todos los elementos
  document.body.appendChild(probe)
  const token = (name) => {
    probe.style.color = `hsl(var(--color-${name}))`
    return new THREE.Color(getComputedStyle(probe).color)
  }
  const dark = document.documentElement.classList.contains('dark')
  const accent = token('accent')
  const highlight = token('highlight')
  const support = token('support')
  const primary = token('primary')
  probe.remove()

  const mix = (a, b, t) => a.clone().lerp(b, t)
  const white = new THREE.Color('#ffffff')
  const black = new THREE.Color('#000000')
  return {
    accent,
    highlight,
    // Más apagado que el acento: la vegetación no debe competir con las máquinas.
    leaf: dark ? mix(support, primary, 0.45) : mix(support, accent, 0.35),
    ground: dark ? mix(primary, support, 0.17) : mix(primary, support, 0.25),
    soil: dark ? mix(primary, support, 0.08) : mix(support, black, 0.25),
    body: dark ? mix(support, white, 0.12) : mix(primary, white, 0.7),
    bodyAlt: dark ? mix(support, primary, 0.5) : mix(support, white, 0.35),
    belt: dark ? mix(primary, black, 0.35) : mix(support, black, 0.6),
    paper: dark ? mix(primary, white, 0.88) : white,
    outline: dark ? mix(primary, black, 0.6) : mix(support, black, 0.75),
    dark
  }
}

function toonRamp() {
  const ramp = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat)
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter
  ramp.needsUpdate = true
  return ramp
}

/**
 * Materiales y piezas de una escena. Todo lo que se registre con `own()` se libera en `dispose()`.
 * Las geometrías se comparten entre piezas del mismo tamaño.
 */
export function createToonKit({ outline: thickness = 0.035 } = {}) {
  const disposables = new Set()
  const own = (resource) => (disposables.add(resource), resource)

  // Un material por color de la paleta, para poder repintar al cambiar de tema.
  const ramp = own(toonRamp())
  const mats = {}
  for (const name of COLORS) mats[name] = own(new THREE.MeshToonMaterial({ gradientMap: ramp }))

  // Contorno por casco invertido: la misma malla, inflada por sus normales y vista por dentro.
  const outlineMat = own(new THREE.MeshBasicMaterial({ side: THREE.BackSide }))
  outlineMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `vec3 transformed = position + normal * ${thickness.toFixed(3)};`
    )
  }

  const geometries = new Map()
  const geometry = (key, make) => {
    if (!geometries.has(key)) {
      const base = own(make())
      // Sin normales ni UV las aristas comparten vértice y el casco no se abre en las esquinas.
      const bare = base.clone()
      bare.deleteAttribute('normal')
      bare.deleteAttribute('uv')
      const hull = own(mergeVertices(bare))
      hull.computeVertexNormals()
      bare.dispose()
      geometries.set(key, { base, hull })
    }
    return geometries.get(key)
  }

  function add(parent, { base, hull }, material, [x, y, z], { outline = true, cast = true } = {}) {
    const mesh = new THREE.Mesh(base, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    if (outline) mesh.add(new THREE.Mesh(hull, outlineMat))
    parent.add(mesh)
    return mesh
  }
  const box = (parent, [w, h, d], material, position, options) =>
    add(parent, geometry(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), material, position, options)
  const cylinder = (parent, [top, bottom, h, sides = 20], material, position, options) =>
    add(parent, geometry(`c${top}|${bottom}|${h}|${sides}`, () => new THREE.CylinderGeometry(top, bottom, h, sides)), material, position, options)
  const ball = (parent, r, material, position, options) =>
    add(parent, geometry(`s${r}`, () => new THREE.IcosahedronGeometry(r, 2)), material, position, options)

  return {
    own,
    mats,
    geometry,
    add,
    box,
    cylinder,
    ball,
    /** Aplica una paleta de `readPalette()` a los materiales. */
    paint(palette) {
      for (const name in mats) mats[name].color.copy(palette[name])
      outlineMat.color.copy(palette.outline)
    },
    dispose() {
      disposables.forEach((resource) => resource.dispose())
    }
  }
}
