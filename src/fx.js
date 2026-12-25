import * as THREE from 'three'
import { glowTexture, sparkTexture } from './textures.js'

const MAX_SPARKS = 420

export class FX {
  constructor(scene) {
    this.scene = scene

    // ---- particle pool (one Points object) ----
    this.sparks = []
    this.sparkCursor = 0
    const geo = new THREE.BufferGeometry()
    this.sparkPos = new Float32Array(MAX_SPARKS * 3)
    this.sparkCol = new Float32Array(MAX_SPARKS * 3)
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkPos[i * 3 + 1] = -999
      this.sparks.push({ life: 0, max: 1, pos: new THREE.Vector3(0, -999, 0), vel: new THREE.Vector3(), col: new THREE.Color(1, 1, 1), grav: 9, drag: 1.4, size: 1 })
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3))
    this.sparkPoints = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.24, map: sparkTexture(), vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false,
    }))
    this.sparkPoints.frustumCulled = false
    scene.add(this.sparkPoints)

    // ---- tracers ----
    this.tracers = []
    const tGeo = new THREE.BoxGeometry(1, 1, 1)
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffaa55, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      const mesh = new THREE.Mesh(tGeo, mat)
      mesh.visible = false
      mesh.frustumCulled = false
      scene.add(mesh)
      this.tracers.push({ mesh, life: 0, max: 0.08, width: 0.03 })
    }
    this.tracerCursor = 0

    // ---- flash sprites ----
    this.flashes = []
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffaa55, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false })
      const s = new THREE.Sprite(mat)
      s.visible = false
      scene.add(s)
      this.flashes.push({ sprite: s, life: 0, max: 0.2, from: 1, to: 4 })
    }
    this.flashCursor = 0

    // ---- ground rings ----
    this.rings = []
    const ringGeo = new THREE.RingGeometry(0.84, 1.0, 56)
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffaa55, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      const m = new THREE.Mesh(ringGeo, mat)
      m.rotation.x = -Math.PI / 2
      m.visible = false
      m.frustumCulled = false
      scene.add(m)
      this.rings.push({ mesh: m, life: 0, max: 0.45, from: 0.3, to: 3 })
    }
    this.ringCursor = 0

    // ---- vertical beams ----
    this.beams = []
    const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true)
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffaa55, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      const m = new THREE.Mesh(beamGeo, mat)
      m.visible = false
      m.frustumCulled = false
      scene.add(m)
      this.beams.push({ mesh: m, life: 0, max: 0.5, r0: 0.6, r1: 0.1 })
    }
    this.beamCursor = 0
  }

  spawnSparks(pos, color, count = 12, speed = 5, life = 0.45, opts = {}) {
    const c = new THREE.Color(color)
    for (let n = 0; n < count; n++) {
      const p = this.sparks[this.sparkCursor]
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS
      p.pos.copy(pos)
      const a = Math.random() * Math.PI * 2
      const up = opts.upBias ?? 0.5
      const el = (Math.random() - (opts.down ? 0.8 : 0.35)) * Math.PI * 0.55
      const sp = speed * (0.35 + Math.random() * 0.9)
      p.vel.set(Math.cos(a) * Math.cos(el) * sp, (Math.sin(el) + up * 0.6) * sp, Math.sin(a) * Math.cos(el) * sp)
      p.life = p.max = life * (0.55 + Math.random() * 0.7)
      p.grav = opts.grav ?? 8
      p.drag = opts.drag ?? 1.6
      p.col.copy(c)
      if (Math.random() > 0.65) p.col.lerp(new THREE.Color(1, 1, 1), 0.55)
    }
  }

  tracer(from, to, color = 0xffb060, width = 0.028) {
    const t = this.tracers[this.tracerCursor]
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length
    const len = from.distanceTo(to)
    if (len < 0.05) return
    const mid = from.clone().add(to).multiplyScalar(0.5)
    t.mesh.position.copy(mid)
    t.mesh.lookAt(to)
    t.mesh.scale.set(width, width, len)
    t.mesh.material.color.set(color)
    t.mesh.material.opacity = 0.95
    t.mesh.visible = true
    t.life = t.max = 0.085
    t.width = width
  }

  flash(pos, color, from = 1, to = 4, life = 0.22) {
    const f = this.flashes[this.flashCursor]
    this.flashCursor = (this.flashCursor + 1) % this.flashes.length
    f.sprite.position.copy(pos)
    f.sprite.material.color.set(color)
    f.sprite.material.opacity = 0.95
    f.sprite.scale.setScalar(from)
    f.sprite.visible = true
    f.life = f.max = life
    f.from = from; f.to = to
  }

  ring(pos, color, radius = 3, life = 0.45, from = 0.25) {
    const r = this.rings[this.ringCursor]
    this.ringCursor = (this.ringCursor + 1) % this.rings.length
    r.mesh.position.set(pos.x, Math.max(0.045, pos.y), pos.z)
    r.mesh.material.color.set(color)
    r.mesh.material.opacity = 0.9
    r.mesh.scale.setScalar(from)
    r.mesh.visible = true
    r.life = r.max = life
    r.from = from; r.to = radius
  }

  beam(pos, color, height = 7, radius = 0.9, life = 0.45) {
    const b = this.beams[this.beamCursor]
    this.beamCursor = (this.beamCursor + 1) % this.beams.length
    b.mesh.position.set(pos.x, height / 2, pos.z)
    b.mesh.material.color.set(color)
    b.mesh.material.opacity = 0.75
    b.mesh.scale.set(radius, height, radius)
    b.mesh.visible = true
    b.life = b.max = life
  }

  explosion(pos, color = 0xff8a3c, radius = 2.4, opts = {}) {
    this.flash(pos, color, radius * 0.9, radius * (opts.flashTo ?? 3.2), 0.24)
    this.ring({ x: pos.x, y: 0.06, z: pos.z }, color, radius * (opts.ringScale ?? 1.35), 0.42, 0.2)
    this.spawnSparks(pos, color, opts.sparks ?? 26, opts.speed ?? radius * 3.6, opts.life ?? 0.6, { upBias: opts.upBias ?? 0.8, grav: opts.grav ?? 7 })
    if (opts.beam) this.beam(pos, color, opts.beamHeight ?? 8, radius * 0.35, 0.5)
  }

  update(dt) {
    // sparks
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = this.sparks[i]
      if (p.life > 0) {
        p.life -= dt
        p.vel.y -= p.grav * dt
        p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt))
        p.pos.addScaledVector(p.vel, dt)
        if (p.pos.y < 0.03) { p.pos.y = 0.03; p.vel.y *= -0.35; p.vel.x *= 0.7; p.vel.z *= 0.7 }
        const k = Math.max(0, p.life / p.max)
        this.sparkPos[i * 3] = p.pos.x
        this.sparkPos[i * 3 + 1] = p.pos.y
        this.sparkPos[i * 3 + 2] = p.pos.z
        this.sparkCol[i * 3] = p.col.r * k
        this.sparkCol[i * 3 + 1] = p.col.g * k
        this.sparkCol[i * 3 + 2] = p.col.b * k
      } else {
        this.sparkPos[i * 3 + 1] = -999
        this.sparkCol[i * 3] = 0; this.sparkCol[i * 3 + 1] = 0; this.sparkCol[i * 3 + 2] = 0
      }
    }
    this.sparkPoints.geometry.attributes.position.needsUpdate = true
    this.sparkPoints.geometry.attributes.color.needsUpdate = true

    // tracers
    for (const t of this.tracers) {
      if (t.life > 0) {
        t.life -= dt
        const k = Math.max(0, t.life / t.max)
        t.mesh.material.opacity = k * 0.95
        t.mesh.scale.x = t.width * (0.4 + k * 0.8)
        t.mesh.scale.y = t.width * (0.4 + k * 0.8)
        if (t.life <= 0) t.mesh.visible = false
      }
    }
    // flashes
    for (const f of this.flashes) {
      if (f.life > 0) {
        f.life -= dt
        const k = Math.max(0, f.life / f.max)
        f.sprite.material.opacity = k * k * 0.95
        f.sprite.scale.setScalar(f.from + (f.to - f.from) * (1 - k))
        if (f.life <= 0) f.sprite.visible = false
      }
    }
    // rings
    for (const r of this.rings) {
      if (r.life > 0) {
        r.life -= dt
        const k = Math.max(0, r.life / r.max)
        r.mesh.material.opacity = k * 0.9
        r.mesh.scale.setScalar(r.from + (r.to - r.from) * (1 - k))
        if (r.life <= 0) r.mesh.visible = false
      }
    }
    // beams
    for (const b of this.beams) {
      if (b.life > 0) {
        b.life -= dt
        const k = Math.max(0, b.life / b.max)
        b.mesh.material.opacity = k * 0.7
        const w = b.r1 + (b.r0 - b.r1) * k
        b.mesh.scale.x = w; b.mesh.scale.z = w
        if (b.life <= 0) b.mesh.visible = false
      }
    }
  }
}
