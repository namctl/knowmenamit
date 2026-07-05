import * as THREE from 'three'
import { MESH_CORE } from './layout.js'

const COL = {
  idle: new THREE.Color(0x55708c),
  hl: new THREE.Color(0x4fd6e3),
  pin: new THREE.Color(0xffb454),
  edgeIdle: new THREE.Color(0x2e456b),
  edgeHl: new THREE.Color(0x4fd6e3),
}

// tiny 3D force layout, run once at init (16 nodes — milliseconds)
function forceLayout(nodes, edges) {
  const pos = nodes.map(() => new THREE.Vector3().randomDirection().multiplyScalar(6 + Math.random() * 6))
  const idx = Object.fromEntries(nodes.map((n, i) => [n.id, i]))
  const f = nodes.map(() => new THREE.Vector3())
  const tmp = new THREE.Vector3()
  for (let iter = 0; iter < 260; iter++) {
    f.forEach((v) => v.set(0, 0, 0))
    // pairwise repulsion
    for (let i = 0; i < pos.length; i++)
      for (let j = i + 1; j < pos.length; j++) {
        tmp.subVectors(pos[i], pos[j])
        const d2 = Math.max(0.5, tmp.lengthSq())
        tmp.normalize().multiplyScalar(140 / d2)
        f[i].add(tmp)
        f[j].sub(tmp)
      }
    // springs along edges
    for (const [a, b] of edges) {
      const i = idx[a], j = idx[b]
      tmp.subVectors(pos[j], pos[i])
      const d = tmp.length()
      tmp.normalize().multiplyScalar((d - 9) * 0.06)
      f[i].add(tmp)
      f[j].sub(tmp)
    }
    // gentle centering
    for (let i = 0; i < pos.length; i++) {
      f[i].addScaledVector(pos[i], -0.012)
      pos[i].addScaledVector(f[i], 0.55)
    }
  }
  // normalize to a ~15-unit constellation around the mesh core
  const box = new THREE.Box3().setFromPoints(pos)
  const size = box.getSize(new THREE.Vector3()).length() || 1
  const center = box.getCenter(new THREE.Vector3())
  const scale = 24 / size
  pos.forEach((p) => {
    p.sub(center).multiplyScalar(scale)
    p.y *= 0.62 // flatten — reads as a constellation, not a shapeless ball
    p.add(MESH_CORE)
  })
  return pos
}

export function buildSkillsGraph(scene, skills) {
  const group = new THREE.Group()
  scene.add(group)

  const basePos = forceLayout(skills.nodes, skills.edges)
  const idx = Object.fromEntries(skills.nodes.map((n, i) => [n.id, i]))
  const neighbors = skills.nodes.map(() => new Set())
  skills.edges.forEach(([a, b]) => {
    neighbors[idx[a]].add(idx[b])
    neighbors[idx[b]].add(idx[a])
  })

  const geo = new THREE.IcosahedronGeometry(0.62, 1)
  const meshes = skills.nodes.map((n, i) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: COL.idle, transparent: true, opacity: 0.95 }))
    m.position.copy(basePos[i])
    m.userData = { id: n.id, i, phase: Math.random() * Math.PI * 2 }
    group.add(m)
    return m
  })

  // edges as one LineSegments buffer with per-vertex colors
  const edgeGeo = new THREE.BufferGeometry()
  const ePos = new Float32Array(skills.edges.length * 6)
  const eCol = new Float32Array(skills.edges.length * 6)
  edgeGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3))
  edgeGeo.setAttribute('color', new THREE.BufferAttribute(eCol, 3))
  const edgeLines = new THREE.LineSegments(
    edgeGeo,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 })
  )
  edgeLines.frustumCulled = false
  group.add(edgeLines)

  let hover = null
  let pinned = null

  function paint() {
    const activeId = hover ?? pinned
    const active = activeId != null ? idx[activeId] : null
    meshes.forEach((m, i) => {
      const isPin = pinned != null && idx[pinned] === i
      const isActive = active === i
      const isNb = active != null && neighbors[active].has(i)
      m.material.color.copy(isPin ? COL.pin : isActive || isNb ? COL.hl : COL.idle)
      m.scale.setScalar(isActive || isPin ? 1.5 : isNb ? 1.15 : 1)
    })
    skills.edges.forEach(([a, b], e) => {
      const touched = active != null && (idx[a] === active || idx[b] === active)
      const c = touched ? COL.edgeHl : COL.edgeIdle
      for (const off of [0, 3]) {
        eCol[e * 6 + off] = c.r
        eCol[e * 6 + off + 1] = c.g
        eCol[e * 6 + off + 2] = c.b
      }
    })
    edgeGeo.attributes.color.needsUpdate = true
  }

  function update(elapsed) {
    meshes.forEach((m, i) => {
      const b = basePos[i]
      m.position.set(
        b.x + Math.sin(elapsed * 0.4 + m.userData.phase) * 0.5,
        b.y + Math.sin(elapsed * 0.55 + m.userData.phase * 2) * 0.6,
        b.z + Math.cos(elapsed * 0.45 + m.userData.phase) * 0.5
      )
    })
    skills.edges.forEach(([a, b], e) => {
      const pa = meshes[idx[a]].position
      const pb = meshes[idx[b]].position
      ePos.set([pa.x, pa.y, pa.z, pb.x, pb.y, pb.z], e * 6)
    })
    edgeGeo.attributes.position.needsUpdate = true
  }

  paint()
  update(0)

  return {
    group,
    meshes,
    setHover(id) {
      if (hover === id) return
      hover = id
      paint()
    },
    togglePin(id) {
      pinned = pinned === id ? null : id
      paint()
      return pinned
    },
    getPinned: () => pinned,
    update,
  }
}
