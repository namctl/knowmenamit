import * as THREE from 'three'
import { nodePositions, ABOUT_NODE_INDEX, PROJECT_PODS, BLOG_CENTER, NODE_COUNT } from './layout.js'

const C = {
  void: 0x0a0e1a,
  wire: 0x3a4f75,
  wireDim: 0x2a3d60,
  fill: 0x0d1424,
  phosphor: 0xffb454,
  telemetry: 0x4fd6e3,
  pod: 0x8aa2c0,
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.4)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

const easeOutBack = (x) => {
  const c1 = 1.70158
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}
const clamp01 = (x) => Math.min(1, Math.max(0, x))

export function buildCluster(scene, tier) {
  const full = tier === 'full'
  const group = new THREE.Group()
  scene.add(group)
  const spark = glowTexture()

  // ---- node platforms (hex pads) ----
  const platforms = []
  const padEdges = new THREE.EdgesGeometry(new THREE.CylinderGeometry(8, 8, 1.1, 6))
  const padTop = new THREE.CircleGeometry(7.7, 6)
  nodePositions.forEach((p, i) => {
    const pad = new THREE.Group()
    const wire = new THREE.LineSegments(
      padEdges,
      new THREE.LineBasicMaterial({ color: i === ABOUT_NODE_INDEX ? C.phosphor : C.wire, transparent: true, opacity: i === ABOUT_NODE_INDEX ? 0.9 : 0.8 })
    )
    const top = new THREE.Mesh(
      padTop,
      new THREE.MeshBasicMaterial({ color: C.fill, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    )
    top.rotation.x = -Math.PI / 2
    top.position.y = 0.56
    pad.add(wire, top)
    pad.position.copy(p)
    pad.scale.setScalar(0.001)
    group.add(pad)
    platforms.push(pad)
  })

  // amber halo ring marking node/namit
  const aboutRing = new THREE.Mesh(
    new THREE.TorusGeometry(10.5, 0.09, 8, 64),
    new THREE.MeshBasicMaterial({ color: C.phosphor, transparent: true, opacity: 0 })
  )
  aboutRing.rotation.x = Math.PI / 2
  aboutRing.position.copy(nodePositions[ABOUT_NODE_INDEX]).y += 1
  group.add(aboutRing)

  // ---- pods (instanced icosahedrons scheduled onto the pads) ----
  const podsPerNode = full ? 9 : 5
  const podCount = podsPerNode * NODE_COUNT
  const podGeo = new THREE.IcosahedronGeometry(0.9, 0)
  const podMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 })
  const pods = new THREE.InstancedMesh(podGeo, podMat, podCount)
  const podData = []
  const colorPick = [C.telemetry, C.phosphor, C.pod, C.pod, C.pod]
  const dummy = new THREE.Object3D()
  const col = new THREE.Color()
  for (let i = 0; i < podCount; i++) {
    const node = nodePositions[i % NODE_COUNT]
    const r = 1.6 + Math.random() * 4.6
    const a = Math.random() * Math.PI * 2
    podData.push({
      x: node.x + Math.cos(a) * r,
      y: node.y + 1.6,
      z: node.z + Math.sin(a) * r,
      phase: Math.random() * Math.PI * 2,
      bobSpeed: 0.6 + Math.random() * 0.8,
      spin: (Math.random() - 0.5) * 0.8,
      delay: 0.5 + Math.random() * 1.9,
    })
    pods.setColorAt(i, col.setHex(colorPick[i % colorPick.length]))
  }
  pods.instanceColor.needsUpdate = true
  group.add(pods)

  // ---- service-mesh edges between nodes ----
  const edgePairs = []
  for (let i = 0; i < NODE_COUNT; i++) edgePairs.push([i, (i + 1) % NODE_COUNT])
  edgePairs.push([0, 2], [1, 4], [3, 6], [2, 5], [5, 0])
  const curves = edgePairs.map(([a, b]) => {
    const pa = nodePositions[a]
    const pb = nodePositions[b]
    const mid = pa.clone().add(pb).multiplyScalar(0.5)
    mid.multiplyScalar(0.72) // pull toward center
    mid.y += 7
    return new THREE.QuadraticBezierCurve3(pa.clone().setY(pa.y + 1), mid, pb.clone().setY(pb.y + 1))
  })
  const edgeMat = new THREE.LineBasicMaterial({ color: C.wireDim, transparent: true, opacity: 0 })
  const edgeLines = curves.map((c) => {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(28)), edgeMat)
    group.add(line)
    return line
  })

  // ---- traffic particles flowing along the edges ----
  const particleCount = full ? 240 : 90
  const edgeSamples = curves.map((c) => c.getSpacedPoints(48))
  const pGeo = new THREE.BufferGeometry()
  const pPos = new Float32Array(particleCount * 3)
  const pCol = new Float32Array(particleCount * 3)
  const particles = []
  const amber = new THREE.Color(C.phosphor)
  const cyan = new THREE.Color(C.telemetry)
  for (let i = 0; i < particleCount; i++) {
    particles.push({
      edge: Math.floor(Math.random() * curves.length),
      t: Math.random(),
      speed: (0.05 + Math.random() * 0.11) * (Math.random() < 0.5 ? 1 : -1),
    })
    const c = Math.random() < 0.15 ? amber : cyan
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

  // ---- ambient dust for depth during flythrough ----
  const dustCount = full ? 550 : 220
  const dGeo = new THREE.BufferGeometry()
  const dPos = new Float32Array(dustCount * 3)
  for (let i = 0; i < dustCount; i++) {
    const r = 70 + Math.random() * 110
    const th = Math.random() * Math.PI * 2
    const ph = Math.acos(2 * Math.random() - 1)
    dPos[i * 3] = r * Math.sin(ph) * Math.cos(th)
    dPos[i * 3 + 1] = (Math.random() - 0.5) * 120
    dPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th)
  }
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3))
  const dust = new THREE.Points(
    dGeo,
    new THREE.PointsMaterial({ size: 1.1, map: spark, color: 0x24344f, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
  )
  dust.frustumCulled = false
  group.add(dust)

  // ---- project pods (the workloads the camera visits) ----
  const projectGroups = PROJECT_PODS.map((pos) => {
    const g = new THREE.Group()
    const shell = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(3.4, 1)),
      new THREE.LineBasicMaterial({ color: C.telemetry, transparent: true, opacity: 0.28 })
    )
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.5, 0),
      new THREE.MeshBasicMaterial({ color: C.phosphor, transparent: true, opacity: 0.92 })
    )
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: spark, color: C.phosphor, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })
    )
    halo.scale.setScalar(11)
    g.add(shell, core, halo)
    g.position.copy(pos)
    group.add(g)
    return g
  })

  // ---- runbook racks below the cluster ----
  const rack = new THREE.Group()
  const rackMatWire = new THREE.LineBasicMaterial({ color: C.wire, transparent: true, opacity: 0.5 })
  const rackMatFill = new THREE.MeshBasicMaterial({ color: C.fill, transparent: true, opacity: 0.92 })
  for (let rIdx = 0; rIdx < 3; rIdx++) {
    for (let cIdx = 0; cIdx < 4; cIdx++) {
      const h = 5 + Math.random() * 8
      const geo = new THREE.BoxGeometry(3, h, 3)
      const box = new THREE.Mesh(geo, rackMatFill)
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geo), rackMatWire)
      box.add(wire)
      box.position.set(BLOG_CENTER.x - 10 + cIdx * 6.5, BLOG_CENTER.y + h / 2, BLOG_CENTER.z - 8 + rIdx * 8)
      rack.add(box)
    }
  }
  group.add(rack)

  // ---- per-frame update (also drives the boot sequence) ----
  let bootT = -1
  const startBoot = () => (bootT = 0)
  const m4 = new THREE.Matrix4()

  function update(dt, elapsed) {
    if (bootT >= 0) bootT += dt

    // platforms scale in
    platforms.forEach((pad, i) => {
      const p = bootT < 0 ? 0 : clamp01((bootT - 0.15 - i * 0.13) / 0.55)
      const s = p <= 0 ? 0.001 : easeOutBack(p)
      pad.scale.setScalar(Math.max(0.001, s))
    })

    // pods: drop in with spring, then bob forever
    for (let i = 0; i < podCount; i++) {
      const d = podData[i]
      const ap = bootT < 0 ? 0 : clamp01((bootT - d.delay) / 0.6)
      const spring = ap <= 0 ? 0 : easeOutBack(ap)
      dummy.position.set(d.x, d.y + (1 - ap) * 14 + Math.sin(elapsed * d.bobSpeed + d.phase) * 0.3, d.z)
      dummy.rotation.set(0, elapsed * d.spin + d.phase, 0)
      dummy.scale.setScalar(Math.max(0.001, spring * 0.9))
      dummy.updateMatrix()
      pods.setMatrixAt(i, dummy.matrix)
    }
    pods.instanceMatrix.needsUpdate = true

    // edges + traffic fade in late in the boot
    const meshP = bootT < 0 ? 0 : clamp01((bootT - 1.9) / 0.8)
    edgeMat.opacity = 0.75 * meshP
    pMat.opacity = 0.9 * meshP
    aboutRing.material.opacity = 0.45 * meshP
    aboutRing.rotation.z = elapsed * 0.15

    // traffic flow
    const pos = pGeo.attributes.position.array
    for (let i = 0; i < particleCount; i++) {
      const pt = particles[i]
      pt.t += pt.speed * dt
      if (pt.t > 1) { pt.t = 0; pt.edge = Math.floor(Math.random() * edgeSamples.length) }
      if (pt.t < 0) { pt.t = 1; pt.edge = Math.floor(Math.random() * edgeSamples.length) }
      const samples = edgeSamples[pt.edge]
      const f = pt.t * (samples.length - 1)
      const i0 = Math.floor(f)
      const i1 = Math.min(samples.length - 1, i0 + 1)
      const fr = f - i0
      pos[i * 3] = samples[i0].x + (samples[i1].x - samples[i0].x) * fr
      pos[i * 3 + 1] = samples[i0].y + (samples[i1].y - samples[i0].y) * fr
      pos[i * 3 + 2] = samples[i0].z + (samples[i1].z - samples[i0].z) * fr
    }
    pGeo.attributes.position.needsUpdate = true

    // project pods idle
    projectGroups.forEach((g, i) => {
      g.rotation.y = elapsed * 0.12 + i
      g.children[0].rotation.x = elapsed * 0.18
      g.position.y = PROJECT_PODS[i].y + Math.sin(elapsed * 0.5 + i * 1.7) * 0.4
    })
  }

  return { group, update, startBoot, podCount }
}
