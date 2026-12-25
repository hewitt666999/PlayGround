import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { glowTexture } from './textures.js'

export const HERO_LOOK = {
  ember: { accent: 0xff6a24, accent2: 0xffc24a, css: '#ff7a2f', css2: '#ffc857', dark: '#2c1508' },
  warden: { accent: 0x20d8ff, accent2: 0x8bfff2, css: '#2edcff', css2: '#a6fff6', dark: '#06212b' },
}

const P = (mesh, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  mesh.position.set(x, y, z)
  mesh.rotation.set(rx, ry, rz)
  return mesh
}

function rbox(w, h, d, r, mat, seg = 2) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}
function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}
function sph(r, mat, ws = 18, hs = 14, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat)
  m.scale.set(sx, sy, sz)
  m.castShadow = true
  m.receiveShadow = true
  return m
}
function cyl(rt, rb, h, mat, seg = 18) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}
function tor(r, tube, mat, rs = 10, ts = 28) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, rs, ts), mat)
  m.castShadow = true
  return m
}
function capsule(r, len, mat, seg = 10) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, seg), mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}
function plane(w, h, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
  return m
}

function palette(id) {
  const ember = id === 'ember'
  const accent = ember ? 0xff6a24 : 0x20d8ff
  return {
    ember,
    accent,
    white: new THREE.MeshStandardMaterial({ color: ember ? 0xf1ece0 : 0xd6e0e8, roughness: 0.42, metalness: 0.28 }),
    mid: new THREE.MeshStandardMaterial({ color: ember ? 0xc8c4bb : 0x8298a9, roughness: 0.46, metalness: 0.42 }),
    dark: new THREE.MeshStandardMaterial({ color: ember ? 0x1c2632 : 0x1b2c38, roughness: 0.56, metalness: 0.48 }),
    black: new THREE.MeshStandardMaterial({ color: 0x090e14, roughness: 0.6, metalness: 0.4 }),
    glow: new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.8, roughness: 0.3, metalness: 0.2 }),
    warm: new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a2b, emissiveIntensity: 2.2, roughness: 0.35 }),
  }
}

/* ------------------------------------------------------------------ */
/*  WEAPONS                                                            */
/* ------------------------------------------------------------------ */

export function buildEmberRifle(m) {
  const g = new THREE.Group()
  g.name = 'ember-rifle'
  // receiver
  g.add(P(rbox(0.14, 0.17, 0.46, 0.04, m.dark), 0, 0, 0.08))
  g.add(P(rbox(0.16, 0.13, 0.34, 0.045, m.white), 0, 0.045, 0.09))
  g.add(P(rbox(0.11, 0.05, 0.3, 0.02, m.mid), 0, -0.095, 0.04))
  // stock
  g.add(P(rbox(0.1, 0.15, 0.3, 0.035, m.white), 0, 0.005, -0.28))
  g.add(P(rbox(0.11, 0.065, 0.11, 0.025, m.dark), 0, -0.075, -0.2, 0.2))
  g.add(P(rbox(0.125, 0.035, 0.07, 0.02, m.glow), 0, 0.085, -0.375))
  // barrel + shroud
  const barrel = cyl(0.032, 0.032, 0.46, m.mid, 14)
  g.add(P(barrel, 0, 0.02, 0.52, Math.PI / 2))
  g.add(P(rbox(0.115, 0.115, 0.24, 0.035, m.white), 0, 0.025, 0.43))
  g.add(P(rbox(0.085, 0.085, 0.16, 0.025, m.dark), 0, 0.025, 0.61))
  // coils
  for (let i = 0; i < 3; i++) {
    const ring = tor(0.062, 0.019, m.glow, 8, 20)
    g.add(P(ring, 0, 0.02, 0.375 + i * 0.075))
  }
  // muzzle
  g.add(P(cyl(0.052, 0.044, 0.1, m.dark, 14), 0, 0.02, 0.72, Math.PI / 2))
  const tip = P(cyl(0.034, 0.034, 0.015, m.glow, 14), 0, 0.02, 0.772, Math.PI / 2)
  g.add(tip)
  // side strips
  g.add(P(box(0.012, 0.035, 0.22, m.glow), 0.083, 0.05, 0.14))
  g.add(P(box(0.012, 0.035, 0.22, m.glow), -0.083, 0.05, 0.14))
  g.add(P(box(0.008, 0.08, 0.06, m.glow), 0.084, -0.02, -0.08))
  g.add(P(box(0.008, 0.08, 0.06, m.glow), -0.084, -0.02, -0.08))
  // magazine
  g.add(P(rbox(0.075, 0.22, 0.11, 0.025, m.dark), 0, -0.17, 0.08, 0.18))
  g.add(P(rbox(0.08, 0.03, 0.1, 0.015, m.glow), 0, -0.275, 0.1, 0.18))
  // top rail + holo sight
  g.add(P(rbox(0.06, 0.035, 0.4, 0.015, m.dark), 0, 0.13, 0.08))
  g.add(P(rbox(0.11, 0.03, 0.07, 0.012, m.mid), 0, 0.17, 0.02))
  g.add(P(rbox(0.035, 0.085, 0.04, 0.012, m.dark), 0.035, 0.185, 0.02))
  g.add(P(box(0.055, 0.045, 0.012, m.glow), 0, 0.2, 0.045))
  // underbarrel fin
  g.add(P(rbox(0.05, 0.09, 0.16, 0.02, m.white), 0, -0.075, 0.36))
  g.userData.muzzle = new THREE.Vector3(0, 0.02, 0.82)
  g.userData.type = 'ember'
  return g
}

export function buildWardenCannon(m) {
  const g = new THREE.Group()
  g.name = 'warden-cannon'
  // main housing
  g.add(P(rbox(0.28, 0.28, 0.58, 0.07, m.dark), 0, 0, 0.05))
  g.add(P(rbox(0.31, 0.16, 0.4, 0.06, m.white), 0, 0.09, 0.06))
  g.add(P(rbox(0.25, 0.12, 0.34, 0.05, m.mid), 0, -0.11, 0.02))
  // barrel
  g.add(P(cyl(0.1, 0.115, 0.62, m.mid, 20), 0, 0.01, 0.62, Math.PI / 2))
  g.add(P(rbox(0.21, 0.2, 0.3, 0.05, m.white), 0, 0.02, 0.45))
  for (const z of [0.44, 0.66, 0.86]) {
    g.add(P(tor(0.132, 0.03, m.dark, 10, 22), 0, 0.01, z))
  }
  g.add(P(tor(0.1, 0.022, m.glow, 8, 22), 0, 0.01, 0.98))
  g.add(P(cyl(0.155, 0.12, 0.16, m.dark, 20), 0, 0.01, 0.97, Math.PI / 2))
  g.add(P(cyl(0.115, 0.115, 0.025, m.glow, 20), 0, 0.01, 1.055, Math.PI / 2))
  // glowing pressure chamber
  const chamber = sph(0.115, m.glow, 18, 12)
  g.add(P(chamber, 0, -0.13, 0.3))
  g.add(P(tor(0.125, 0.026, m.dark, 9, 22), 0, -0.13, 0.3, Math.PI / 2))
  // side tanks
  for (const sx of [-1, 1]) {
    const tank = cyl(0.055, 0.055, 0.34, m.mid, 14)
    g.add(P(tank, sx * 0.175, -0.02, 0.12, Math.PI / 2))
    g.add(P(box(0.02, 0.05, 0.24, m.glow), sx * 0.21, 0.045, 0.14))
    g.add(P(cyl(0.06, 0.06, 0.05, m.dark, 14), sx * 0.175, -0.02, 0.31, Math.PI / 2))
  }
  // stock / grip
  g.add(P(rbox(0.18, 0.22, 0.34, 0.06, m.dark), 0, -0.01, -0.37))
  g.add(P(rbox(0.2, 0.07, 0.1, 0.03, m.glow), 0, 0.065, -0.51))
  g.add(P(rbox(0.11, 0.22, 0.14, 0.04, m.dark), 0, -0.2, -0.1, -0.2))
  g.add(P(rbox(0.16, 0.08, 0.34, 0.035, m.white), 0, 0.2, 0.04))
  // top handle
  g.add(P(rbox(0.06, 0.08, 0.24, 0.025, m.dark), 0, 0.27, 0.1))
  g.add(P(box(0.05, 0.025, 0.18, m.glow), 0, 0.32, 0.1))
  g.userData.muzzle = new THREE.Vector3(0, 0.01, 1.08)
  g.userData.type = 'warden'
  return g
}

/* ------------------------------------------------------------------ */
/*  HEROES                                                             */
/* ------------------------------------------------------------------ */

function buildEmber(m) {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  const rig = { id: 'ember', body }

  // ---- legs
  for (const side of [-1, 1]) {
    const leg = new THREE.Group()
    leg.position.set(side * 0.165, 0.96, 0)
    leg.add(P(capsule(0.105, 0.27, m.dark), 0, -0.22, 0))
    leg.add(P(rbox(0.2, 0.3, 0.22, 0.06, m.white), 0, -0.27, 0.03))
    leg.add(P(box(0.11, 0.055, 0.02, m.glow), 0, -0.23, 0.145))
    leg.add(P(sph(0.12, m.dark), 0, -0.45, 0.02))
    leg.add(P(rbox(0.19, 0.12, 0.2, 0.05, m.white), 0, -0.46, 0.05))
    leg.add(P(rbox(0.165, 0.34, 0.19, 0.055, m.white), 0, -0.66, -0.01))
    leg.add(P(box(0.09, 0.22, 0.025, m.dark), 0, -0.66, 0.09))
    leg.add(P(box(0.035, 0.16, 0.015, m.glow), 0, -0.65, 0.107))
    leg.add(P(rbox(0.2, 0.15, 0.36, 0.055, m.dark), 0, -0.885, 0.075))
    leg.add(P(rbox(0.17, 0.075, 0.16, 0.03, m.white), 0, -0.87, 0.2))
    leg.add(P(box(0.18, 0.03, 0.28, m.glow), 0, -0.955, 0.07))
    body.add(leg)
    rig[side < 0 ? 'legL' : 'legR'] = leg
  }

  // ---- hips / belt
  body.add(P(rbox(0.4, 0.24, 0.28, 0.08, m.dark), 0, 1.01, 0))
  body.add(P(rbox(0.19, 0.27, 0.1, 0.04, m.white), 0.225, 0.99, 0.03, 0, 0, -0.15))
  body.add(P(rbox(0.19, 0.27, 0.1, 0.04, m.white), -0.225, 0.99, 0.03, 0, 0, 0.15))
  body.add(P(rbox(0.11, 0.09, 0.07, 0.025, m.glow), 0, 1.03, 0.155))
  body.add(P(rbox(0.07, 0.16, 0.09, 0.025, m.mid), 0.285, 1.0, -0.03, 0, 0, -0.2))
  body.add(P(box(0.035, 0.1, 0.012, m.glow), 0.306, 1.0, -0.025, 0, 0, -0.2))

  // ---- torso
  const torso = new THREE.Group()
  torso.position.set(0, 1.12, 0)
  body.add(torso)
  rig.torso = torso
  torso.add(P(rbox(0.31, 0.26, 0.23, 0.07, m.dark), 0, 0.02, 0))
  torso.add(P(rbox(0.5, 0.42, 0.31, 0.1, m.white), 0, 0.3, 0.0))
  torso.add(P(rbox(0.4, 0.15, 0.07, 0.035, m.mid), 0, 0.47, 0.12))
  // chest emblem (chevron)
  torso.add(P(box(0.16, 0.045, 0.03, m.glow), 0.07, 0.36, 0.163, 0, 0, -0.55))
  torso.add(P(box(0.16, 0.045, 0.03, m.glow), -0.07, 0.36, 0.163, 0, 0, 0.55))
  torso.add(P(sph(0.05, m.glow, 12, 8), 0, 0.27, 0.165))
  torso.add(P(rbox(0.2, 0.05, 0.05, 0.02, m.dark), 0, 0.19, 0.15))
  // collar
  torso.add(P(rbox(0.3, 0.11, 0.26, 0.045, m.dark), 0, 0.57, -0.01))
  torso.add(P(box(0.11, 0.03, 0.02, m.glow), 0, 0.56, 0.126))
  // back pack / thruster fins
  torso.add(P(rbox(0.36, 0.36, 0.16, 0.06, m.dark), 0, 0.31, -0.19))
  for (const sx of [-1, 1]) {
    torso.add(P(rbox(0.13, 0.34, 0.15, 0.05, m.white), sx * 0.16, 0.33, -0.29, -0.1, 0, sx * 0.08))
    torso.add(P(rbox(0.08, 0.2, 0.045, 0.018, m.glow), sx * 0.16, 0.27, -0.385, -0.1))
    torso.add(P(rbox(0.07, 0.25, 0.16, 0.035, m.mid), sx * 0.28, 0.57, -0.16, 0.1, 0, sx * 0.42))
  }

  // ---- shoulders & arms
  for (const side of [-1, 1]) {
    const arm = new THREE.Group()
    arm.position.set(side * 0.345, 0.52, 0)
    torso.add(arm)
    // shoulder pad
    arm.add(P(rbox(0.25, 0.17, 0.29, 0.07, m.white), side * 0.035, 0.0, 0))
    arm.add(P(rbox(0.2, 0.055, 0.3, 0.025, m.mid), side * 0.04, -0.085, 0))
    arm.add(P(box(0.035, 0.09, 0.22, m.glow), side * 0.165, 0.03, 0))
    // upper arm
    arm.add(P(capsule(0.078, 0.18, m.dark), side * 0.02, -0.2, 0))
    arm.add(P(sph(0.09, m.dark), side * 0.02, -0.335, 0))
    // forearm armour
    arm.add(P(rbox(0.145, 0.29, 0.16, 0.05, m.white), side * 0.02, -0.48, 0.0))
    arm.add(P(box(0.05, 0.18, 0.02, m.glow), side * 0.02, -0.47, 0.085))
    arm.add(P(rbox(0.13, 0.09, 0.15, 0.04, m.mid), side * 0.02, -0.65, 0.02))
    arm.add(P(sph(0.075, m.dark), side * 0.02, -0.72, 0.03))
    torso.add(arm)
    rig[side < 0 ? 'armL' : 'armR'] = arm
  }

  // ---- head
  const head = new THREE.Group()
  head.position.set(0, 0.56, 0)
  torso.add(head)
  rig.head = head
  head.add(P(cyl(0.07, 0.085, 0.12, m.dark, 14), 0, 0.02, 0))
  head.add(P(sph(0.155, m.white, 22, 16, 0.9, 1.02, 0.95), 0, 0.17, 0.0))
  head.add(P(rbox(0.22, 0.13, 0.2, 0.06, m.dark), 0, 0.1, 0.045))
  // visor band
  head.add(P(rbox(0.245, 0.07, 0.095, 0.032, m.glow), 0, 0.185, 0.105))
  head.add(P(rbox(0.265, 0.048, 0.08, 0.025, m.white), 0, 0.238, 0.09))
  head.add(P(box(0.16, 0.025, 0.02, m.glow), 0, 0.155, 0.156))
  // helmet crest
  head.add(P(rbox(0.075, 0.085, 0.3, 0.035, m.white), 0, 0.315, -0.04, 0.16))
  head.add(P(rbox(0.04, 0.05, 0.13, 0.02, m.glow), 0, 0.34, 0.075, 0.16))
  // swept fins at the back
  for (const sx of [-1, 1]) {
    head.add(P(rbox(0.045, 0.055, 0.4, 0.022, m.white), sx * 0.095, 0.25, -0.17, 0.48, 0, sx * 0.1))
    head.add(P(rbox(0.038, 0.048, 0.08, 0.018, m.glow), sx * 0.108, 0.335, -0.345, 0.48, 0, sx * 0.1))
    // ear comm
    head.add(P(cyl(0.065, 0.065, 0.05, m.dark, 16), sx * 0.15, 0.17, 0.0, 0, 0, Math.PI / 2))
    head.add(P(cyl(0.038, 0.038, 0.058, m.glow, 16), sx * 0.155, 0.17, 0.0, 0, 0, Math.PI / 2))
  }

  // ---- weapon mount
  const gunMount = new THREE.Group()
  gunMount.position.set(0.3, 1.34, 0.22)
  torso.add(gunMount)
  // torso is positioned at y=1.12, so compensate to world y ~1.34
  gunMount.position.set(0.3, 0.22, 0.22)
  rig.gunMount = gunMount
  const gun = buildEmberRifle(m)
  gun.scale.setScalar(0.96)
  gunMount.add(gun)
  rig.gun = gun

  // stored base poses
  rig.meleePose = () => {
    rig.armR.rotation.set(-1.12, 0.02, -0.18)
    rig.armL.rotation.set(-1.28, -0.1, 0.42)
    rig.gunMount.rotation.set(0.0, 0.03, 0.0)
    rig.gunMount.position.set(0.29, 0.22, 0.24)
  }
  rig.menuPose = () => {
    rig.armR.rotation.set(-0.95, 0.05, -0.32)
    rig.armL.rotation.set(-1.05, -0.15, 0.64)
    rig.gunMount.rotation.set(-0.52, -0.22, 0.08)
    rig.gunMount.position.set(0.22, 0.27, 0.25)
    rig.legL.rotation.set(0.05, 0, 0.05)
    rig.legR.rotation.set(-0.12, 0, -0.07)
    rig.torso.rotation.set(0.02, 0.08, 0)
  }
  rig.head.rotation.set(0, 0, 0)
  return rig
}

function buildWarden(m) {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  const rig = { id: 'warden', body }

  // ---- legs
  for (const side of [-1, 1]) {
    const leg = new THREE.Group()
    leg.position.set(side * 0.235, 1.02, 0)
    leg.add(P(capsule(0.14, 0.22, m.dark), 0, -0.22, 0))
    leg.add(P(rbox(0.28, 0.38, 0.32, 0.075, m.mid), 0, -0.24, 0.02))
    leg.add(P(rbox(0.25, 0.2, 0.08, 0.04, m.white), 0, -0.2, 0.16))
    leg.add(P(box(0.13, 0.045, 0.025, m.glow), 0, -0.14, 0.205))
    leg.add(P(rbox(0.3, 0.18, 0.34, 0.065, m.white), 0, -0.48, 0.055))
    leg.add(P(rbox(0.055, 0.1, 0.2, 0.02, m.glow), side * 0.155, -0.48, 0.03))
    leg.add(P(rbox(0.28, 0.38, 0.31, 0.075, m.mid), 0, -0.7, 0.0))
    leg.add(P(rbox(0.29, 0.2, 0.12, 0.05, m.white), 0, -0.66, 0.155))
    leg.add(P(box(0.16, 0.05, 0.025, m.glow), 0, -0.7, 0.218))
    leg.add(P(rbox(0.32, 0.17, 0.48, 0.065, m.dark), 0, -0.9, 0.085))
    leg.add(P(rbox(0.3, 0.09, 0.22, 0.04, m.white), 0, -0.87, 0.26))
    leg.add(P(box(0.3, 0.035, 0.4, m.glow), 0, -0.985, 0.085))
    body.add(leg)
    rig[side < 0 ? 'legL' : 'legR'] = leg
  }

  // ---- hips / armour skirt
  body.add(P(rbox(0.62, 0.26, 0.4, 0.09, m.dark), 0, 1.1, 0))
  body.add(P(rbox(0.36, 0.3, 0.11, 0.05, m.white), 0, 0.98, 0.22, -0.12))
  body.add(P(box(0.22, 0.055, 0.03, m.glow), 0, 0.98, 0.285, -0.12))
  for (const sx of [-1, 1]) {
    body.add(P(rbox(0.16, 0.36, 0.36, 0.055, m.white), sx * 0.36, 0.99, 0.0, 0, 0, sx * -0.13))
    body.add(P(box(0.03, 0.22, 0.16, m.glow), sx * 0.44, 0.99, 0.0, 0, 0, sx * -0.13))
    body.add(P(rbox(0.18, 0.2, 0.12, 0.045, m.mid), sx * 0.26, 1.08, 0.19))
  }

  // ---- torso
  const torso = new THREE.Group()
  torso.position.set(0, 1.22, 0)
  body.add(torso)
  rig.torso = torso
  torso.add(P(rbox(0.52, 0.26, 0.36, 0.08, m.dark), 0, 0.03, 0))
  torso.add(P(rbox(0.86, 0.6, 0.55, 0.13, m.mid), 0, 0.34, 0))
  torso.add(P(rbox(0.68, 0.25, 0.14, 0.06, m.white), 0, 0.48, 0.24, -0.12))
  torso.add(P(rbox(0.46, 0.24, 0.13, 0.055, m.white), 0, 0.2, 0.245, 0.08))
  torso.add(P(rbox(0.36, 0.08, 0.06, 0.025, m.dark), 0, 0.1, 0.275))
  // energy core
  torso.add(P(cyl(0.135, 0.135, 0.09, m.dark, 22), 0, 0.37, 0.295, Math.PI / 2))
  torso.add(P(tor(0.115, 0.032, m.glow, 10, 26), 0, 0.37, 0.345))
  torso.add(P(cyl(0.085, 0.085, 0.06, m.dark, 22), 0, 0.37, 0.33, Math.PI / 2))
  torso.add(P(sph(0.07, m.glow, 16, 10), 0, 0.37, 0.36))
  // side vents
  for (const sx of [-1, 1]) {
    torso.add(P(rbox(0.09, 0.34, 0.36, 0.04, m.dark), sx * 0.4, 0.33, 0.02))
    torso.add(P(box(0.025, 0.22, 0.2, m.glow), sx * 0.45, 0.33, 0.02))
  }
  torso.add(P(rbox(0.56, 0.14, 0.35, 0.05, m.dark), 0, 0.64, -0.01))
  // back reactor
  torso.add(P(rbox(0.6, 0.58, 0.26, 0.09, m.dark), 0, 0.36, -0.34))
  torso.add(P(rbox(0.4, 0.32, 0.12, 0.05, m.white), 0, 0.4, -0.47))
  for (const sx of [-1, 1]) {
    torso.add(P(cyl(0.075, 0.09, 0.42, m.mid, 16), sx * 0.22, 0.72, -0.34))
    torso.add(P(tor(0.078, 0.03, m.dark, 8, 18), sx * 0.22, 0.92, -0.34))
    torso.add(P(cyl(0.06, 0.06, 0.03, m.glow, 16), sx * 0.22, 0.95, -0.34))
    torso.add(P(box(0.06, 0.2, 0.03, m.glow), sx * 0.22, 0.56, -0.53))
  }

  // ---- shoulders & arms
  for (const side of [-1, 1]) {
    const arm = new THREE.Group()
    arm.position.set(side * 0.53, 0.64, 0)
    torso.add(arm)
    // huge pauldron
    arm.add(P(rbox(0.4, 0.34, 0.46, 0.11, m.white), side * 0.06, 0.03, 0))
    arm.add(P(rbox(0.36, 0.12, 0.42, 0.055, m.mid), side * 0.07, -0.145, 0))
    arm.add(P(box(0.07, 0.2, 0.32, m.glow), side * 0.245, 0.04, 0))
    arm.add(P(rbox(0.12, 0.26, 0.38, 0.05, m.dark), side * 0.03, 0.13, 0))
    // upper arm
    arm.add(P(capsule(0.11, 0.18, m.dark), side * 0.04, -0.27, 0))
    arm.add(P(sph(0.13, m.dark), side * 0.04, -0.4, 0.02))
    // forearm gauntlet
    arm.add(P(rbox(0.25, 0.35, 0.29, 0.075, m.mid), side * 0.04, -0.59, 0.03))
    arm.add(P(rbox(0.26, 0.16, 0.31, 0.07, m.white), side * 0.04, -0.54, 0.06))
    arm.add(P(box(0.05, 0.18, 0.24, m.glow), side * 0.165, -0.62, 0.04))
    arm.add(P(rbox(0.23, 0.13, 0.27, 0.055, m.dark), side * 0.04, -0.8, 0.04))
    arm.add(P(sph(0.11, m.dark), side * 0.04, -0.9, 0.05))
    if (side < 0) {
      // aegis emitter on left forearm
      arm.add(P(cyl(0.13, 0.13, 0.07, m.dark, 22), side * 0.18, -0.6, 0.06, 0, 0, Math.PI / 2))
      arm.add(P(cyl(0.1, 0.1, 0.085, m.glow, 22), side * 0.19, -0.6, 0.06, 0, 0, Math.PI / 2))
      arm.add(P(tor(0.12, 0.025, m.glow, 8, 24), side * 0.225, -0.6, 0.06, 0, Math.PI / 2, 0))
    }
    torso.add(arm)
    rig[side < 0 ? 'armL' : 'armR'] = arm
  }

  // ---- head
  const head = new THREE.Group()
  head.position.set(0, 0.76, 0.02)
  torso.add(head)
  rig.head = head
  head.add(P(cyl(0.1, 0.13, 0.13, m.dark, 16), 0, 0.0, 0))
  head.add(P(rbox(0.3, 0.26, 0.31, 0.075, m.mid), 0, 0.14, 0))
  head.add(P(rbox(0.27, 0.13, 0.26, 0.06, m.white), 0, 0.12, 0.055))
  head.add(P(rbox(0.29, 0.12, 0.19, 0.05, m.dark), 0, 0.055, 0.075))
  head.add(P(rbox(0.27, 0.075, 0.07, 0.03, m.glow), 0, 0.14, 0.155))
  head.add(P(rbox(0.205, 0.035, 0.035, 0.014, m.dark), 0, 0.14, 0.19))
  // crest
  head.add(P(rbox(0.1, 0.075, 0.36, 0.03, m.white), 0, 0.29, -0.03, 0.1))
  head.add(P(box(0.055, 0.03, 0.22, m.glow), 0, 0.335, 0.02, 0.1))
  for (const sx of [-1, 1]) {
    head.add(P(rbox(0.065, 0.2, 0.24, 0.03, m.white), sx * 0.16, 0.15, -0.01))
    head.add(P(cyl(0.055, 0.055, 0.05, m.dark, 14), sx * 0.195, 0.15, 0.0, 0, 0, Math.PI / 2))
    head.add(P(box(0.02, 0.1, 0.1, m.glow), sx * 0.213, 0.15, 0.0))
  }

  // ---- weapon mount
  const gunMount = new THREE.Group()
  gunMount.position.set(0.46, 0.3, 0.24)
  torso.add(gunMount)
  rig.gunMount = gunMount
  const gun = buildWardenCannon(m)
  gun.scale.setScalar(0.94)
  gunMount.add(gun)
  rig.gun = gun

  rig.meleePose = () => {
    rig.armR.rotation.set(-1.0, -0.05, -0.2)
    rig.armL.rotation.set(-1.2, 0.2, 0.32)
    rig.gunMount.rotation.set(0.02, 0.02, 0)
    rig.gunMount.position.set(0.46, 0.3, 0.26)
  }
  rig.menuPose = () => {
    rig.armR.rotation.set(-0.45, 0.0, -0.22)
    rig.armL.rotation.set(-1.12, 0.15, 0.38)
    rig.gunMount.rotation.set(-0.36, -0.2, 0.04)
    rig.gunMount.position.set(0.4, 0.31, 0.26)
    rig.legL.rotation.set(0.04, 0, 0.06)
    rig.legR.rotation.set(-0.1, 0, -0.08)
    rig.torso.rotation.set(0.0, 0.06, 0)
  }
  rig.head.rotation.set(0, 0, 0)
  return rig
}

/**
 * Returns a hero model rig. root is a THREE.Group with feet at y=0 facing +Z.
 * rig.parts: body, torso, head, armL, armR, legL, legR, gunMount, gun
 */
export function buildHeroModel(id, { menu = false } = {}) {
  const m = palette(id)
  const rig = id === 'ember' ? buildEmber(m) : buildWarden(m)
  const root = new THREE.Group()
  root.name = `hero-${id}`
  root.add(rig.body)
  rig.root = root
  rig.mats = m
  if (menu) rig.menuPose(); else rig.meleePose()
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false
    }
  })
  return rig
}

/** Ground ring + soft glow used to mark the live enemy hero. */
export function buildEnemyMarker(color) {
  const g = new THREE.Group()
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 36), mat)
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.035
  g.add(ring)
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.88, 0.93, 36), mat.clone())
  ring2.material.opacity = 0.35
  ring2.rotation.x = -Math.PI / 2
  ring2.position.y = 0.03
  g.add(ring2)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
  glow.scale.set(3.2, 3.2, 1)
  glow.position.y = 0.08
  glow.material.rotation = 0
  // keep glow flat-ish on floor: rotate sprite plane isn't possible; use plane instead
  g.remove(glow)
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
  plane.rotation.x = -Math.PI / 2
  plane.position.y = 0.025
  g.add(plane)
  g.userData.rings = [ring, ring2]
  return g
}

/* ------------------------------------------------------------------ */
/*  FIRST-PERSON VIEWMODELS                                            */
/* ------------------------------------------------------------------ */

export function buildViewModel(id) {
  const m = palette(id)
  const root = new THREE.Group()
  root.name = `view-${id}`
  const gun = id === 'ember' ? buildEmberRifle(m) : buildWardenCannon(m)
  root.add(gun)

  // Hands / forearms made of simple armour blocks so the gun does not float.
  const sleeveMat = m.dark
  const plateMat = m.white
  if (id === 'ember') {
    const right = new THREE.Group()
    right.add(P(rbox(0.16, 0.17, 0.52, 0.06, plateMat), 0.02, -0.19, -0.36, 0.28, -0.08, 0))
    right.add(P(rbox(0.17, 0.075, 0.18, 0.035, m.mid), 0.02, -0.125, -0.47, 0.28, -0.08, 0))
    right.add(P(box(0.03, 0.055, 0.26, m.glow), 0.12, -0.16, -0.35, 0.28))
    right.add(P(rbox(0.13, 0.16, 0.2, 0.05, sleeveMat), -0.01, -0.12, -0.14, 0.2))
    root.add(right)
    const left = new THREE.Group()
    left.add(P(rbox(0.17, 0.17, 0.58, 0.06, plateMat), -0.12, -0.24, 0.02, 0.2, -0.55, 0.25))
    left.add(P(rbox(0.14, 0.13, 0.22, 0.045, sleeveMat), -0.27, -0.24, 0.35, 0.2, -0.55, 0.25))
    left.add(P(box(0.03, 0.05, 0.24, m.glow), -0.2, -0.185, 0.02, 0.2, -0.55, 0.25))
    root.add(left)
  } else {
    const right = new THREE.Group()
    right.add(P(rbox(0.25, 0.25, 0.6, 0.08, m.mid), 0.08, -0.27, -0.45, 0.28, -0.06, 0))
    right.add(P(rbox(0.28, 0.14, 0.3, 0.06, m.white), 0.08, -0.185, -0.42, 0.28, -0.06, 0))
    right.add(P(box(0.05, 0.09, 0.3, m.glow), 0.24, -0.22, -0.42, 0.28))
    right.add(P(rbox(0.2, 0.19, 0.2, 0.06, m.dark), 0.02, -0.21, -0.13, 0.2))
    root.add(right)
    const left = new THREE.Group()
    left.add(P(rbox(0.25, 0.25, 0.64, 0.08, m.mid), -0.23, -0.33, 0.12, 0.22, -0.5, 0.25))
    left.add(P(rbox(0.26, 0.14, 0.28, 0.06, m.white), -0.22, -0.245, 0.14, 0.22, -0.5, 0.25))
    left.add(P(cyl(0.075, 0.075, 0.07, m.dark, 18), -0.42, -0.32, 0.26, 0.22, -0.5, Math.PI / 2 + 0.25))
    left.add(P(cyl(0.052, 0.052, 0.085, m.glow, 18), -0.435, -0.32, 0.27, 0.22, -0.5, Math.PI / 2 + 0.25))
    root.add(left)
  }

  const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: id === 'ember' ? 0xffb060 : 0x6fefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false })
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: id === 'ember' ? 0xffc070 : 0x70f1ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }))
  flash.scale.setScalar(id === 'ember' ? 0.5 : 0.85)
  flash.position.copy(gun.userData.muzzle)
  root.add(flash)
  root.userData = { gun, flash, id }
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false
      o.castShadow = false
      o.receiveShadow = false
      o.renderOrder = 10
    }
  })
  flash.renderOrder = 12
  return root
}

/** Pose that lives inside the camera. Gun builder points +Z, camera looks -Z. */
export function placeViewModel(view, id) {
  if (id === 'ember') {
    view.position.set(0.29, -0.265, -0.58)
    view.rotation.set(0.03, Math.PI - 0.075, -0.045)
    view.scale.setScalar(1.0)
  } else {
    view.position.set(0.37, -0.31, -0.56)
    view.rotation.set(0.03, Math.PI - 0.06, -0.035)
    view.scale.setScalar(0.98)
  }
  view.userData.basePos = view.position.clone()
  view.userData.baseRot = view.rotation.clone()
}

export { P, rbox, box, cyl, sph, tor, palette }
