// The signature element: a self-healing cluster. Nodes fail (red, shrink out),
// a replacement grows back in, traffic keeps flowing, the healed-counter ticks.
// Drag to rotate; idles on a slow spin. Pauses off-screen and in hidden tabs.
import * as THREE from 'three'

const COLORS = {
  base: new THREE.Color('#55677F'),
  accent: new THREE.Color('#3FD9C0'),
  fail: new THREE.Color('#F97066'),
  spawn: new THREE.Color('#4ADE80'),
  edge: new THREE.Color('#3FD9C0'),
  packet: new THREE.Color('#9BEADD'),
}

export function initHero(tier) {
  const canvas = document.getElementById('scene')
  const holder = canvas?.parentElement
  if (!canvas || !holder) return

  const full = tier === 'full'
  const GRID = full ? 4 : 3 // GRID³ lattice, minus a few random holes
  const SPACING = 2.3
  const PACKETS = full ? 36 : 18

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, full ? 2 : 1.5))

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
  camera.position.set(0, 0.6, 15.5)

  scene.add(new THREE.AmbientLight(0xaabbcc, 1.1))
  const key = new THREE.DirectionalLight(0xffffff, 1.6)
  key.position.set(4, 6, 8)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0x3fd9c0, 0.8)
  rim.position.set(-6, -2, -4)
  scene.add(rim)

  const group = new THREE.Group()
  scene.add(group)

  // ----- nodes: jittered lattice with holes -----
  const nodes = []
  const half = ((GRID - 1) * SPACING) / 2
  for (let x = 0; x < GRID; x++)
    for (let y = 0; y < GRID; y++)
      for (let z = 0; z < GRID; z++) {
        if (Math.random() < 0.18) continue // holes make it organic
        nodes.push({
          pos: new THREE.Vector3(
            x * SPACING - half + (Math.random() - 0.5) * 0.9,
            y * SPACING - half + (Math.random() - 0.5) * 0.9,
            z * SPACING - half + (Math.random() - 0.5) * 0.9
          ),
          color: Math.random() < 0.22 ? COLORS.accent.clone() : COLORS.base.clone(),
          scale: 1,
          state: 'ok', // ok | failing | respawning
          t: 0,
          spin: (Math.random() - 0.5) * 0.4,
        })
      }

  const nodeGeo = new THREE.BoxGeometry(0.72, 0.72, 0.72)
  const nodeMat = new THREE.MeshLambertMaterial()
  const mesh = new THREE.InstancedMesh(nodeGeo, nodeMat, nodes.length)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const dummy = new THREE.Object3D()
  nodes.forEach((n, i) => mesh.setColorAt(i, n.color))
  group.add(mesh)

  // ----- edges: each node linked to its 2 nearest neighbours -----
  const edges = []
  const seen = new Set()
  nodes.forEach((n, i) => {
    const near = nodes
      .map((m, j) => ({ j, d: n.pos.distanceToSquared(m.pos) }))
      .filter((e) => e.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
    for (const { j } of near) {
      const k = i < j ? `${i}-${j}` : `${j}-${i}`
      if (!seen.has(k)) { seen.add(k); edges.push([i, j]) }
    }
  })
  const edgePos = new Float32Array(edges.length * 6)
  edges.forEach(([a, b], i) => {
    nodes[a].pos.toArray(edgePos, i * 6)
    nodes[b].pos.toArray(edgePos, i * 6 + 3)
  })
  const edgeGeo = new THREE.BufferGeometry()
  edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePos, 3))
  const edgeMat = new THREE.LineBasicMaterial({ color: COLORS.edge, transparent: true, opacity: 0.22 })
  group.add(new THREE.LineSegments(edgeGeo, edgeMat))

  // ----- packets riding the edges -----
  const packets = Array.from({ length: PACKETS }, () => ({
    edge: Math.floor(Math.random() * edges.length),
    t: Math.random(),
    speed: 0.004 + Math.random() * 0.008,
  }))
  const pktPos = new Float32Array(PACKETS * 3)
  const pktGeo = new THREE.BufferGeometry()
  pktGeo.setAttribute('position', new THREE.BufferAttribute(pktPos, 3))
  const pktMat = new THREE.PointsMaterial({
    color: COLORS.packet, size: 0.14, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  })
  const pktPoints = new THREE.Points(pktGeo, pktMat)
  group.add(pktPoints)

  // ----- healed counter -----
  const caption = document.querySelector('[data-scene-caption]')
  const counterEl = document.querySelector('[data-heal-count]')
  let healed = 0
  if (caption) caption.hidden = false

  // ----- failure / heal loop -----
  let nextFail = 3.5 // seconds until first failure
  function failRandomNode() {
    const alive = nodes.filter((n) => n.state === 'ok')
    if (!alive.length) return
    const n = alive[Math.floor(Math.random() * alive.length)]
    n.state = 'failing'
    n.t = 0
  }

  // ----- pointer: drag to rotate, gentle parallax otherwise -----
  let dragging = false
  let vx = 0, vy = 0 // rotation velocity (inertia)
  let px = 0, py = 0
  canvas.style.touchAction = 'pan-y'
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; px = e.clientX; py = e.clientY
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return
    vy = (e.clientX - px) * 0.005
    vx = (e.clientY - py) * 0.005
    px = e.clientX; py = e.clientY
  })
  const endDrag = () => { dragging = false }
  canvas.addEventListener('pointerup', endDrag)
  canvas.addEventListener('pointercancel', endDrag)

  // ----- sizing -----
  function resize() {
    const w = holder.clientWidth, h = holder.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(resize).observe(holder)
  resize()

  // ----- render loop (paused off-screen / hidden tab) -----
  let visible = true
  new IntersectionObserver((en) => { visible = en[0].isIntersecting }).observe(holder)

  const clock = new THREE.Clock()
  renderer.setAnimationLoop(() => {
    if (!visible || document.hidden) return
    const dt = Math.min(clock.getDelta(), 0.05)

    // rotation: drag inertia + idle spin
    group.rotation.y += vy + dt * 0.09
    group.rotation.x += vx
    group.rotation.x = Math.max(-0.6, Math.min(0.6, group.rotation.x))
    if (!dragging) { vx *= 0.92; vy *= 0.92 }

    // failure loop
    nextFail -= dt
    if (nextFail <= 0) { failRandomNode(); nextFail = 4 + Math.random() * 4 }

    // node states
    nodes.forEach((n, i) => {
      if (n.state === 'failing') {
        n.t += dt
        n.scale = Math.max(0, 1 - n.t / 0.9)
        mesh.setColorAt(i, COLORS.fail)
        if (n.t >= 1.3) { n.state = 'respawning'; n.t = 0 }
        mesh.instanceColor.needsUpdate = true
      } else if (n.state === 'respawning') {
        n.t += dt
        n.scale = Math.min(1, n.t / 0.8)
        const c = n.t < 0.5 ? COLORS.spawn : n.color
        mesh.setColorAt(i, c)
        if (n.t >= 1) {
          n.state = 'ok'; n.scale = 1
          mesh.setColorAt(i, n.color)
          healed += 1
          if (counterEl) counterEl.textContent = `· ${healed} healed since you arrived`
        }
        mesh.instanceColor.needsUpdate = true
      }
      dummy.position.copy(n.pos)
      dummy.rotation.set(n.spin * n.t, n.spin, 0)
      dummy.scale.setScalar(n.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true

    // packets
    packets.forEach((p, i) => {
      p.t += p.speed
      if (p.t >= 1) { p.t = 0; p.edge = Math.floor(Math.random() * edges.length) }
      const [a, b] = edges[p.edge]
      pktPos[i * 3] = nodes[a].pos.x + (nodes[b].pos.x - nodes[a].pos.x) * p.t
      pktPos[i * 3 + 1] = nodes[a].pos.y + (nodes[b].pos.y - nodes[a].pos.y) * p.t
      pktPos[i * 3 + 2] = nodes[a].pos.z + (nodes[b].pos.z - nodes[a].pos.z) * p.t
    })
    pktGeo.attributes.position.needsUpdate = true

    renderer.render(scene, camera)
  })
}
