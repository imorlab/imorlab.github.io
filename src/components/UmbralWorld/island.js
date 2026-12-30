// Terreno, agua, vegetación y vecinos del mundo (furgoneta de correos, velero, gaviotas, nubes, humo).
import * as THREE from 'three'

export const WATER_Y = -0.75
const CENTER_Z = -0.6
export const ROAD = { x: 0, z: 0.9, rx: 3, rz: 1.9 }

/** Costa irregular: `grow` la separa de la orilla. */
function coast(grow = 0, steps = 110) {
  return Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2
    const wobble = 1 + 0.035 * Math.sin(2 * a + 0.6) + 0.04 * Math.sin(3 * a + 1.9) + 0.02 * Math.sin(5 * a)
    return [Math.cos(a) * (9.1 * wobble + grow), CENTER_Z + Math.sin(a) * (6.7 * wobble + grow)]
  })
}
const ellipse = (cx, cz, rx, rz, steps = 48) =>
  Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2
    return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]
  })

export function buildIsland(b, scene) {
  const { mats, own, add, box, cylinder, ball, geometry, plate, flat, bake, bulb } = b
  const land = new THREE.Group()
  scene.add(land)

  // --- Agua: la página hace de mar; solo se dibujan el bajío y las ondas que salen de la orilla ---
  const shallow = flat({ transparent: true, depthWrite: false })
  const ringMats = []
  const water = (outline, holes, material, y) => {
    const mesh = new THREE.Mesh(plate(`w${y}`, outline, 0.001, holes).base, material)
    mesh.position.y = y
    scene.add(mesh)
    return mesh
  }
  water(coast(0.9), [], shallow, WATER_Y)
  water(coast(2.1), [], shallow, WATER_Y - 0.01)
  const ripples = [0, 1, 2].map((i) => {
    const material = flat({ transparent: true, depthWrite: false })
    ringMats.push(material)
    return water(coast(0.5), [coast(0.43)], material, WATER_Y + 0.01 + i * 0.002)
  })

  // --- Tierra: playa, hierba y una loma por edificio ---
  add(land, plate('beach', coast(-0.25), 0.3, [], 0.22), mats.sand, [0, -0.82, 0])
  add(land, plate('soil', coast(-0.75), 0.4), mats.soil, [0, -0.5, 0])
  add(land, plate('lawn', coast(-0.7), 0.14), mats.lawn, [0, -0.14, 0])
  const hill = (key, x, z, rx, rz, h, material = mats.hill) =>
    add(land, plate(key, ellipse(x, z, rx, rz), h - 0.12, [], 0.12), material, [0, 0, 0])
  hill('hHouse', -5.9, -0.7, 2.75, 2.2, 0.5)
  hill('hWork', 0.3, -4.5, 4.6, 2.2, 0.5)
  hill('hRock', 6.1, -1.7, 2.3, 2, 0.45, mats.bodyAlt)
  hill('hRock2', 6.3, -2.1, 1.7, 1.45, 0.95, mats.bodyAlt)

  // Caminos: primero todos los bordillos y encima todo el firme, para que los cruces queden limpios.
  const plain = { outline: false, cast: false }
  const spurs = [
    [[-2.7, 0.6], [-4.4, 0.6]],
    [[0.4, -0.9], [0.4, -2.6]],
    [[2.7, 0.6], [4.9, 0.7]],
    [[1.5, 2.5], [2, 4.6]]
  ]
  for (const [extra, h, material] of [[0.14, 0.05, mats.bodyAlt], [0, 0.09, mats.path]]) {
    const w = 0.42 + extra
    add(
      land,
      plate(`road${h}`, ellipse(ROAD.x, ROAD.z, ROAD.rx + w, ROAD.rz + w), h, [ellipse(ROAD.x, ROAD.z, ROAD.rx - w, ROAD.rz - w)]),
      material,
      [0, 0, 0],
      plain
    )
    for (const [[x1, z1], [x2, z2]] of spurs) {
      const strip = box(land, [Math.hypot(x2 - x1, z2 - z1), h, 0.7 + extra * 2], material, [(x1 + x2) / 2, h / 2, (z1 + z2) / 2], plain)
      strip.rotation.y = -Math.atan2(z2 - z1, x2 - x1)
    }
  }

  // --- Plaza central: un estanque con surtidor ---
  add(land, plate('basin', ellipse(0, 0.9, 1.05, 0.8), 0.3, [ellipse(0, 0.9, 0.85, 0.62)]), mats.body, [0, 0, 0])
  add(land, plate('pool', ellipse(0, 0.9, 0.87, 0.64), 0.16), mats.accent, [0, 0, 0], plain)
  cylinder(land, [0.12, 0.18, 0.55, 10], mats.body, [0, 0.35, 0.9])
  cylinder(land, [0.4, 0.14, 0.14, 14], mats.body, [0, 0.68, 0.9])

  // --- Vegetación y rocas ---
  const tree = (x, z, s, y = 0) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.scale.setScalar(s)
    cylinder(g, [0.1, 0.15, 0.8, 8], mats.soil, [0, 0.4, 0])
    ball(g, 0.72, mats.leaf, [0, 1.35, 0])
    ball(g, 0.45, mats.leaf, [0.42, 1.05, 0.25])
    land.add(g)
  }
  const pine = (x, z, s, y = 0) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.scale.setScalar(s)
    cylinder(g, [0.1, 0.13, 0.5, 8], mats.soil, [0, 0.25, 0])
    cylinder(g, [0.32, 0.75, 0.75, 10], mats.leaf, [0, 0.8, 0])
    cylinder(g, [0.2, 0.58, 0.7, 10], mats.leaf, [0, 1.35, 0])
    cylinder(g, [0.02, 0.4, 0.75, 10], mats.leaf, [0, 1.95, 0])
    land.add(g)
  }
  pine(-7.9, -1.9, 1, 0.3)
  pine(-6.6, -3.4, 1.15)
  pine(-5.5, -4.3, 0.85)
  pine(-4.6, -5.1, 1.1)
  tree(-7.9, 1, 0.8, 0.2)
  tree(-3.4, 3.7, 0.9)
  tree(-4.6, 3.5, 0.6)
  pine(5.3, -4.6, 1)
  pine(4.2, -5.4, 0.8)
  tree(6.4, 1.9, 0.75)
  tree(-1.5, 4.3, 0.6)
  tree(4.6, 2.9, 0.6)
  for (const [x, z, r] of [[-0.45, 2, 0.17], [0.7, 0, 0.16]]) {
    ball(land, r, mats.leaf, [x, r * 0.6, z])
  }
  const rock = (x, z, s, y = -0.6) => {
    const m = add(land, geometry('rock', () => new THREE.DodecahedronGeometry(0.5)), mats.bodyAlt, [x, y, z])
    m.scale.set(s, s * 0.75, s)
    m.rotation.set(s, x, 0)
  }
  for (const [x, z, s] of [[8.7, -1.6, 1.1], [8.9, -0.4, 0.7], [7.9, -3.6, 1], [-8.8, 2, 0.8], [-9.3, 0.9, 0.55], [-3.4, 5.9, 0.6], [6.9, 3.2, 0.7]]) rock(x, z, s)

  // Farolas junto a los caminos
  const lampPosts = [[-2.9, -1.4], [1.2, -1.7], [3.1, 3], [-0.6, 3.4]]
  for (const [x, z] of lampPosts) {
    cylinder(land, [0.05, 0.07, 1.5, 8], mats.belt, [x, 0.75, z])
    ball(land, 0.17, bulb, [x, 1.58, z], { cast: false })
  }
  bake(land)

  // --- Furgoneta de correos ---
  const van = new THREE.Group()
  box(van, [0.85, 0.62, 0.62], mats.paper, [-0.18, 0.5, 0])
  box(van, [0.87, 0.14, 0.64], mats.highlight, [-0.18, 0.42, 0], plain)
  box(van, [0.42, 0.42, 0.58], mats.highlight, [0.45, 0.4, 0])
  box(van, [0.04, 0.2, 0.44], mats.belt, [0.66, 0.47, 0], plain)
  for (const x of [-0.35, 0.4]) {
    for (const z of [-0.3, 0.3]) cylinder(van, [0.14, 0.14, 0.12, 12], mats.belt, [x, 0.15, z]).rotation.x = Math.PI / 2
  }
  for (const z of [-0.17, 0.17]) ball(van, 0.06, bulb, [0.68, 0.32, z], plain)
  scene.add(bake(van))

  // --- Velero ---
  const boat = new THREE.Group()
  const hull = [[-0.75, -0.22], [0.2, -0.3], [0.9, 0], [0.2, 0.3], [-0.75, 0.22]]
  add(boat, plate('hull', hull, 0.3), mats.highlight, [0, 0, 0])
  cylinder(boat, [0.03, 0.03, 1.7, 6], mats.soil, [0.05, 1, 0])
  add(boat, b.profile('sail', [[0, 0], [0.75, 0], [0, 1.35]], 0.04), mats.paper, [0.12, 0.42, 0])
  add(boat, b.profile('jib', [[0, 0], [-0.55, 0], [0, 1.1]], 0.04), mats.accent, [0, 0.42, 0])
  scene.add(bake(boat))

  // --- Gaviotas ---
  const wing = geometry('wing', () => new THREE.BoxGeometry(0.18, 0.03, 0.52).translate(0, 0, 0.26))
  const gulls = [0, 1, 2].map(() => {
    const gull = new THREE.Group()
    const right = add(gull, wing, mats.paper, [0, 0, 0], { cast: false })
    const left = add(gull, wing, mats.paper, [0, 0, 0], { cast: false })
    left.rotation.y = Math.PI
    box(gull, [0.42, 0.1, 0.12], mats.paper, [0.03, 0, 0], { cast: false })
    gull.userData = { left, right }
    scene.add(gull)
    return gull
  })

  // --- Nubes, por detrás de la isla ---
  const clouds = [[1, 0.1, 4.3], [0.75, 0.6, 5.4]].map(([size, phase, y]) => {
    const cloud = new THREE.Group()
    for (const [x, cy, r] of [[0, 0, 0.8], [0.85, -0.15, 0.6], [-0.85, -0.2, 0.55], [1.45, -0.32, 0.35]]) {
      ball(cloud, r, mats.cloud, [x, cy, 0], { cast: false }).scale.z = 0.6
    }
    bake(cloud)
    scene.add(cloud)
    return { cloud, size, phase, y }
  })

  // --- Humo ---
  const puffs = Array.from({ length: 5 }, () => ball(scene, 0.26, mats.cloud, [0, 0, 0], { cast: false }))

  const place = (object, x, y, z, dx, dz) => {
    object.position.set(x, y, z)
    object.rotation.y = Math.atan2(-dz, dx)
  }

  return {
    lampPosts,
    paint(palette) {
      shallow.color.copy(palette.accent)
      shallow.opacity = palette.dark ? 0.07 : 0.11
      ringMats.forEach((material) => material.color.copy(palette.accent))
      gulls.forEach((gull) => (gull.visible = !palette.dark))
    },
    /** Coloca todo lo que se mueve en el instante `t` (segundos). */
    update(t, chimney) {
      ripples.forEach((ring, i) => {
        const k = (t * 0.09 + i / 3) % 1
        ring.scale.set(1 + k * 0.2, 1, 1 + k * 0.24)
        ringMats[i].opacity = 0.55 * Math.min(1, k * 6) * (1 - k)
      })

      // Frena al pasar por delante de Contacto, como quien recoge el correo.
      const turn = t * 0.32
      const a = turn - 0.75 * Math.sin(turn) - 0.1
      place(van, ROAD.x + Math.cos(a) * ROAD.rx, 0.09, ROAD.z + Math.sin(a) * ROAD.rz, -Math.sin(a) * ROAD.rx, Math.cos(a) * ROAD.rz)

      // Zarpa junto al muelle y se aleja de él: así tarda en pasar por detrás de la etiqueta de CTx.
      const s = 1.85 + t * 0.03
      place(boat, Math.cos(s) * 10.6, WATER_Y + Math.sin(t * 1.4) * 0.04, CENTER_Z + Math.sin(s) * 8.3, -Math.sin(s) * 10.6, Math.cos(s) * 8.3)
      boat.rotation.x = Math.sin(t * 1.1) * 0.06

      gulls.forEach((gull, i) => {
        const g = t * 0.45 + i * 1.7
        const r = 1.8 + i * 0.3
        place(gull, 6.3 + Math.cos(g) * r, 6.2 + i * 0.45 + Math.sin(t + i) * 0.15, -2.1 + Math.sin(g) * r, -Math.cos(g), -Math.sin(g))
        const flap = Math.sin(t * 5 + i * 2) * 0.35 + 0.3
        gull.userData.right.rotation.x = -flap
        gull.userData.left.rotation.x = flap
      })

      clouds.forEach(({ cloud, size, phase, y }) => {
        const k = (t * 0.008 + phase) % 1
        cloud.position.set(-11 + k * 22, y, -9.5)
        // Nace y se disuelve encogiendo: no hay borde por el que entrar.
        cloud.scale.setScalar(size * Math.min(1, Math.sin(k * Math.PI) * 4) + 0.001)
      })

      puffs.forEach((puff, i) => {
        const k = (t * 0.16 + i / puffs.length) % 1
        puff.position.set(chimney.x + k * k * 1.3, chimney.y + k * 2.1, chimney.z - k * 0.3)
        puff.scale.setScalar(0.25 + Math.sin(k * Math.PI) * 0.95)
      })
    }
  }
}
