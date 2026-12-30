// Los grupos: figuras instanciadas que van de la puerta a la cola, a su mesa o a la calle.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SEAT_Y, TABLES } from './room'

const CAPACITY = 220 // sala llena, cola llena y varios grupos saliendo a la vez
const SPEED = 5.2
const DOOR = { x: 7.75, z: -3.5 }
const CORRIDOR = 6.25 // x del pasillo que une la puerta con las mesas
const QUEUE_SLOTS = [5.3, 3.3, 1.3] // z de cada puesto, del primero al último

const random = (seed) => {
  const n = Math.sin(seed * 127.1) * 43758.5453
  return n - Math.floor(n)
}

/** Piezas de una figura, con los pies en el origen. Las comparten público y artistas. */
export function figureParts(b) {
  const lathe = (points) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 14)
  const makeBody = () => lathe([[0, 0], [0.22, 0], [0.24, 0.08], [0.19, 0.36], [0.17, 0.5], [0.08, 0.6], [0, 0.62]])
  const makeHead = () => new THREE.IcosahedronGeometry(0.19, 2).translate(0, 0.77, 0)
  const makeHair = () => new THREE.SphereGeometry(0.215, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.52).rotateX(-0.45).translate(0, 0.79, -0.015)
  return {
    body: b.geometry('body', makeBody),
    head: b.geometry('head', makeHead),
    hair: b.geometry('hair', makeHair),
    whole: b.geometry('figure', () => {
      const parts = [makeBody(), makeHead(), makeHair()].map((part) => (part.index ? part.toNonIndexed() : part))
      return mergeGeometries(parts)
    })
  }
}

export function createGuests(b, parent, outlineMat) {
  const parts = figureParts(b)
  const matrices = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 16), 16)
  matrices.setUsage(THREE.DynamicDrawUsage)
  const layer = (geometry, material, cast) => {
    const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY)
    mesh.instanceMatrix = matrices // las cuatro capas comparten posición
    mesh.castShadow = cast
    mesh.frustumCulled = false
    parent.add(mesh)
    return mesh
  }
  const toon = () => b.own(new THREE.MeshToonMaterial({ gradientMap: b.mats.body.gradientMap }))
  const layers = {
    outfit: layer(parts.body.base, toon(), true),
    skin: layer(parts.head.base, toon(), true),
    hair: layer(parts.hair.base, toon(), false)
  }
  const outline = layer(parts.whole.hull, outlineMat, false)

  let people = []
  let palette

  function seatOf(tableIndex, i, size) {
    const { chairs, radius } = TABLES[tableIndex]
    return chairs[radius ? Math.floor((i * chairs.length) / size) : i]
  }
  function placeInQueue(slot, i, size) {
    const columns = Math.min(4, Math.ceil(Math.sqrt(size)))
    const rows = Math.ceil(size / columns)
    const row = Math.floor(i / columns)
    const inRow = row === rows - 1 ? size - row * columns : columns
    return {
      x: 7.9 + ((i % columns) - (inRow - 1) / 2) * 0.47,
      z: QUEUE_SLOTS[slot] + ((rows - 1) / 2 - row) * 0.45,
      facing: 0
    }
  }

  /** Camino desde donde está la persona: baja de la silla, va por los pasillos y salta a la suya. */
  function route(person, { table, seat, spot }) {
    const path = []
    if (person.table !== null) {
      const { aisle } = TABLES[person.table]
      path.push({ x: person.x, z: aisle, y: 0, hop: true }, { x: CORRIDOR, z: aisle })
    } else if (person.z < -2) path.push({ x: person.x, z: -1.9 })
    else path.push({ x: CORRIDOR + 0.2, z: person.z })

    if (table !== undefined) {
      const { aisle } = TABLES[table]
      path.push({ x: CORRIDOR, z: aisle }, { x: seat.x, z: aisle }, { x: seat.x, z: seat.z, y: SEAT_Y, hop: true })
    } else if (spot) path.push({ x: CORRIDOR + 0.2, z: spot.z }, { x: spot.x, z: spot.z })
    else path.push({ x: CORRIDOR + 0.2, z: -1.6 }, { x: DOOR.x, z: -2.2 }, DOOR)
    return path
  }

  /**
   * Lleva a cada grupo a su sitio según la simulación.
   * @param {boolean} instant  sin recorrido: aparecen ya colocados
   */
  function sync({ tables, queue }, instant) {
    const homes = new Map()
    tables.forEach(({ group }, table) => group && homes.set(group.id, { size: group.size, table }))
    queue.forEach((group, slot) => homes.set(group.id, { size: group.size, slot }))

    if (instant) people = people.filter((person) => !person.leaving && homes.has(person.group))
    const present = new Set(people.map((person) => person.group))
    for (const [group, { size }] of homes) {
      if (present.has(group)) continue
      for (let i = 0; i < size; i++) {
        const seed = group * 31 + i
        people.push({
          group, index: i, seed, table: null, slot: null,
          x: DOOR.x + (random(seed) - 0.5) * 1.2, y: 0, z: DOOR.z, facing: 0,
          path: [], hop: null, delay: 0, phase: random(seed + 7) * Math.PI * 2, scale: 0.92 + random(seed + 3) * 0.2
        })
      }
    }

    // Si alguien deja una mesa, quien entra le da margen para salir.
    const vacating = people.some((person) => person.table !== null && !homes.has(person.group) && !person.leaving)
    for (const person of people) {
      const home = homes.get(person.group)
      const { index: i } = person
      if (!home) {
        if (person.leaving) continue
        person.path = route(person, {})
        person.delay = i * 0.05
        Object.assign(person, { leaving: true, table: null, slot: null, hop: null })
        continue
      }
      const table = home.table ?? null
      const slot = home.slot ?? null
      if (table === person.table && slot === person.slot && !instant) continue
      const target = table !== null ? seatOf(table, i, home.size) : placeInQueue(slot, i, home.size)
      person.rest = target.facing
      if (instant) {
        Object.assign(person, { x: target.x, z: target.z, y: table !== null ? SEAT_Y : 0, facing: target.facing, path: [], hop: null, delay: 0 })
      } else {
        // Avanzar un puesto en la cola es ir recto; lo demás, por los pasillos.
        person.path = person.slot !== null && slot !== null
          ? [{ x: target.x, z: target.z }]
          : route(person, table !== null ? { table, seat: target } : { spot: target })
        person.delay = i * 0.06 + (vacating && table !== null ? 0.7 : 0)
        person.hop = null
      }
      Object.assign(person, { table, slot })
    }
    people = people.slice(-CAPACITY)
    recolor()
  }

  const turnTo = (person, angle, dt) => {
    const gap = Math.atan2(Math.sin(angle - person.facing), Math.cos(angle - person.facing))
    person.facing += gap * Math.min(1, dt * 12)
    return Math.abs(gap) > 0.02
  }

  /** Avanza a una persona. Devuelve si sigue en movimiento. */
  function walk(person, dt) {
    const [next] = person.path
    if (!next) return person.rest !== undefined && turnTo(person, person.rest, dt)
    if (person.delay > 0) {
      person.delay -= dt
      return true
    }
    const dx = next.x - person.x
    const dz = next.z - person.z
    const distance = Math.hypot(dx, dz)
    if (next.hop) {
      person.hop ??= { t: 0, x: person.x, y: person.y, z: person.z, duration: 0.3 + distance * 0.09 }
      const { hop } = person
      hop.t = Math.min(1, hop.t + dt / hop.duration)
      person.x = THREE.MathUtils.lerp(hop.x, next.x, hop.t)
      person.z = THREE.MathUtils.lerp(hop.z, next.z, hop.t)
      person.y = THREE.MathUtils.lerp(hop.y, next.y, hop.t) + Math.sin(hop.t * Math.PI) * 0.8
      if (hop.t === 1) {
        person.hop = null
        person.path.shift()
      }
      return true
    }
    if (distance > 0.05) turnTo(person, Math.atan2(dx, dz), dt)
    const reach = SPEED * dt
    if (distance <= reach) {
      Object.assign(person, { x: next.x, z: next.z })
      person.path.shift()
    } else {
      person.x += (dx / distance) * reach
      person.z += (dz / distance) * reach
    }
    person.y = person.path.length ? Math.abs(Math.sin((person.x + person.z) * 4 + person.phase)) * 0.09 : 0
    return true
  }

  const dummy = new THREE.Object3D()
  /** @param {number} beat  tiempo ambiental: el público se mece con la música */
  function update(dt, beat) {
    let moving = false
    for (const person of people) moving = walk(person, dt) || moving
    const before = people.length
    people = people.filter((person) => !(person.leaving && !person.path.length))
    if (people.length !== before) recolor()

    people.forEach((person, i) => {
      const idle = person.path.length ? 0 : 1
      dummy.position.set(person.x, person.y + idle * Math.max(0, Math.sin(beat * 4 + person.phase)) * 0.035, person.z)
      dummy.rotation.set(0, person.facing, idle * Math.sin(beat * 2 + person.phase) * 0.07)
      dummy.scale.setScalar(person.scale)
      dummy.updateMatrix()
      dummy.matrix.toArray(matrices.array, i * 16)
    })
    matrices.needsUpdate = true
    return moving
  }

  function recolor() {
    if (!palette) return
    for (const name in layers) {
      const shift = { outfit: 11, skin: 17, hair: 23 }[name]
      people.forEach((person, i) => {
        // El color principal de la ropa es del grupo, para reconocerlo de un vistazo.
        const own = name !== 'outfit' || person.index % 3 === 2
        const tones = palette[name]
        layers[name].setColorAt(i, tones[Math.floor(random((own ? person.seed : person.group) + shift) * tones.length)])
      })
      if (layers[name].instanceColor) layers[name].instanceColor.needsUpdate = true
      layers[name].count = people.length
    }
    outline.count = people.length
  }

  return {
    sync,
    update,
    paint(value) {
      palette = value
      recolor()
    },
    dispose() {
      Object.values(layers).forEach((mesh) => mesh.dispose())
      outline.dispose()
    }
  }
}
