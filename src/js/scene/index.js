import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import profile from '../../../content/profile.json'
import { buildStation } from './station.js'
import { buildSkillsGraph } from './skillsGraph.js'
import { buildCameraRig } from './cameraPath.js'

gsap.registerPlugin(ScrollTrigger)

export function initScene(tier, hud) {
  const canvas = document.getElementById('scene')
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: tier === 'full',
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(0x060b16, 1)
  const dprCap = tier === 'full' ? 2 : 1.5
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap))
  renderer.setSize(window.innerWidth, window.innerHeight)

  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(0x060b16, 0.0034)

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 600)

  const station = buildStation(scene, tier)
  const skills = buildSkillsGraph(scene, profile.skills)
  const rig = buildCameraRig(camera)

  // ---------- scroll → camera ----------
  let scrollP = 0
  let smoothP = 0
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => (scrollP = self.progress),
  })
  scrollP = smoothP = ScrollTrigger.getAll()[0]?.progress ?? 0

  // gentle snap so each postmortem card settles centered — snap points are
  // the actual slot centers within the trigger's range
  const slots = [...document.querySelectorAll('.pm-slot')]
  if (slots.length > 1) {
    let snapPoints = []
    ScrollTrigger.create({
      trigger: '.pm-track',
      start: 'top center',
      end: 'bottom center',
      onRefresh(self) {
        snapPoints = slots.map((el) => {
          const center = el.getBoundingClientRect().top + window.scrollY + el.offsetHeight / 2 - window.innerHeight / 2
          return (center - self.start) / (self.end - self.start)
        })
      },
      snap: {
        snapTo: (p) => snapPoints.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a), snapPoints[0] ?? p),
        duration: { min: 0.2, max: 0.6 },
        delay: 0.15,
        ease: 'power1.inOut',
      },
    })
  }

  ScrollTrigger.addEventListener('refresh', () => rig.rebuild())

  // ---------- skills interaction: 3D graph ⇄ DOM rail, one shared state ----------
  const btns = new Map()
  document.querySelectorAll('.skill-btn').forEach((b) => btns.set(b.dataset.skill, b))
  const detail = document.querySelector('[data-skill-detail]')
  const dLabel = detail?.querySelector('[data-sd-label]')
  const dLevel = detail?.querySelector('[data-sd-level]')
  const dContext = detail?.querySelector('[data-sd-context]')
  const skillById = Object.fromEntries(profile.skills.nodes.map((n) => [n.id, n]))

  // screen-space labels for the 3D nodes
  const tags = profile.skills.nodes.map((n) => {
    const div = document.createElement('div')
    div.className = 'skill-tag'
    div.textContent = n.label
    div.style.display = 'none'
    document.body.append(div)
    return div
  })

  let hoverId = null
  function syncState() {
    const activeId = hoverId ?? skills.getPinned()
    btns.forEach((b, id) => {
      b.classList.toggle('hl', id === hoverId)
      b.setAttribute('aria-pressed', String(id === skills.getPinned()))
    })
    tags.forEach((t, i) => {
      const id = profile.skills.nodes[i].id
      t.classList.toggle('hl', id === hoverId)
      t.classList.toggle('pin', id === skills.getPinned())
    })
    if (detail) {
      const show = activeId ? skillById[activeId] : null
      detail.hidden = !show
      if (show) {
        dLabel.textContent = show.label
        dLevel.textContent = show.level
        dContext.textContent = show.context
      }
    }
  }
  function setHover(id) {
    hoverId = id
    skills.setHover(id)
    syncState()
  }
  function togglePin(id) {
    const pinned = skills.togglePin(id)
    if (pinned) hud.log(`locked <span class="t">sys/${pinned}</span> — links traced`)
    syncState()
  }

  btns.forEach((b, id) => {
    b.addEventListener('mouseenter', () => setHover(id))
    b.addEventListener('mouseleave', () => setHover(null))
    b.addEventListener('focus', () => setHover(id))
    b.addEventListener('blur', () => setHover(null))
    b.addEventListener('click', () => togglePin(id))
  })

  // raycast hover on the 3D nodes
  const ray = new THREE.Raycaster()
  const mouse = new THREE.Vector2(-2, -2)
  let pointerDirty = false
  window.addEventListener('pointermove', (e) => {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
    pointerDirty = true
  }, { passive: true })
  window.addEventListener('click', (e) => {
    if (e.target.closest('a, button, input, textarea, label, form, nav, .skills-rail')) return
    if (!rig.inSkills(smoothP)) return
    if (hoverId) togglePin(hoverId)
  })

  // ---------- render loop ----------
  const clock = new THREE.Clock()
  let raf = null
  let fpsFrames = 0
  let fpsLast = performance.now()
  const proj = new THREE.Vector3()

  function frame() {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(clock.getDelta(), 0.05)
    const elapsed = clock.elapsedTime

    smoothP += (scrollP - smoothP) * Math.min(1, dt * 5)
    const drift = smoothP < 0.04 ? { t: elapsed, amp: (1 - smoothP / 0.04) * 1.6 } : null
    rig.apply(smoothP, drift)

    station.update(dt, elapsed)
    const inSkills = rig.inSkills(smoothP)
    if (inSkills) skills.update(elapsed)

    // raycast only while the constellation is on screen
    if (inSkills && pointerDirty) {
      pointerDirty = false
      ray.setFromCamera(mouse, camera)
      const hit = ray.intersectObjects(skills.meshes, false)[0]
      const id = hit ? hit.object.userData.id : null
      if (id !== hoverId && (id || !document.querySelector('.skill-btn:hover'))) setHover(id)
      document.body.style.cursor = id ? 'pointer' : ''
    }

    // project the 3D skill labels into screen space (skip any behind the rail)
    const railRect = inSkills ? document.querySelector('.skills-rail')?.getBoundingClientRect() : null
    tags.forEach((tag, i) => {
      if (!inSkills) {
        if (tag.style.display !== 'none') tag.style.display = 'none'
        return
      }
      const m = skills.meshes[i]
      proj.copy(m.position)
      proj.y += 1.2
      proj.project(camera)
      const x = ((proj.x + 1) / 2) * window.innerWidth
      const y = ((1 - proj.y) / 2) * window.innerHeight
      const overRail = railRect && x < railRect.right + 30 && y > railRect.top - 12 && y < railRect.bottom + 12
      if (proj.z > 1 || overRail) {
        tag.style.display = 'none'
        return
      }
      tag.style.display = ''
      tag.style.transform = `translate(-50%, -140%) translate(${x}px, ${y}px)`
    })

    renderer.render(scene, camera)

    // fps meter → HUD
    fpsFrames++
    const now = performance.now()
    if (now - fpsLast >= 500) {
      window.dispatchEvent(new CustomEvent('hud:fps', { detail: Math.round((fpsFrames * 1000) / (now - fpsLast)) }))
      fpsFrames = 0
      fpsLast = now
    }
  }

  // labels use fixed positioning relative to viewport — keep transform origin at 0,0
  tags.forEach((t) => {
    t.style.left = '0'
    t.style.top = '0'
  })

  function start() {
    if (raf == null) {
      clock.getDelta()
      frame()
    }
  }
  function stop() {
    if (raf != null) {
      cancelAnimationFrame(raf)
      raf = null
    }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()))

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap))
    renderer.setSize(window.innerWidth, window.innerHeight)
    rig.rebuild()
  })

  // ---------- boot ----------
  start()
  station.startBoot()
  hud.log(`station <span class="t">knowmenamit</span> — telemetry link up…`)
  setTimeout(() => hud.log(`ring pressurized — <span class="ok">7/7 modules nominal</span>`), 1400)
  setTimeout(() => hud.log(`tracking ${station.craftCount} craft <span class="ok">✓</span> supply lines flowing`), 2600)
}
