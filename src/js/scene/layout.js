// Single source of truth for world coordinates, shared by geometry + camera path.
import * as THREE from 'three'

export const RING_RADIUS = 46
export const MODULE_COUNT = 7

const HEIGHTS = [-3, 2, -1, 3, -2, 1, 0]

export const modulePositions = Array.from({ length: MODULE_COUNT }, (_, k) => {
  const a = (k / MODULE_COUNT) * Math.PI * 2
  return new THREE.Vector3(Math.cos(a) * RING_RADIUS, HEIGHTS[k], Math.sin(a) * RING_RADIUS)
})
export const moduleAngle = (k) => (k / MODULE_COUNT) * Math.PI * 2

// the module the camera docks at for deck/crew — front-right of the approach path
export const CREW_MODULE_INDEX = 1
export const CREW_MODULE = modulePositions[CREW_MODULE_INDEX]

// docking mast at the wheel's hub; the instrument constellation is the
// hologram it projects overhead
export const HUB = new THREE.Vector3(0, 2, 0)
export const CONSTELLATION_CORE = new THREE.Vector3(0, 17, 0)

// mission satellites strung along the far side, one per debrief card
export const SATELLITES = [
  new THREE.Vector3(-32, 5, 26),
  new THREE.Vector3(-42, 7, 2),
  new THREE.Vector3(-33, 2, -22),
  new THREE.Vector3(-16, 6, -38),
  new THREE.Vector3(6, 3, -44),
]

// camera offset per satellite (keeps the craft on the opposite side of its DOM card)
export const SAT_CAM_OFFSETS = [
  new THREE.Vector3(9, 2, 9), // card left  → craft right
  new THREE.Vector3(10, 1, 7), // card right → craft left
  new THREE.Vector3(8, 3, 10), // card left
  new THREE.Vector3(10, 2, 8), // card right
  new THREE.Vector3(-8, 3, 10), // card left
]

// the flight-log relay drifts below the station
export const RELAY_CENTER = new THREE.Vector3(0, -32, -20)

// holographic planet beneath everything — the horizon line of the whole site
export const PLANET_CENTER = new THREE.Vector3(0, -185, -40)
export const PLANET_RADIUS = 130
