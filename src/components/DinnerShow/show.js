// Lo que pasa en el escenario: artistas, focos, bola de espejos y confeti.
import * as THREE from 'three'
import { figureParts } from './guests'

const CONFETTI = 110
const PARTY_SECONDS = 1.9
const { lerp } = THREE.MathUtils

export function buildShow(b, scene, glow) {
  const { own, mats, add, cylinder, ball, flat } = b
  const parts = figureParts(b)
  const plain = { outline: false, cast: false }
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }

  // --- Artistas ---
  function performer([x, z], size, outfit) {
    const group = new THREE.Group()
    group.position.set(x, 0.9, z)
    group.scale.setScalar(size)
    scene.add(group)
    const torso = new THREE.Group()
    group.add(torso)
    add(torso, parts.body, outfit, [0, 0, 0])
    add(torso, parts.head, mats.skin, [0, 0, 0])
    add(torso, parts.hair, mats.belt, [0, 0, 0])
    for (const side of [-1, 1]) ball(torso, 0.026, mats.belt, [side * 0.075, 0.76, 0.18], plain)
    b.bake(torso)
    const arms = [-1, 1].map((side) => {
      const arm = new THREE.Group()
      arm.position.set(side * 0.15, 0.5, 0)
      cylinder(arm, [0.05, 0.05, 0.34, 8], outfit, [0, 0.17, 0])
      ball(arm, 0.065, mats.skin, [0, 0.36, 0], plain)
      group.add(arm)
      return arm
    })
    return { group, arms, y: 0.9 }
  }
  const singer = performer([0, -3.9], 1.75, mats.gold)
  const dancers = [-1, 1].map((side) => performer([side * 1.9, -4.9], 1.4, mats.accent))
  const mic = new THREE.Group()
  cylinder(mic, [0.03, 0.03, 0.2, 6], mats.belt, [0, 0.42, 0], plain)
  ball(mic, 0.075, mats.paper, [0, 0.55, 0], plain)
  singer.arms[1].add(mic)

  // --- Focos: haz visible y luz de verdad ---
  const beamGeometry = own(new THREE.ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2))
  const count = beamGeometry.attributes.position.count
  const alphas = new Float32Array(count * 4).fill(1)
  for (let i = 0; i < count; i++) alphas[i * 4 + 3] = beamGeometry.attributes.position.getZ(i) > 0.5 ? 0.12 : 1
  beamGeometry.setAttribute('color', new THREE.BufferAttribute(alphas, 4))
  const spots = [[-4.2, 'accent'], [4.2, 'accent'], [0, 'gold']].map(([x, tint]) => {
    const material = flat({ ...additive, vertexColors: true, side: THREE.DoubleSide })
    const beam = new THREE.Mesh(beamGeometry, material)
    const light = new THREE.SpotLight('#ffffff', 2.4, 0, 0.2, 0.5, 0)
    const poolMat = flat({ ...additive, map: glow })
    const pool = new THREE.Mesh(own(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2)), poolMat)
    beam.position.set(x, 6.4, -1.6)
    light.position.copy(beam.position)
    scene.add(beam, light, light.target, pool)
    return { x, tint, beam, light, pool, material, poolMat, aim: new THREE.Vector3(x * 0.3, 0.9, -4.4) }
  })

  // --- Bola de espejos y sus reflejos en el suelo ---
  const ballGeometry = own(new THREE.IcosahedronGeometry(0.62, 3))
  const facets = new Float32Array(ballGeometry.attributes.position.count * 3)
  ballGeometry.setAttribute('color', new THREE.BufferAttribute(facets, 3))
  const mirror = new THREE.Mesh(ballGeometry, flat({ vertexColors: true }))
  mirror.position.set(0, 5.2, -0.9)
  scene.add(mirror)
  cylinder(scene, [0.025, 0.025, 2.2, 6], mats.gold, [0, 6.9, -0.9], plain)
  const sparkleMat = flat({ ...additive, opacity: 0.4 })
  const sparkles = new THREE.InstancedMesh(own(new THREE.CircleGeometry(0.1, 10).rotateX(-Math.PI / 2)), sparkleMat, 46)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < 46; i++) {
    const angle = i * 2.4
    const radius = 1.2 + Math.sqrt(i / 46) * 4.8
    dummy.position.set(Math.cos(angle) * radius, 0.03, Math.sin(angle) * radius)
    dummy.rotation.y = -angle
    dummy.scale.set(1 + radius * 0.22, 1, 0.8)
    dummy.updateMatrix()
    sparkles.setMatrixAt(i, dummy.matrix)
  }
  sparkles.position.set(0, 0, 0.6)
  sparkles.frustumCulled = false
  scene.add(sparkles)

  // --- Confeti: trayectorias calculadas a partir del tiempo, sin estado ---
  const confetti = new THREE.InstancedMesh(own(new THREE.PlaneGeometry(0.15, 0.1)), flat({ side: THREE.DoubleSide }), CONFETTI)
  confetti.frustumCulled = false
  confetti.visible = false
  scene.add(confetti)
  const bits = Array.from({ length: CONFETTI }, (_, i) => {
    const side = i % 2 ? 1 : -1
    const spread = (n) => Math.abs(Math.sin(i * n) * 43758.5453) % 1
    return { x: side * 4.6, vx: -side * (0.6 + spread(3.1) * 4.6), vy: 5 + spread(7.7) * 4.5, vz: 0.6 + spread(5.3) * 3.2, spin: 4 + spread(9.1) * 9 }
  })

  let party = 1 // 0 a 1; en 1 no hay celebración
  let follow = 0 // segundos que el foco central sigue apuntando a la mesa
  const table = new THREE.Vector3()
  const goal = new THREE.Vector3()

  return {
    celebrate(x, z) {
      party = 0
      follow = 3.6
      table.set(x, 0.05, z)
    },
    calm() {
      party = 1
      follow = 0
    },
    /** @returns {boolean} si la celebración sigue en marcha */
    update(dt, beat) {
      const busy = party < 1 || follow > 0
      party = Math.min(1, party + dt / PARTY_SECONDS)
      follow = Math.max(0, follow - dt)
      const joy = party < 1 ? Math.sin(party * Math.PI) : 0
      const seconds = party * PARTY_SECONDS

      singer.group.position.y = singer.y + Math.abs(Math.sin(beat * 2)) * 0.05 + Math.abs(Math.sin(seconds * 6)) * joy * 0.7
      singer.group.rotation.set(0, Math.sin(beat) * 0.35, Math.sin(beat * 2) * 0.05)
      singer.arms[0].rotation.z = lerp(1.5 + Math.sin(beat * 2) * 0.5, 0.35, joy)
      singer.arms[1].rotation.set(0.75 * (1 - joy), 0, lerp(-0.1, -0.35, joy))
      dancers.forEach(({ group, arms, y }, i) => {
        const side = i ? 1 : -1
        group.position.x = side * 1.9 + Math.sin(beat * 2) * 0.28
        group.position.y = y + Math.abs(Math.sin(beat * 4)) * 0.09 + Math.abs(Math.sin(seconds * 6 + i)) * joy * 0.4
        group.rotation.set(0, party < 1 ? side * party * Math.PI * 4 : 0, Math.sin(beat * 2) * 0.12)
        arms.forEach((arm, j) => (arm.rotation.z = (j ? -1 : 1) * (0.9 + Math.sin(beat * 4 + i) * 0.5) * (1 - joy * 0.7)))
      })

      spots.forEach(({ x, beam, light, pool, aim }, i) => {
        if (i === 2 && follow > 0) goal.copy(table)
        else if (i === 2) goal.set(Math.sin(beat * 0.5) * 0.3, 0.92, -3.9)
        else goal.set(x * -0.25 + Math.sin(beat * 0.45 + i * 2) * 2.4, 0.92, -4.5 + Math.cos(beat * 0.35 + i) * 0.5)
        aim.lerp(goal, 1 - Math.exp(-dt * 5))
        const distance = aim.distanceTo(beam.position)
        beam.lookAt(aim)
        beam.scale.set(distance * 0.17, distance * 0.17, distance)
        light.target.position.copy(aim)
        light.target.updateMatrixWorld()
        pool.position.copy(aim).setY(aim.y + 0.02)
        pool.scale.setScalar(distance * 0.25)
      })
      mirror.rotation.y = beat * 0.4
      sparkles.rotation.y = beat * 0.12

      confetti.visible = party < 1
      if (confetti.visible) {
        bits.forEach(({ x, vx, vy, vz, spin }, i) => {
          dummy.position.set(x + vx * seconds, 1.4 + vy * seconds - 4.6 * seconds * seconds, -2.7 + vz * seconds)
          dummy.rotation.set(seconds * spin, seconds * spin * 0.7, i)
          dummy.scale.setScalar(Math.min(1, (1 - party) * 4))
          dummy.updateMatrix()
          confetti.setMatrixAt(i, dummy.matrix)
        })
        confetti.instanceMatrix.needsUpdate = true
      }
      return busy
    },
    paint(palette) {
      for (const spot of spots) {
        spot.material.color.copy(palette[spot.tint])
        spot.poolMat.color.copy(palette[spot.tint])
        spot.light.color.copy(palette[spot.tint])
        spot.material.opacity = palette.dark ? 0.24 : 0.3
        spot.poolMat.opacity = 0.35
      }
      sparkleMat.color.copy(palette.paper)
      const tones = [palette.paper, palette.accent, palette.bodyAlt, palette.gold, palette.leaf]
      for (let face = 0; face < facets.length / 9; face++) {
        const tone = tones[(face * 7 + Math.floor(face / 3)) % tones.length]
        for (let k = 0; k < 3; k++) tone.toArray(facets, face * 9 + k * 3)
      }
      ballGeometry.attributes.color.needsUpdate = true
      for (let i = 0; i < CONFETTI; i++) confetti.setColorAt(i, [palette.gold, palette.accent, palette.paper][i % 3])
      confetti.instanceColor.needsUpdate = true
    },
    dispose() {
      sparkles.dispose()
      confetti.dispose()
      spots.forEach(({ light }) => light.dispose())
    }
  }
}
