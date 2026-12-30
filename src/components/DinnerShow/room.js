// Decorado de la sala: escenario, barra, puerta y mesas. Lo que no se mueve se funde por material.
import * as THREE from 'three'

const STAGE_Y = 0.9
export const SEAT_Y = 0.3

// En el mismo orden que las mesas de simulation.js. `aisle`: pasillo (z) por el que se llega.
const LAYOUT = [
  { x: -4.7, z: -0.9, seats: 4, radius: 0.55, aisle: 0.6 },
  { x: -1.6, z: -0.9, seats: 6, radius: 0.72, aisle: 0.6 },
  { x: 1.6, z: -0.9, seats: 6, radius: 0.72, aisle: 0.6 },
  { x: 4.5, z: -0.9, seats: 4, radius: 0.55, aisle: 0.6 },
  { x: -5.2, z: 2.3, seats: 8, radius: 0.92, aisle: 0.6 },
  { x: 1.5, z: 2.1, seats: 12, length: 4.1, aisle: 0.6 },
  { x: -1.2, z: 5, seats: 16, length: 5.4, aisle: 3.6 }
]

/** Sillas de una mesa, ordenadas para que un grupo menor que la mesa quede bien repartido. */
function seatsOf({ x, z, seats, radius, length }) {
  if (radius) {
    return Array.from({ length: seats }, (_, i) => {
      const angle = ((i + 0.5) / seats) * Math.PI * 2
      const reach = radius + 0.36
      return { x: x + Math.sin(angle) * reach, z: z + Math.cos(angle) * reach, facing: angle + Math.PI }
    })
  }
  const perSide = seats / 2
  return Array.from({ length: seats }, (_, i) => {
    const side = i % 2 ? 1 : -1
    const column = Math.floor(i / 2)
    // Del centro a los extremos
    const offset = (column % 2 ? -1 : 1) * Math.ceil(column / 2) + (perSide % 2 ? 0 : -0.5)
    return { x: x + (offset * length) / perSide, z: z + side * 0.82, facing: side > 0 ? Math.PI : 0 }
  })
}
export const TABLES = LAYOUT.map((table) => ({ ...table, chairs: seatsOf(table) }))

/** Tela con pliegues. `gather` la recoge por el centro hacia su borde exterior (`side`). */
function drape(width, height, folds, { gather = 0, side = 0, scallops = 0 } = {}) {
  const cloth = new THREE.PlaneGeometry(width, height, folds * 6, 14)
  const { position } = cloth.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const v = position.getY(i) / height + 0.5 // 0 abajo, 1 arriba
    const pinch = 1 - gather * Math.sin(Math.min(1, (1 - v) * 1.5) * Math.PI) ** 2 - gather * 0.35 * (1 - v)
    const edge = (side * width) / 2
    position.setX(i, edge + (x - edge) * pinch)
    position.setZ(i, Math.sin((x / width) * folds * Math.PI * 2) * 0.13)
    // Borde inferior en ondas
    if (scallops) position.setY(i, position.getY(i) + (1 - v) * (0.42 - Math.abs(Math.sin((x / width + 0.5) * scallops * Math.PI)) * 0.42))
  }
  cloth.computeVertexNormals()
  return cloth
}

export function buildRoom(b, scene) {
  const { mats, own, geometry, add, box, cylinder, ball, profile, bulb, flat } = b
  const plain = { outline: false, cast: false }
  const still = new THREE.Group()
  scene.add(still)

  // --- Suelo y paredes de los lados ---
  box(still, [18.8, 0.4, 9.4], mats.ground, [0, -0.2, 1.85], { cast: false })
  box(still, [19.2, 0.3, 9.8], mats.soil, [0, -0.5, 1.85], { cast: false })
  for (let z = -1.9; z < 6.5; z += 1.1) box(still, [18.7, 0.01, 0.03], mats.soil, [0, 0.003, z], plain)
  box(still, [3.8, 3.7, 0.25], mats.body, [-7.5, 1.85, -2.7])
  // Pared de la entrada, con su hueco
  box(still, [0.95, 3.7, 0.25], mats.body, [6.1, 1.85, -2.7])
  box(still, [0.45, 3.7, 0.25], mats.body, [9.18, 1.85, -2.7])
  box(still, [2.4, 1.15, 0.25], mats.body, [7.75, 3.12, -2.7])
  box(still, [2.9, 3, 0.1], mats.belt, [7.75, 1.5, -4], plain)
  for (const x of [6.62, 8.9]) box(still, [0.14, 2.6, 0.4], mats.gold, [x, 1.3, -2.68])
  box(still, [2.42, 0.14, 0.4], mats.gold, [7.76, 2.62, -2.68])
  // Marquesina de la puerta
  box(still, [2.9, 0.34, 0.9], mats.curtain, [7.76, 2.98, -2.2])
  for (let i = 0; i < 7; i++) ball(still, 0.07, bulb, [6.56 + i * 0.4, 2.98, -1.74], plain)
  for (const x of [-7.5, 7.5]) box(still, [3.8, 0.16, 0.4], mats.bodyAlt, [x, 3.76, -2.7])

  // --- Alfombra de espera y catenaria ---
  box(still, [2.5, 0.03, 8.4], mats.curtain, [7.85, 0.015, 1.7], plain)
  for (const x of [6.72, 8.98]) box(still, [0.07, 0.01, 8.4], mats.gold, [x, 0.036, 1.7], plain)
  const posts = [1.9, 3.3, 4.7, 6.1]
  posts.forEach((z, i) => {
    cylinder(still, [0.05, 0.05, 0.8, 8], mats.gold, [9.12, 0.4, z])
    ball(still, 0.09, mats.gold, [9.12, 0.84, z])
    if (i) {
      const rope = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(9.12, 0.74, posts[i - 1]),
        new THREE.Vector3(9.12, 0.3, z - 0.7),
        new THREE.Vector3(9.12, 0.74, z)
      )
      add(still, geometry(`rope${i}`, () => new THREE.TubeGeometry(rope, 8, 0.045, 6)), mats.curtain, [0, 0, 0], plain)
    }
  })

  // --- Barra ---
  box(still, [3.2, 1.05, 0.7], mats.wood, [-7.6, 0.52, -1.2])
  box(still, [3.4, 0.12, 0.95], mats.gold, [-7.6, 1.1, -1.2])
  for (let i = 0; i < 6; i++) box(still, [0.36, 0.66, 0.05], mats.curtain, [-8.9 + i * 0.52, 0.54, -0.84], plain)
  for (const y of [1.55, 2.4]) {
    box(still, [3, 0.09, 0.36], mats.gold, [-7.6, y, -2.4])
    for (let i = 0; i < 9; i++) {
      const bottle = [mats.accent, mats.paper, mats.highlight, mats.leaf][(i * 5 + Math.round(y)) % 4]
      const height = 0.34 + ((i * 3) % 4) * 0.05
      cylinder(still, [0.08, 0.09, height, 8], bottle, [-8.86 + i * 0.315, y + 0.05 + height / 2, -2.4], plain)
      cylinder(still, [0.03, 0.03, 0.14, 6], bottle, [-8.86 + i * 0.315, y + 0.1 + height, -2.4], plain)
    }
  }
  for (const x of [-8.7, -7.6, -6.5]) {
    cylinder(still, [0.22, 0.22, 0.1, 12], mats.accent, [x, 0.72, -0.35])
    cylinder(still, [0.04, 0.12, 0.68, 8], mats.gold, [x, 0.34, -0.35], plain)
  }
  for (const x of [-8.4, -6.8]) {
    cylinder(still, [0.02, 0.02, 0.7, 4], mats.belt, [x, 3.5, -1.2], plain)
    cylinder(still, [0.08, 0.3, 0.26, 12], mats.gold, [x, 3.05, -1.2])
    ball(still, 0.12, bulb, [x, 2.9, -1.2], plain)
  }

  // --- Escenario ---
  box(still, [11, STAGE_Y, 3.7], mats.wood, [0, STAGE_Y / 2, -4.75])
  const apron = add(still, geometry('apron', () => new THREE.CylinderGeometry(3.6, 3.6, STAGE_Y, 36, 1, false, -Math.PI / 2, Math.PI)), mats.wood, [0, STAGE_Y / 2, -2.92])
  apron.scale.z = 0.24
  for (let x = -5; x <= 5; x += 0.5) box(still, [0.02, 0.01, 3.6], mats.belt, [x, STAGE_Y + 0.004, -4.75], plain)
  box(still, [11, 5.4, 0.2], mats.belt, [0, 2.7, -6.6])
  // Rayos del telón de fondo
  const rays = 13
  for (let i = 0; i < rays; i++) {
    const [from, to] = [i, i + 1].map((n) => (n / rays) * Math.PI)
    const ray = [[0, 0], [Math.cos(from) * 4.5, Math.sin(from) * 3.9], [Math.cos(to) * 4.5, Math.sin(to) * 3.9]]
    add(still, profile(`ray${i}`, ray, 0.08), i % 2 ? mats.velvet : mats.gold, [0, STAGE_Y, -6.42], plain)
  }
  // Boca del escenario
  for (const side of [-1, 1]) {
    box(still, [0.7, 5.2, 0.6], mats.bodyAlt, [side * 5.35, 2.6, -2.95])
    box(still, [0.9, 0.3, 0.8], mats.gold, [side * 5.35, 0.15, -2.95])
    box(still, [0.9, 0.24, 0.8], mats.gold, [side * 5.35, 5.2, -2.95])
    add(still, geometry(`drape${side}`, () => drape(2.6, 4.3, 7, { gather: 0.42, side })), mats.curtain, [side * 3.75, STAGE_Y + 2.1, -3.35], { outline: false })
    add(still, geometry('knot', () => new THREE.TorusGeometry(0.36, 0.09, 8, 16).rotateX(Math.PI / 2)), mats.gold, [side * 4.6, 2.55, -3.3])
  }
  box(still, [11.4, 0.75, 0.6], mats.bodyAlt, [0, 5.55, -2.95])
  box(still, [11.7, 0.14, 0.8], mats.gold, [0, 5.98, -2.95])
  add(still, geometry('valance', () => drape(10, 1.25, 22, { scallops: 5 })), mats.curtain, [0, 4.6, -3.1], { outline: false })

  // Bombillas en dos tandas alternas: es el rótulo de la sala
  const chase = [0, 1].map(() => flat({ color: '#ffffff' }))
  const bulbAt = (i, position) => ball(still, 0.085, chase[i % 2], position, plain)
  for (let i = 0; i < 26; i++) bulbAt(i, [-5.4 + i * 0.432, 5.55, -2.6])
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) bulbAt(i, [side * 5.35, 0.75 + i * 0.52, -2.6])
  for (let i = 0; i < 15; i++) {
    const angle = Math.PI * (0.06 + (i / 14) * 0.88)
    bulbAt(i, [Math.cos(angle) * 3.55, STAGE_Y + 0.05, -2.92 + Math.sin(angle) * 0.82])
  }

  // --- Mesas: mantel y lámpara propios, para encenderse por separado ---
  const glow = own(haloTexture())
  const disc = own(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2))
  const tables = TABLES.map(({ x, z, radius, length, chairs }) => {
    const cloth = own(new THREE.MeshToonMaterial({ gradientMap: mats.body.gradientMap }))
    const lampMat = flat({})
    const haloMat = own(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    const poolMat = flat({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })

    if (radius) cylinder(still, [radius, radius + 0.08, 0.62, 28], cloth, [x, 0.36, z])
    else box(still, [length, 0.62, 0.95], cloth, [x, 0.36, z])

    chairs.forEach((chair) => {
      cylinder(still, [0.19, 0.17, 0.09, 12], mats.velvet, [chair.x, SEAT_Y - 0.05, chair.z])
      cylinder(still, [0.05, 0.12, 0.24, 6], mats.gold, [chair.x, 0.12, chair.z], plain)
    })
    const lamps = radius ? [0] : [-length * 0.32, 0, length * 0.32]
    const halos = lamps.map((offset) => {
      cylinder(still, [0.1, 0.12, 0.06, 10], mats.gold, [x + offset, 0.7, z], plain)
      ball(still, 0.11, lampMat, [x + offset, 0.83, z], { cast: false })
      const halo = new THREE.Sprite(haloMat)
      halo.position.set(x + offset, 0.85, z)
      halo.scale.setScalar(1.5)
      scene.add(halo)
      return halo
    })
    const pool = new THREE.Mesh(disc, poolMat)
    pool.position.set(x, 0.02, z)
    pool.scale.set(radius ? radius + 1.3 : length / 2 + 1.4, 1, radius ? radius + 1.3 : 2.1)
    scene.add(pool)

    return {
      /** level: 0 apagada, 1 encendida. */
      light(level, palette) {
        cloth.color.copy(palette.clothOff).lerp(palette.paper, level)
        lampMat.color.copy(palette.lampOff).lerp(palette.bulbOn, level)
        haloMat.color.copy(palette.gold)
        poolMat.color.copy(palette.gold)
        haloMat.opacity = level * 0.6
        poolMat.opacity = level * 0.34
        pool.visible = level > 0
        halos.forEach((halo) => (halo.visible = level > 0))
      }
    }
  })
  b.bake(still)

  return { tables, chase, glow }
}

/** Mancha de luz suave. */
function haloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.4)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}
