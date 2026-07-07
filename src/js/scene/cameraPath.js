import * as THREE from 'three'
import { CREW_MODULE, CONSTELLATION_CORE, SATELLITES, SAT_CAM_OFFSETS, RELAY_CENTER } from './layout.js'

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

    // HERO — approach shot; look-target sits left of and below the wheel so the
    // station and the planet limb compose to the right of the console panel
    K(0, [-8, 28, 118], [-24, -3, 0])
    K(pOfY(docTop(hero) + hero.offsetHeight - vh) * 0.9, [-2, 21, 93], [-18, 1, 0])

    // ABOUT — thread the gap and dock at the crew module
    const pA = centerP(about)
    const dock = CREW_MODULE.clone()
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
      const fwd = CONSTELLATION_CORE.clone().sub(cam).normalize()
      const right = new THREE.Vector3().crossVectors(fwd, up).normalize()
      const tgt = CONSTELLATION_CORE.clone().addScaledVector(right, -9)
      K(THREE.MathUtils.lerp(pS0, pS1, f), [cam.x, cam.y, cam.z], [tgt.x, tgt.y - 2, tgt.z])
    }

    // PROJECTS — slalom satellite to satellite, docked to each card's slot.
    // The look target shifts laterally toward the card's side, which pushes
    // the craft to the empty half of the screen.
    projectsRange = [1, 0]
    slots.forEach((slot, i) => {
      const pod = SATELLITES[i]
      const off = SAT_CAM_OFFSETS[i]
      const p = centerP(slot)
      projectsRange[0] = Math.min(projectsRange[0], p)
      projectsRange[1] = Math.max(projectsRange[1], p)
      const cardOnLeft = i % 2 === 0
      // screen-right direction ≈ (-dirZ, 0, dirX) where dir = pod - cam;
      // pulling the look target off one side pushes the craft to the other
      const dir = new THREE.Vector3(-off.x, 0, -off.z).normalize()
      const right = new THREE.Vector3(-dir.z, 0, dir.x)
      const tgt = pod.clone().addScaledVector(right, cardOnLeft ? -7.5 : 7.5)
      K(p, [pod.x + off.x, pod.y + off.y, pod.z + off.z], [tgt.x, tgt.y, tgt.z])
    })

    // BLOG — descend below the wheel to the flight-log relay
    const pB = centerP(blog)
    K(pB, [RELAY_CENTER.x + 4, RELAY_CENTER.y + 16, RELAY_CENTER.z + 26], [RELAY_CENTER.x, RELAY_CENTER.y + 4, RELAY_CENTER.z])

    // CONTACT — depart the station and turn back: wheel above, planet below
    const pC = centerP(contact)
    K(Math.min(pC, 0.97), [0, -2, -80], [0, 2, -20])
    K(1, [0, 18, -138], [0, -4, 0])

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
