/* ==========================================================================
   RIVALS ARENA — main game integration
   ========================================================================== */
import '@fontsource/teko/500.css'
import '@fontsource/teko/600.css'
import '@fontsource/teko/700.css'
import '@fontsource/rajdhani/500.css'
import '@fontsource/rajdhani/600.css'
import '@fontsource/rajdhani/700.css'
import './style.css'

import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

import { HEROES, otherHero } from './heroes.js'
import {
  ARENA, buildMenuScene, buildGameScene,
  rayWorldDistance, rayHitHero, resolveMovement, pointHitsWorld,
} from './world.js'
import { buildHeroModel, buildViewModel, placeViewModel, buildEnemyMarker } from './models.js'
import { FX } from './fx.js'
import { GameAudio } from './audio.js'
import { glowTexture } from './textures.js'

/* --------------------------------------------------------------------------
   Helpers & constants
   -------------------------------------------------------------------------- */
const $ = (id) => document.getElementById(id)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, t) => a + (b - a) * t
const rand = (a, b) => a + Math.random() * (b - a)
const pick = (arr) => arr[(Math.random() * arr.length) | 0]

const ROUND_TIME = 60
const WIN_SCORE = 3
const ROUND_FREEZE = 1.9
const ROUND_END_DELAY = 2.7
const PACK_RESPAWN = 12
const PACK_HEAL = 110
const GRAV = 26
const SENS = 0.00225
const TOUCH_SENS = 0.0044
const BULLET_TRACER = 0.026

const ui = {
  landing: $('landing'), hud: $('hud'), touch: $('touch-ui'),
  loading: $('loading'), result: $('result'), pause: $('pause-menu'),
  help: $('help-modal'), banner: $('banner'),
  bannerKicker: $('banner-kicker'), bannerTitle: $('banner-title'), bannerSub: $('banner-sub'),
  toast: $('status-toast'), killFeed: $('kill-feed'),
  crosshair: $('crosshair'), hitmarker: document.querySelector('#crosshair .hitmarker'),
  reticleNote: $('reticle-note'),
  enemyPlate: $('enemy-plate'), epName: $('enemy-plate-name'), epHp: $('enemy-plate-hp'),
  epShield: $('enemy-plate-shield'), epFill: $('enemy-plate-fill'), epUlt: $('enemy-plate-ult'),
  timer: $('timer'), roundLabel: $('round-label'),
  playerPips: $('player-pips'), enemyPips: $('enemy-pips'),
  hpNum: $('hp-num'), hpMax: $('hp-max'), hpFill: $('hp-fill'), hpBar: document.querySelector('.hp-bar'),
  shieldFill: $('shield-fill'), shieldStatus: $('shield-status'), hpPct: $('hp-pct'),
  ultWrap: $('ult-wrap'), ultArc: $('ult-arc'), ultPct: $('ult-pct'), ultName: $('ult-name'), ultHint: $('ult-hint'),
  abShift: $('ab-shift'), abShiftIco: $('ab-shift-ico'), abShiftCd: $('ab-shift-cd'), abShiftName: $('ab-shift-name'),
  abE: $('ab-e'), abEIco: $('ab-e-ico'), abECd: $('ab-e-cd'), abEName: $('ab-e-name'),
  abQ: $('ab-q'), abQCd: $('ab-q-cd'), abQName: $('ab-q-name'),
  weaponName: $('weapon-name'), weaponType: $('weapon-type'),
  ammo: $('ammo'), ammoMax: $('ammo-max'), ammoFill: $('ammo-fill'), ammoWrap: document.querySelector('.ammo'),
  badges: [$('hud-player-badge'), $('hud-enemy-badge')],
  hudNames: [$('hud-player-name'), $('hud-enemy-name')],
  playerHeroName: $('player-hero-name'), portraitIco: $('portrait-ico'),
  dmgVig: $('dmg-vignette'), healVig: $('heal-vignette'), ultVig: $('ult-vignette'),
  mYour: $('m-your'), mRival: $('m-rival'),
  cards: [...document.querySelectorAll('.hero-card')],
  soundBtns: [$('sound-btn'), $('hud-sound-btn')],
  tUlt: $('t-ult'), tShift: $('t-shift'), tShiftIco: $('t-shift-ico'), tE: $('t-e'), tEIco: $('t-e-ico'),
  tJump: $('t-jump'), tReload: $('t-reload'), tFire: $('t-fire'),
  joystick: $('joystick'), joyKnob: $('joy-knob'), joyBase: document.querySelector('.joy-base'),
  keys: {
    shift: document.querySelector('#ab-shift .ab-key'), e: document.querySelector('#ab-e .ab-key'), q: document.querySelector('#ab-q .ab-key'),
  },
  resultTitle: $('result-title'), resultKicker: $('result-kicker'), resultSub: $('result-sub'),
  resultScoreP: $('result-score-p'), resultScoreE: $('result-score-e'), resultEnemyName: $('result-enemy-name'),
  statDmg: $('stat-dmg'), statAcc: $('stat-acc'), statElim: $('stat-elim'), statUlts: $('stat-ults'),
}

function setText(node, value) {
  if (!node) return
  const s = String(value)
  if (node.__txt !== s) { node.__txt = s; node.textContent = s }
}
function setHTML(node, value) {
  if (!node) return
  if (node.__html !== value) { node.__html = value; node.innerHTML = value }
}
function setUse(node, href) {
  if (!node) return
  node.setAttribute('href', href)
}

/* --------------------------------------------------------------------------
   Environment detection
   -------------------------------------------------------------------------- */
const coarse = window.matchMedia('(pointer: coarse)').matches
let isTouchDevice = coarse
let showTouch = coarse || window.innerWidth <= 900
let isLowPower = coarse || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4 && window.innerWidth < 1100)
const quality = isLowPower ? 0.5 : 1

const audio = new GameAudio()
let muted = false
let audioUnlocked = false
function unlockAudio() {
  if (!audioUnlocked) {
    audio.init()
    audio.startMusic()
    audioUnlocked = true
  } else if (audio.ctx && audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {})
  }
}

/* --------------------------------------------------------------------------
   Renderer, composer, cameras
   -------------------------------------------------------------------------- */
const canvas = $('scene')
let renderer
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance', stencil: false })
} catch (err) {
  ui.loading.querySelector('.load-text').textContent = 'WEBGL UNAVAILABLE — TRY ANOTHER BROWSER'
  throw err
}
const dprCap = coarse ? 1.75 : 2
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap))
renderer.setSize(window.innerWidth, window.innerHeight, false)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.04
renderer.outputColorSpace = THREE.SRGBColorSpace

const menuCam = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 220)
menuCam.position.set(0, 2.05, 8.35)
menuCam.lookAt(0, 1.55, 0.15)

const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.045, 260)
camera.rotation.order = 'YXZ'

let composer = null
let renderPass = null
let bloomPass = null
const useBloom = !isLowPower && window.innerWidth >= 900

function setupComposer(firstScene, firstCam) {
  if (!useBloom) return
  try {
    composer = new EffectComposer(renderer)
    renderPass = new RenderPass(firstScene, firstCam)
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.52, 0.55, 0.82)
    composer.addPass(renderPass)
    composer.addPass(bloomPass)
    composer.addPass(new OutputPass())
  } catch (err) {
    console.warn('Bloom disabled:', err)
    composer = null
  }
}

/* --------------------------------------------------------------------------
   Global game state
   -------------------------------------------------------------------------- */
let menu = null
let menuScene = null
let menuTime = 0
let pointerNX = 0, pointerNY = 0, camNX = 0, camNY = 0

let game = null
let gameScene = null
let world = null
let fx = null
let colliders = null
let view = null
let viewGlowMats = []
let enemyRig = null
let enemyMarker = null
let shieldPlayer = null
let shieldEnemy = null
let aiWalkPhase = 0

let selectedHero = 'ember'
let state = 'menu' // menu | playing | paused | roundEnd | matchEnd
let pausedFrom = 'playing'
let player = null
let enemy = null

let round = 1
let scores = { player: 0, enemy: 0 }
let stats = { damage: 0, shots: 0, hits: 0, ults: 0 }
let timeLeft = ROUND_TIME
let roundFreeze = 0
let fightShown = false
let roundEndTimer = 0
let lastRoundWinner = null
let pendingMatch = false
let matchModalTimer = -1
let simTime = 0
let hudAcc = 0
let bannerTimer = 0
let toastTimer = 0

let projectiles = []
let strikes = []
let dmgFlash = 0
let healFlash = 0
let pending = { jump: false, reload: false }
let keys = new Set()

const mouse = { firing: false, locked: false }
const touch = { moveX: 0, moveY: 0, fire: false, joyId: null, lookId: null, lastX: 0, lastY: 0 }

// camera / viewmodel feel
let bobPhase = 0, moveAmt = 0, landKick = 0, recoil = 0, recoilYaw = 0
let fovKick = 0, camFov = 78, baseFov = 78, shake = 0, viewKick = 0, bodyRoll = 0, viewFlash = 0
let hadLock = false

/* --------------------------------------------------------------------------
   Shared geometry
   -------------------------------------------------------------------------- */
const ROCKET_GEO = new THREE.SphereGeometry(0.11, 10, 8)
const GRENADE_GEO = new THREE.SphereGeometry(0.15, 12, 9)
const TELE_RING_GEO = new THREE.RingGeometry(0.93, 1.0, 64)
const TELE_DISC_GEO = new THREE.CircleGeometry(0.95, 56)

function shakeAdd(amount) { shake = Math.min(1.2, shake + amount) }

/* --------------------------------------------------------------------------
   Menu / UI helpers
   -------------------------------------------------------------------------- */
function selectHero(id) {
  if (!HEROES[id]) return
  selectedHero = id
  const rival = otherHero(id)
  for (const card of ui.cards) {
    const active = card.dataset.hero === id
    card.classList.toggle('selected', active)
    card.setAttribute('aria-checked', active ? 'true' : 'false')
    const ind = card.querySelector('.select-indicator')
    if (ind) setHTML(ind, `<i></i> ${active ? 'SELECTED' : 'SELECT'}`)
  }
  setText(ui.mYour, HEROES[id].name)
  setText(ui.mRival, HEROES[rival].name)
}

function setMuted(m) {
  muted = m
  audio.setMuted(m)
  for (const btn of ui.soundBtns) {
    if (!btn) continue
    setUse(btn.querySelector('use'), m ? '#i-mute' : '#i-sound')
    btn.setAttribute('aria-label', m ? 'Unmute sound' : 'Mute sound')
    btn.classList.toggle('muted', m)
  }
}

function openHelp() {
  ui.help.classList.remove('hidden')
  audio.click()
}
function closeHelp() {
  ui.help.classList.add('hidden')
  audio.click()
}

function showBanner(kicker, title, sub, cls = '', dur = 1.8) {
  setText(ui.bannerKicker, kicker)
  setText(ui.bannerTitle, title)
  setText(ui.bannerSub, sub)
  ui.banner.className = `banner show${cls ? ' ' + cls : ''}`
  bannerTimer = dur
}
function showToast(text, cls = '', dur = 1.6) {
  setText(ui.toast, text)
  ui.toast.className = `status-toast show${cls ? ' ' + cls : ''}`
  toastTimer = dur
}
function addFeed(html, isEnemy = false) {
  const item = document.createElement('div')
  item.className = `feed-item${isEnemy ? ' enemy' : ''}`
  item.innerHTML = html
  ui.killFeed.appendChild(item)
  while (ui.killFeed.children.length > 4) ui.killFeed.firstChild.remove()
  setTimeout(() => { item.style.transition = 'opacity .35s'; item.style.opacity = '0'; setTimeout(() => item.remove(), 380) }, 4200)
}
function hitmarker(head = false, kill = false) {
  const hm = ui.hitmarker
  if (!hm) return
  hm.classList.remove('show', 'head', 'kill')
  void hm.offsetWidth
  hm.classList.add('show')
  hm.classList.toggle('head', head)
  hm.classList.toggle('kill', kill)
}
function floatDamage(worldPos, text, cls = '') {
  const v = new THREE.Vector3(worldPos.x, worldPos.y, worldPos.z).project(camera)
  if (v.z > 1 || v.z < -1) return
  const node = document.createElement('div')
  node.className = `dmg-num ${cls}`
  node.textContent = text
  node.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth + rand(-14, 14)}px`
  node.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight + rand(-8, 8)}px`
  ui.hud.appendChild(node)
  setTimeout(() => node.remove(), 780)
}

function configureHud(playerId, enemyId) {
  const ph = HEROES[playerId]
  const eh = HEROES[enemyId]
  ui.hud.style.setProperty('--hero-color', ph.colorCss)
  ui.hud.style.setProperty('--hero2', ph.color2)
  ui.touch.style.setProperty('--hero-color', ph.colorCss)
  ui.touch.style.setProperty('--hero2', ph.color2)

  setText(ui.hudNames[0], ph.name)
  setText(ui.hudNames[1], eh.name)
  ui.badges.forEach((badge, i) => {
    const id = i === 0 ? playerId : enemyId
    badge.className = `hud-hero-badge ${id}`
    const use = badge.querySelector('use')
    if (use) setUse(use, `#${HEROES[id].helmetIcon}`)
  })
  setText(ui.playerHeroName, ph.name)
  const pIcoUse = ui.portraitIco.querySelector('use')
  if (pIcoUse) setUse(pIcoUse, `#${ph.helmetIcon}`)
  setText(ui.hpMax, ph.hp)
  setText(ui.weaponName, ph.weapon.name)
  setText(ui.weaponType, ph.weapon.tag)
  setText(ui.ammoMax, ph.weapon.mag)
  setText(ui.ultName, ph.ult.name)

  setUse(ui.abShiftIco.querySelector('use'), `#${ph.abilities.shift.icon}`)
  setText(ui.abShiftName, ph.abilities.shift.short)
  setText(ui.keys.shift, ph.abilities.shift.key)
  setUse(ui.abEIco.querySelector('use'), `#${ph.abilities.e.icon}`)
  setText(ui.abEName, ph.abilities.e.short)
  setText(ui.keys.e, ph.abilities.e.key)
  setUse(ui.abQ.querySelector('.ab-icon use'), `#${ph.ult.icon}`)
  setText(ui.abQName, ph.ult.short)
  setText(ui.keys.q, 'Q')

  setUse(ui.tShiftIco.querySelector('use'), `#${ph.abilities.shift.icon}`)
  setText(ui.tShift.querySelector('span'), ph.abilities.shift.short)
  setUse(ui.tEIco.querySelector('use'), `#${ph.abilities.e.icon}`)
  setText(ui.tE.querySelector('span'), ph.abilities.e.short)

  ui.crosshair.classList.toggle('warden', playerId === 'warden')
  ui.enemyPlate.classList.remove('hidden', 'has-shield', 'ult-ready')
  setText(ui.epName, eh.name)
  ui.killFeed.innerHTML = ''
  audio.click()
}


/* --------------------------------------------------------------------------
   Menu / match lifecycle
   -------------------------------------------------------------------------- */
function hideOverlays() {
  ui.result.classList.add('hidden')
  ui.pause.classList.add('hidden')
  ui.help.classList.add('hidden')
}

function updateTouchVisibility() {
  showTouch = isTouchDevice || window.innerWidth <= 900
  const show = showTouch && (state === 'playing' || state === 'roundEnd')
  ui.touch.classList.toggle('hidden', !show)
  if (!show) {
    touch.fire = false
    touch.moveX = 0
    touch.moveY = 0
    if (touch.joyId !== null) {
      touch.joyId = null
      ui.joyKnob.style.transform = ''
      ui.joystick.classList.remove('active')
    }
    ui.tFire.classList.remove('pressed')
  }
  document.body.classList.toggle('touch-device', showTouch)
}

function toMenu() {
  state = 'menu'
  mouse.firing = false
  touch.fire = false
  keys.clear()
  if (document.pointerLockElement === canvas) document.exitPointerLock?.()
  hideOverlays()
  ui.landing.classList.remove('hidden')
  ui.hud.classList.add('hidden')
  ui.enemyPlate.classList.add('hidden')
  ui.ultVig.classList.remove('on')
  document.body.classList.remove('overdrive-on', 'in-game')
  document.body.classList.add('is-menu')
  if (player) player.alive = false
  if (enemy) enemy.alive = false
  if (enemyRig) enemyRig.root.visible = false
  if (shieldPlayer) shieldPlayer.visible = false
  if (shieldEnemy) shieldEnemy.visible = false
  if (view) view.visible = false
  clearCombatObjects()
  updateTouchVisibility()
}

function ensureGame() {
  if (game) return
  world = buildGameScene(quality)
  gameScene = world.scene
  colliders = world.colliders
  gameScene.add(camera)
  fx = new FX(gameScene)
  shieldPlayer = buildShieldMesh(0x2edcff)
  shieldEnemy = buildShieldMesh(0x2edcff)
  gameScene.add(shieldPlayer, shieldEnemy)
  game = { scene: gameScene, world }
}

function buildShieldMesh(color) {
  const g = new THREE.Group()
  const geo = new THREE.CylinderGeometry(1.42, 1.42, 2.4, 30, 1, true, Math.PI - 0.8, 1.6)
  const solidMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  const wireMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true, toneMapped: false })
  const solid = new THREE.Mesh(geo, solidMat)
  const wire = new THREE.Mesh(geo, wireMat)
  solid.position.y = 1.32
  wire.position.y = 1.32
  wire.scale.setScalar(1.006)
  g.add(solid, wire)
  g.visible = false
  g.userData = { solid: solidMat, wire: wireMat }
  return g
}

function makeHero(id, isPlayer) {
  const hero = HEROES[id]
  return {
    id, hero, isPlayer,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0,
    hp: hero.hp, maxHp: hero.hp, alive: true, grounded: true,
    ammo: hero.weapon.mag, reloading: false, reloadTimer: 0, fireCd: 0,
    cd: { shift: 0, e: 0 }, ult: 0, ultReadyNotified: false,
    shieldActive: false, shieldHp: 0, shieldTimer: 0, shieldFlash: 0,
    overdrive: 0, barrageTimer: 0, invuln: 0, slam: null,
    lastHurt: -99, moveSpeed: 0,
    ai: isPlayer ? null : {
      strafeDir: Math.random() < 0.5 ? 1 : -1, strafeTimer: 1.2,
      fireCd: 0.6, burstLeft: 0, pauseTimer: 1.0,
      los: false, losTimer: 0, hadLos: false, reaction: 0,
      abilityTimer: 1.8, ultDelayTimer: 0.9, jumpTimer: 2.2,
      aimError: id === 'ember' ? 0.055 : 0.042,
    },
  }
}

function setupCombatants() {
  if (enemyRig) gameScene.remove(enemyRig.root)
  enemyRig = buildHeroModel(enemy.id)
  enemyRig.meleePose()
  enemyRig.root.position.copy(enemy.pos)
  gameScene.add(enemyRig.root)
  enemyMarker = buildEnemyMarker(enemy.hero.color)
  enemyRig.root.add(enemyMarker)
  aiWalkPhase = 0

  if (view) camera.remove(view)
  view = buildViewModel(player.id)
  placeViewModel(view, player.id)
  camera.add(view)
  viewGlowMats = []
  view.traverse((o) => {
    if (o.isMesh && o.material && o.material.emissive && o.material.emissiveIntensity > 0.4) {
      viewGlowMats.push({ mat: o.material, base: o.material.emissiveIntensity })
    }
  })
  for (const [mesh, h] of [[shieldPlayer, player], [shieldEnemy, enemy]]) {
    if (!mesh || !h) continue
    mesh.userData.solid.color.set(h.hero.color)
    mesh.userData.wire.color.set(h.hero.color)
    mesh.visible = false
  }
}

function setHeroFacing(h, tx, tz) {
  h.yaw = Math.atan2(-(tx - h.pos.x), -(tz - h.pos.z))
  h.pitch = 0
}

function startMatch(heroId = selectedHero) {
  unlockAudio()
  ensureGame()
  const pid = HEROES[heroId] ? heroId : selectedHero
  const eid = otherHero(pid)
  selectedHero = pid
  hideOverlays()
  clearCombatObjects()
  player = makeHero(pid, true)
  enemy = makeHero(eid, false)
  setupCombatants()
  configureHud(pid, eid)
  round = 1
  scores = { player: 0, enemy: 0 }
  stats = { damage: 0, shots: 0, hits: 0, ults: 0 }
  pendingMatch = false
  lastRoundWinner = null
  simTime = 0
  ui.landing.classList.add('hidden')
  ui.hud.classList.remove('hidden')
  ui.result.classList.add('hidden')
  ui.pause.classList.add('hidden')
  document.body.classList.remove('is-menu')
  document.body.classList.add('in-game')
  resetRound()
  updateTouchVisibility()
  if (!isTouchDevice) requestLock()
  updateHUD(0, true)
}

function resetHeroForRound(h, x, z, tx, tz) {
  h.pos.set(x, 0, z)
  h.vel.set(0, 0, 0)
  setHeroFacing(h, tx, tz)
  h.hp = h.maxHp
  h.alive = true
  h.grounded = true
  h.moveSpeed = 0
  h.ammo = h.hero.weapon.mag
  h.reloading = false
  h.reloadTimer = 0
  h.fireCd = 0
  h.cd.shift = 0
  h.cd.e = 0
  h.shieldActive = false
  h.shieldHp = 0
  h.shieldTimer = 0
  h.shieldFlash = 0
  h.overdrive = 0
  h.barrageTimer = 0
  h.invuln = 0
  h.slam = null
  h.lastHurt = -99
  h.ultReadyNotified = h.ult >= 1
  if (h.ai) {
    const ai = h.ai
    ai.hadLos = false
    ai.los = false
    ai.losTimer = 0
    ai.reaction = 0
    ai.burstLeft = 0
    ai.fireCd = 0.5
    ai.pauseTimer = 0.9
    ai.strafeDir = Math.random() < 0.5 ? 1 : -1
    ai.strafeTimer = 1.2
    ai.abilityTimer = 1.8
    ai.ultDelayTimer = 0.9
    ai.jumpTimer = 2.2
  }
}

function baseFovForAspect(aspect) {
  return aspect < 0.75 ? 90 : aspect < 1.1 ? 84 : aspect < 1.45 ? 80 : 78
}

function resetRound() {
  clearCombatObjects()
  roundFreeze = ROUND_FREEZE
  fightShown = false
  timeLeft = ROUND_TIME
  roundEndTimer = 0
  resetHeroForRound(player, ARENA.spawn.x, ARENA.spawn.z, ARENA.enemySpawn.x, ARENA.enemySpawn.z)
  resetHeroForRound(enemy, ARENA.enemySpawn.x, ARENA.enemySpawn.z, ARENA.spawn.x, ARENA.spawn.z)
  if (world && world.healthPacks) {
    for (const pack of world.healthPacks) {
      pack.available = true
      pack.timer = 0
      pack.item.visible = true
      pack.halo.visible = true
      pack.beam.visible = true
    }
  }
  bobPhase = 0; moveAmt = 0; landKick = 0; recoil = 0; recoilYaw = 0; fovKick = 0; shake = 0; viewKick = 0; bodyRoll = 0; viewFlash = 0
  baseFov = baseFovForAspect(camera.aspect)
  camFov = baseFov
  camera.fov = camFov
  camera.updateProjectionMatrix()
  if (view) { view.visible = true; if (view.userData.flash) view.userData.flash.material.opacity = 0 }
  if (enemyRig) enemyRig.root.visible = true
  if (shieldPlayer) shieldPlayer.visible = false
  if (shieldEnemy) shieldEnemy.visible = false
  ui.enemyPlate.classList.add('hidden')
  ui.ultVig.classList.remove('on')
  document.body.classList.remove('overdrive-on')
  setText(ui.reticleNote, '')
  ui.crosshair.classList.remove('on-target', 'reloading')
  pending.jump = false
  state = 'playing'
  updatePips()
  showBanner(`ROUND ${round}`, 'GET READY', `FIRST TO ${WIN_SCORE} ELIMINATIONS`, '', 0.95)
  audio.roundStart()
  updateHUD(0, true)
}

function updatePips() {
  for (let i = 0; i < 3; i++) {
    if (ui.playerPips.children[i]) ui.playerPips.children[i].classList.toggle('on', i < scores.player)
    if (ui.enemyPips.children[i]) ui.enemyPips.children[i].classList.toggle('on', i < scores.enemy)
  }
}

function endRound(winner, reason, weaponName = '') {
  if (state !== 'playing') return
  state = 'roundEnd'
  roundEndTimer = ROUND_END_DELAY
  lastRoundWinner = winner
  mouse.firing = false
  touch.fire = false
  ui.tFire.classList.remove('pressed')
  pending.jump = false
  if (winner) {
    scores[winner]++
    updatePips()
    pendingMatch = scores[winner] >= WIN_SCORE
  } else {
    pendingMatch = false
  }
  const timeUp = reason === 'time'
  if (winner === 'player') {
    if (!timeUp) {
      addFeed(`<b class="f-you">YOU</b> <span class="f-x">[${weaponName || 'ELIMINATION'}]</span> <b class="f-them">${enemy.hero.name}</b>`, false)
      showBanner('ELIMINATION', 'RIVAL DOWN', `${enemy.hero.name} ELIMINATED // ${weaponName}`, 'gold', ROUND_END_DELAY)
    } else {
      showBanner('TIME UP', 'ROUND WON', 'HIGHER HEALTH PERCENTAGE', 'gold', ROUND_END_DELAY)
    }
    audio.elimination()
  } else if (winner === 'enemy') {
    if (!timeUp) {
      addFeed(`<b class="f-them">${enemy.hero.name}</b> <span class="f-x">[${weaponName || 'ELIMINATION'}]</span> <b class="f-you">YOU</b>`, true)
      showBanner('ELIMINATION', 'YOU WERE ELIMINATED', `${enemy.hero.name} SCORES // ${weaponName}`, 'danger', ROUND_END_DELAY)
    } else {
      showBanner('TIME UP', 'ROUND LOST', 'RIVAL HELD THE HEALTH EDGE', 'danger', ROUND_END_DELAY)
    }
    audio.elimination()
  } else {
    showBanner('TIME UP', 'DRAW', 'NO POINT AWARDED', '', ROUND_END_DELAY)
  }
  updateHUD(0, true)
}

function finishByTime() {
  if (state !== 'playing') return
  const pr = player.hp / player.maxHp
  const er = enemy.hp / enemy.maxHp
  let winner = null
  if (Math.abs(pr - er) > 0.002) winner = pr > er ? 'player' : 'enemy'
  else if (player.hp !== enemy.hp) winner = player.hp > enemy.hp ? 'player' : 'enemy'
  endRound(winner, 'time')
}

function advanceRound() {
  if (pendingMatch) {
    pendingMatch = false
    finishMatch()
    return
  }
  if (lastRoundWinner) round++
  resetRound()
  updateTouchVisibility()
}

function finishMatch() {
  state = 'matchEnd'
  mouse.firing = false
  touch.fire = false
  if (document.pointerLockElement === canvas) document.exitPointerLock?.()
  const won = scores.player > scores.enemy
  ui.result.classList.remove('hidden')
  ui.result.classList.toggle('victory', won)
  ui.result.classList.toggle('defeat', !won)
  setText(ui.resultKicker, 'MATCH COMPLETE')
  setText(ui.resultTitle, won ? 'VICTORY' : 'DEFEAT')
  const sub = won
    ? (scores.enemy === 0 ? 'FLAWLESS SWEEP IN THE OMEGA DECK' : scores.enemy === 1 ? 'DOMINANT PERFORMANCE IN THE OMEGA DECK' : 'CLUTCH VICTORY IN THE OMEGA DECK')
    : (scores.player === 0 ? 'A ROUGH NIGHT IN THE OMEGA DECK' : 'THE RIVAL HELD THE LINE THIS TIME')
  setText(ui.resultSub, sub)
  setText(ui.resultScoreP, String(scores.player))
  setText(ui.resultScoreE, String(scores.enemy))
  setText(ui.resultEnemyName, enemy.hero.name)
  setText(ui.statDmg, Math.round(stats.damage).toLocaleString())
  const acc = stats.shots > 0 ? Math.round(clamp(stats.hits / stats.shots, 0, 1) * 100) : 0
  setText(ui.statAcc, `${acc}%`)
  setText(ui.statElim, String(scores.player))
  setText(ui.statUlts, String(stats.ults))
  if (won) audio.victory(); else audio.defeat()
  updateTouchVisibility()
}

function pauseGame() {
  if (state !== 'playing' && state !== 'roundEnd') return
  pausedFrom = state
  state = 'paused'
  mouse.firing = false
  touch.fire = false
  keys.clear()
  touch.moveX = 0
  touch.moveY = 0
  if (touch.joyId !== null) {
    touch.joyId = null
    ui.joyKnob.style.transform = ''
    ui.joystick.classList.remove('active')
  }
  ui.tFire.classList.remove('pressed')
  ui.pause.classList.remove('hidden')
  if (document.pointerLockElement === canvas) document.exitPointerLock?.()
  updateTouchVisibility()
}

function resumeGame() {
  if (state !== 'paused') return
  state = pausedFrom
  hideOverlays()
  resetFrameClock()
  updateTouchVisibility()
  if (!isTouchDevice) requestLock()
}

/* --------------------------------------------------------------------------
   HUD updates
   -------------------------------------------------------------------------- */
function updateAbilitySlot(slotEl, cdEl, cd, max, active = false, extra = '') {
  const pct = max > 0 ? clamp(cd / max, 0, 1) : 0
  slotEl.classList.toggle('on-cd', cd > 0.02)
  slotEl.classList.toggle('ready-pulse', cd <= 0.02 && !active)
  cdEl.style.height = `${(pct * 100).toFixed(1)}%`
  setText(cdEl, cd > 0.05 ? String(Math.ceil(cd)) : extra)
}

function updateHUD(dt, force = false) {
  hudAcc += dt
  if (!force && hudAcc < 0.05) return
  hudAcc = 0
  if (!player || !enemy) return
  const ph = player.hero

  // vitals
  const hp = Math.max(0, Math.ceil(player.hp))
  setText(ui.hpNum, hp)
  const hpFrac = clamp(player.hp / player.maxHp, 0, 1)
  ui.hpFill.style.width = `${(hpFrac * 100).toFixed(1)}%`
  ui.hpBar.classList.toggle('low', hpFrac < 0.3)
  const maxShield = ph.abilities.e.shield || 140
  const shieldFrac = player.shieldActive ? clamp(player.shieldHp / maxShield, 0, 1) : 0
  ui.shieldFill.style.width = `${(shieldFrac * 100).toFixed(1)}%`
  ui.shieldStatus.classList.toggle('shield-on', player.shieldActive)
  setText(ui.shieldStatus, player.shieldActive ? `AEGIS BARRIER ${Math.ceil(player.shieldHp)}` : player.reloading ? 'RELOADING' : 'ARMOR INTEGRITY')
  setText(ui.hpPct, `${Math.ceil(hpFrac * 100)}%`)

  // ultimate
  const odActive = player.overdrive > 0
  const barrageActive = player.barrageTimer > 0
  const ultActive = odActive || barrageActive
  const remaining = Math.max(player.overdrive, player.barrageTimer)
  const pct = Math.round(player.ult * 100)
  ui.ultArc.style.strokeDashoffset = (263.89 * (1 - clamp(player.ult, 0, 1))).toFixed(1)
  setText(ui.ultPct, ultActive ? Math.max(1, Math.ceil(remaining)) : pct)
  ui.ultWrap.classList.toggle('ready', player.ult >= 1 && !ultActive)
  ui.ultWrap.classList.toggle('active', ultActive)
  setHTML(ui.ultHint, ultActive ? `${ph.ult.short} ACTIVE` : player.ult >= 1 ? '<kbd>Q</kbd> READY — UNLEASH' : '<kbd>Q</kbd> ULTIMATE')

  // abilities
  const aShift = ph.abilities.shift
  const aE = ph.abilities.e
  updateAbilitySlot(ui.abShift, ui.abShiftCd, player.cd.shift, aShift.cd, false)
  const eActive = player.shieldActive
  updateAbilitySlot(ui.abE, ui.abECd, player.cd.e, aE.cd, eActive, eActive ? 'ON' : '')
  const qCd = ultActive ? 0 : 1 - clamp(player.ult, 0, 1)
  ui.abQ.classList.toggle('ready-pulse', player.ult >= 1 && !ultActive)
  ui.abQ.classList.toggle('on-cd', ultActive || player.ult < 1)
  ui.abQCd.style.height = `${(qCd * 100).toFixed(1)}%`
  setText(ui.abQCd, ultActive ? String(Math.max(1, Math.ceil(remaining))) : '')

  // weapon
  const w = ph.weapon
  setText(ui.ammo, player.reloading ? '—' : String(player.ammo))
  ui.ammoWrap.classList.toggle('low', player.ammo <= Math.max(1, Math.ceil(w.mag * 0.2)))
  ui.ammoFill.style.width = `${clamp(player.ammo / w.mag, 0, 1) * 100}%`
  ui.crosshair.classList.toggle('reloading', player.reloading)

  // timer
  setText(ui.timer, String(Math.max(0, Math.ceil(timeLeft))))
  ui.timer.classList.toggle('low', timeLeft <= 10 && state !== 'menu')
  setText(ui.roundLabel, `ROUND ${round}`)

  // centered note
  let note = ''
  if (player.alive && state !== 'menu') {
    if (player.reloading) note = 'RELOADING…'
    else if (player.ammo <= 0) note = 'EMPTY — RELOAD'
    else if (player.ammo <= Math.max(1, Math.ceil(w.mag * 0.2))) note = showTouch ? 'LOW AMMO' : 'LOW AMMO — PRESS R'
    else if (odActive) note = 'SOLAR OVERDRIVE'
    else if (barrageActive) note = 'ORBITAL BARRAGE'
  }
  setText(ui.reticleNote, note)
  ui.reticleNote.classList.toggle('warn', note.startsWith('RELOAD') || note.startsWith('EMPTY') || note.startsWith('LOW'))

  // pips
  for (let i = 0; i < 3; i++) {
    if (ui.playerPips.children[i]) ui.playerPips.children[i].classList.toggle('on', i < scores.player)
    if (ui.enemyPips.children[i]) ui.enemyPips.children[i].classList.toggle('on', i < scores.enemy)
  }

  // touch
  const tUltB = ui.tUlt.querySelector('b')
  ui.tUlt.classList.toggle('ready', player.ult >= 1 && !ultActive)
  ui.tUlt.classList.toggle('on-cd', ultActive || player.ult < 1)
  setText(tUltB, ultActive ? String(Math.max(1, Math.ceil(remaining))) : player.ult >= 1 ? 'READY' : `${pct}%`)
  ui.tShift.classList.toggle('on-cd', player.cd.shift > 0.02)
  ui.tShift.classList.toggle('ready-pulse', player.cd.shift <= 0.02 && !player.slam)
  ui.tE.classList.toggle('on-cd', player.cd.e > 0.02 && !eActive)
  ui.tE.classList.toggle('ready-pulse', player.cd.e <= 0.02 && !eActive)

  updateEnemyPlateStats()
}

function updateEnemyPlateStats() {
  if (!enemy) return
  const eh = enemy.hero
  setText(ui.epHp, String(Math.max(0, Math.ceil(enemy.hp))))
  ui.epFill.style.width = `${clamp(enemy.hp / enemy.maxHp, 0, 1) * 100}%`
  const maxShield = eh.abilities.e.shield || 140
  const sf = enemy.shieldActive ? clamp(enemy.shieldHp / maxShield, 0, 1) : 0
  ui.epShield.style.width = `${sf * 100}%`
  ui.enemyPlate.classList.toggle('has-shield', enemy.shieldActive)
  const ready = enemy.ult >= 1
  ui.enemyPlate.classList.toggle('ult-ready', ready)
  setText(ui.epUlt, ready ? 'ULTIMATE READY' : `ULT ${Math.round(enemy.ult * 100)}%`)
}

function updateEnemyPlatePosition() {
  if (!enemy || !enemy.alive || state === 'menu' || !player) {
    ui.enemyPlate.classList.add('hidden')
    return
  }
  const v = new THREE.Vector3(enemy.pos.x, enemy.pos.y + 2.2, enemy.pos.z).project(camera)
  if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.12 || Math.abs(v.y) > 1.25) {
    ui.enemyPlate.classList.add('hidden')
    return
  }
  ui.enemyPlate.classList.remove('hidden')
  ui.enemyPlate.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`
  ui.enemyPlate.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`
}

function updateVignettes(dt) {
  dmgFlash = Math.max(0, dmgFlash - dt * 1.15)
  healFlash = Math.max(0, healFlash - dt * 1.0)
  const low = player && player.alive && state !== 'menu' && player.hp / player.maxHp < 0.3 ? 0.22 + Math.sin(simTime * 6.5) * 0.1 : 0
  ui.dmgVig.style.opacity = String(clamp(dmgFlash + low, 0, 1))
  ui.healVig.style.opacity = String(clamp(healFlash, 0, 1))
}


/* --------------------------------------------------------------------------
   Runtime helpers (continuing integration)
   -------------------------------------------------------------------------- */
let enemyKick = 0
let fallbackLook = false
let lastFrame = 0

function resetFrameClock() { lastFrame = 0 }

function requestLock() {
  if (isTouchDevice) return
  try {
    const p = canvas.requestPointerLock?.()
    if (p && typeof p.then === 'function') {
      p.catch(() => { fallbackLook = true })
    }
  } catch (err) {
    fallbackLook = true
  }
}

function onPointerLockChange() {
  const locked = document.pointerLockElement === canvas
  mouse.locked = locked
  if (locked) { hadLock = true; fallbackLook = false; return }
  mouse.firing = false
  if (state === 'playing' && hadLock && !isTouchDevice) {
    hadLock = false
    pauseGame()
  }
  if (state === 'menu') hadLock = false
}

function clearCombatObjects() {
  if (projectiles.length) {
    for (const p of projectiles) {
      if (p.mesh && p.mesh.parent) p.mesh.parent.remove(p.mesh)
      if (p.mesh?.material) p.mesh.material.dispose?.()
      if (p.glow?.material) p.glow.material.dispose?.()
    }
    projectiles.length = 0
  }
  if (strikes.length) {
    for (const s of strikes) {
      if (s.group && s.group.parent) s.group.parent.remove(s.group)
      s.ringMat?.dispose?.()
      s.discMat?.dispose?.()
    }
    strikes.length = 0
  }
  if (world && world.healthPacks) {
    for (const pack of world.healthPacks) {
      pack.available = true
      pack.timer = 0
      pack.item.visible = true
      pack.halo.visible = true
      pack.beam.visible = true
    }
  }
}

/* --------------------------------------------------------------------------
   Aim / movement helpers
   -------------------------------------------------------------------------- */
function aimDirFrom(yaw, pitch) {
  const cp = Math.cos(pitch)
  return new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp)
}

function heroForward(h) {
  return new THREE.Vector3(-Math.sin(h.yaw), 0, -Math.cos(h.yaw))
}

function heroRight(h) {
  return new THREE.Vector3(Math.cos(h.yaw), 0, -Math.sin(h.yaw))
}

function playerMuzzleWorld() {
  const dir = aimDirFrom(player.yaw, player.pitch)
  const right = heroRight(player)
  return camera.position.clone().addScaledVector(right, 0.18).addScaledVector(dir, 0.55).add(new THREE.Vector3(0, -0.14, 0))
}

function enemyMuzzleWorld(h) {
  const dir = aimDirFrom(h.yaw, h.pitch)
  const right = heroRight(h)
  return new THREE.Vector3(h.pos.x, h.pos.y + 1.38, h.pos.z).addScaledVector(dir, 0.55).addScaledVector(right, 0.28)
}

function getPlayerMoveDir() {
  if (!player) return { x: 0, z: 0, len: 0 }
  let fwd = 0, strafe = 0
  if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1
  if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1
  if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1
  if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1
  fwd += -touch.moveY
  strafe += touch.moveX
  const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw)
  let dx = -sy * fwd + cy * strafe
  let dz = -cy * fwd - sy * strafe
  let len = Math.hypot(dx, dz)
  if (len > 1) { dx /= len; dz /= len; len = 1 }
  return { x: dx, z: dz, len }
}

/* --------------------------------------------------------------------------
   Weapons & abilities
   -------------------------------------------------------------------------- */
function startReload(h) {
  if (!h || !h.alive || h.reloading) return
  const w = h.hero.weapon
  if (h.ammo >= w.mag) return
  h.reloading = true
  h.reloadTimer = w.reload
  if (h === player) audio.reload()
}

function spawnProjectile(h, muzzle, dir, kind) {
  const W = h.hero.weapon
  const mat = new THREE.MeshBasicMaterial({ color: h.hero.glowColor, toneMapped: false })
  const mesh = new THREE.Mesh(ROCKET_GEO, mat)
  mesh.position.copy(muzzle)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: h.hero.glowColor, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }))
  glow.scale.setScalar(0.65)
  mesh.add(glow)
  gameScene.add(mesh)
  const vel = dir.clone().multiplyScalar(W.projSpeed)
  projectiles.push({
    kind: 'rocket', mesh, glow, pos: muzzle.clone(), vel, owner: h,
    damage: W.damage, splash: W.splash, radius: W.splashR, gravity: W.projGravity,
    life: 4.5, weapon: W.name,
  })
}

function fireWeapon(h, aimDir) {
  if (!h.alive || h.reloading || h.fireCd > 0 || state !== 'playing' || roundFreeze > 0) return false
  const W = h.hero.weapon
  if (h.ammo <= 0) { startReload(h); return false }
  const overdrive = h.id === 'ember' && h.overdrive > 0
  const rateMult = overdrive ? h.hero.ult.fireMult : 1
  const dmgMult = overdrive ? h.hero.ult.damageMult : 1
  h.fireCd = 1 / (W.rate * rateMult)
  h.ammo--
  if (h === player) { stats.shots++; viewFlash = 1; shakeAdd(0.025) }
  const dir = aimDir.clone().normalize()
  const spread = W.spread * (overdrive ? 0.85 : 1)
  dir.x += rand(-spread, spread)
  dir.y += rand(-spread, spread)
  dir.z += rand(-spread, spread)
  dir.normalize()
  const muzzle = h === player ? playerMuzzleWorld() : enemyMuzzleWorld(h)
  if (h === player) {
    recoil = Math.min(recoil + (h.id === 'ember' ? 0.55 : 2.4), 3.2)
    recoilYaw = clamp(recoilYaw + rand(-0.55, 0.55), -1.4, 1.4)
  } else {
    enemyKick = 1
  }
  if (h.id === 'ember') audio.shootEmber(); else audio.shootWarden()
  if (W.type === 'hitscan') {
    const origin = h === player
      ? camera.position.clone()
      : new THREE.Vector3(h.pos.x, h.pos.y + 1.45, h.pos.z)
    const wallDist = rayWorldDistance(colliders, origin, dir, W.range)
    const other = h === player ? enemy : player
    let hit = null
    if (other.alive) hit = rayHitHero(origin, dir, Math.min(wallDist, W.range), other.pos, other.hero.bodyR)
    if (hit) {
      const point = origin.clone().addScaledVector(dir, hit.dist)
      const amount = W.damage * (hit.head ? W.headMult : 1) * dmgMult
      const dealt = applyDamage(other, amount, h, {
        head: hit.head, weapon: W.name, from: origin, point,
      })
      fx.tracer(muzzle, point, h.hero.glowColor, BULLET_TRACER)
      fx.spawnSparks(point, other.hero.glowColor, hit.head ? 10 : 6, 4.5, 0.35)
      if (h === player) {
        if (dealt > 0) stats.hits++
        hitmarker(hit.head, !other.alive)
        audio.hit(hit.head)
      }
    } else {
      const point = origin.clone().addScaledVector(dir, Math.min(wallDist, W.range))
      fx.tracer(muzzle, point, h.hero.glowColor, BULLET_TRACER)
      if (wallDist < W.range) fx.spawnSparks(point, 0xffd9a0, 5, 3, 0.3)
    }
  } else {
    spawnProjectile(h, muzzle, dir, 'rocket')
  }
  if (h !== player) fx.flash(muzzle, h.hero.glowColor, 0.55, 1.7, 0.1)
  else fx.flash(muzzle, h.hero.glowColor, 0.35, 0.9, 0.07)
  if (h.ammo <= 0) startReload(h)
  return true
}

function throwGrenade(h, target) {
  if (!h.alive || h.cd.e > 0 || state !== 'playing' || roundFreeze > 0) return false
  const A = h.hero.abilities.e
  h.cd.e = A.cd
  const start = h === player ? playerMuzzleWorld() : enemyMuzzleWorld(h)
  let point = null
  if (target && target.isVector3) point = target.clone()
  else {
    const dir = aimDirFrom(h.yaw, h.pitch)
    const wd = rayWorldDistance(colliders, start, dir, 22)
    point = start.clone().addScaledVector(dir, Math.min(wd, 16))
  }
  if (point.y < 0.25) point.y = 0.25
  const G = 20
  const dx = point.x - start.x, dy = point.y - start.y, dz = point.z - start.z
  const hd = Math.hypot(dx, dz)
  const T = clamp(hd / 15, 0.35, 1.35)
  const vel = new THREE.Vector3(dx / T, dy / T + 0.5 * G * T, dz / T)
  const mat = new THREE.MeshBasicMaterial({ color: h.hero.glowColor, toneMapped: false })
  const mesh = new THREE.Mesh(GRENADE_GEO, mat)
  mesh.position.copy(start)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: h.hero.glowColor, transparent: true, opacity: 0.8,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }))
  glow.scale.setScalar(0.85)
  mesh.add(glow)
  gameScene.add(mesh)
  projectiles.push({
    kind: 'grenade', mesh, glow, pos: start.clone(), vel, owner: h,
    radius: A.radius, damage: A.damage, gravity: G, fuse: 1.08, life: 1.5, weapon: A.name,
  })
  audio.grenadeThrow()
  if (h !== player) fx.flash(start, h.hero.glowColor, 0.4, 1.2, 0.12)
  return true
}

function removeProjectile(p) {
  if (p.mesh && p.mesh.parent) p.mesh.parent.remove(p.mesh)
  p.mesh?.material?.dispose?.()
  p.glow?.material?.dispose?.()
}

function explodeRocket(p, pos, directTarget) {
  const c = p.owner.hero.glowColor
  fx.explosion(pos, c, p.radius * 0.85, { sparks: 28, speed: 13, life: 0.55 })
  audio.explosion(false)
  if (state !== 'menu') shakeAdd(clamp(1 - pos.distanceTo(camera.position) / 26, 0, 1) * 0.28)
  let dealt = 0
  if (directTarget && directTarget.alive) {
    dealt += applyDamage(directTarget, p.damage, p.owner, { weapon: p.weapon, from: pos, point: pos })
  } else {
    const other = p.owner === player ? enemy : player
    if (other.alive) {
      const d = Math.hypot(other.pos.x - pos.x, other.pos.z - pos.z)
      if (d < p.radius && Math.abs((other.pos.y + 1.0) - pos.y) < 2.6) {
        const falloff = clamp(1 - (d / p.radius) * 0.72, 0.28, 1)
        dealt += applyDamage(other, p.splash * falloff, p.owner, {
          weapon: p.weapon, from: pos, point: pos, splash: true,
        })
      }
    }
  }
  if (p.owner === player && dealt > 0) stats.hits++
}

function explodeGrenade(p, pos) {
  const A = p.owner.hero.abilities.e
  const c = p.owner.hero.glowColor
  fx.explosion(pos, c, p.radius * 0.72, { sparks: 34, speed: 16, life: 0.65, beam: true, beamHeight: 5 })
  audio.explosion(true)
  if (state !== 'menu') shakeAdd(clamp(1 - pos.distanceTo(camera.position) / 28, 0, 1) * 0.5)
  const other = p.owner === player ? enemy : player
  if (other.alive) {
    const d = Math.hypot(other.pos.x - pos.x, other.pos.z - pos.z)
    if (d < p.radius) {
      const falloff = clamp(1 - (d / p.radius) * 0.7, 0.3, 1)
      applyDamage(other, p.damage * falloff, p.owner, {
        weapon: A.name, from: pos, point: pos, splash: true,
      })
    }
  }
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]
    p.life -= dt
    let remove = false
    if (p.kind === 'grenade') {
      p.fuse -= dt
      p.vel.y -= p.gravity * dt
      const step = p.pos.clone().addScaledVector(p.vel, dt)
      if (p.fuse <= 0 || pointHitsWorld(colliders, step, 0.18) || step.y < 0.15) {
        remove = true
        explodeGrenade(p, step.y < 0.15 ? new THREE.Vector3(step.x, 0.3, step.z) : step)
      } else {
        p.pos.copy(step)
        p.mesh.position.copy(step)
        p.mesh.rotation.x += dt * 8
        p.mesh.rotation.z += dt * 6
        if (Math.random() < dt * 42) fx.spawnSparks(p.pos, p.owner.hero.glowColor, 1, 0.6, 0.3, { grav: 2, drag: 2 })
      }
    } else {
      p.vel.y -= p.gravity * dt
      const step = p.pos.clone().addScaledVector(p.vel, dt)
      const other = p.owner === player ? enemy : player
      let hitHero = false
      if (other.alive) {
        const dx = step.x - other.pos.x, dz = step.z - other.pos.z
        const rr = other.hero.bodyR + 0.24
        if (dx * dx + dz * dz < rr * rr && step.y > other.pos.y + 0.05 && step.y < other.pos.y + 1.95) hitHero = true
      }
      if (hitHero) { remove = true; explodeRocket(p, step, other) }
      else if (pointHitsWorld(colliders, step, 0.12) || step.y < 0.08) { remove = true; explodeRocket(p, step, null) }
      else {
        p.pos.copy(step)
        p.mesh.position.copy(step)
        p.mesh.lookAt(step.clone().add(p.vel))
        if (Math.random() < dt * 70) fx.spawnSparks(p.pos, p.owner.hero.glowColor, 1, 0.8, 0.3, { grav: 0.5, drag: 3, upBias: 0 })
      }
    }
    if (!remove && p.life <= 0) {
      remove = true
      if (p.kind === 'rocket') explodeRocket(p, p.pos.clone(), null)
      else explodeGrenade(p, p.pos.clone())
    }
    if (remove) {
      removeProjectile(p)
      projectiles.splice(i, 1)
    }
  }
}

/* --------------------------------------------------------------------------
   Damage, shields & round resolution
   -------------------------------------------------------------------------- */
function shieldBlocks(target, fromPoint) {
  if (!target.shieldActive || target.shieldHp <= 0 || !fromPoint) return false
  const fx0 = -Math.sin(target.yaw), fz0 = -Math.cos(target.yaw)
  let dx = fromPoint.x - target.pos.x, dz = fromPoint.z - target.pos.z
  const d = Math.hypot(dx, dz)
  if (d < 0.001) return false
  dx /= d; dz /= d
  return fx0 * dx + fz0 * dz > 0.25
}

function notifyUltReady(h) {
  if (h !== player && !enemy) return
  const name = h === player ? h.hero.ult.name : `${enemy.hero.name} ULTIMATE READY`
  showToast(h === player ? `${name} READY — PRESS Q` : name, h === player ? 'gold' : 'warn', 1.8)
  audio.ultReady()
}

function addUltCharge(h, amount) {
  if (!h || !h.alive || h.ult >= 1) return
  h.ult = clamp(h.ult + amount, 0, 1)
  if (h.ult >= 1 && !h.ultReadyNotified) {
    h.ultReadyNotified = true
    notifyUltReady(h)
  }
}

function applyDamage(target, amount, source, opts = {}) {
  if (!target || !target.alive || state !== 'playing' || roundFreeze > 0) return 0
  if (target.invuln > 0) return 0
  let dmg = amount
  if (shieldBlocks(target, opts.from)) {
    target.shieldHp -= dmg
    target.shieldFlash = 1
    audio.shieldHit()
    if (opts.point) fx.spawnSparks(opts.point, 0x7fe9ff, 8, 5, 0.35)
    if (target.shieldHp <= 0) {
      target.shieldHp = 0
      target.shieldActive = false
      audio.shieldBreak()
      fx.ring(new THREE.Vector3(target.pos.x, 0.3, target.pos.z), 0x2edcff, 3.2, 0.45, 0.4)
      fx.spawnSparks(new THREE.Vector3(target.pos.x, 1.2, target.pos.z), 0x2edcff, 18, 7, 0.45)
      if (target === player) showToast('AEGIS BARRIER DOWN', 'warn', 1.2)
    }
    return 0
  }
  dmg = Math.max(1, Math.round(dmg))
  const dealt = Math.min(dmg, Math.max(0, Math.ceil(target.hp)))
  target.hp -= dmg
  target.lastHurt = simTime
  const attacker = target === player ? enemy : player
  if (attacker) addUltCharge(attacker, dealt * attacker.hero.ultGain * 0.01)
  if (attacker === player && target === enemy) {
    stats.damage += dealt
    const pos = opts.point || new THREE.Vector3(target.pos.x, target.pos.y + 1.6, target.pos.z)
    floatDamage(pos, String(dmg), opts.head ? 'crit' : '')
    hitmarker(opts.head || false, target.hp <= 0)
  }
  if (target === player) {
    dmgFlash = Math.min(1, dmgFlash + 0.35 + dmg * 0.006)
    shakeAdd(Math.min(0.35, 0.08 + dmg * 0.003))
    audio.hurt()
  }
  if (target.hp <= 0) {
    target.hp = 0
    target.alive = false
    const pos = new THREE.Vector3(target.pos.x, target.pos.y + 1.1, target.pos.z)
    fx.explosion(pos, target.hero.glowColor, 2.2, { sparks: 36, speed: 10, life: 0.8 })
    fx.beam(new THREE.Vector3(target.pos.x, 0, target.pos.z), target.hero.glowColor, 10, 1.0, 0.8)
    if (target === enemy && enemyRig) enemyRig.root.visible = false
    if (target === player) { if (view) view.visible = false; shakeAdd(0.6) }
    endRound(source === player ? 'player' : 'enemy', 'kill', opts.weapon || 'ELIMINATION')
  }
  return dmg
}

/* --------------------------------------------------------------------------
   Abilities
   -------------------------------------------------------------------------- */
function useBlink(h, dirOverride) {
  if (!h.alive || h.cd.shift > 0 || h.slam || state !== 'playing' || roundFreeze > 0) return false
  h.cd.shift = h.hero.abilities.shift.cd
  h.invuln = Math.max(h.invuln, 0.18)
  const dir = dirOverride ? dirOverride.clone().setY(0) : new THREE.Vector3()
  if (dir.lengthSq() < 0.01) dir.copy(heroForward(h))
  dir.normalize()
  const from = h.pos.clone()
  for (let i = 0; i < 18; i++) {
    const px = h.pos.x, pz = h.pos.z
    h.pos.x += dir.x * 0.5
    h.pos.z += dir.z * 0.5
    resolveMovement(colliders, h.pos, h.hero.radius)
    if (Math.hypot(h.pos.x - px, h.pos.z - pz) < 0.22) break
  }
  const after = h.pos.clone()
  const col = h.hero.glowColor
  fx.beam(from, col, 5.5, 0.6, 0.35)
  fx.beam(after, col, 5.5, 0.6, 0.35)
  fx.ring(after, col, 2.4, 0.4, 0.3)
  fx.flash(after, col, 1.2, 3, 0.2)
  fx.spawnSparks(after, col, 16, 6, 0.4, { upBias: 0.5 })
  audio.dash()
  if (h === player) { fovKick = Math.max(fovKick, 10); shakeAdd(0.12) }
  h.vel.x = dir.x * h.hero.speed * 0.9
  h.vel.z = dir.z * h.hero.speed * 0.9
  return true
}

function useSlam(h, dirOverride, maxDist = 7.5) {
  if (!h.alive || h.cd.shift > 0 || h.slam || state !== 'playing' || roundFreeze > 0) return false
  h.cd.shift = h.hero.abilities.shift.cd
  const dir = dirOverride ? dirOverride.clone().setY(0) : new THREE.Vector3()
  if (dir.lengthSq() < 0.01) dir.copy(heroForward(h))
  dir.normalize()
  const from = h.pos.clone()
  const test = from.clone()
  let dist = 0
  const steps = Math.ceil(maxDist / 0.4)
  for (let i = 0; i < steps; i++) {
    const px = test.x, pz = test.z
    test.x += dir.x * 0.4
    test.z += dir.z * 0.4
    resolveMovement(colliders, test, h.hero.radius)
    const md = Math.hypot(test.x - px, test.z - pz)
    dist += md
    if (md < 0.2) break
  }
  test.y = from.y
  h.slam = { t: 0, dur: Math.max(0.16, dist / 42), from, to: test, dir, dist }
  h.invuln = Math.max(h.invuln, 0.22)
  audio.dash()
  if (h === player) { fovKick = Math.max(fovKick, 7); shakeAdd(0.1) }
  return true
}

function updateSlam(h, dt) {
  if (!h.slam) return
  const s = h.slam
  s.t += dt
  const k = clamp(s.t / s.dur, 0, 1)
  const e = 1 - (1 - k) * (1 - k)
  h.pos.x = lerp(s.from.x, s.to.x, e)
  h.pos.z = lerp(s.from.z, s.to.z, e)
  h.pos.y = Math.max(0, Math.sin(k * Math.PI) * 0.9)
  if (k >= 1) {
    h.slam = null
    h.pos.y = 0
    h.grounded = true
    h.vel.set(s.dir.x * 3, 0, s.dir.z * 3)
    const A = h.hero.abilities.shift
    const col = h.hero.glowColor
    const at = new THREE.Vector3(h.pos.x, 0.4, h.pos.z)
    fx.explosion(at, col, A.radius * 0.62, { sparks: 30, speed: 14, life: 0.55, beam: true, beamHeight: 5 })
    fx.ring(new THREE.Vector3(h.pos.x, 0.08, h.pos.z), col, A.radius, 0.5, 0.3)
    audio.slam()
    shakeAdd(clamp(1 - h.pos.distanceTo(camera.position) / 24, 0, 1) * 0.7)
    const other = h === player ? enemy : player
    if (other.alive) {
      const d = Math.hypot(other.pos.x - h.pos.x, other.pos.z - h.pos.z)
      if (d < A.radius) {
        const falloff = clamp(1 - (d / A.radius) * 0.55, 0.45, 1)
        applyDamage(other, A.damage * falloff, h, {
          weapon: A.name, from: h.pos, point: new THREE.Vector3(h.pos.x, 0.5, h.pos.z), splash: true,
        })
        const kx = (other.pos.x - h.pos.x) / (d || 1), kz = (other.pos.z - h.pos.z) / (d || 1)
        other.vel.x += kx * 7
        other.vel.z += kz * 7
        if (other.grounded) other.vel.y = Math.max(other.vel.y, 3.2)
      }
    }
  }
}

function useShield(h) {
  if (!h.alive || h.cd.e > 0 || h.shieldActive || state !== 'playing' || roundFreeze > 0) return false
  const A = h.hero.abilities.e
  h.cd.e = A.cd
  h.shieldActive = true
  h.shieldHp = A.shield
  h.shieldTimer = A.duration
  h.shieldFlash = 1
  audio.shieldUp()
  fx.ring(new THREE.Vector3(h.pos.x, 0.15, h.pos.z), 0x2edcff, 3.4, 0.45, 0.3)
  return true
}

function castOverdrive(h) {
  if (!h.alive || h.ult < 1 || h.overdrive > 0 || state !== 'playing' || roundFreeze > 0) return false
  const U = h.hero.ult
  h.ult = 0
  h.ultReadyNotified = false
  h.overdrive = U.duration
  if (h === player) {
    stats.ults++
    document.body.classList.add('overdrive-on')
    viewFlash = 1
    shakeAdd(0.15)
    showToast('SOLAR OVERDRIVE ONLINE', 'gold', 1.6)
  }
  const c = h.hero.glowColor
  const p = new THREE.Vector3(h.pos.x, 0, h.pos.z)
  fx.beam(p, c, 9, 1.4, 0.6)
  fx.ring(new THREE.Vector3(h.pos.x, 0.1, h.pos.z), c, 6, 0.6, 0.3)
  fx.explosion(new THREE.Vector3(h.pos.x, 1.2, h.pos.z), c, 2.2, { sparks: 24, life: 0.6 })
  audio.ultCast(false)
  return true
}

function addStrike(cfg) {
  const g = new THREE.Group()
  g.position.set(cfg.x, 0.06, cfg.z)
  const ringMat = new THREE.MeshBasicMaterial({
    color: cfg.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  })
  const discMat = new THREE.MeshBasicMaterial({
    color: 0xff5a20, transparent: true, opacity: 0.16, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  })
  const ring = new THREE.Mesh(TELE_RING_GEO, ringMat)
  const disc = new THREE.Mesh(TELE_DISC_GEO, discMat)
  ring.rotation.x = -Math.PI / 2
  disc.rotation.x = -Math.PI / 2
  ring.position.y = 0.012
  ring.scale.setScalar(cfg.radius)
  disc.scale.setScalar(cfg.radius)
  g.add(disc, ring)
  gameScene.add(g)
  strikes.push({ ...cfg, timer: cfg.delay, maxDelay: cfg.delay, group: g, ring, disc, ringMat, discMat })
}

function castBarrage(h, centerPoint) {
  if (!h.alive || h.ult < 1 || h.barrageTimer > 0 || state !== 'playing' || roundFreeze > 0) return false
  const U = h.hero.ult
  h.ult = 0
  h.ultReadyNotified = false
  h.barrageTimer = U.duration
  if (h === player) { stats.ults++; showToast('ORBITAL BARRAGE INBOUND', 'gold', 1.6) }
  const target = h === player ? enemy : player
  const center = centerPoint ? centerPoint.clone() : target.pos.clone()
  center.x += target.vel.x * 0.35
  center.z += target.vel.z * 0.35
  center.y = 0
  const col = h.hero.glowColor
  fx.beam(new THREE.Vector3(h.pos.x, 0, h.pos.z), col, 12, 1.6, 0.7)
  fx.ring(new THREE.Vector3(center.x, 0.12, center.z), col, U.radius * 2.2, 0.7, 0.4)
  audio.ultCast(true)
  const n = U.strikes
  for (let i = 0; i < n; i++) {
    const delay = 0.35 + i * ((U.duration - 0.55) / (n - 1))
    let ox = 0, oz = 0
    if (i > 0) {
      const a = Math.random() * Math.PI * 2
      const rr = (0.2 + Math.random() * 0.55) * U.radius * 1.2
      ox = Math.cos(a) * rr
      oz = Math.sin(a) * rr
    }
    addStrike({
      x: center.x + ox, z: center.z + oz, delay, radius: U.radius,
      damage: U.damage, owner: h, color: col, weapon: U.name,
    })
  }
  return true
}

function updateStrikes(dt) {
  for (let i = strikes.length - 1; i >= 0; i--) {
    const s = strikes[i]
    s.timer -= dt
    const frac = clamp(1 - s.timer / s.maxDelay, 0, 1)
    const target = s.owner === player ? enemy : player
    if (target && target.alive) {
      const tx = target.pos.x - s.x
      const tz = target.pos.z - s.z
      const td = Math.hypot(tx, tz)
      if (td > 0.05) {
        const step = Math.min(td, 2.4 * dt)
        s.x += (tx / td) * step
        s.z += (tz / td) * step
        s.group.position.x = s.x
        s.group.position.z = s.z
      }
    }
    const pulse = 1 + Math.sin(simTime * (8 + frac * 16)) * 0.04
    s.group.scale.setScalar(clamp(0.35 + frac * 0.65, 0.2, 1) * pulse)
    s.discMat.opacity = 0.08 + frac * 0.22
    if (s.timer <= 0) {
      const pos = new THREE.Vector3(s.x, 0.5, s.z)
      fx.explosion(pos, s.color, s.radius * 0.8, { sparks: 34, speed: 17, life: 0.6, beam: true, beamHeight: 7 })
      audio.explosion(true)
      shakeAdd(clamp(1 - pos.distanceTo(camera.position) / 30, 0, 1) * 0.5)
      const target = s.owner === player ? enemy : player
      if (target.alive) {
        const d = Math.hypot(target.pos.x - s.x, target.pos.z - s.z)
        if (d < s.radius) {
          const falloff = clamp(1 - (d / s.radius) * 0.5, 0.5, 1)
          applyDamage(target, s.damage * falloff, s.owner, {
            weapon: s.weapon, from: s, point: pos, splash: true,
          })
        }
      }
      if (s.group.parent) s.group.parent.remove(s.group)
      s.ringMat.dispose()
      s.discMat.dispose()
      strikes.splice(i, 1)
    }
  }
}

/* --------------------------------------------------------------------------
   Per-frame hero updates
   -------------------------------------------------------------------------- */
function updateHeroTimers(h, dt) {
  if (!h) return
  h.invuln = Math.max(0, h.invuln - dt)
  h.shieldFlash = Math.max(0, h.shieldFlash - dt * 4)
  if (!h.alive) return
  h.fireCd = Math.max(0, h.fireCd - dt)
  h.cd.shift = Math.max(0, h.cd.shift - dt)
  h.cd.e = Math.max(0, h.cd.e - dt)
  if (h.reloading) {
    h.reloadTimer -= dt
    if (h.reloadTimer <= 0) {
      h.reloading = false
      h.ammo = h.hero.weapon.mag
      if (h === player) audio.reloadDone()
    }
  }
  if (h.shieldActive) {
    h.shieldTimer -= dt
    if (h.shieldTimer <= 0 || h.shieldHp <= 0) {
      h.shieldActive = false
      h.shieldHp = 0
      if (h === player) showToast('AEGIS BARRIER OFFLINE', '', 1.0)
    }
  }
  if (h.overdrive > 0) {
    h.overdrive -= dt
    if (h.overdrive <= 0) {
      h.overdrive = 0
      if (h === player) {
        document.body.classList.remove('overdrive-on')
        showToast('OVERDRIVE COOLDOWN', '', 1.0)
      }
    }
  }
  if (h.barrageTimer > 0) h.barrageTimer = Math.max(0, h.barrageTimer - dt)
  if (state === 'playing' && roundFreeze <= 0) {
    if (h.ult < 1) addUltCharge(h, h.hero.ultPassive * 0.01 * dt)
    if (h.ammo <= 0 && !h.reloading && h.fireCd <= 0) startReload(h)
  }
}

function applyPhysics(h, dt) {
  if (!h.alive) { h.vel.set(0, 0, 0); h.moveSpeed = 0; return }
  const wasGrounded = h.grounded
  h.vel.y -= GRAV * dt
  h.pos.x += h.vel.x * dt
  h.pos.z += h.vel.z * dt
  h.pos.y += h.vel.y * dt
  if (h.pos.y <= 0) {
    if (!wasGrounded && h.vel.y < -4) {
      if (h === player) {
        landKick = Math.min(0.22, -h.vel.y * 0.012)
        audio.land()
        shakeAdd(0.04)
      }
      fx.spawnSparks(new THREE.Vector3(h.pos.x, 0.08, h.pos.z), h.hero.glowColor, 5, 2, 0.25, { upBias: 0.3, grav: 6 })
    }
    h.pos.y = 0
    h.vel.y = 0
    h.grounded = true
  } else {
    h.grounded = false
  }
  resolveMovement(colliders, h.pos, h.hero.radius)
  h.moveSpeed = Math.hypot(h.vel.x, h.vel.z)
}

function updatePlayerMovement(dt) {
  if (!player || !player.alive) return
  const canControl = state === 'playing' && roundFreeze <= 0
  if (!canControl || player.slam) {
    const k = Math.exp(-dt * 9)
    player.vel.x *= k
    player.vel.z *= k
    if (!canControl) pending.jump = false
    return
  }
  const mv = getPlayerMoveDir()
  const speed = player.hero.speed * (player.overdrive > 0 ? 1.06 : 1)
  const accel = player.grounded ? 12 : 4.5
  const k = 1 - Math.exp(-dt * accel)
  player.vel.x += (mv.x * speed - player.vel.x) * k
  player.vel.z += (mv.z * speed - player.vel.z) * k
  if (pending.jump) {
    pending.jump = false
    if (player.grounded) {
      player.vel.y = player.hero.jump
      player.grounded = false
      bobPhase = 0
      audio.jump()
    }
  }
  if (mouse.firing || touch.fire) {
    fireWeapon(player, aimDirFrom(player.yaw, player.pitch))
  }
}

function updateAI(dt) {
  if (!enemy || !enemy.alive || !player) return
  const ai = enemy.ai
  if (enemy.slam) return
  const canAct = state === 'playing' && roundFreeze <= 0
  if (!canAct) {
    const k = Math.exp(-dt * 8)
    enemy.vel.x *= k
    enemy.vel.z *= k
    return
  }
  const dx = player.pos.x - enemy.pos.x, dz = player.pos.z - enemy.pos.z
  const dist = Math.hypot(dx, dz) || 0.001
  const eyeY = enemy.pos.y + enemy.hero.eye - 0.1
  const eye = new THREE.Vector3(enemy.pos.x, eyeY, enemy.pos.z)
  const chest = new THREE.Vector3(player.pos.x, player.pos.y + 1.12, player.pos.z)
  const toChest = chest.clone().sub(eye)
  const aimDist = toChest.length()
  toChest.normalize()

  // line of sight
  ai.losTimer -= dt
  if (ai.losTimer <= 0) {
    ai.losTimer = 0.12 + Math.random() * 0.07
    const wall = rayWorldDistance(colliders, eye, toChest, aimDist)
    ai.los = wall >= aimDist - 0.35 && player.alive
    if (ai.los && !ai.hadLos) ai.reaction = 0.28 + Math.random() * 0.28
    ai.hadLos = ai.los
  }
  ai.reaction = Math.max(0, ai.reaction - dt)
  if (!player.alive) ai.los = false

  // aim with drifting error
  ai.wobbleT = (ai.wobbleT ?? 0) - dt
  if (ai.wobbleT <= 0) {
    ai.wobbleT = 0.3 + Math.random() * 0.45
    ai.wobbleY = (Math.random() * 2 - 1) * ai.aimError * 2.4
    ai.wobbleP = (Math.random() * 2 - 1) * ai.aimError * 1.5
  }
  const tYaw = Math.atan2(-dx, -dz) + (ai.wobbleY || 0)
  const tPitch = clamp(Math.atan2(chest.y - eyeY, dist) + (ai.wobbleP || 0), -0.9, 0.9)
  const dyaw = Math.atan2(Math.sin(tYaw - enemy.yaw), Math.cos(tYaw - enemy.yaw))
  const maxTurn = 5.2 * dt
  enemy.yaw += clamp(dyaw, -maxTurn, maxTurn)
  enemy.pitch += clamp(tPitch - enemy.pitch, -4 * dt, 4 * dt)

  // strafe / approach
  ai.strafeTimer -= dt
  if (ai.strafeTimer <= 0) {
    ai.strafeDir = Math.random() < 0.5 ? 1 : -1
    ai.strafeTimer = 0.9 + Math.random() * 1.5
  }
  const ux = dx / dist, uz = dz / dist
  const px = -uz * ai.strafeDir, pz = ux * ai.strafeDir
  const prefMax = enemy.id === 'ember' ? 13 : 10
  const prefMin = enemy.id === 'ember' ? 5.5 : 4.6
  let radial = 0
  if (ai.los) radial = dist > prefMax ? 0.9 : dist < prefMin ? -0.8 : 0
  else radial = 1
  let mx, mz
  if (ai.los) {
    mx = ux * radial + px * (radial === 0 ? 1 : 0.55)
    mz = uz * radial + pz * (radial === 0 ? 1 : 0.55)
  } else {
    mx = ux + px * 0.45
    mz = uz + pz * 0.45
  }
  const ml = Math.hypot(mx, mz) || 1
  mx /= ml; mz /= ml
  const spd = enemy.hero.speed * (ai.los && radial === 0 ? 0.72 : 0.86)
  const k = 1 - Math.exp(-dt * 8)
  enemy.vel.x += (mx * spd - enemy.vel.x) * k
  enemy.vel.z += (mz * spd - enemy.vel.z) * k

  // occasional jump
  ai.jumpTimer -= dt
  if (ai.jumpTimer <= 0) {
    ai.jumpTimer = 2.4 + Math.random() * 2.8
    if (enemy.grounded && ai.los && dist < 16 && Math.random() < 0.6) {
      enemy.vel.y = enemy.hero.jump
      enemy.grounded = false
    }
  }

  // weapon fire
  if (ai.los && ai.reaction <= 0 && player.alive) {
    const W = enemy.hero.weapon
    const fireDir = aimDirFrom(enemy.yaw, enemy.pitch)
    if (W.type === 'hitscan') {
      if (ai.burstLeft > 0) {
        ai.burstLeft -= dt
        fireWeapon(enemy, fireDir)
        if (ai.burstLeft <= 0) ai.pauseTimer = 0.32 + Math.random() * 0.55
      } else {
        ai.pauseTimer -= dt
        if (ai.pauseTimer <= 0) { ai.burstLeft = 0.5 + Math.random() * 0.55; ai.pauseTimer = 0 }
      }
    } else {
      const t = dist / W.projSpeed
      fireDir.y += (0.5 * W.projGravity * t * t) / Math.max(dist, 2)
      fireDir.x += (player.vel.x * t * 0.72) / Math.max(dist, 2)
      fireDir.z += (player.vel.z * t * 0.72) / Math.max(dist, 2)
      fireDir.normalize()
      fireWeapon(enemy, fireDir)
    }
  } else {
    ai.burstLeft = 0
    ai.pauseTimer = Math.max(ai.pauseTimer, 0.25)
  }

  // abilities & ultimate
  ai.abilityTimer -= dt
  if (ai.abilityTimer <= 0) {
    ai.abilityTimer = 0.85 + Math.random() * 0.9
    if (enemy.ult >= 1 && ai.los && dist < 28) {
      if (enemy.id === 'ember') castOverdrive(enemy)
      else castBarrage(enemy)
    } else if (enemy.id === 'ember') {
      if (enemy.cd.e <= 0 && ai.los && dist > 3.5 && dist < 21 && Math.random() < 0.78) {
        const t = clamp(dist / 15, 0.35, 1.15)
        const tgt = new THREE.Vector3(player.pos.x + player.vel.x * t * 0.8, 0.45, player.pos.z + player.vel.z * t * 0.8)
        throwGrenade(enemy, tgt)
      } else if (enemy.cd.shift <= 0 && Math.random() < 0.7) {
        if (enemy.hp < enemy.maxHp * 0.5 && Math.random() < 0.65) {
          useBlink(enemy, new THREE.Vector3(-ux + px * 0.9, 0, -uz + pz * 0.9))
        } else if ((dist > 10 && dist < 18) || (player.reloading && Math.random() < 0.5)) {
          useBlink(enemy, new THREE.Vector3(ux * 0.9 + px * 0.55, 0, uz * 0.9 + pz * 0.55))
        }
      }
    } else {
      if (enemy.cd.shift <= 0 && ai.los && dist < 8.8 && dist > 2.2) {
        useSlam(enemy, new THREE.Vector3(ux, 0, uz), clamp(dist - 1.2, 2, 8.5))
      } else if (enemy.cd.e <= 0 && ai.los && dist < 17 && player.alive && Math.random() < 0.62) {
        useShield(enemy)
      }
    }
  }
}

function updateHealthPacks(dt) {
  if (!world || !world.healthPacks || state !== 'playing' || roundFreeze > 0) return
  for (const pack of world.healthPacks) {
    if (pack.available) {
      for (const h of [player, enemy]) {
        if (!h || !h.alive || h.hp >= h.maxHp) continue
        if (Math.hypot(h.pos.x - pack.x, h.pos.z - pack.z) > 1.45) continue
        const heal = Math.min(PACK_HEAL, h.maxHp - h.hp)
        h.hp += heal
        pack.available = false
        pack.timer = PACK_RESPAWN
        pack.item.visible = false
        pack.halo.visible = false
        pack.beam.visible = false
        fx.ring(new THREE.Vector3(pack.x, 0.12, pack.z), 0x5dffa0, 2.6, 0.5, 0.3)
        fx.beam(new THREE.Vector3(pack.x, 0, pack.z), 0x5dffa0, 6, 0.7, 0.5)
        fx.spawnSparks(new THREE.Vector3(pack.x, 1.0, pack.z), 0x5dffa0, 18, 5, 0.5)
        audio.heal()
        if (h === player) {
          healFlash = 0.85
          showToast(`+${Math.round(heal)} HP — HEALTH PACK`, 'heal', 1.4)
          addFeed(`<b class="f-you">YOU</b> <span class="f-x">[HEALTH PACK]</span> <b class="f-heal">+${Math.round(heal)} HP</b>`)
        } else {
          addFeed(`<b class="f-them">${enemy.hero.name}</b> <span class="f-x">[HEALTH PACK]</span> <b class="f-heal">+${Math.round(heal)} HP</b>`, true)
        }
        break
      }
    } else {
      pack.timer -= dt
      if (pack.timer <= 0) {
        pack.available = true
        pack.timer = 0
        pack.item.visible = true
        pack.halo.visible = true
        pack.beam.visible = true
        fx.ring(new THREE.Vector3(pack.x, 0.12, pack.z), 0x5dffa0, 2.2, 0.45, 0.2)
      }
    }
  }
}

/* --------------------------------------------------------------------------
   Player ability triggers
   -------------------------------------------------------------------------- */
function tryShift() {
  if (!player || !player.alive || state !== 'playing' || roundFreeze > 0) return
  if (player.id === 'ember') {
    const mv = getPlayerMoveDir()
    const dir = mv.len > 0.12 ? new THREE.Vector3(mv.x, 0, mv.z) : heroForward(player)
    useBlink(player, dir)
  } else {
    const mv = getPlayerMoveDir()
    const dir = mv.len > 0.12 ? new THREE.Vector3(mv.x, 0, mv.z) : heroForward(player)
    useSlam(player, dir, 7.5)
  }
}

function tryAbilityE() {
  if (!player || !player.alive || state !== 'playing' || roundFreeze > 0) return
  if (player.id === 'ember') throwGrenade(player)
  else useShield(player)
}

function tryUlt() {
  if (!player || !player.alive || state !== 'playing' || roundFreeze > 0) return
  if (player.ult < 1 || player.overdrive > 0 || player.barrageTimer > 0) return
  if (player.id === 'ember') castOverdrive(player)
  else castBarrage(player)
}

/* --------------------------------------------------------------------------
   Camera, viewmodel, enemy rig and shields
   -------------------------------------------------------------------------- */
function updatePlayerCamera(dt) {
  if (!player) return
  const moving = player.moveSpeed > 0.6 && player.grounded
  moveAmt += ((moving ? 1 : 0) - moveAmt) * Math.min(1, dt * 8)
  if (moving) bobPhase += dt * (5.2 + player.moveSpeed * 1.05)
  landKick = Math.max(0, landKick - dt * 1.6)
  recoil = Math.max(0, recoil - dt * (player.id === 'ember' ? 16 : 10))
  recoilYaw *= Math.exp(-dt * 10)
  fovKick *= Math.exp(-dt * 7)
  shake = Math.max(0, shake - dt * 2.4)
  viewFlash = Math.max(0, viewFlash - dt * 12)

  const eye = player.hero.eye
  const bobY = Math.sin(bobPhase * 2) * 0.028 * moveAmt
  const bobX = Math.cos(bobPhase) * 0.018 * moveAmt
  const sh = shake * shake
  const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw)
  camera.position.set(
    player.pos.x + rx * bobX + (Math.random() - 0.5) * sh * 0.14,
    player.pos.y + eye + bobY - landKick + (Math.random() - 0.5) * sh * 0.14,
    player.pos.z + rz * bobX + (Math.random() - 0.5) * sh * 0.14
  )
  const strafeLocal = player.vel.x * rx + player.vel.z * rz
  bodyRoll += (clamp(-strafeLocal * 0.004, -0.035, 0.035) - bodyRoll) * Math.min(1, dt * 8)
  camera.rotation.set(
    clamp(player.pitch + recoil * 0.008, -1.5, 1.5) + (Math.random() - 0.5) * sh * 0.025,
    player.yaw + recoilYaw * 0.004 + (Math.random() - 0.5) * sh * 0.02,
    bodyRoll + (Math.random() - 0.5) * sh * 0.02
  )
  const targetFov = baseFov + fovKick + (player.overdrive > 0 ? 3 : 0)
  camFov += (targetFov - camFov) * Math.min(1, dt * 9)
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov
    camera.updateProjectionMatrix()
  }
  if (view) {
    const v = view.userData
    const bp = v.basePos, br = v.baseRot
    const sway = Math.sin(bobPhase) * 0.014 * moveAmt
    view.position.set(
      bp.x + sway,
      bp.y - Math.abs(Math.sin(bobPhase)) * 0.012 * moveAmt - landKick * 0.35,
      bp.z + recoil * 0.045
    )
    view.rotation.set(
      br.x + recoil * 0.055 - landKick * 0.8,
      br.y + recoilYaw * 0.018,
      br.z + sway * 0.6
    )
    if (v.flash) {
      v.flash.material.opacity = viewFlash * 0.95
      const baseScale = player.id === 'ember' ? 0.5 : 0.85
      v.flash.scale.setScalar(baseScale * (0.85 + viewFlash * 0.8))
    }
    if (viewGlowMats.length) {
      const k = player.overdrive > 0 ? 1.4 + Math.sin(simTime * 18) * 0.5 : 1
      for (const gm of viewGlowMats) gm.mat.emissiveIntensity = gm.base * k
    }
  }
}

function updateEnemyVisual(dt) {
  if (!enemyRig || !enemy) return
  enemyKick = Math.max(0, enemyKick - dt * 9)
  enemyRig.root.position.set(enemy.pos.x, enemy.pos.y, enemy.pos.z)
  enemyRig.root.rotation.y = enemy.yaw + Math.PI
  const moving = enemy.moveSpeed > 0.5 && enemy.grounded
  if (moving) aiWalkPhase += dt * (5.2 + enemy.moveSpeed * 1.2)
  const amp = clamp(enemy.moveSpeed / enemy.hero.speed, 0, 1)
  const sw = moving ? Math.sin(aiWalkPhase) * 0.55 * amp : 0
  const bob = moving ? Math.abs(Math.sin(aiWalkPhase)) * 0.045 * amp : 0
  enemyRig.body.position.y = bob
  enemyRig.legL.rotation.x = sw
  enemyRig.legR.rotation.x = -sw
  enemyRig.torso.rotation.x = 0.05 + amp * 0.08
  enemyRig.torso.rotation.y = Math.sin(aiWalkPhase) * 0.05 * amp
  enemyRig.head.rotation.x = clamp(-enemy.pitch * 0.6, -0.4, 0.4)
  if (enemy.id === 'ember') {
    enemyRig.armL.rotation.x = -1.25 - sw * 0.2
    enemyRig.armR.rotation.x = -1.05 + enemyKick * 0.12
    enemyRig.gunMount.rotation.x = enemyKick * 0.18
    enemyRig.gunMount.position.z = 0.24 - enemyKick * 0.05
  } else {
    enemyRig.armL.rotation.x = -1.15 - sw * 0.15
    enemyRig.armR.rotation.x = -0.98 + enemyKick * 0.15
    enemyRig.gunMount.rotation.x = enemyKick * 0.26
    enemyRig.gunMount.position.z = 0.26 - enemyKick * 0.07
  }
  if (enemyMarker) {
    const s = 1 + Math.sin(simTime * 4.2) * 0.04
    enemyMarker.scale.setScalar(s)
    enemyMarker.rotation.y += dt * 1.2
  }
}

function updateShieldMesh(mesh, h, dt) {
  if (!mesh) return
  const on = !!(h && h.alive && h.shieldActive && h.shieldHp > 0)
  mesh.visible = on
  if (!on) return
  mesh.position.set(h.pos.x, h.pos.y, h.pos.z)
  mesh.rotation.y = h.yaw
  const s = 1 + h.shieldFlash * 0.05 + Math.sin(simTime * 9) * 0.01
  mesh.scale.setScalar(s)
  mesh.userData.solid.opacity = 0.12 + h.shieldFlash * 0.28
  mesh.userData.wire.opacity = 0.35 + h.shieldFlash * 0.3
}

function updateCrosshair() {
  if (!player || !enemy || state !== 'playing' || !player.alive) {
    ui.crosshair.classList.remove('on-target')
    return
  }
  const origin = camera.position.clone()
  const dir = aimDirFrom(player.yaw, player.pitch)
  const wall = rayWorldDistance(colliders, origin, dir, 80)
  const hit = enemy.alive ? rayHitHero(origin, dir, Math.min(wall, 80), enemy.pos, enemy.hero.bodyR) : null
  ui.crosshair.classList.toggle('on-target', !!hit)
}

/* --------------------------------------------------------------------------
   Main simulation tick
   -------------------------------------------------------------------------- */
function updateTimersUI(dt) {
  if (bannerTimer > 0) {
    bannerTimer -= dt
    if (bannerTimer <= 0) ui.banner.classList.remove('show')
  }
  if (toastTimer > 0) {
    toastTimer -= dt
    if (toastTimer <= 0) ui.toast.classList.remove('show')
  }
}

function updateGame(dt) {
  simTime += dt
  updateTimersUI(dt)
  if (state === 'paused') return
  if (world) world.update(dt, simTime)
  if (fx) fx.update(dt)
  if (!player || !enemy) return

  if (state === 'playing') {
    if (roundFreeze > 0) {
      roundFreeze -= dt
      if (roundFreeze <= 0 && !fightShown) {
        fightShown = true
        showBanner('FIGHT', 'FIGHT', 'ELIMINATE YOUR RIVAL', '', 0.95)
      }
    } else {
      timeLeft -= dt
      if (timeLeft <= 0) { timeLeft = 0; finishByTime() }
    }
  }

  updateHeroTimers(player, dt)
  updateHeroTimers(enemy, dt)
  updatePlayerMovement(dt)
  if (state === 'playing') updateAI(dt)
  else {
    const k = Math.exp(-dt * 8)
    enemy.vel.x *= k
    enemy.vel.z *= k
  }
  updateSlam(player, dt)
  if (!player.slam) applyPhysics(player, dt)
  updateSlam(enemy, dt)
  if (!enemy.slam) applyPhysics(enemy, dt)

  updateProjectiles(dt)
  updateStrikes(dt)
  updateHealthPacks(dt)

  if (state === 'roundEnd') {
    roundEndTimer -= dt
    if (roundEndTimer <= 0) advanceRound()
  }

  updatePlayerCamera(dt)
  updateEnemyVisual(dt)
  updateShieldMesh(shieldPlayer, player, dt)
  updateShieldMesh(shieldEnemy, enemy, dt)
  updateCrosshair()
  updateEnemyPlatePosition()
  updateVignettes(dt)
  updateHUD(dt)
}

/* --------------------------------------------------------------------------
   Input bindings
   -------------------------------------------------------------------------- */
function unlockAudioCtx() { unlockAudio() }

function onMouseMove(e) {
  if (state !== 'playing' || !player || !player.alive) return
  if (document.pointerLockElement !== canvas && !fallbackLook) return
  const mx = clamp(e.movementX || 0, -180, 180)
  const my = clamp(e.movementY || 0, -180, 180)
  player.yaw -= mx * SENS
  player.pitch = clamp(player.pitch - my * SENS, -1.45, 1.45)
}

function onMouseDown(e) {
  if (e.button !== 0) return
  if (e.target !== canvas) return
  if (state === 'playing' || state === 'roundEnd') {
    unlockAudioCtx()
    if (state === 'playing') mouse.firing = true
    if (!isTouchDevice && document.pointerLockElement !== canvas) requestLock()
  }
}

function onKeyDown(e) {
  const code = e.code
  const gameKeys = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
  if (state !== 'menu' && gameKeys.includes(code)) e.preventDefault()
  if (e.repeat) return
  keys.add(code)
  if (code === 'Escape') {
    if (state === 'playing' || state === 'roundEnd') pauseGame()
    else if (state === 'paused') resumeGame()
    return
  }
  if (state !== 'playing' || !player) return
  if (code === 'Space') pending.jump = true
  else if (code === 'KeyR') startReload(player)
  else if (code === 'ShiftLeft' || code === 'ShiftRight') tryShift()
  else if (code === 'KeyE') tryAbilityE()
  else if (code === 'KeyQ') tryUlt()
}

function onCanvasPointerDown(e) {
  if (e.pointerType !== 'touch') return
  if (state !== 'playing' && state !== 'roundEnd') return
  e.preventDefault()
  unlockAudioCtx()
  touch.lookId = e.pointerId
  touch.lastX = e.clientX
  touch.lastY = e.clientY
  try { canvas.setPointerCapture(e.pointerId) } catch (err) {}
}

function onCanvasPointerMove(e) {
  if (e.pointerId !== touch.lookId) return
  const dx = e.clientX - touch.lastX
  const dy = e.clientY - touch.lastY
  touch.lastX = e.clientX
  touch.lastY = e.clientY
  if (player && state === 'playing' && player.alive) {
    player.yaw -= dx * TOUCH_SENS
    player.pitch = clamp(player.pitch - dy * TOUCH_SENS, -1.45, 1.45)
  }
}

function onCanvasPointerUp(e) {
  if (e.pointerId === touch.lookId) touch.lookId = null
}

function bindTouchButton(el, onDown, onUp) {
  if (!el) return
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    e.stopPropagation()
    try { el.setPointerCapture(e.pointerId) } catch (err) {}
    onDown?.()
  })
  const up = (e) => {
    e.preventDefault?.()
    onUp?.()
  }
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  el.addEventListener('lostpointercapture', up)
}

function bindTouchTap(el, fn) {
  bindTouchButton(el, () => { unlockAudioCtx(); fn() })
}

function bindJoystick() {
  const joy = ui.joystick, base = ui.joyBase, knob = ui.joyKnob
  if (!joy || !base || !knob) return
  const setFromEvent = (e) => {
    const r = base.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    let dx = e.clientX - cx
    let dy = e.clientY - cy
    const maxR = Math.max(20, r.width * 0.36)
    const len = Math.hypot(dx, dy)
    if (len > maxR) { dx = dx / len * maxR; dy = dy / len * maxR }
    touch.moveX = dx / maxR
    touch.moveY = dy / maxR
    knob.style.transform = `translate(${dx}px, ${dy}px)`
  }
  joy.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    e.stopPropagation()
    touch.joyId = e.pointerId
    try { joy.setPointerCapture(e.pointerId) } catch (err) {}
    joy.classList.add('active')
    unlockAudioCtx()
    setFromEvent(e)
  })
  joy.addEventListener('pointermove', (e) => {
    if (e.pointerId !== touch.joyId) return
    e.preventDefault()
    setFromEvent(e)
  })
  const end = (e) => {
    if (e.pointerId !== touch.joyId) return
    touch.joyId = null
    touch.moveX = 0
    touch.moveY = 0
    knob.style.transform = ''
    joy.classList.remove('active')
  }
  joy.addEventListener('pointerup', end)
  joy.addEventListener('pointercancel', end)
  joy.addEventListener('lostpointercapture', end)
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  menuCam.aspect = w / h
  menuCam.updateProjectionMatrix()
  if (player) baseFov = baseFovForAspect(camera.aspect)
  if (composer && bloomPass) {
    composer.setSize(w, h)
    bloomPass.resolution?.set?.(w, h)
  }
  updateTouchVisibility()
}

function bindEvents() {
  for (const card of ui.cards) {
    card.addEventListener('click', () => selectHero(card.dataset.hero))
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        selectHero(card.dataset.hero)
      }
    })
  }
  $('play-btn')?.addEventListener('click', () => startMatch(selectedHero))
  for (const btn of ui.soundBtns) {
    btn?.addEventListener('click', () => { unlockAudioCtx(); setMuted(!muted) })
  }
  $('help-btn')?.addEventListener('click', openHelp)
  $('help-close')?.addEventListener('click', closeHelp)
  $('help-modal')?.addEventListener('pointerdown', (e) => {
    if (e.target === $('help-modal')) closeHelp()
  })
  $('pause-btn')?.addEventListener('click', pauseGame)
  $('resume-btn')?.addEventListener('click', resumeGame)
  $('restart-btn')?.addEventListener('click', () => startMatch(selectedHero))
  $('quit-btn')?.addEventListener('click', toMenu)
  $('rematch-btn')?.addEventListener('click', () => startMatch(selectedHero))
  $('change-hero-btn')?.addEventListener('click', toMenu)

  window.addEventListener('resize', onResize)
  document.addEventListener('contextmenu', (e) => { if (state !== 'menu') e.preventDefault() })
  document.addEventListener('pointerlockchange', onPointerLockChange)
  document.addEventListener('pointerlockerror', () => { fallbackLook = true })
  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mousedown', onMouseDown)
  document.addEventListener('mouseup', () => { mouse.firing = false })
  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('keyup', (e) => { keys.delete(e.code) })
  window.addEventListener('blur', () => {
    keys.clear()
    mouse.firing = false
    touch.fire = false
    ui.tFire?.classList.remove('pressed')
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (state === 'playing' || state === 'roundEnd')) pauseGame()
  })

  canvas.addEventListener('pointerdown', onCanvasPointerDown)
  canvas.addEventListener('pointermove', onCanvasPointerMove)
  canvas.addEventListener('pointerup', onCanvasPointerUp)
  canvas.addEventListener('pointercancel', onCanvasPointerUp)
  bindJoystick()

  bindTouchButton(ui.tFire,
    () => { unlockAudioCtx(); touch.fire = true; ui.tFire.classList.add('pressed') },
    () => { touch.fire = false; ui.tFire.classList.remove('pressed') })
  bindTouchTap(ui.tJump, () => { pending.jump = true })
  bindTouchTap(ui.tReload, () => { if (player) startReload(player) })
  bindTouchTap(ui.tShift, tryShift)
  bindTouchTap(ui.tE, tryAbilityE)
  bindTouchTap(ui.tUlt, tryUlt)

  window.addEventListener('touchstart', () => {
    if (!isTouchDevice) {
      isTouchDevice = true
      updateTouchVisibility()
    }
  }, { once: true, passive: true })
}

/* --------------------------------------------------------------------------
   Boot & render loop
   -------------------------------------------------------------------------- */
function renderScene(scene, cam) {
  if (composer && renderPass) {
    renderPass.scene = scene
    renderPass.camera = cam
    composer.render()
  } else {
    renderer.render(scene, cam)
  }
}

function frame(now) {
  requestAnimationFrame(frame)
  if (!lastFrame) lastFrame = now
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000))
  lastFrame = now
  try {
    if (state === 'menu' || !game) {
      menuTime += dt
      if (menu && menu.update) menu.update(menuTime, dt, selectedHero)
      renderScene(menu.scene, menuCam)
    } else {
      updateGame(dt)
      renderScene(gameScene, camera)
    }
  } catch (err) {
    console.error('[Rivals Arena] frame error:', err)
  }
}

function init() {
  menu = buildMenuScene(quality)
  menuScene = menu.scene
  setupComposer(menuScene, menuCam)
  selectHero('ember')
  bindEvents()
  document.body.classList.add('is-menu')
  updateTouchVisibility()
  lastFrame = performance.now()
  requestAnimationFrame(frame)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => ui.loading.classList.add('done'))
  })
}

window.__rivals = {
  get state() { return state },
  get round() { return round },
  get scores() { return { ...scores } },
  get stats() { return { ...stats } },
  get player() { return player },
  get enemy() { return enemy },
  get projectiles() { return projectiles.length },
  get strikes() { return strikes.length },
  get menuScene() { return menuScene },
  startMatch, selectHero, tryShift, tryAbilityE, tryUlt, pauseGame, resumeGame, toMenu,
  debugDamageEnemy(n = 25) { if (enemy && player) return applyDamage(enemy, n, player, { weapon: 'DEBUG' }) },
  debugDamagePlayer(n = 25) { if (enemy && player) return applyDamage(player, n, enemy, { weapon: 'DEBUG' }) },
  fillUlt() { if (player) { player.ult = 1; if (!player.ultReadyNotified) { player.ultReadyNotified = true; notifyUltReady(player) } } },
  setEnemyUlt(v = 1) { if (enemy) enemy.ult = v },
  useBlink: (d) => useBlink(player, d),
  useSlam: (d) => useSlam(player, d, 7.5),
  useShield: () => useShield(player),
  castOverdrive: () => castOverdrive(player),
  castBarrage: () => castBarrage(player),
  startReload: () => startReload(player),
  teleport(px = 13, pz = 12, ex = 13, ez = 5) {
    if (!player || !enemy) return
    player.pos.set(px, 0, pz)
    enemy.pos.set(ex, 0, ez)
    player.vel.set(0, 0, 0)
    enemy.vel.set(0, 0, 0)
    player.slam = null
    enemy.slam = null
    setHeroFacing(player, ex, ez)
    setHeroFacing(enemy, px, pz)
    enemy.ai.losTimer = 0
    enemy.ai.reaction = 0.1
  },
  step(dt = 0.016, n = 1) { for (let i = 0; i < n; i++) updateGame(dt) },
  setFiring(v = true) { mouse.firing = !!v },
}

init()
