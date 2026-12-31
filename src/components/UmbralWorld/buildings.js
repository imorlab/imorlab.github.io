// Los cuatro edificios. Cada uno mira a +z en sus coordenadas y se gira al colocarlo en la isla.
import * as THREE from 'three'

const PLAIN = { outline: false, cast: false }

/** Casa-estudio: vivienda a dos aguas con chimenea y un estudio acristalado al lado. */
function house(b, g) {
  const { mats, box, cylinder, ball, gable, pane, glass } = b
  box(g, [4.1, 0.16, 2.7], mats.bodyAlt, [0.1, 0.08, 0])
  box(g, [2, 1.7, 2.1], mats.body, [-0.7, 1, 0])
  gable(g, [2, 1.15, 2.1], mats.body, mats.highlight, [-0.7, 1.85, 0])
  box(g, [0.42, 1.25, 0.42], mats.bodyAlt, [-1.15, 2.95, -0.55])
  box(g, [0.56, 0.14, 0.56], mats.belt, [-1.15, 3.6, -0.55])
  // Fachada
  box(g, [0.62, 1.05, 0.04], b.bulb, [-0.3, 0.7, 1.06], PLAIN) // luz tras la puerta, que va aparte (buildPlaces)
  box(g, [0.95, 0.1, 0.5], mats.highlight, [-0.3, 1.36, 1.25])
  pane(g, [0.42, 0.5], [-1.2, 1.05, 1.06])
  const attic = cylinder(g, [0.27, 0.27, 0.1, 20], mats.paper, [-0.7, 2.3, 1.07])
  attic.rotation.x = Math.PI / 2
  const eye = cylinder(g, [0.19, 0.19, 0.04, 20], glass, [-0.7, 2.3, 1.13], PLAIN)
  eye.rotation.x = Math.PI / 2
  for (const z of [-0.45, 0.45]) pane(g, [0.45, 0.6], [-1.71, 1.1, z], -Math.PI / 2)
  // Estudio: ventanal con la mesa de trabajo a contraluz
  box(g, [1.75, 1.35, 1.9], mats.bodyAlt, [1.15, 0.83, -0.1])
  box(g, [1.95, 0.16, 2.1], mats.body, [1.15, 1.58, -0.1])
  pane(g, [1.35, 0.85], [1.15, 0.85, 0.86])
  box(g, [1.1, 0.06, 0.03], mats.belt, [1.15, 0.68, 0.96], PLAIN)
  box(g, [0.46, 0.3, 0.03], mats.belt, [1.25, 0.93, 0.96], PLAIN)
  box(g, [0.06, 0.12, 0.03], mats.belt, [1.25, 0.75, 0.96], PLAIN)
  for (const x of [0.75, 1.65]) box(g, [0.05, 0.26, 0.03], mats.belt, [x, 0.55, 0.96], PLAIN)
  // Azotea: telescopio y maceta
  for (const a of [0, 2.1, 4.2]) cylinder(g, [0.025, 0.025, 0.55, 6], mats.belt, [1.5 + Math.cos(a) * 0.12, 1.9, -0.2 + Math.sin(a) * 0.12])
  const scope = cylinder(g, [0.12, 0.08, 0.8, 12], mats.accent, [1.5, 2.25, -0.2])
  scope.rotation.set(0.5, 0, -0.75)
  cylinder(g, [0.16, 0.12, 0.24, 10], mats.highlight, [0.65, 1.78, 0.4])
  ball(g, 0.24, mats.leaf, [0.65, 2.02, 0.4])
  // Escalones y seto
  box(g, [0.9, 0.12, 0.35], mats.body, [-0.3, 0.02, 1.5])
  box(g, [0.75, 0.34, 0.28], mats.leaf, [-1.35, 0.17, 1.5])
  box(g, [1.3, 0.34, 0.28], mats.leaf, [1.2, 0.17, 1.4])
}

/** Taller de proyectos: nave en diente de sierra con una entrada gigante, un escenario y un puesto de feria. */
function workshop(b, g) {
  const { mats, add, box, cylinder, ball, profile, ticket, pane, glass } = b
  box(g, [4.3, 0.14, 2.7], mats.bodyAlt, [-0.75, 0.07, -0.3])
  box(g, [3.9, 1.75, 2.3], mats.body, [-0.75, 1, -0.3])
  for (const i of [0, 1, 2]) {
    const x = -2.05 + i * 1.3
    add(g, profile('saw', [[-0.65, 0], [0.65, 0], [-0.65, 0.85]], 2.3), mats.body, [x, 1.87, -0.3])
    const slope = Math.atan2(0.85, 1.3)
    const slab = box(g, [1.6, 0.12, 2.5], mats.bodyAlt, [x + 0.04, 2.36, -0.3])
    slab.rotation.z = -slope
    box(g, [0.05, 0.55, 1.9], glass, [x - 0.66, 2.25, -0.3], PLAIN)
  }
  // Portón abierto: dentro cuelga una entrada a medio hacer
  box(g, [1.75, 1.4, 0.1], mats.paper, [-0.95, 0.83, 0.86])
  box(g, [1.55, 1.28, 0.05], glass, [-0.95, 0.78, 0.9], PLAIN)
  ticket(g, [0.95, 0.5, 0.06], mats.accent, [-1.05, 0.95, 0.97])
  box(g, [1.6, 0.16, 0.03], mats.belt, [-0.95, 0.28, 0.95], PLAIN)
  box(g, [0.85, 1.35, 0.08], mats.highlight, [0.4, 0.8, 0.95])
  pane(g, [0.5, 0.5], [-2.3, 1.05, 0.87])
  for (const z of [-0.85, 0.25]) pane(g, [0.6, 0.6], [-2.71, 1.05, z], -Math.PI / 2)
  // La entrada gigante del tejado
  for (const x of [-1.55, 0]) cylinder(g, [0.06, 0.06, 1.6, 8], mats.belt, [x, 2.55, 0.75])
  const sign = ticket(g, [2.7, 1.25, 0.2], mats.accent, [-0.78, 3.45, 0.78])
  sign.rotation.z = 0.07

  // Escenario
  const s = new THREE.Group()
  s.position.set(2.75, 0, 0.35)
  g.add(s)
  box(s, [2.5, 0.42, 1.9], mats.belt, [0, 0.21, 0])
  box(s, [2.5, 0.08, 1.9], mats.bodyAlt, [0, 0.46, 0])
  // Un solo arco delante: con la caja de focos completa la escena quedaba tapada
  for (const x of [-1.2, 1.2]) {
    box(s, [0.15, 2.75, 0.15], mats.bodyAlt, [x, 1.75, 0.55])
    box(s, [0.42, 0.85, 0.4], mats.belt, [x * 0.68, 0.92, 0.35])
    cylinder(s, [0.13, 0.13, 0.04, 12], mats.accent, [x * 0.68, 1.05, 0.57], PLAIN).rotation.x = Math.PI / 2
  }
  box(s, [2.75, 0.2, 0.2], mats.bodyAlt, [0, 3.15, 0.55])
  box(s, [2.3, 1.9, 0.08], mats.highlight, [0, 1.45, -0.75])
  const burst = cylinder(s, [0.5, 0.5, 0.04, 24], mats.paper, [0, 1.6, -0.69], PLAIN)
  burst.rotation.x = Math.PI / 2
  for (const x of [-0.75, 0, 0.75]) {
    cylinder(s, [0.09, 0.15, 0.24, 10], mats.belt, [x, 2.93, 0.6])
    ball(s, 0.1, b.bulb, [x, 2.8, 0.6], PLAIN)
  }
  cylinder(s, [0.02, 0.02, 0.75, 6], mats.paper, [0, 0.85, 0.3])
  ball(s, 0.08, mats.paper, [0, 1.25, 0.3])
}

/** Puesto de feria: va suelto, en la hierba junto al taller, pero se destaca con él. */
function stall(b, g) {
  const { mats, box, cylinder, ticket } = b
  const s = new THREE.Group()
  s.position.set(-3.75, 0, 0.75)
  s.rotation.y = -0.15
  g.add(s)
  box(s, [1.3, 0.6, 0.6], mats.bodyAlt, [0, 0.3, 0])
  box(s, [1.45, 0.08, 0.75], mats.paper, [0, 0.64, 0])
  for (const x of [-0.65, 0.65]) cylinder(s, [0.035, 0.035, 1.7, 6], mats.belt, [x, 0.85, 0.35])
  for (const x of [-0.65, 0.65]) cylinder(s, [0.035, 0.035, 2, 6], mats.belt, [x, 1, -0.35])
  for (let i = 0; i < 5; i++) {
    const slat = box(s, [0.32, 0.07, 1.15], i % 2 ? mats.paper : mats.highlight, [-0.64 + i * 0.32, 1.86, 0.05])
    slat.rotation.x = 0.3
  }
  ticket(s, [0.5, 0.26, 0.05], mats.accent, [0.2, 0.82, 0.1])
}

/** Contacto: faro a franjas con una oficina de correos a sus pies y el buzón junto al camino. */
function lighthouse(b, g) {
  const { mats, add, box, cylinder, ball, gable, pane, profile, bulb } = b
  // Torre
  const t = new THREE.Group()
  t.position.set(0.5, 0.5, -0.5)
  g.add(t)
  cylinder(t, [1.05, 1.15, 0.25, 24], mats.bodyAlt, [0, 0.12, 0])
  const bands = 5
  const radius = (k) => 0.92 - k * 0.34
  for (let i = 0; i < bands; i++) {
    cylinder(t, [radius((i + 1) / bands), radius(i / bands), 0.82, 24], i % 2 ? mats.highlight : mats.paper, [0, 0.66 + i * 0.82, 0])
  }
  for (const [y, z] of [[1.75, 0.8], [3.3, 0.68]]) pane(t, [0.2, 0.36], [0, y, z])
  cylinder(t, [0.92, 0.7, 0.2, 24], mats.bodyAlt, [0, 4.45, 0])
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    cylinder(t, [0.022, 0.022, 0.36, 5], mats.belt, [Math.cos(a) * 0.84, 4.72, Math.sin(a) * 0.84], { outline: false })
  }
  add(t, b.geometry('rail', () => new THREE.TorusGeometry(0.84, 0.03, 6, 32).rotateX(Math.PI / 2)), mats.belt, [0, 4.9, 0], { outline: false })
  cylinder(t, [0.42, 0.42, 0.75, 16], bulb, [0, 4.93, 0], { cast: false })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    cylinder(t, [0.03, 0.03, 0.75, 5], mats.belt, [Math.cos(a) * 0.44, 4.93, Math.sin(a) * 0.44], { outline: false })
  }
  cylinder(t, [0.06, 0.64, 0.55, 20], mats.accent, [0, 5.58, 0])
  ball(t, 0.1, mats.accent, [0, 5.92, 0])

  // Oficina de correos
  const o = new THREE.Group()
  o.position.set(-0.75, 0, 0.95)
  g.add(o)
  box(o, [1.8, 1.15, 1.5], mats.body, [0, 0.57, 0])
  gable(o, [1.8, 0.75, 1.5], mats.body, mats.accent, [0, 1.15, 0])
  box(o, [0.5, 0.85, 0.04], bulb, [0.45, 0.43, 0.76], PLAIN) // luz tras la puerta, que va aparte (buildPlaces)
  pane(o, [0.5, 0.42], [-0.4, 0.62, 0.76])
  pane(o, [0.5, 0.42], [-0.91, 0.62, 0], -Math.PI / 2)
  // Rótulo con un sobre
  const envelope = box(o, [0.85, 0.55, 0.1], mats.paper, [0, 1.55, 0.98])
  add(envelope, profile('flap', [[-0.38, 0.24], [0.38, 0.24], [0, -0.06]], 0.04), mats.highlight, [0, 0, 0.06], PLAIN)
}

/** Buzón con la bandera levantada, a escala de cuento para que se lea de lejos. */
function mailbox(b, g) {
  const { mats, add, box, cylinder, geometry } = b
  const m = new THREE.Group()
  m.position.set(-2.45, -0.45, 1.5)
  m.rotation.y = 0.75
  m.scale.setScalar(1.15)
  g.add(m)
  cylinder(m, [0.07, 0.09, 0.75, 8], mats.belt, [0, 0.37, 0])
  const shell = () => {
    const s = new THREE.Shape()
    s.moveTo(-0.24, 0)
    s.lineTo(0.24, 0)
    s.lineTo(0.24, 0.24)
    s.absarc(0, 0.24, 0.24, 0, Math.PI, false)
    return new THREE.ExtrudeGeometry(s, { depth: 0.75, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -0.37)
  }
  add(m, geometry('mailbox', shell), mats.highlight, [0, 0.72, 0])
  box(m, [0.34, 0.05, 0.03], mats.belt, [0, 0.98, 0.4], PLAIN)
  box(m, [0.05, 0.5, 0.05], mats.paper, [0.29, 1.12, -0.05])
  box(m, [0.05, 0.18, 0.26], mats.paper, [0.29, 1.3, 0.06])
}

/** CTx: la planta de entradas en miniatura, montada en el muelle. */
function plant(b, g) {
  const { mats, box, cylinder, ball, bulb } = b
  // Muelle
  for (let i = 0; i < 9; i++) box(g, [0.56, 0.14, 2.9], i % 2 ? mats.soil : mats.sand, [-2.24 + i * 0.56, 0, 0])
  for (const x of [-2.3, 0, 2.3]) {
    for (const z of [-1.2, 1.38]) cylinder(g, [0.1, 0.1, 1.2, 8], mats.belt, [x, -0.45, z])
  }
  // Cinta
  box(g, [4, 0.14, 0.75], mats.belt, [-0.1, 0.66, 0.3])
  for (const z of [-0.11, 0.71]) box(g, [4, 0.22, 0.07], mats.bodyAlt, [-0.1, 0.65, z])
  for (const x of [-1.8, -0.1, 1.6]) box(g, [0.14, 0.5, 0.7], mats.bodyAlt, [x, 0.32, 0.3])
  // Taquilla con el carrito, cobro y emisión: las tres máquinas de la planta grande
  box(g, [0.9, 0.95, 0.4], mats.bodyAlt, [-1.45, 0.55, -0.55])
  box(g, [1.05, 0.75, 0.16], mats.body, [-1.45, 1.5, -0.5])
  box(g, [0.85, 0.55, 0.04], mats.belt, [-1.45, 1.5, -0.4], PLAIN)
  for (const i of [0, 1]) box(g, [0.5 - i * 0.14, 0.08, 0.03], mats.paper, [-1.58 - i * 0.07, 1.64 - i * 0.16, -0.37], PLAIN)
  box(g, [0.3, 0.12, 0.03], mats.highlight, [-1.22, 1.33, -0.37], PLAIN)
  box(g, [1.1, 1.5, 0.5], mats.body, [0, 0.82, -0.5])
  box(g, [1.25, 0.28, 1.35], mats.accent, [0, 1.65, -0.1])
  box(g, [0.5, 0.62, 0.2], mats.body, [0, 2.08, 0.1])
  box(g, [0.36, 0.2, 0.03], mats.belt, [0, 2.2, 0.21], PLAIN)
  box(g, [0.3, 0.4, 0.05], mats.highlight, [0, 2.5, 0.1])
  box(g, [1.2, 1.6, 0.5], mats.body, [1.4, 0.87, -0.5])
  box(g, [1.3, 0.4, 1.35], mats.body, [1.4, 1.7, -0.1])
  box(g, [0.8, 0.8, 0.1], mats.paper, [1.4, 2.35, 0])
  // Dibujo de QR: decorativo
  for (const [x, y] of [[-0.2, 0.2], [0.2, 0.2], [-0.2, -0.2]]) box(g, [0.24, 0.24, 0.02], mats.belt, [1.4 + x, 2.35 + y, 0.055], PLAIN)
  for (const [x, y] of [[0.12, -0.12], [0.28, -0.12], [0.2, -0.28], [0, 0.02]]) box(g, [0.1, 0.1, 0.02], mats.belt, [1.4 + x, 2.35 + y, 0.055], PLAIN)
  for (const x of [-1.05, 0.5, 1.95]) ball(g, 0.08, bulb, [x, x === -1.05 ? 1.98 : x === 0.5 ? 1.9 : 2, 0.35], PLAIN)
  // Cajas pendientes de embarcar
  box(g, [0.45, 0.42, 0.45], mats.paper, [-2.05, 0.28, 1.1])
  box(g, [0.35, 0.32, 0.35], mats.highlight, [-1.5, 0.23, 1.15])
}

/**
 * Coloca los cuatro edificios. `size` es la caja que cubre el enlace HTML de cada uno
 * `label` el punto donde se ancla su etiqueta y `door` el punto por el que entra la cámara,
 * los tres en coordenadas del edificio. `entry` ([giro, inclinación] en radianes, en el mundo) es el
 * ángulo final de la cámara: esquiva lo que haya delante.
 */
export function buildPlaces(b, scene) {
  const { mats, bake, box, ball, ticket } = b
  const places = {}
  const put = (key, position, rotationY, size, label, door, entry, ...makers) => {
    const group = new THREE.Group()
    makers.forEach((make) => make(b, group))
    bake(group)
    group.position.set(...position)
    group.rotation.y = rotationY
    scene.add(group)
    group.updateMatrixWorld()
    places[key] = { group, baseY: position[1], size: new THREE.Box3(new THREE.Vector3(...size[0]), new THREE.Vector3(...size[1])), label: new THREE.Vector3(...label), door, entry }
  }
  put('about', [-5.9, 0.5, -0.8], 0.42, [[-1.9, 0, -1.2], [2.1, 2.9, 1.3]], [0.1, -0.5, 2.7], [-0.3, 0.75, 1.1], [0.42, 0.33], house)
  put('projects', [0.2, 0.5, -4.6], 0.12, [[-3, 0, -1.2], [4, 3.2, 1.3]], [-0.7, 5, 0], [-0.95, 0.85, 0.9], [0.12, 0.23], workshop, stall)
  put('contact', [6.1, 0.45, -1.7], -0.35, [[-1.8, 0, -1], [1.4, 5.8, 1.7]], [-0.1, -0.5, 2.5], [-0.3, 0.5, 1.7], [0.2, 0.42], lighthouse, mailbox)
  put('ctx', [2.1, 0.12, 5.6], 0.16, [[-2.5, 0, -0.9], [2.5, 2.4, 1.4]], [0, -0.6, 2.1], [1.4, 1.15, 0.3], [0.16, 0.23], plant)

  // Hojas de las puertas: fuera del edificio horneado, con el eje en el lado izquierdo
  const hang = (key, [width, height], mat, knob, position) => {
    const leaf = new THREE.Group()
    box(leaf, [width, height, 0.08], mat, [width / 2, 0, 0])
    ball(leaf, 0.05, knob, [width * 0.8, -0.02, 0.07], PLAIN)
    leaf.position.set(...position)
    places[key].group.add(leaf)
    places[key].leaf = leaf
  }
  hang('about', [0.62, 1.05], mats.accent, mats.highlight, [-0.61, 0.7, 1.13])
  hang('contact', [0.5, 0.85], mats.highlight, mats.paper, [-0.55, 0.43, 1.78])

  // Entradas que recorren la cinta del muelle
  const tickets = Array.from({ length: 4 }, () => {
    const item = new THREE.Group()
    ticket(item, [0.5, 0.3, 0.05], mats.accent, [0, 0.18, 0]).rotation.x = -0.35
    const parcel = box(item, [0.34, 0.28, 0.34], mats.paper, [0, 0.14, 0])
    item.userData.parcel = parcel
    places.ctx.group.add(item)
    return item
  })
  return {
    places,
    update(t) {
      tickets.forEach((item, i) => {
        const k = (t * 0.07 + i / tickets.length) % 1
        item.position.set(-2 + k * 3.8, 0.74, 0.32)
        // La caja del pedido sale de la última máquina convertida en entrada.
        const issued = item.position.x > 1.4
        item.userData.parcel.visible = !issued
        item.children[0].visible = issued
        item.scale.setScalar(Math.min(1, k * 14, (1 - k) * 14) + 0.001)
      })
    }
  }
}
