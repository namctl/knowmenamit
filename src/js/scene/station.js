import * as THREE from 'three'
import { glowTexture } from './glow.js'
import {
  modulePositions, moduleAngle, CREW_MODULE_INDEX, MODULE_COUNT,
  HUB, CONSTELLATION_CORE, SATELLITES, RELAY_CENTER,
  PLANET_CENTER, PLANET_RADIUS,
} from './layout.js'

const C = {
  space: 0x060b16,
  hull: 0x54688f,
  hullDim: 0x2c3c5e,
  fill: 0x0b111f,
  solar: 0xffd27a,
  horizon: 0x8fc7ff,
  craft: 0x9db0cc,
  panel: 0x14304f,
  planetFill: 0x050d18,
  planetWire: 0x14405e,
  atmosphere: 0x3d8fd6,
}

const easeOutBack = (x) => {
  const c1 = 1.70158
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}
const clamp01 = (x) => Math.min(1, Math.max(0, x))

export function buildStation(scene, tier) {
  const full = tier === 'full'
  const group = new THREE.Group()
  scene.add(group)
  const spark = glowTexture()

  // ---- habitat modules: wireframe barrels lying tangent along the wheel ----
  const modules = []
  const barrelGeo = new THREE.CylinderGeometry(2.4, 2.4, 7.5, 10)
  const barrelEdges = new THREE.EdgesGeometry(barrelGeo)
  modulePositions.forEach((p, i) => {
    const mod = new THREE.Group()
    const crew = i === CREW_MODULE_INDEX
    const wire = new THREE.LineSegments(
      barrelEdges,
      new THREE.LineBasicMaterial({ color: crew ? C.solar : C.hull, transparent: true, opacity: crew ? 0.95 : 0.75 })
    )
    const skin = new THREE.Mesh(
      barrelGeo,
      new THREE.MeshBasicMaterial({ color: C.fill, transparent: true, opacity: 0.92 })
    )
    skin.scale.setScalar(0.98)
    mod.add(skin, wire)
    mod.rotation.z = Math.PI / 2 // barrel axis → X…
    const holder = new THREE.Group() // …then the holder yaws it onto the ring tangent
    holder.add(mod)
    holder.rotation.y = -(moduleAngle(i) + Math.PI / 2)
    holder.position.copy(p)
    holder.scale.setScalar(0.001)
    group.add(holder)
    modules.push(holder)
  })

  // gold halo ring marking the crew module
  const crewRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.4, 0.09, 8, 64),
    new THREE.MeshBasicMaterial({ color: C.solar, transparent: true, opacity: 0 })
  )
  crewRing.rotation.x = Math.PI / 2
  crewRing.position.copy(modulePositions[CREW_MODULE_INDEX]).y += 1
  group.add(crewRing)

  // ---- small service craft drifting around each module ----
  const craftPerModule = full ? 8 : 5
  const craftCount = craftPerModule * MODULE_COUNT
  const craftGeo = new THREE.OctahedronGeometry(0.8, 0)
  const craftMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 })
  const craft = new THREE.InstancedMesh(craftGeo, craftMat, craftCount)
  const craftData = []
  const colorPick = [C.horizon, C.solar, C.craft, C.craft, C.craft]
  const dummy = new THREE.Object3D()
  const col = new THREE.Color()
  for (let i = 0; i < craftCount; i++) {
    const mod = modulePositions[i % MODULE_COUNT]
    const r = 3.4 + Math.random() * 4.6
    const a = Math.random() * Math.PI * 2
    craftData.push({
      x: mod.x + Math.cos(a) * r,
      y: mod.y + 2 + Math.random() * 2,
      z: mod.z + Math.sin(a) * r,
      phase: Math.random() * Math.PI * 2,
      bobSpeed: 0.6 + Math.random() * 0.8,
      spin: (Math.random() - 0.5) * 0.8,
      delay: 0.5 + Math.random() * 1.9,
    })
    craft.setColorAt(i, col.setHex(colorPick[i % colorPick.length]))
  }
  craft.instanceColor.needsUpdate = true
  group.add(craft)

  // ---- supply lines: ring arcs between neighbours + spokes to the hub ----
  const curves = []
  for (let i = 0; i < MODULE_COUNT; i++) {
    const pa = modulePositions[i]
    const pb = modulePositions[(i + 1) % MODULE_COUNT]
    const mid = pa.clone().add(pb).multiplyScalar(0.5)
    const flat = new THREE.Vector2(mid.x, mid.z).normalize().multiplyScalar(46)
    mid.set(flat.x, mid.y + 0.4, flat.y) // bulge outward so the arc hugs the wheel
    curves.push(new THREE.QuadraticBezierCurve3(pa.clone().setY(pa.y + 1), mid, pb.clone().setY(pb.y + 1)))
  }
  for (let i = 0; i < MODULE_COUNT; i++) {
    const pa = modulePositions[i]
    const mid = pa.clone().add(HUB).multiplyScalar(0.5)
    mid.y -= 2 // spokes sag toward the planet
    curves.push(new THREE.QuadraticBezierCurve3(pa.clone().setY(pa.y + 0.5), mid, HUB.clone()))
  }
  const lineMat = new THREE.LineBasicMaterial({ color: C.hullDim, transparent: true, opacity: 0 })
  curves.forEach((c) => {
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(28)), lineMat))
  })

  // ---- traffic along the supply lines ----
  const particleCount = full ? 220 : 80
  const lineSamples = curves.map((c) => c.getSpacedPoints(48))
  const pGeo = new THREE.BufferGeometry()
  const pPos = new Float32Array(particleCount * 3)
  const pCol = new Float32Array(particleCount * 3)
  const particles = []
  const gold = new THREE.Color(C.solar)
  const blue = new THREE.Color(C.horizon)
  for (let i = 0; i < particleCount; i++) {
    particles.push({
      edge: Math.floor(Math.random() * curves.length),
      t: Math.random(),
      speed: (0.05 + Math.random() * 0.11) * (Math.random() < 0.5 ? 1 : -1),
    })
    const c = Math.random() < 0.15 ? gold : blue
    pCol[i * 3] = c.r
    pCol[i * 3 + 1] = c.g
    pCol[i * 3 + 2] = c.b
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
  const pMat = new THREE.PointsMaterial({
    size: 2.6,
    map: spark,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const traffic = new THREE.Points(pGeo, pMat)
  traffic.frustumCulled = false
  group.add(traffic)

  // ---- docking mast at the hub: the constellation's hologram emitter ----
  const mast = new THREE.Group()
  const mastGeo = new THREE.CylinderGeometry(0.32, 0.65, 10, 6)
  mast.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(mastGeo), new THREE.LineBasicMaterial({ color: C.hull, transparent: true, opacity: 0.6 })),
    new THREE.Mesh(mastGeo, new THREE.MeshBasicMaterial({ color: C.fill, transparent: true, opacity: 0.85 }))
  )
  mast.position.copy(HUB).y += 3
  const emitter = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.7, 0),
    new THREE.MeshBasicMaterial({ color: C.solar, transparent: true, opacity: 0.95 })
  )
  emitter.position.copy(HUB).y += 9
  const emitterGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: spark, color: C.solar, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
  )
  emitterGlow.scale.setScalar(6)
  emitterGlow.position.copy(emitter.position)
  const beamMat = new THREE.LineBasicMaterial({ color: C.horizon, transparent: true, opacity: 0 })
  const beam = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([emitter.position.clone(), CONSTELLATION_CORE.clone()]),
    beamMat
  )
  group.add(mast, emitter, emitterGlow, beam)

  // ---- mission satellites (the craft the camera visits per debrief) ----
  const panelGeo = new THREE.PlaneGeometry(4.6, 1.7)
  const panelEdges = new THREE.EdgesGeometry(panelGeo)
  const satellites = SATELLITES.map((pos) => {
    const g = new THREE.Group()
    const bodyGeo = new THREE.BoxGeometry(2.2, 2.2, 3.2)
    g.add(
      new THREE.Mesh(bodyGeo, new THREE.MeshBasicMaterial({ color: C.fill, transparent: true, opacity: 0.92 })),
      new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), new THREE.LineBasicMaterial({ color: C.hull, transparent: true, opacity: 0.9 }))
    )
    for (const side of [-1, 1]) {
      const wing = new THREE.Group()
      wing.add(
        new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: 0x1c4066, transparent: true, opacity: 0.62, side: THREE.DoubleSide })),
        new THREE.LineSegments(panelEdges, new THREE.LineBasicMaterial({ color: C.solar, transparent: true, opacity: 0.8 }))
      )
      wing.position.x = side * 3.7
      g.add(wing)
    }
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7, 0),
      new THREE.MeshBasicMaterial({ color: C.solar, transparent: true, opacity: 0.95 })
    )
    core.position.z = 1.9
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: spark, color: C.horizon, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false })
    )
    halo.scale.setScalar(12)
    g.add(core, halo)
    g.position.copy(pos)
    group.add(g)
    return g
  })

  // ---- flight-log relay below the station: dish + archive containers ----
  const relay = new THREE.Group()
  const boxWire = new THREE.LineBasicMaterial({ color: C.hull, transparent: true, opacity: 0.5 })
  const boxFill = new THREE.MeshBasicMaterial({ color: C.fill, transparent: true, opacity: 0.92 })
  for (let rIdx = 0; rIdx < 2; rIdx++) {
    for (let cIdx = 0; cIdx < 4; cIdx++) {
      const h = 3 + Math.random() * 4
      const geo = new THREE.BoxGeometry(3, h, 3)
      const box = new THREE.Mesh(geo, boxFill)
      box.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), boxWire))
      box.position.set(-11 + cIdx * 6.5, h / 2 - 1, -4 + rIdx * 8)
      relay.add(box)
    }
  }
  const dish = new THREE.Group()
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(4.5, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.42),
    new THREE.MeshBasicMaterial({ color: C.hull, wireframe: true, transparent: true, opacity: 0.55 })
  )
  bowl.rotation.x = Math.PI // bowl opens upward
  bowl.position.y = 8.5
  const dishMastGeo = new THREE.CylinderGeometry(0.25, 0.5, 7, 5)
  const dishMast = new THREE.Mesh(dishMastGeo, boxFill)
  dishMast.add(new THREE.LineSegments(new THREE.EdgesGeometry(dishMastGeo), boxWire))
  dishMast.position.y = 3.5
  const beacon = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: spark, color: C.solar, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
  )
  beacon.scale.setScalar(4)
  beacon.position.y = 9.5
  dish.add(dishMast, bowl, beacon)
  dish.position.x = 13
  relay.add(dish)
  relay.position.copy(RELAY_CENTER)
  group.add(relay)

  // ---- the planet: solid occluder + hologram grid + atmospheric limb ----
  const planet = new THREE.Group()
  planet.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(PLANET_RADIUS, 40, 24),
      new THREE.MeshBasicMaterial({ color: C.planetFill })
    )
  )
  const planetGrid = new THREE.Mesh(
    new THREE.SphereGeometry(PLANET_RADIUS + 0.4, 36, 20),
    new THREE.MeshBasicMaterial({ color: C.planetWire, wireframe: true, transparent: true, opacity: 0.3 })
  )
  planet.add(planetGrid)
  // atmosphere rim: a back-side shell the solid sphere occludes down to a
  // luminous ring right at the limb
  const rimMat = new THREE.MeshBasicMaterial({
    color: C.atmosphere,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  rimMat.fog = false
  planet.add(new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS * 1.028, 40, 24), rimMat))
  const atmoMat = new THREE.SpriteMaterial({
    map: spark,
    color: C.atmosphere,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  atmoMat.fog = false // the limb glow punches through the distance haze
  const atmosphere = new THREE.Sprite(atmoMat)
  atmosphere.scale.setScalar(PLANET_RADIUS * 2.55)
  planet.add(atmosphere)
  planet.position.copy(PLANET_CENTER)
  group.add(planet)

  // ---- starfield ----
  const starCount = full ? 700 : 300
  const sGeo = new THREE.BufferGeometry()
  const sPos = new Float32Array(starCount * 3)
  for (let i = 0; i < starCount; i++) {
    const r = 130 + Math.random() * 200
    const th = Math.random() * Math.PI * 2
    const ph = Math.acos(2 * Math.random() - 1)
    sPos[i * 3] = r * Math.sin(ph) * Math.cos(th)
    sPos[i * 3 + 1] = r * Math.cos(ph) * 0.8 + 10
    sPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th)
  }
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3))
  const starMat = new THREE.PointsMaterial({
    size: 1.0,
    map: spark,
    color: 0xaebfdd,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  starMat.fog = false
  const stars = new THREE.Points(sGeo, starMat)
  stars.frustumCulled = false
  group.add(stars)

  // distant sun — warm key light for the gold accent
  const sunMat = new THREE.SpriteMaterial({ map: spark, color: C.solar, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
  sunMat.fog = false
  const sun = new THREE.Sprite(sunMat)
  sun.scale.setScalar(90)
  sun.position.set(230, 90, -190)
  group.add(sun)

  // ---- per-frame update (also drives the boot sequence) ----
  let bootT = -1
  const startBoot = () => (bootT = 0)

  function update(dt, elapsed) {
    if (bootT >= 0) bootT += dt

    // modules scale in
    modules.forEach((mod, i) => {
      const p = bootT < 0 ? 0 : clamp01((bootT - 0.15 - i * 0.13) / 0.55)
      const s = p <= 0 ? 0.001 : easeOutBack(p)
      mod.scale.setScalar(Math.max(0.001, s))
    })

    // craft: drop in with spring, then drift forever
    for (let i = 0; i < craftCount; i++) {
      const d = craftData[i]
      const ap = bootT < 0 ? 0 : clamp01((bootT - d.delay) / 0.6)
      const spring = ap <= 0 ? 0 : easeOutBack(ap)
      dummy.position.set(d.x, d.y + (1 - ap) * 14 + Math.sin(elapsed * d.bobSpeed + d.phase) * 0.3, d.z)
      dummy.rotation.set(0, elapsed * d.spin + d.phase, 0)
      dummy.scale.setScalar(Math.max(0.001, spring * 0.9))
      dummy.updateMatrix()
      craft.setMatrixAt(i, dummy.matrix)
    }
    craft.instanceMatrix.needsUpdate = true

    // supply lines + traffic fade in late in the boot
    const meshP = bootT < 0 ? 0 : clamp01((bootT - 1.9) / 0.8)
    lineMat.opacity = 0.7 * meshP
    pMat.opacity = 0.9 * meshP
    crewRing.material.opacity = 0.45 * meshP
    crewRing.rotation.z = elapsed * 0.15
    beamMat.opacity = 0.22 * meshP * (0.7 + Math.sin(elapsed * 2.1) * 0.3)
    emitterGlow.material.opacity = 0.25 + Math.sin(elapsed * 2.1) * 0.1

    // traffic flow
    const pos = pGeo.attributes.position.array
    for (let i = 0; i < particleCount; i++) {
      const pt = particles[i]
      pt.t += pt.speed * dt
      if (pt.t > 1) { pt.t = 0; pt.edge = Math.floor(Math.random() * lineSamples.length) }
      if (pt.t < 0) { pt.t = 1; pt.edge = Math.floor(Math.random() * lineSamples.length) }
      const samples = lineSamples[pt.edge]
      const f = pt.t * (samples.length - 1)
      const i0 = Math.floor(f)
      const i1 = Math.min(samples.length - 1, i0 + 1)
      const fr = f - i0
      pos[i * 3] = samples[i0].x + (samples[i1].x - samples[i0].x) * fr
      pos[i * 3 + 1] = samples[i0].y + (samples[i1].y - samples[i0].y) * fr
      pos[i * 3 + 2] = samples[i0].z + (samples[i1].z - samples[i0].z) * fr
    }
    pGeo.attributes.position.needsUpdate = true

    // satellites idle: slow attitude drift
    satellites.forEach((g, i) => {
      g.rotation.y = elapsed * 0.12 + i
      g.position.y = SATELLITES[i].y + Math.sin(elapsed * 0.5 + i * 1.7) * 0.4
    })

    // relay dish sweeps; beacon pulses
    dish.rotation.y = Math.sin(elapsed * 0.15) * 0.7
    beacon.material.opacity = 0.3 + Math.max(0, Math.sin(elapsed * 1.4)) * 0.4

    // planet turns beneath the station
    planetGrid.rotation.y = elapsed * 0.008
  }

  return { group, update, startBoot, craftCount }
}
