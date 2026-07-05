import * as THREE from 'three'
import { ABOUT_NODE, MESH_CORE, PROJECT_PODS, POD_CAM_OFFSETS, BLOG_CENTER } from './layout.js'

// Builds the flight path from the actual DOM section offsets, so the camera
// is always where the content says it should be — resize-safe.
export function buildCameraRig(camera) {
  let curvePos, curveTgt, keyPs, skillsRange, projectsRange

  function rebuild() {
    const vh = window.innerHeight
    const maxScroll = document.documentElement.scrollHeight - vh
    const pOfY = (y) => Math.min(1, Math.max(0, y / maxScroll))
    const el = (sel) => document.querySelector(sel)
    // document-space top (offsetTop would be relative to the positioned section)
    const docTop = (e) => e.getBoundingClientRect().top + window.scrollY
    const centerP = (e) => pOfY(docTop(e) + e.offsetHeight / 2 - vh / 2)

    const hero = el('#hero')
    const about = el('#about')
    const skills = el('#skills')
    const blog = el('#blog')
    const contact = el('#contact')
    const slots = [...document.querySelectorAll('.pm-slot')]

    const keys = []
    const K = (p, pos, tgt) => keys.push({ p, pos: new THREE.Vector3(...pos), tgt: new THREE.Vector3(...tgt) })

    // HERO — wide establishing shot; look-target sits left of the ring so the
    // cluster composes to the right of the terminal panel
    K(0, [-8, 30, 112], [-24, 2, 0])
    K(pOfY(docTop(hero) + hero.offsetHeight - vh) * 0.9, [-2, 22, 92], [-18, 3, 0])

    // ABOUT — thread the gap and dock at node/namit
    const pA = centerP(about)
    const dock = ABOUT_NODE.clone()
    K(pA - 0.045, [8, 14, 74], [dock.x - 4, dock.y + 2, dock.z])
    K(pA, [dock.x - 14, dock.y + 9, dock.z + 18], [dock.x + 2, dock.y + 1, dock.z - 2])
    K(pA + 0.035, [dock.x - 12, dock.y + 10, dock.z + 19], [dock.x + 2, dock.y + 1.5, dock.z - 2])

    // SKILLS — rise to the constellation and orbit it while the rail is pinned
    const pS0 = pOfY(docTop(skills) - vh * 0.15)
    const pS1 = pOfY(docTop(skills) + skills.offsetHeight - vh * 1.05)
    skillsRange = [pS0 - 0.02, pS1 + 0.03]
    const orbitR = 32
    const orbitKeys = 4
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < orbitKeys; i++) {
      const f = i / (orbitKeys - 1)
      const a = THREE.MathUtils.lerp(0.45 * Math.PI, 1.15 * Math.PI, f)
      const cam = new THREE.Vector3(Math.cos(a) * orbitR + 6, THREE.MathUtils.lerp(25, 16, f), Math.sin(a) * orbitR)
      // shift the look target screen-left so the constellation sits right of
      // the DOM rail, whatever the orbit angle
      const fwd = MESH_CORE.clone().sub(cam).normalize()
      const right = new THREE.Vector3().crossVectors(fwd, up).normalize()
      const tgt = MESH_CORE.clone().addScaledVector(right, -9)
      K(THREE.MathUtils.lerp(pS0, pS1, f), [cam.x, cam.y, cam.z], [tgt.x, tgt.y - 2, tgt.z])
    }

    // PROJECTS — slalom pod to pod, docked to each card's scroll slot.
    // The look target shifts laterally toward the card's side, which pushes
    // the pod to the empty half of the screen.
    projectsRange = [1, 0]
    slots.forEach((slot, i) => {
      const pod = PROJECT_PODS[i]
      const off = POD_CAM_OFFSETS[i]
      const p = centerP(slot)
      projectsRange[0] = Math.min(projectsRange[0], p)
      projectsRange[1] = Math.max(projectsRange[1], p)
      const cardOnLeft = i % 2 === 0
      // screen-right direction ≈ (-dirZ, 0, dirX) where dir = pod - cam
      const dir = new THREE.Vector3(-off.x, 0, -off.z).normalize()
      const right = new THREE.Vector3(-dir.z, 0, dir.x)
      const tgt = pod.clone().addScaledVector(right, cardOnLeft ? 5.5 : -5.5)
      K(p, [pod.x + off.x, pod.y + off.y, pod.z + off.z], [tgt.x, tgt.y, tgt.z])
    })

    // BLOG — descend below the ring to the runbook racks
    const pB = centerP(blog)
    K(pB, [BLOG_CENTER.x + 4, BLOG_CENTER.y + 16, BLOG_CENTER.z + 26], [BLOG_CENTER.x, BLOG_CENTER.y + 4, BLOG_CENTER.z])

    // CONTACT — exit the cluster and turn back for the full view
    const pC = centerP(contact)
    K(Math.min(pC, 0.97), [0, -2, -80], [0, 2, -20])
    K(1, [0, 16, -132], [0, 4, 0])

    keys.sort((a, b) => a.p - b.p)
    keyPs = keys.map((k) => k.p)
    curvePos = new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, 'centripetal')
    curveTgt = new THREE.CatmullRomCurve3(keys.map((k) => k.tgt), false, 'centripetal')
  }

  rebuild()

  const pos = new THREE.Vector3()
  const tgt = new THREE.Vector3()

  function apply(p, drift) {
    // piecewise map scroll progress → curve parameter (keys hit exactly)
    let i = keyPs.length - 2
    for (let k = 0; k < keyPs.length - 1; k++) {
      if (p <= keyPs[k + 1]) { i = k; break }
    }
    const span = keyPs[i + 1] - keyPs[i] || 1
    const local = Math.min(1, Math.max(0, (p - keyPs[i]) / span))
    const u = (i + local) / (keyPs.length - 1)
    curvePos.getPoint(u, pos)
    curveTgt.getPoint(u, tgt)
    if (drift) {
      pos.x += Math.sin(drift.t * 0.23) * drift.amp
      pos.y += Math.sin(drift.t * 0.31 + 1) * drift.amp * 0.6
    }
    camera.position.copy(pos)
    camera.lookAt(tgt)
  }

  return {
    apply,
    rebuild,
    inSkills: (p) => p >= skillsRange[0] && p <= skillsRange[1],
  }
}
