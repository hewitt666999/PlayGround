import * as THREE from 'three'
import { glowTexture, floorTexture, signTexture, sparkTexture } from './textures.js'
import { P, rbox, box, cyl, sph, tor, buildHeroModel } from './models.js'

export const ARENA = {
  limit: 19.9,
  spawn: { x: -15.2, z: 14.8 },
  enemySpawn: { x: 15.2, z: -14.8 },
  eye: 1.66,
  healthPacks: [
    { x: 0, z: 15.7 },
    { x: 0, z: -15.7 },
  ],
}

// Cover & colliders. h is real geometry height and used for bullets / sight.
const BOXES = [
  // low barriers north / south
  { x: 0, z: 9.2, w: 8.4, d: 1.25, h: 1.78, kind: 'barrier', accent: 'cyan', glow: 'orange' },
  { x: 0, z: -9.2, w: 8.4, d: 1.25, h: 1.78, kind: 'barrier', accent: 'orange', glow: 'cyan' },
  // tall lane walls east / west
  { x: 10.5, z: 0, w: 1.35, d: 5.4, h: 3.05, kind: 'wall', accent: 'orange' },
  { x: -10.5, z: 0, w: 1.35, d: 5.4, h: 3.05, kind: 'wall', accent: 'cyan' },
  // big crates near spawn
  { x: -7.4, z: 14.2, w: 3.0, d: 3.0, h: 2.2, kind: 'crate', accent: 'orange' },
  { x: 7.4, z: -14.2, w: 3.0, d: 3.0, h: 2.2, kind: 'crate', accent: 'cyan' },
  // side crates
  { x: 14.9, z: -7.3, w: 2.5, d: 2.5, h: 2.45, kind: 'crate', accent: 'orange' },
  { x: -14.9, z: 7.3, w: 2.5, d: 2.5, h: 2.45, kind: 'crate', accent: 'cyan' },
  // side barrier segments
  { x: 7.7, z: 13.9, w: 4.0, d: 1.15, h: 1.7, kind: 'barrier', accent: 'orange', glow: 'orange' },
  { x: -7.7, z: -13.9, w: 4.0, d: 1.15, h: 1.7, kind: 'barrier', accent: 'cyan', glow: 'cyan' },
  // tall pillars
  { x: -14.8, z: 3.4, w: 2.0, d: 2.0, h: 4.3, kind: 'pillar', accent: 'cyan' },
  { x: 14.8, z: -3.4, w: 2.0, d: 2.0, h: 4.3, kind: 'pillar', accent: 'orange' },
  // small corner cover
  { x: -15.7, z: -8.6, w: 2.2, d: 2.2, h: 1.95, kind: 'crate', accent: 'orange' },
  { x: 15.7, z: 8.6, w: 2.2, d: 2.2, h: 1.95, kind: 'crate', accent: 'cyan' },
  // central pylons
  { x: -5.2, z: -5.2, w: 1.15, d: 1.15, h: 2.5, kind: 'pylon', accent: 'cyan' },
  { x: 5.2, z: 5.2, w: 1.15, d: 1.15, h: 2.5, kind: 'pylon', accent: 'orange' },
  { x: -5.2, z: 5.2, w: 1.15, d: 1.15, h: 2.5, kind: 'pylon', accent: 'orange' },
  { x: 5.2, z: -5.2, w: 1.15, d: 1.15, h: 2.5, kind: 'pylon', accent: 'cyan' },
]
const CIRCLES = [{ x: 0, z: 0, r: 2.9, h: 5.3, kind: 'core' }]

function boundaryBoxes() {
  const L = 22.4, H = 12, T = 0.6
  return [
    { x: -L, z: 0, w: T * 2, d: 46, h: H },
    { x: L, z: 0, w: T * 2, d: 46, h: H },
    { x: 0, z: -L, w: 46, d: T * 2, h: H },
    { x: 0, z: L, w: 46, d: T * 2, h: H },
  ]
}

export function makeArenaColliders() {
  const boxes = [...BOXES, ...boundaryBoxes()]
  return {
    boxes,
    cover: BOXES,
    circles: CIRCLES,
    limit: ARENA.limit,
  }
}

const _m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.45, ...o })

/* ------------------------------------------------------------------ */
/*  RAYCASTING / COLLISION HELPERS                                     */
/* ------------------------------------------------------------------ */

function rayAABB(ox, oy, oz, dx, dy, dz, b, pad = 0) {
  let tmin = -Infinity, tmax = Infinity
  // x
  let min = b.x - b.w / 2 - pad, max = b.x + b.w / 2 + pad
  if (Math.abs(dx) < 1e-8) { if (ox < min || ox > max) return Infinity }
  else {
    let t1 = (min - ox) / dx, t2 = (max - ox) / dx
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2)
    if (tmin > tmax) return Infinity
  }
  // z
  min = b.z - b.d / 2 - pad; max = b.z + b.d / 2 + pad
  if (Math.abs(dz) < 1e-8) { if (oz < min || oz > max) return Infinity }
  else {
    let t1 = (min - oz) / dz, t2 = (max - oz) / dz
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2)
    if (tmin > tmax) return Infinity
  }
  // y
  const ymin = -0.3, ymax = (b.h ?? 3) + pad
  if (Math.abs(dy) < 1e-8) { if (oy < ymin || oy > ymax) return Infinity }
  else {
    let t1 = (ymin - oy) / dy, t2 = (ymax - oy) / dy
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2)
    if (tmin > tmax) return Infinity
  }
  return tmax >= 0 ? Math.max(tmin, 0) : Infinity
}

/** Distance along ray to first solid piece of world (floor included). */
export function rayWorldDistance(colliders, origin, dir, maxDist = 90) {
  let best = maxDist
  // floor
  if (dir.y < -1e-5 && origin.y > 0) {
    const t = -origin.y / dir.y
    if (t > 0 && t < best) best = t
  }
  for (const b of colliders.boxes) {
    const t = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, b, 0)
    if (t < best) best = t
  }
  for (const c of colliders.circles) {
    const fx = origin.x - c.x, fz = origin.z - c.z
    const a = dir.x * dir.x + dir.z * dir.z
    if (a < 1e-8) continue
    const b = 2 * (fx * dir.x + fz * dir.z)
    const cc = fx * fx + fz * fz - c.r * c.r
    const disc = b * b - 4 * a * cc
    if (disc < 0) continue
    const sq = Math.sqrt(disc)
    let t = (-b - sq) / (2 * a)
    if (t < 0) t = (-b + sq) / (2 * a)
    if (t > 0 && t < best) {
      const y = origin.y + dir.y * t
      if (y >= -0.3 && y <= (c.h ?? 5)) best = t
    }
  }
  return best
}

/** Resolve a circle of radius r against cover + boundary. Mutates pos. */
export function resolveMovement(colliders, pos, r) {
  // boundary square
  const lim = colliders.limit - r
  pos.x = Math.max(-lim, Math.min(lim, pos.x))
  pos.z = Math.max(-lim, Math.min(lim, pos.z))
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders.circles) {
      const dx = pos.x - c.x, dz = pos.z - c.z
      const min = c.r + r
      const d2 = dx * dx + dz * dz
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 1e-4
        pos.x = c.x + (dx / d) * min
        pos.z = c.z + (dz / d) * min
      }
    }
    for (const b of colliders.cover) {
      const minX = b.x - b.w / 2, maxX = b.x + b.w / 2
      const minZ = b.z - b.d / 2, maxZ = b.z + b.d / 2
      const nx = Math.max(minX, Math.min(pos.x, maxX))
      const nz = Math.max(minZ, Math.min(pos.z, maxZ))
      let dx = pos.x - nx, dz = pos.z - nz
      const d2 = dx * dx + dz * dz
      if (d2 < r * r) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2)
          pos.x = nx + (dx / d) * r
          pos.z = nz + (dz / d) * r
        } else {
          // centre is inside the box: push out through nearest face
          const l = pos.x - minX, rr = maxX - pos.x, t = pos.z - minZ, bb = maxZ - pos.z
          const m = Math.min(l, rr, t, bb)
          if (m === l) pos.x = minX - r
          else if (m === rr) pos.x = maxX + r
          else if (m === t) pos.z = minZ - r
          else pos.z = maxZ + r
        }
      }
    }
  }
}

/** True if a point (with radius) intersects solid geometry. Used by projectiles. */
export function pointHitsWorld(colliders, p, radius = 0.12) {
  if (p.y <= radius) return true
  if (Math.abs(p.x) > 22.3 || Math.abs(p.z) > 22.3) return true
  for (const c of colliders.circles) {
    const dx = p.x - c.x, dz = p.z - c.z
    if (dx * dx + dz * dz < (c.r + radius) ** 2 && p.y < c.h + radius) return true
  }
  for (const b of colliders.cover) {
    if (Math.abs(p.x - b.x) < b.w / 2 + radius && Math.abs(p.z - b.z) < b.d / 2 + radius && p.y < b.h + radius) return true
  }
  for (const b of colliders.boxes) {
    if (b.h < 9) continue
    if (Math.abs(p.x - b.x) < b.w / 2 + radius && Math.abs(p.z - b.z) < b.d / 2 + radius && p.y < b.h) return true
  }
  return false
}

/** Does ray hit a vertical capsule-ish target? Returns nearest hit distance or Infinity. */
export function rayHitHero(origin, dir, maxDist, heroPos, bodyR = 0.5, height = 1.9) {
  // Represent hero as 3 stacked spheres for a forgiving, accurate-feeling target.
  const centers = [
    { y: 0.55, r: bodyR * 0.95, head: false },
    { y: 1.12, r: bodyR, head: false },
    { y: 1.66, r: bodyR * 0.58 + 0.08, head: true },
  ]
  let best = Infinity, head = false
  for (const s of centers) {
    const cx = heroPos.x - origin.x, cy = heroPos.y + s.y - origin.y, cz = heroPos.z - origin.z
    // closest approach on ray
    const t = cx * dir.x + cy * dir.y + cz * dir.z
    if (t < 0 || t > maxDist) continue
    const px = cx - dir.x * t, py = cy - dir.y * t, pz = cz - dir.z * t
    const d2 = px * px + py * py + pz * pz
    if (d2 <= s.r * s.r) {
      const back = Math.sqrt(Math.max(0, s.r * s.r - d2))
      const hitT = Math.max(0, t - back)
      if (hitT < best) { best = hitT; head = s.head }
    }
  }
  return best === Infinity ? null : { dist: best, head }
}

/* ------------------------------------------------------------------ */
/*  SHARED SCENERY PIECES                                              */
/* ------------------------------------------------------------------ */

function buildSky(scene, opts = {}) {
  const sunDir = new THREE.Vector3(-0.42, 0.21, -0.88).normalize()
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x06213d) },
      midColor: { value: new THREE.Color(0x2b4d76) },
      horizonColor: { value: new THREE.Color(0xff9a6b) },
      lowerColor: { value: new THREE.Color(0x141b31) },
      sunDir: { value: sunDir },
      sunColor: { value: new THREE.Color(0xffd7a3) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 topColor, midColor, horizonColor, lowerColor, sunDir, sunColor;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col;
        if (h >= 0.0) {
          float t = smoothstep(0.0, 0.62, h);
          col = mix(horizonColor, midColor, smoothstep(0.0, 0.22, h));
          col = mix(col, topColor, smoothstep(0.16, 0.9, h));
          col += vec3(1.0, 0.52, 0.28) * 0.22 * (1.0 - smoothstep(0.0, 0.16, h));
        } else {
          col = mix(horizonColor * 0.62, lowerColor, smoothstep(0.0, 0.28, -h));
          col = mix(col, lowerColor * 0.55, smoothstep(0.25, 0.85, -h));
        }
        float sd = max(dot(d, sunDir), 0.0);
        col += sunColor * (pow(sd, 5.0) * 0.24 + pow(sd, 42.0) * 0.35 + pow(sd, 900.0) * 2.8);
        // thin streaky clouds near horizon
        float az = atan(d.z, d.x);
        float cloudBand = smoothstep(0.015, 0.06, h) * (1.0 - smoothstep(0.08, 0.24, h));
        float streak = sin(az * 17.0 + sin(h * 90.0) * 0.7) * 0.5 + 0.5;
        streak *= sin(az * 6.0 - h * 36.0) * 0.5 + 0.5;
        col = mix(col, vec3(1.0, 0.68, 0.48), cloudBand * smoothstep(0.35, 0.95, streak) * 0.42);
        // stars
        vec2 sp = floor(d.xz / (abs(d.y) + 0.35) * 90.0);
        float star = step(0.997, hash(sp));
        col += vec3(0.75, 0.86, 1.0) * star * smoothstep(0.25, 0.75, h) * 0.8;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(210, 40, 24), skyMat)
  dome.renderOrder = -10
  dome.frustumCulled = false
  scene.add(dome)

  // Sun disc + halo
  const sunPos = sunDir.clone().multiplyScalar(188)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(10, 48), new THREE.MeshBasicMaterial({ color: 0xffe6c4, fog: false, toneMapped: false }))
  disc.position.copy(sunPos)
  disc.lookAt(0, 0, 0)
  scene.add(disc)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb37a, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }))
  halo.scale.set(95, 95, 1)
  halo.position.copy(sunPos)
  scene.add(halo)

  // Distant orbital ring / megastructure
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x34445a, roughness: 0.7, metalness: 0.6, fog: false })
  const ring = new THREE.Mesh(new THREE.TorusGeometry(46, 0.7, 8, 80, Math.PI * 1.15), ringMat)
  ring.position.set(28, 24, -145)
  ring.rotation.set(0.35, 0.25, -0.5)
  scene.add(ring)
  const ringGlowMat = new THREE.MeshBasicMaterial({ color: 0xff9a5a, fog: false, transparent: true, opacity: 0.8, toneMapped: false })
  const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(45, 0.12, 6, 80, Math.PI * 1.15), ringGlowMat)
  ringGlow.position.copy(ring.position); ringGlow.rotation.copy(ring.rotation)
  scene.add(ringGlow)

  // Floating islands / monoliths in the distance
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1d2a3c, roughness: 0.95, metalness: 0.08 })
  const rockMat2 = new THREE.MeshStandardMaterial({ color: 0x263a52, roughness: 0.9, metalness: 0.12 })
  const rng = mulberry32(opts.seed || 1337)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rng() * 0.5
    const dist = 65 + rng() * 55
    const y = -18 + rng() * 18
    const g = new THREE.Group()
    const s = 6 + rng() * 12
    const top = new THREE.Mesh(new THREE.ConeGeometry(s, s * 0.6, 7), i % 2 ? rockMat : rockMat2)
    top.rotation.x = Math.PI
    top.position.y = -s * 0.3
    g.add(top)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.86, s * 0.7, s * 0.18, 7), rockMat2)
    g.add(cap)
    // spire
    const sp = new THREE.Mesh(new THREE.ConeGeometry(s * 0.12, s * 0.9, 5), rockMat)
    sp.position.y = s * 0.5
    g.add(sp)
    g.position.set(Math.cos(a) * dist, y, Math.sin(a) * dist)
    g.rotation.y = rng() * 3
    scene.add(g)
  }
  return { dome, sunPos }
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

/* ------------------------------------------------------------------ */
/*  MENU SCENE                                                         */
/* ------------------------------------------------------------------ */

export function buildMenuScene(quality = 1) {
  const scene = new THREE.Scene()
  buildSky(scene, { seed: 42 })

  // lights
  scene.add(new THREE.HemisphereLight(0x9fc8ff, 0x2a1c1a, 1.25))
  const key = new THREE.DirectionalLight(0xfff0df, 2.6)
  key.position.set(2.5, 7.5, 8)
  key.castShadow = true
  key.shadow.mapSize.set(quality * 2048, quality * 2048)
  key.shadow.camera.left = -6; key.shadow.camera.right = 6
  key.shadow.camera.top = 7; key.shadow.camera.bottom = -3
  key.shadow.camera.near = 1; key.shadow.camera.far = 25
  key.shadow.bias = -0.0005
  scene.add(key)
  const rimOrange = new THREE.DirectionalLight(0xff7a2e, 2.2)
  rimOrange.position.set(-7, 4, -5)
  scene.add(rimOrange)
  const rimCyan = new THREE.DirectionalLight(0x2ad8ff, 2.0)
  rimCyan.position.set(7, 4, -5)
  scene.add(rimCyan)
  const ptO = new THREE.PointLight(0xff6a24, 55, 12, 2)
  ptO.position.set(-3.6, 2.0, 3.0)
  scene.add(ptO)
  const ptC = new THREE.PointLight(0x20d8ff, 55, 12, 2)
  ptC.position.set(3.6, 2.0, 3.0)
  scene.add(ptC)

  const stage = new THREE.Group()
  scene.add(stage)

  const darkMetal = _m(0x141d2a, { roughness: 0.42, metalness: 0.72 })
  const midMetal = _m(0x2b394d, { roughness: 0.38, metalness: 0.68 })
  const lightMetal = _m(0xb8c6d6, { roughness: 0.34, metalness: 0.55 })
  const orangeGlow = _m(0xff7a2e, { emissive: 0xff5a12, emissiveIntensity: 3.2, roughness: 0.3 })
  const cyanGlow = _m(0x2ad8ff, { emissive: 0x10b8f0, emissiveIntensity: 3.2, roughness: 0.3 })
  const greenGlow = _m(0x7dffb0, { emissive: 0x35ff8a, emissiveIntensity: 2.4, roughness: 0.3 })

  // Main diorama deck
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.9, 0.75, 56), darkMetal)
  deck.position.y = -0.38
  deck.receiveShadow = true
  deck.castShadow = true
  stage.add(deck)
  const deckTop = new THREE.Mesh(new THREE.CylinderGeometry(6.42, 6.42, 0.06, 56), _m(0x1d2a3c, { roughness: 0.3, metalness: 0.75 }))
  deckTop.position.y = 0.005
  deckTop.receiveShadow = true
  stage.add(deckTop)
  // underside funnel
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 0.7, 4.4, 12, 1), new THREE.MeshStandardMaterial({ color: 0x101a27, roughness: 0.6, metalness: 0.5, flatShading: true }))
  funnel.position.y = -2.95
  stage.add(funnel)
  const underRing = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.09, 8, 64), orangeGlow)
  underRing.rotation.x = Math.PI / 2
  underRing.position.y = -1.7
  stage.add(underRing)

  // Decorative floor rings
  for (const [r0, r1, mat] of [[6.15, 6.32, cyanGlow], [5.55, 5.64, orangeGlow], [4.85, 4.9, lightMetal], [2.7, 2.78, _m(0xffb15c, { emissive: 0xff7a22, emissiveIntensity: 1.5 })]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), mat)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.045
    stage.add(ring)
  }
  // radial ticks
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, i % 2 ? 0.5 : 0.95), i % 3 === 0 ? orangeGlow : lightMetal)
    tick.position.set(Math.cos(a) * 5.25, 0.045, Math.sin(a) * 5.25)
    tick.rotation.y = -a + Math.PI / 2
    stage.add(tick)
  }

  // Side pedestals
  const plinths = {}
  for (const [id, x, mat] of [['ember', -1.72, orangeGlow], ['warden', 1.72, cyanGlow]]) {
    const g = new THREE.Group()
    g.position.set(x, 0.05, 0.25)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, 0.34, 6), midMetal)
    base.position.y = 0.17
    base.rotation.y = Math.PI / 6
    base.castShadow = true; base.receiveShadow = true
    g.add(base)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.9, 0.08, 6), lightMetal)
    cap.position.y = 0.38; cap.rotation.y = Math.PI / 6; cap.receiveShadow = true
    g.add(cap)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.035, 8, 48), mat)
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.43
    g.add(ring)
    // colored light strip around plinth
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.5), mat)
      strip.position.set(Math.cos(a) * 0.98, 0.2, Math.sin(a) * 0.98)
      strip.rotation.y = -a
      g.add(strip)
    }
    stage.add(g)
    plinths[id] = g
  }

  // Decorative halo arch behind the heroes
  const arch = new THREE.Group()
  arch.position.set(0, 3.55, -2.9)
  const archOuter = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.11, 10, 80, Math.PI), darkMetal)
  arch.add(archOuter)
  const archInner = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.035, 8, 80, Math.PI), orangeGlow)
  arch.add(archInner)
  const archInner2 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.025, 8, 80, Math.PI), cyanGlow)
  arch.add(archInner2)
  for (const sx of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.33, 0.85), midMetal)
    foot.position.set(sx * 2.95, -0.08, 0)
    arch.add(foot)
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.2, 4), midMetal)
    fin.position.set(sx * 3.35, 0.2, 0)
    fin.rotation.z = -sx * 0.22
    arch.add(fin)
    const finTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 4), sx < 0 ? orangeGlow : cyanGlow)
    finTip.position.set(sx * 3.52, 1.1, 0)
    finTip.rotation.z = -sx * 0.22
    arch.add(finTip)
  }
  stage.add(arch)

  // Floating shards around diorama
  const shardMat = new THREE.MeshStandardMaterial({ color: 0x22364f, roughness: 0.42, metalness: 0.45, flatShading: true })
  const shards = []
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    const r = 7.6 + (i % 3) * 0.9
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + (i % 3) * 0.12, 0), i % 4 === 0 ? (i % 2 ? orangeGlow : cyanGlow) : shardMat)
    s.position.set(Math.cos(a) * r, -2.2 + (i % 5) * 0.85, Math.sin(a) * r * 0.55 - 2)
    s.userData = { baseY: s.position.y, phase: i * 1.7, spin: 0.2 + (i % 4) * 0.12 }
    stage.add(s); shards.push(s)
  }

  // drifting motes (orange on the left, cyan on the right)
  const pGeo = new THREE.BufferGeometry()
  const N = 170
  const pPos = new Float32Array(N * 3), pCol = new Float32Array(N * 3)
  const rng = mulberry32(7)
  for (let i = 0; i < N; i++) {
    const left = i % 2 === 0
    pPos[i * 3] = (left ? -1 : 1) * (1.2 + rng() * 5) + (rng() - 0.5)
    pPos[i * 3 + 1] = 0.3 + rng() * 5
    pPos[i * 3 + 2] = -2 + rng() * 5
    const c = left ? [1.0, 0.45, 0.16] : [0.2, 0.82, 1.0]
    pCol[i * 3] = c[0]; pCol[i * 3 + 1] = c[1]; pCol[i * 3 + 2] = c[2]
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
  const motes = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.13, map: sparkTexture(), vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false }))
  motes.userData.base = pPos.slice()
  scene.add(motes)

  // large background "01" signage planes hanging in the air
  const sign1 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: signTexture('01', 'ARENA // DUEL', '#ff8a3c'), transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false }))
  sign1.position.set(-5.6, 5.3, -6.5); sign1.rotation.y = 0.42
  scene.add(sign1)
  const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: signTexture('01', 'ARENA // DUEL', '#30dcff'), transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false }))
  sign2.position.set(5.6, 5.3, -6.5); sign2.rotation.y = -0.42
  scene.add(sign2)

  // Heroes
  const ember = buildHeroModel('ember', { menu: true })
  const warden = buildHeroModel('warden', { menu: true })
  ember.root.scale.setScalar(1.18)
  warden.root.scale.setScalar(1.13)
  ember.root.position.set(-1.72, 0.47, 0.25)
  warden.root.position.set(1.72, 0.47, 0.25)
  ember.root.rotation.y = 0.17
  warden.root.rotation.y = -0.17
  scene.add(ember.root, warden.root)

  // spotlight discs under heroes
  const spotO = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshBasicMaterial({ color: 0xff7a2e, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }))
  spotO.rotation.x = -Math.PI / 2; spotO.position.set(-1.72, 0.055, 0.25)
  scene.add(spotO)
  const spotC = spotO.clone(); spotC.material = spotO.material.clone(); spotC.material.color.set(0x20d8ff); spotC.position.x = 1.72
  scene.add(spotC)

  const state = { selEmber: 1, selWarden: 0 }
  const heroes = { ember, warden }

  function update(t, dt, selected) {
    // smooth focus on selected hero
    const targetE = selected === 'ember' ? 1 : 0
    state.selEmber += (targetE - state.selEmber) * Math.min(1, dt * 6)
    state.selWarden = 1 - state.selEmber
    for (const id of ['ember', 'warden']) {
      const rig = heroes[id]
      const side = id === 'ember' ? -1 : 1
      const focus = id === 'ember' ? state.selEmber : state.selWarden
      const bob = Math.sin(t * 1.7 + (id === 'ember' ? 0 : 1.9)) * 0.014
      rig.root.position.x = side * (1.72 - focus * 0.24)
      rig.root.position.z = 0.25 + focus * 0.3
      rig.root.position.y = 0.47 + bob
      rig.root.rotation.y = -side * (0.17 - focus * 0.1)
      const sc = (id === 'ember' ? 1.18 : 1.13) * (1 + focus * 0.035)
      rig.root.scale.setScalar(sc)
      // idle breathing & head
      rig.torso.rotation.x = 0.015 + Math.sin(t * 1.4 + side) * 0.018
      rig.head.rotation.y = Math.sin(t * 0.55 + side * 1.2) * 0.14
      rig.head.rotation.x = Math.sin(t * 0.9 + side) * 0.025
      if (id === 'ember') {
        rig.armR.rotation.x = -0.95 + Math.sin(t * 1.5) * 0.035
        rig.armL.rotation.x = -1.05 + Math.sin(t * 1.5 + 0.5) * 0.03
        rig.gunMount.rotation.x = -0.52 - focus * 0.12 + Math.sin(t * 1.25) * 0.025
        rig.legR.rotation.x = -0.12 + focus * 0.04
      } else {
        rig.armR.rotation.x = -0.45 - focus * 0.14 + Math.sin(t * 1.3 + 1) * 0.03
        rig.armL.rotation.x = -1.12 - focus * 0.12 + Math.sin(t * 1.3) * 0.03
        rig.gunMount.rotation.x = -0.36 - focus * 0.16 + Math.sin(t * 1.15 + 2) * 0.02
        rig.armL.rotation.z = 0.38 + Math.sin(t * 2.2) * 0.04
      }
    }
    ptO.intensity = 52 + Math.sin(t * 2.3) * 6
    ptC.intensity = 52 + Math.sin(t * 2.1 + 1) * 6
    archInner.rotation.z = Math.sin(t * 0.35) * 0.05
    underRing.rotation.z = t * 0.25
    motes.position.y = Math.sin(t * 0.4) * 0.15
    // drift motes slowly
    const pos = motes.geometry.attributes.position
    const base = motes.userData.base
    for (let i = 0; i < N; i++) {
      pos.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.5 + i) * 0.22
      pos.array[i * 3] = base[i * 3] + Math.sin(t * 0.25 + i * 2.1) * 0.25
    }
    pos.needsUpdate = true
    for (const s of shards) {
      s.position.y = s.userData.baseY + Math.sin(t * 0.6 + s.userData.phase) * 0.22
      s.rotation.y += dt * s.userData.spin
      s.rotation.x += dt * s.userData.spin * 0.5
    }
    spotO.material.opacity = 0.07 + state.selEmber * 0.2 + Math.sin(t * 2) * 0.015
    spotC.material.opacity = 0.07 + state.selWarden * 0.2 + Math.sin(t * 2 + 1) * 0.015
  }

  return { scene, ember, warden, update }
}

/* ------------------------------------------------------------------ */
/*  GAMEPLAY SCENE                                                     */
/* ------------------------------------------------------------------ */

function accentMats() {
  return {
    orange: _m(0xff7a2e, { emissive: 0xff5a12, emissiveIntensity: 2.7, roughness: 0.32, metalness: 0.25 }),
    cyan: _m(0x2ad8ff, { emissive: 0x10b8f0, emissiveIntensity: 2.7, roughness: 0.32, metalness: 0.25 }),
    green: _m(0x76ffb2, { emissive: 0x22e57a, emissiveIntensity: 2.6, roughness: 0.3, metalness: 0.2 }),
    white: _m(0xdde7f2, { roughness: 0.4, metalness: 0.35 }),
    metal: _m(0x8ea2b8, { roughness: 0.4, metalness: 0.6 }),
    mid: _m(0x2a3a4f, { roughness: 0.46, metalness: 0.62 }),
    dark: _m(0x121b28, { roughness: 0.52, metalness: 0.58 }),
    darker: _m(0x0b121c, { roughness: 0.6, metalness: 0.45 }),
    panel: _m(0x1d2c3e, { roughness: 0.48, metalness: 0.58 }),
  }
}

function buildCoverPiece(spec, M) {
  const { x, z, w, d, h, kind, accent = 'orange' } = spec
  const glow = M[accent === 'orange' ? 'cyan' : 'orange']
  const acc = M[accent]
  const g = new THREE.Group()
  g.position.set(x, 0, z)

  if (kind === 'barrier') {
    const alongX = w >= d
    const L = alongX ? w : d, T = alongX ? d : w
    const rotY = alongX ? 0 : Math.PI / 2
    const body = new THREE.Group(); body.rotation.y = rotY
    body.add(P(rbox(L, h * 0.82, T, 0.1, M.panel), 0, h * 0.5, 0))
    body.add(P(rbox(L * 0.96, 0.16, T + 0.14, 0.06, M.metal), 0, h * 0.5 + 0.04, 0))
    body.add(P(rbox(L * 0.99, 0.12, T + 0.12, 0.05, M.dark), 0, 0.16, 0))
    for (const sz of [-1, 1]) {
      body.add(P(rbox(L * 0.7, 0.26, 0.08, 0.035, M.white), 0, h * 0.58, sz * (T / 2 + 0.025)))
      body.add(P(box(L * 0.58, 0.065, 0.03, glow), 0, h * 0.78, sz * (T / 2 + 0.07)))
      // feet
      for (const sx of [-1, 1]) {
        body.add(P(rbox(0.42, 0.16, T + 0.3, 0.05, M.dark), sx * (L / 2 - 0.36), 0.08, 0))
      }
    }
    // end caps
    for (const sx of [-1, 1]) {
      body.add(P(rbox(0.3, h * 0.94, T + 0.18, 0.07, M.mid), sx * (L / 2 - 0.09), h * 0.49, 0))
      body.add(P(box(0.06, h * 0.52, 0.05, acc), sx * (L / 2 - 0.08), h * 0.55, T / 2 + 0.1))
      body.add(P(box(0.06, h * 0.52, 0.05, acc), sx * (L / 2 - 0.08), h * 0.55, -T / 2 - 0.1))
    }
    // top light strip
    body.add(P(rbox(L * 0.5, 0.05, 0.2, 0.02, glow), 0, h + 0.015 - 0.1, 0))
    g.add(body)
  } else if (kind === 'crate') {
    const bw = w * 0.93, bd = d * 0.93
    g.add(P(rbox(bw, h * 0.86, bd, 0.12, M.panel), 0, h * 0.46, 0))
    g.add(P(rbox(bw * 0.7, h * 0.62, bd + 0.07, 0.07, M.white), 0, h * 0.44, 0))
    g.add(P(rbox(bw + 0.1, 0.22, bd + 0.1, 0.07, M.mid), 0, h * 0.86, 0))
    g.add(P(rbox(bw + 0.14, 0.18, bd + 0.14, 0.06, M.dark), 0, 0.12, 0))
    // top cap
    g.add(P(rbox(bw * 0.72, 0.1, bd * 0.72, 0.04, M.dark), 0, h * 0.94, 0))
    g.add(P(box(bw * 0.46, 0.045, bd * 0.14, acc), 0, h * 0.99, 0))
    // corner posts
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.add(P(rbox(0.22, h * 0.82, 0.22, 0.055, M.mid), sx * (w / 2 - 0.13), h * 0.46, sz * (d / 2 - 0.13)))
      g.add(P(box(0.08, h * 0.36, 0.025, acc), sx * (w / 2 - 0.13), h * 0.55, sz * (d / 2 + 0.01)))
    }
    // horizontal glow strips on faces
    for (const sz of [-1, 1]) {
      g.add(P(box(w * 0.46, 0.075, 0.035, acc), 0, h * 0.61, sz * (d * 0.35 + 0.045)))
      g.add(P(box(w * 0.3, 0.05, 0.035, glow), 0, h * 0.3, sz * (d * 0.5 + 0.01)))
    }
    for (const sx of [-1, 1]) {
      g.add(P(box(0.035, 0.075, d * 0.44, acc), sx * (w / 2 - 0.02), h * 0.61, 0))
    }
  } else if (kind === 'wall') {
    const alongZ = d > w
    const L = alongZ ? d : w, T = alongZ ? w : d
    const rotY = alongZ ? Math.PI / 2 : 0
    const body = new THREE.Group(); body.rotation.y = rotY
    body.add(P(rbox(L, h * 0.82, T, 0.1, M.panel), 0, h * 0.48, 0))
    body.add(P(rbox(L * 0.94, 0.22, T + 0.14, 0.07, M.metal), 0, h * 0.9, 0))
    body.add(P(rbox(L * 1.02, 0.24, T + 0.2, 0.07, M.dark), 0, 0.12, 0))
    for (const sz of [-1, 1]) {
      body.add(P(rbox(L * 0.8, h * 0.46, 0.07, 0.035, M.white), 0, h * 0.5, sz * (T / 2 + 0.02)))
      body.add(P(box(0.13, h * 0.62, 0.035, acc), 0, h * 0.5, sz * (T / 2 + 0.065)))
      for (const sx of [-1, 1]) {
        body.add(P(box(0.08, h * 0.34, 0.035, glow), sx * (L * 0.3), h * 0.52, sz * (T / 2 + 0.07)))
      }
      // angled fins at feet
      for (const sx of [-1, 1]) {
        body.add(P(rbox(0.5, 0.62, T * 0.8, 0.05, M.mid), sx * (L / 2 + 0.04), 0.33, 0))
      }
    }
    // top beacon
    body.add(P(rbox(0.34, 0.14, 0.34, 0.05, M.dark), 0, h + 0.05, 0))
    body.add(P(box(0.18, 0.06, 0.18, glow), 0, h + 0.14, 0))
    g.add(body)
  } else if (kind === 'pillar') {
    g.add(P(rbox(w * 1.06, 0.22, d * 1.06, 0.06, M.dark), 0, 0.11, 0))
    g.add(P(rbox(w * 0.9, h * 0.82, d * 0.9, 0.09, M.panel), 0, h * 0.47, 0))
    g.add(P(rbox(w * 0.65, h * 0.7, d * 0.65, 0.07, M.metal), 0, h * 0.48, 0))
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.add(P(box(0.09, h * 0.62, 0.04, acc), sx * (w * 0.44), h * 0.48, sz * (d * 0.47)))
      g.add(P(box(0.04, h * 0.62, 0.09, acc), sx * (w * 0.47), h * 0.48, sz * (d * 0.44)))
    }
    g.add(P(rbox(w * 0.84, 0.2, d * 0.84, 0.06, M.white), 0, h * 0.9, 0))
    g.add(P(rbox(w * 0.62, 0.14, d * 0.62, 0.05, M.dark), 0, h * 0.995, 0))
    g.add(P(box(w * 0.4, 0.06, d * 0.4, glow), 0, h + 0.07, 0))
  } else if (kind === 'pylon') {
    g.add(P(rbox(w * 1.12, 0.18, d * 1.12, 0.05, M.dark), 0, 0.09, 0))
    g.add(P(rbox(w * 0.86, h * 0.78, d * 0.86, 0.08, M.panel), 0, h * 0.46, 0))
    g.add(P(box(0.12, h * 0.6, 0.05, acc), 0, h * 0.48, d * 0.45))
    g.add(P(box(0.05, h * 0.6, 0.12, acc), w * 0.45, h * 0.48, 0))
    g.add(P(box(0.12, h * 0.6, 0.05, glow), 0, h * 0.48, -d * 0.45))
    g.add(P(rbox(w * 0.96, 0.16, d * 0.96, 0.05, M.white), 0, h * 0.89, 0))
    g.add(P(rbox(w * 0.7, 0.1, d * 0.7, 0.04, M.dark), 0, h * 0.98, 0))
    g.add(P(box(w * 0.46, 0.055, d * 0.46, acc), 0, h * 1.03, 0))
  }
  return g
}

export function buildGameScene(quality = 1) {
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x736f8f, 62, 185)
  buildSky(scene, { seed: 1337 })

  const M = accentMats()
  const colliders = makeArenaColliders()
  const updaters = []

  // ---------- lighting ----------
  scene.add(new THREE.HemisphereLight(0x9cc6f2, 0x38302f, 1.15))
  const sun = new THREE.DirectionalLight(0xffd2a4, 2.5)
  sun.position.set(-20, 32, -14)
  sun.castShadow = true
  sun.shadow.mapSize.set(quality * 2048, quality * 2048)
  sun.shadow.camera.left = -26; sun.shadow.camera.right = 26
  sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 85
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.025
  scene.add(sun)
  scene.add(sun.target)
  const fill = new THREE.DirectionalLight(0x59b9ff, 0.75)
  fill.position.set(18, 14, 20)
  scene.add(fill)
  const coreLight = new THREE.PointLight(0xff7a2e, 85, 22, 1.8)
  coreLight.position.set(0, 5.6, 0)
  scene.add(coreLight)
  const green1 = new THREE.PointLight(0x4dffa0, 10, 7, 2)
  green1.position.set(0, 1.5, 15.7)
  scene.add(green1)
  const green2 = green1.clone(); green2.position.z = -15.7; scene.add(green2)

  // ---------- floor ----------
  const floorTex = floorTexture()
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(43.2, 43.2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.38, color: 0xc8d4e2 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0.012
  floor.receiveShadow = true
  scene.add(floor)

  // floor under-base / platform body
  const base = new THREE.Mesh(new THREE.BoxGeometry(44.4, 1.7, 44.4), M.darker)
  base.position.y = -0.86
  base.receiveShadow = true
  scene.add(base)
  const rimBand = new THREE.Mesh(new THREE.BoxGeometry(45.2, 0.32, 45.2), M.metal)
  rimBand.position.y = -0.2
  scene.add(rimBand)
  const rimGlowO = new THREE.Mesh(new THREE.BoxGeometry(45.3, 0.065, 45.3), M.orange)
  rimGlowO.position.y = -0.37
  scene.add(rimGlowO)
  const rimGlowC = new THREE.Mesh(new THREE.BoxGeometry(44.9, 0.055, 44.9), M.cyan)
  rimGlowC.position.y = -0.46
  scene.add(rimGlowC)
  // underside stepped hull
  const hull1 = new THREE.Mesh(new THREE.CylinderGeometry(31, 22, 2.2, 4, 1), new THREE.MeshStandardMaterial({ color: 0x132030, roughness: 0.6, metalness: 0.5, flatShading: true }))
  hull1.rotation.y = Math.PI / 4; hull1.position.y = -2.8
  scene.add(hull1)
  const hull2 = new THREE.Mesh(new THREE.CylinderGeometry(20, 6, 5.5, 4, 1), new THREE.MeshStandardMaterial({ color: 0x0d1725, roughness: 0.7, metalness: 0.4, flatShading: true }))
  hull2.rotation.y = Math.PI / 4; hull2.position.y = -6.6
  scene.add(hull2)
  const hullRing = new THREE.Mesh(new THREE.TorusGeometry(14, 0.22, 8, 64), M.orange)
  hullRing.rotation.x = Math.PI / 2; hullRing.position.y = -4.5
  scene.add(hullRing)

  // ---------- boundary parapet / pillars / energy fence ----------
  const arena = new THREE.Group()
  scene.add(arena)
  const wallOff = 21.55
  for (const [axis, sign] of [['z', 1], ['z', -1], ['x', 1], ['x', -1]]) {
    const isZ = axis === 'z'
    const g = new THREE.Group()
    // low parapet
    const par = new THREE.Mesh(new THREE.BoxGeometry(isZ ? 44.2 : 0.8, 1.25, isZ ? 0.8 : 44.2), M.panel)
    par.position.set(isZ ? 0 : sign * wallOff, 0.625, isZ ? sign * wallOff : 0)
    par.castShadow = true; par.receiveShadow = true
    g.add(par)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(isZ ? 44.3 : 1.1, 0.14, isZ ? 1.1 : 44.3), M.metal)
    cap.position.set(isZ ? 0 : sign * wallOff, 1.3, isZ ? sign * wallOff : 0)
    g.add(cap)
    const stripMat = isZ ? (sign > 0 ? M.orange : M.cyan) : (sign > 0 ? M.cyan : M.orange)
    const strip = new THREE.Mesh(new THREE.BoxGeometry(isZ ? 42 : 0.05, 0.07, isZ ? 0.05 : 42), stripMat)
    strip.position.set(isZ ? 0 : sign * (wallOff - 0.46), 0.82, isZ ? sign * (wallOff - 0.46) : 0)
    g.add(strip)
    // fence energy
    const fence = new THREE.Mesh(new THREE.PlaneGeometry(42.4, 3.6), new THREE.MeshBasicMaterial({ color: sign > 0 ? 0xff8a3c : 0x30dcff, transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }))
    fence.position.set(isZ ? 0 : sign * (wallOff + 0.25), 3.15, isZ ? sign * (wallOff + 0.25) : 0)
    if (!isZ) fence.rotation.y = Math.PI / 2
    g.add(fence)
    // pillars along the wall
    for (let k = -3; k <= 3; k++) {
      const p = new THREE.Group()
      const pos = k * 7 + (k === 0 ? 0 : 0)
      p.position.set(isZ ? pos : sign * wallOff, 0, isZ ? sign * wallOff : pos)
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.64, 3.9, 0.64), M.mid)
      post.position.y = 1.95; post.castShadow = true
      p.add(post)
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.95), M.dark); foot.position.y = 0.22; p.add(foot)
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.2, 0.78), M.white); head.position.y = 3.92; p.add(head)
      const lampMat = k % 2 === 0 ? M.orange : M.cyan
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.74), lampMat); lamp.position.y = 4.08; p.add(lamp)
      const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: k % 2 === 0 ? 0xff8a3c : 0x30dcff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }))
      gs.scale.set(3.4, 3.4, 1); gs.position.y = 4.1; p.add(gs)
      g.add(p)
    }
    arena.add(g)
  }
  // corner mega pylons + flood lights
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const g = new THREE.Group()
    g.position.set(sx * (wallOff + 0.6), 0, sz * (wallOff + 0.6))
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.15, 10.5, 6), M.panel)
    tower.position.y = 5.0; tower.castShadow = true
    g.add(tower)
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.35, 6), M.metal); band1.position.y = 9.6; g.add(band1)
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.3, 6), M.dark); band2.position.y = 3.0; g.add(band2)
    const col = (sx * sz > 0) ? M.orange : M.cyan
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.2, 0.16), col); glowStrip.position.set(-sx * 0.68, 6.2, -sz * 0.68); g.add(glowStrip)
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 2.2, 6), M.white); cap.position.y = 11.4; g.add(cap)
    const lampG = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), col); lampG.position.y = 12.55; g.add(lampG)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: sx * sz > 0 ? 0xff9a52 : 0x4fe4ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }))
    halo.scale.set(7, 7, 1); halo.position.y = 12.5; g.add(halo)
    // banner
    const bannerMat = new THREE.MeshBasicMaterial({ map: signTexture('01', sx * sz > 0 ? 'RIVALS ARENA' : 'DUEL PROTOCOL', sx * sz > 0 ? '#ff8a3c' : '#30dcff'), transparent: true, side: THREE.DoubleSide, toneMapped: false })
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), bannerMat)
    banner.position.set(-sx * 1.3, 6.4, -sz * 1.3)
    banner.lookAt(0, 6.4, 0)
    g.add(banner)
    arena.add(g)
  }
  // hanging holo signs along the side walls
  for (const [x, z, ry, c, txt] of [
    [-wallOff + 0.55, 0, Math.PI / 2, '#ff8a3c', 'RIVALS'],
    [wallOff - 0.55, 0, -Math.PI / 2, '#30dcff', 'ARENA'],
    [0, -wallOff + 0.55, 0, '#30dcff', '1 V 1'],
    [0, wallOff - 0.55, Math.PI, '#ff8a3c', 'FIGHT'],
  ]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshBasicMaterial({ map: signTexture(txt, 'SEASON 01 // LIVE', c), transparent: true, opacity: 0.86, side: THREE.DoubleSide, toneMapped: false }))
    sign.position.set(x, 5.6, z); sign.rotation.y = ry
    scene.add(sign)
  }

  // ---------- central core reactor ----------
  const core = new THREE.Group()
  scene.add(core)
  const cBase1 = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.45, 0.3, 48), M.dark); cBase1.position.y = 0.15; cBase1.receiveShadow = true; cBase1.castShadow = true; core.add(cBase1)
  const cBase2 = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 3.1, 0.35, 48), M.metal); cBase2.position.y = 0.48; cBase2.receiveShadow = true; core.add(cBase2)
  const cRingO = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.055, 8, 72), M.orange); cRingO.rotation.x = Math.PI / 2; cRingO.position.y = 0.68; core.add(cRingO)
  const cRingC = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.045, 8, 72), M.cyan); cRingC.rotation.x = Math.PI / 2; cRingC.position.y = 0.7; core.add(cRingC)
  const cBody = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.2, 4.25, 24), M.panel); cBody.position.y = 2.75; cBody.castShadow = true; cBody.receiveShadow = true; core.add(cBody)
  const cBodyTop = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.0, 0.5, 24), M.metal); cBodyTop.position.y = 5.05; cBodyTop.castShadow = true; core.add(cBodyTop)
  // vertical white fins + glow rods
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.5, 0.42), k % 2 ? M.white : M.mid)
    fin.position.set(Math.cos(a) * 2.03, 2.85, Math.sin(a) * 2.03)
    fin.rotation.y = -a + Math.PI / 2
    fin.castShadow = true
    core.add(fin)
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.075, 2.55, 0.075), k % 2 ? M.orange : M.cyan)
    rod.position.set(Math.cos(a + 0.22) * 2.11, 2.75, Math.sin(a + 0.22) * 2.11)
    core.add(rod)
    const rod2 = rod.clone(); rod2.position.set(Math.cos(a + 0.22 + Math.PI / 8) * 2.16, 2.75, Math.sin(a + 0.22 + Math.PI / 8) * 2.16); core.add(rod2)
  }
  // crown
  const crownCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.75, 0.75, 16), M.white); crownCyl.position.y = 5.68; crownCyl.castShadow = true; core.add(crownCyl)
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.075, 8, 48), M.cyan); crownRing.rotation.x = Math.PI / 2; crownRing.position.y = 5.95; core.add(crownRing)
  const orbMat = new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xff6a1a, emissiveIntensity: 3.4, roughness: 0.25 })
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), orbMat); orb.position.y = 6.5; core.add(orb)
  const orbHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff8a3c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); orbHalo.scale.set(5.5, 5.5, 1); orbHalo.position.y = 6.5; core.add(orbHalo)
  // orbiting holographic rings
  const hRings = []
  for (const [rad, tube, mat, tilt, y] of [[3.1, 0.035, M.orange, 0.42, 5.5], [2.6, 0.028, M.cyan, -0.5, 6.1], [3.45, 0.022, M.orange, 0.15, 4.9]]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, 96), mat)
    r.position.y = y; r.rotation.x = Math.PI / 2 + tilt
    core.add(r); hRings.push(r)
  }
  updaters.push((dt, t) => {
    hRings[0].rotation.z = t * 0.28
    hRings[1].rotation.z = -t * 0.22
    hRings[2].rotation.z = t * 0.16
    hRings[0].rotation.x = Math.PI / 2 + 0.42 + Math.sin(t * 0.6) * 0.08
    orb.rotation.y = t * 0.5
    orbHalo.material.opacity = 0.72 + Math.sin(t * 3.1) * 0.1
    coreLight.intensity = 78 + Math.sin(t * 2.7) * 12
  })

  // ---------- cover pieces ----------
  for (const spec of BOXES) arena.add(buildCoverPiece(spec, M))

  // ---------- spawn pads ----------
  for (const [x, z, col, glowCol] of [[ARENA.spawn.x, ARENA.spawn.z, 0xff7a2e, M.orange], [ARENA.enemySpawn.x, ARENA.enemySpawn.z, 0x2ad8ff, M.cyan]]) {
    const pad = new THREE.Group()
    pad.position.set(x, 0.03, z)
    const p1 = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.25, 40), M.metal); p1.rotation.x = -Math.PI / 2; p1.position.y = 0.02; pad.add(p1)
    const p2 = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.6, 40), glowCol); p2.rotation.x = -Math.PI / 2; p2.position.y = 0.022; pad.add(p2)
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: glowTexture(), color: col, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.026; pad.add(pl)
    scene.add(pad)
  }

  // ---------- health packs ----------
  const healthPacks = []
  for (const hp of ARENA.healthPacks) {
    const g = new THREE.Group()
    g.position.set(hp.x, 0, hp.z)
    const padBase = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.42, 0.16, 32), M.dark); padBase.position.y = 0.08; padBase.receiveShadow = true; g.add(padBase)
    const padTop = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.2, 0.06, 32), M.metal); padTop.position.y = 0.19; g.add(padTop)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.045, 8, 48), M.green); ring.rotation.x = Math.PI / 2; ring.position.y = 0.22; g.add(ring)
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.03, 8, 40), M.green); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.22; g.add(ring2)
    const item = new THREE.Group()
    item.position.y = 1.05
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 8), M.white); shell.rotation.x = Math.PI / 2; shell.castShadow = true; item.add(shell)
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 10), M.dark); dome.scale.set(1, 1, 0.7); dome.position.z = 0.08; item.add(dome)
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.05), M.green); crossV.position.z = 0.15; item.add(crossV)
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.05), M.green); crossH.position.z = 0.15; item.add(crossH)
    for (const sz of [-1, 1]) {
      const cv = crossV.clone(); cv.position.z = sz * 0.16; item.add(cv)
      const ch = crossH.clone(); ch.position.z = sz * 0.16; item.add(ch)
    }
    g.add(item)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x5dffa0, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(2.6, 2.6, 1); halo.position.y = 1.05; g.add(halo)
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 5.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x4dffa0, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
    beam.position.y = 2.8; g.add(beam)
    scene.add(g)
    healthPacks.push({ x: hp.x, z: hp.z, group: g, item, halo, beam, ring, ring2, available: true, timer: 0, phase: Math.random() * 6 })
  }

  // ---------- atmosphere motes ----------
  const PN = 280
  const pGeo = new THREE.BufferGeometry()
  const pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3)
  const rng = mulberry32(9)
  for (let i = 0; i < PN; i++) {
    pPos[i * 3] = (rng() - 0.5) * 42
    pPos[i * 3 + 1] = 0.4 + rng() * 8
    pPos[i * 3 + 2] = (rng() - 0.5) * 42
    const warm = rng() > 0.45
    pCol[i * 3] = warm ? 1 : 0.35; pCol[i * 3 + 1] = warm ? 0.55 : 0.85; pCol[i * 3 + 2] = warm ? 0.25 : 1
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
  const motes = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.16, map: sparkTexture(), vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false }))
  scene.add(motes)
  const moteBase = pPos.slice()
  updaters.push((dt, t) => {
    const a = motes.geometry.attributes.position
    for (let i = 0; i < PN; i++) {
      a.array[i * 3 + 1] = (moteBase[i * 3 + 1] + t * 0.1) % 9 + 0.35
      a.array[i * 3] = moteBase[i * 3] + Math.sin(t * 0.3 + i) * 0.5
    }
    a.needsUpdate = true
  })

  // ---------- health pack animation ----------
  updaters.push((dt, t) => {
    for (const h of healthPacks) {
      h.item.position.y = 1.05 + Math.sin(t * 1.8 + h.phase) * 0.11
      h.item.rotation.y = t * 0.9 + h.phase
      h.halo.material.opacity = 0.5 + Math.sin(t * 2.4 + h.phase) * 0.15
      h.beam.material.opacity = 0.08 + Math.sin(t * 1.7 + h.phase) * 0.025
      h.ring.rotation.z = t * 0.35
      h.ring2.rotation.z = -t * 0.5
    }
  })

  return {
    scene,
    colliders,
    healthPacks,
    greenLights: [green1, green2],
    update(dt, t) { for (const u of updaters) u(dt, t) },
  }
}
