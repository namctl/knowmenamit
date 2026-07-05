// Single source of truth for world coordinates, shared by geometry + camera path.
import * as THREE from 'three'

export const RING_RADIUS = 46
export const NODE_COUNT = 7

const HEIGHTS = [-3, 2, -1, 3, -2, 1, 0]

export const nodePositions = Array.from({ length: NODE_COUNT }, (_, k) => {
  const a = (k / NODE_COUNT) * Math.PI * 2
  return new THREE.Vector3(Math.cos(a) * RING_RADIUS, HEIGHTS[k], Math.sin(a) * RING_RADIUS)
})

// the node the camera docks into for ns/about — front-right of the entry path
export const ABOUT_NODE_INDEX = 1
export const ABOUT_NODE = nodePositions[ABOUT_NODE_INDEX]

// skills constellation floats above the ring's center
export const MESH_CORE = new THREE.Vector3(0, 17, 0)

// project pods strung along the far side, one per postmortem card
export const PROJECT_PODS = [
  new THREE.Vector3(-32, 5, 26),
  new THREE.Vector3(-42, 7, 2),
  new THREE.Vector3(-33, 2, -22),
  new THREE.Vector3(-16, 6, -38),
  new THREE.Vector3(6, 3, -44),
]

// camera offset per pod (keeps the pod on the opposite side of its DOM card)
export const POD_CAM_OFFSETS = [
  new THREE.Vector3(9, 2, 9), // card left  → pod right
  new THREE.Vector3(10, 1, 7), // card right → pod left
  new THREE.Vector3(8, 3, 10), // card left
  new THREE.Vector3(10, 2, 8), // card right
  new THREE.Vector3(-8, 3, 10), // card left
]

// runbook racks live below the cluster
export const BLOG_CENTER = new THREE.Vector3(0, -32, -20)
