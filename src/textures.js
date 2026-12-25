import * as THREE from 'three'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

let _glow = null
export function glowTexture() {
  if (_glow) return _glow
  const [c, ctx] = canvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.18, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.42, 'rgba(255,255,255,0.36)')
  g.addColorStop(0.75, 'rgba(255,255,255,0.07)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  _glow = new THREE.CanvasTexture(c)
  _glow.colorSpace = THREE.SRGBColorSpace
  return _glow
}

let _spark = null
export function sparkTexture() {
  if (_spark) return _spark
  const [c, ctx] = canvas(64, 64)
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.3, 'rgba(255,255,255,0.8)')
  g.addColorStop(0.65, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  _spark = new THREE.CanvasTexture(c)
  _spark.colorSpace = THREE.SRGBColorSpace
  return _spark
}

/** Large painted battle-floor texture. */
export function floorTexture() {
  const S = 2048
  const [c, ctx] = canvas(S, S)
  // base
  const bg = ctx.createLinearGradient(0, 0, S, S)
  bg.addColorStop(0, '#16222f')
  bg.addColorStop(0.5, '#1c2b3b')
  bg.addColorStop(1, '#101b27')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, S, S)

  // panel tiles
  const tiles = 8
  const ts = S / tiles
  for (let i = 0; i < tiles; i++) {
    for (let j = 0; j < tiles; j++) {
      const v = 24 + Math.floor(Math.random() * 16)
      ctx.fillStyle = `rgb(${v},${v + 14},${v + 26})`
      ctx.globalAlpha = 0.55
      ctx.fillRect(i * ts + 3, j * ts + 3, ts - 6, ts - 6)
      ctx.globalAlpha = 0.16
      ctx.strokeStyle = '#9fc5e8'
      ctx.lineWidth = 2
      ctx.strokeRect(i * ts + 8, j * ts + 8, ts - 16, ts - 16)
      // corner rivets / cuts
      ctx.globalAlpha = 0.25
      ctx.strokeStyle = '#050b12'
      ctx.lineWidth = 3
      ctx.strokeRect(i * ts, j * ts, ts, ts)
    }
  }
  ctx.globalAlpha = 1

  // fine tech grid
  ctx.strokeStyle = 'rgba(140,190,230,0.055)'
  ctx.lineWidth = 1
  for (let i = 0; i <= S; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke()
  }

  const cx = S / 2, cy = S / 2
  // big concentric arena rings
  const rings = [
    [S * 0.475, 15, 'rgba(255,132,56,0.75)', 26],
    [S * 0.44, 5, 'rgba(90,220,255,0.55)', 8],
    [S * 0.36, 3, 'rgba(190,230,255,0.35)', 4],
    [S * 0.235, 10, 'rgba(255,132,56,0.55)', 10],
    [S * 0.185, 4, 'rgba(90,220,255,0.5)', 4],
  ]
  for (const [r, w, col, blur] of rings) {
    ctx.save()
    ctx.shadowColor = col
    ctx.shadowBlur = blur
    ctx.strokeStyle = col
    ctx.lineWidth = w
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
  }
  // segmented arcs
  ctx.lineCap = 'butt'
  for (let k = 0; k < 16; k++) {
    const a0 = (k / 16) * Math.PI * 2 + 0.07
    const a1 = a0 + Math.PI / 16 - 0.12
    ctx.strokeStyle = k % 2 ? 'rgba(255,160,80,0.8)' : 'rgba(80,220,255,0.7)'
    ctx.lineWidth = 14
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.405, a0, a1); ctx.stroke()
  }

  // radial lanes
  ctx.save()
  ctx.translate(cx, cy)
  for (let k = 0; k < 4; k++) {
    ctx.rotate(Math.PI / 2)
    ctx.fillStyle = 'rgba(255,255,255,0.035)'
    ctx.fillRect(70, -50, S / 2 - 140, 100)
    ctx.fillStyle = 'rgba(255,150,74,0.55)'
    ctx.fillRect(80, -46, S / 2 - 160, 5)
    ctx.fillStyle = 'rgba(86,218,255,0.45)'
    ctx.fillRect(80, 41, S / 2 - 160, 5)
    // tick marks
    for (let t = 0; t < 18; t++) {
      ctx.fillStyle = 'rgba(220,240,255,0.22)'
      ctx.fillRect(S * 0.2 + t * 32, -4, 3, 8)
    }
  }
  ctx.restore()

  // center emblem cross
  ctx.strokeStyle = 'rgba(255,170,100,0.5)'
  ctx.lineWidth = 8
  for (let k = 0; k < 4; k++) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(k * Math.PI / 2)
    ctx.beginPath(); ctx.moveTo(S * 0.12, -S * 0.12); ctx.lineTo(S * 0.12, S * 0.12); ctx.stroke()
    ctx.restore()
  }

  // hazard stripes on outer rim
  const rim = S * 0.03
  ctx.save()
  ctx.beginPath(); ctx.rect(0, 0, S, rim); ctx.rect(0, S - rim, S, rim); ctx.rect(0, 0, rim, S); ctx.rect(S - rim, 0, rim, S); ctx.clip()
  ctx.fillStyle = '#0b1118'; ctx.fillRect(0, 0, S, S)
  ctx.strokeStyle = 'rgba(255,138,60,0.7)'; ctx.lineWidth = 26
  for (let i = -S; i < S * 2; i += 76) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke()
  }
  ctx.restore()

  // speckle / wear
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * S, y = Math.random() * S
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.1)'
    const r = Math.random() * 2.2 + 0.4
    ctx.fillRect(x, y, r * 2.2, r)
  }
  // scuffs
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * S, y = Math.random() * S
    const a = Math.random() * Math.PI
    const l = 30 + Math.random() * 120
    ctx.strokeStyle = `rgba(220,235,255,${0.03 + Math.random() * 0.05})`
    ctx.lineWidth = 1 + Math.random() * 2
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Text / signage decal texture */
export function signTexture(text, sub, color = '#ff8a3c') {
  const [c, ctx] = canvas(512, 256)
  ctx.clearRect(0, 0, 512, 256)
  ctx.fillStyle = 'rgba(6,14,22,0.72)'
  ctx.fillRect(0, 0, 512, 256)
  ctx.strokeStyle = color
  ctx.lineWidth = 8
  ctx.strokeRect(10, 10, 492, 236)
  ctx.fillStyle = color
  ctx.font = 'italic 700 116px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 256, 108)
  ctx.fillStyle = 'rgba(240,248,255,0.82)'
  ctx.font = '600 34px sans-serif'
  ctx.fillText(sub, 256, 204)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Hexagonal shield texture */
export function hexTexture() {
  const [c, ctx] = canvas(512, 512)
  ctx.clearRect(0, 0, 512, 512)
  ctx.strokeStyle = 'rgba(110,240,255,0.95)'
  ctx.lineWidth = 3
  const r = 34
  const h = Math.sqrt(3) * r
  for (let row = -1; row < 11; row++) {
    for (let col = -1; col < 10; col++) {
      const x = col * r * 1.5
      const y = row * h + (col % 2 ? h / 2 : 0)
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 3 * i
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)
      }
      ctx.closePath()
      ctx.fillStyle = `rgba(50,210,255,${0.05 + Math.random() * 0.09})`
      ctx.fill()
      ctx.stroke()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
