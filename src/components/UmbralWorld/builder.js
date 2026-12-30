// Herramientas de construcción del mundo: colores propios sobre la paleta común y formas compuestas.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createToonKit } from '../three/toonKit'

const WHITE = new THREE.Color('#ffffff')
const BLACK = new THREE.Color('#000000')
const mix = (a, b, t) => a.clone().lerp(b, t)
// En sRGB, como mezcla CSS: en lineal, el naranja con blanco se va a rosa.
const mixSoft = (a, b, t) => a.clone().convertLinearToSRGB().lerp(b.clone().convertLinearToSRGB(), t).convertSRGBToLinear()

export function createBuilder() {
  const kit = createToonKit({ outline: 0.04 })
  const { own, mats, geometry, add, box, cylinder } = kit

  // Colores que solo usa este mundo. Los `flat` no reciben luz: ventanas, bombillas, agua.
  const toon = () => own(new THREE.MeshToonMaterial({ gradientMap: mats.body.gradientMap }))
  const flat = (options) => own(new THREE.MeshBasicMaterial(options))
  Object.assign(mats, { lawn: toon(), hill: toon(), sand: toon(), path: toon(), cloud: toon() })
  const glass = flat()
  const bulb = flat()

  function paint(p) {
    // paint() del kit recorre todos sus materiales: se le dan también los colores añadidos.
    kit.paint({
      ...p,
      lawn: p.dark ? mix(p.ground, p.leaf, 0.35) : mix(p.leaf, WHITE, 0.22),
      hill: p.dark ? mix(p.ground, p.leaf, 0.6) : mix(p.leaf, WHITE, 0.36),
      sand: p.dark ? mix(p.highlight, p.belt, 0.68) : mixSoft(p.highlight, WHITE, 0.66),
      path: p.dark ? mix(p.highlight, p.body, 0.55).lerp(p.belt, 0.35) : mixSoft(p.highlight, WHITE, 0.84),
      cloud: p.dark ? mix(p.bodyAlt, p.belt, 0.35) : p.paper
    })
    glass.color.copy(p.dark ? mixSoft(p.highlight, WHITE, 0.4) : mix(p.leaf, BLACK, 0.35))
    bulb.color.copy(p.dark ? mixSoft(p.highlight, WHITE, 0.7) : p.paper)
  }

  /** Placa horizontal a partir de un contorno [x, z]; `holes` son contornos interiores. */
  function plate(key, outline, height, holes = [], bevel = 0) {
    return geometry(key, () => {
      const toPoints = (list) => list.map(([x, z]) => new THREE.Vector2(x, -z))
      const shape = new THREE.Shape(toPoints(outline))
      shape.holes = holes.map((hole) => new THREE.Path(toPoints(hole)))
      return new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: bevel > 0,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 2
      }).rotateX(-Math.PI / 2)
    })
  }

  /** Perfil [x, y] extruido en profundidad y centrado en z. */
  function profile(key, points, depth) {
    return geometry(key, () => {
      const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
      return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
    })
  }

  /** Tejado a dos aguas: hastial macizo y dos faldones con alero. */
  function gable(parent, [w, h, d], wall, roof, [x, y, z]) {
    add(parent, profile(`g${w}|${h}|${d}`, [[-w / 2, 0], [w / 2, 0], [0, h]], d), wall, [x, y, z])
    const slope = Math.atan2(h, w / 2)
    const length = Math.hypot(w / 2, h) + 0.32
    for (const side of [-1, 1]) {
      const slab = box(parent, [length, 0.16, d + 0.5], roof, [
        x + side * (w / 4 + 0.08 * Math.cos(slope)),
        y + h / 2 - 0.08 * Math.sin(slope) + 0.1,
        z
      ])
      slab.rotation.z = -side * slope
    }
  }

  /** Entrada con sus dos muescas, de pie y mirando a +z. */
  function ticket(parent, [w, h, d], material, position) {
    const key = `t${w}|${h}|${d}`
    const shape = () => {
      const s = new THREE.Shape()
      const r = h * 0.16
      s.moveTo(-w / 2, -h / 2)
      s.lineTo(w / 2, -h / 2)
      s.absarc(w / 2, 0, r, -Math.PI / 2, Math.PI / 2, true)
      s.lineTo(w / 2, h / 2)
      s.lineTo(-w / 2, h / 2)
      s.absarc(-w / 2, 0, r, Math.PI / 2, -Math.PI / 2, true)
      return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -d / 2)
    }
    const body = add(parent, geometry(key, shape), material, position)
    // Línea de corte y renglones
    const plain = { outline: false, cast: false }
    for (let i = 0; i < 4; i++) box(body, [w * 0.025, h * 0.12, 0.03], mats.paper, [w * 0.2, h * (-0.33 + i * 0.22), d / 2], plain)
    box(body, [w * 0.42, h * 0.16, 0.03], mats.paper, [-w * 0.12, h * 0.2, d / 2], plain)
    box(body, [w * 0.3, h * 0.09, 0.03], mats.paper, [-w * 0.18, -h * 0.1, d / 2], plain)
    return body
  }

  /** Ventana: marco y cristal; mira a +z salvo que se gire. */
  function pane(parent, [w, h], position, rotationY = 0) {
    const frame = box(parent, [w + 0.16, h + 0.16, 0.1], mats.paper, position, { cast: false })
    frame.rotation.y = rotationY
    box(frame, [w, h, 0.04], glass, [0, 0, 0.05], { outline: false, cast: false })
    return frame
  }

  /**
   * Funde las mallas de un grupo por material: cada edificio tiene decenas de piezas y, con contorno
   * y sombra, serían cientos de llamadas de dibujo.
   */
  function bake(group) {
    group.updateMatrixWorld(true)
    const inverse = group.matrixWorld.clone().invert()
    const batches = new Map()
    const parts = []
    group.traverse((mesh) => {
      if (!mesh.isMesh) return
      const key = mesh.material.uuid + mesh.castShadow
      if (!batches.has(key)) batches.set(key, { material: mesh.material, cast: mesh.castShadow, receive: mesh.receiveShadow, list: [] })
      const copy = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
      copy.deleteAttribute('uv')
      batches.get(key).list.push(copy.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)))
      parts.push(mesh)
    })
    parts.forEach((mesh) => mesh.removeFromParent())
    for (const { material, cast, receive, list } of batches.values()) {
      const mesh = new THREE.Mesh(own(mergeGeometries(list)), material)
      mesh.castShadow = cast
      mesh.receiveShadow = receive
      group.add(mesh)
      list.forEach((copy) => copy.dispose())
    }
    return group
  }

  return { ...kit, glass, bulb, flat, paint, plate, profile, gable, ticket, pane, bake }
}
