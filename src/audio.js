// Fully procedural audio: synthesized weapons, UI and an ambient synth score.
export class GameAudio {
  constructor() {
    this.ctx = null
    this.muted = false
    this.ready = false
    this.musicTimer = null
    this.step = 0
    this.musicOn = false
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      return
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext
      const ctx = new AC()
      this.ctx = ctx
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.55
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18
      this.master.connect(comp).connect(ctx.destination)
      this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master)
      this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.34; this.musicBus.connect(this.master)
      // reusable white noise
      const len = ctx.sampleRate * 1.2
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      this.noiseBuf = buf
      this.ready = true
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    } catch (e) { this.ready = false }
  }

  setMuted(m) {
    this.muted = m
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.03)
  }

  tone(type, f0, f1, dur, gain = 0.2, delay = 0, dest = null, curve = 'exp') {
    if (!this.ready) return
    const ctx = this.ctx, t = ctx.currentTime + delay
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f0, t)
    if (f1 !== f0) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
      else o.frequency.linearRampToValueAtTime(f1, t + dur)
    }
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.012, dur * 0.2))
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(dest || this.sfxBus)
    o.start(t); o.stop(t + dur + 0.03)
  }

  noise(dur, gain = 0.2, type = 'bandpass', f0 = 1000, f1 = 400, delay = 0, q = 1, dest = null) {
    if (!this.ready) return
    const ctx = this.ctx, t = ctx.currentTime + delay
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf
    src.loop = true
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q
    f.frequency.setValueAtTime(f0, t)
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(dest || this.sfxBus)
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.03)
  }

  // ---- SFX ----
  click() { this.tone('triangle', 680, 420, 0.06, 0.1) }
  shootEmber() {
    this.tone('sawtooth', 820 + Math.random() * 120, 170, 0.075, 0.12)
    this.tone('square', 1500 + Math.random() * 220, 500, 0.04, 0.045)
    this.noise(0.055, 0.11, 'highpass', 1800, 900, 0, 0.7)
  }
  shootWarden() {
    this.tone('sine', 170, 48, 0.3, 0.4)
    this.tone('sawtooth', 420, 90, 0.22, 0.12)
    this.noise(0.26, 0.28, 'lowpass', 1600, 200, 0, 0.8)
  }
  explosion(big = false) {
    this.tone('sine', big ? 120 : 95, 34, big ? 0.58 : 0.38, big ? 0.55 : 0.36)
    this.noise(big ? 0.62 : 0.42, big ? 0.46 : 0.3, 'lowpass', 2200, 110, 0, 0.6)
    this.noise(0.12, 0.16, 'highpass', 2400, 800, 0, 0.6)
  }
  hit(head = false) {
    this.tone('sine', head ? 1650 : 1180, head ? 2300 : 1500, 0.045, 0.13)
    if (head) this.tone('triangle', 2200, 2800, 0.06, 0.1, 0.035)
    this.noise(0.025, 0.06, 'highpass', 3000, 2000)
  }
  hurt() {
    this.tone('sine', 150, 70, 0.14, 0.28)
    this.noise(0.1, 0.15, 'lowpass', 800, 200)
  }
  shieldHit() { this.tone('triangle', 900, 620, 0.07, 0.07) }
  dash() {
    this.noise(0.24, 0.24, 'bandpass', 380, 2600, 0, 1.4)
    this.tone('sine', 180, 520, 0.2, 0.08)
  }
  jump() { this.tone('sine', 260, 420, 0.12, 0.06) }
  land() { this.noise(0.08, 0.09, 'lowpass', 300, 90) }
  reload() {
    this.noise(0.05, 0.16, 'bandpass', 2200, 900, 0, 4)
    this.tone('square', 300, 180, 0.04, 0.05, 0.02)
    this.noise(0.06, 0.18, 'bandpass', 1400, 2600, 0.42, 4)
  }
  reloadDone() { this.tone('triangle', 700, 940, 0.06, 0.09) }
  empty() { this.noise(0.03, 0.1, 'highpass', 2500, 1800, 0, 3) }
  grenadeThrow() { this.noise(0.16, 0.13, 'bandpass', 600, 1800, 0, 1.2); this.tone('sine', 380, 620, 0.14, 0.07) }
  shieldUp() {
    this.tone('sawtooth', 140, 440, 0.22, 0.1)
    this.tone('triangle', 520, 880, 0.3, 0.09, 0.05)
    this.noise(0.3, 0.1, 'bandpass', 900, 3200, 0, 1.4)
  }
  shieldBreak() {
    this.tone('square', 700, 90, 0.26, 0.12)
    this.noise(0.26, 0.24, 'highpass', 2600, 500)
  }
  slam() {
    this.tone('sine', 120, 30, 0.5, 0.52)
    this.noise(0.42, 0.4, 'lowpass', 800, 60, 0, 0.6)
    this.tone('sawtooth', 320, 70, 0.18, 0.12)
  }
  ultReady() {
    this.tone('triangle', 440, 440, 0.2, 0.12)
    this.tone('triangle', 660, 660, 0.2, 0.1, 0.12)
    this.tone('triangle', 880, 880, 0.36, 0.11, 0.24)
  }
  ultCast(warden = false) {
    if (!warden) {
      this.tone('sawtooth', 160, 980, 0.7, 0.16)
      this.tone('square', 320, 1280, 0.5, 0.07, 0.12)
      this.noise(0.7, 0.2, 'bandpass', 500, 4200, 0, 1.2)
    } else {
      this.tone('sawtooth', 90, 280, 0.9, 0.15)
      this.tone('sine', 55, 110, 1.1, 0.26)
      this.noise(0.9, 0.16, 'highpass', 400, 3000, 0.1)
    }
  }
  heal() {
    this.tone('sine', 520, 780, 0.16, 0.11)
    this.tone('sine', 780, 1040, 0.2, 0.1, 0.11)
    this.noise(0.24, 0.06, 'bandpass', 1800, 3600, 0, 2)
  }
  roundStart() {
    this.tone('sawtooth', 220, 220, 0.18, 0.12)
    this.tone('sawtooth', 330, 330, 0.18, 0.11, 0.12)
    this.tone('sawtooth', 440, 440, 0.34, 0.13, 0.24)
    this.noise(0.5, 0.06, 'highpass', 800, 2400, 0.24, 0.8)
  }
  elimination() {
    this.tone('sawtooth', 660, 660, 0.14, 0.14)
    this.tone('sawtooth', 880, 880, 0.14, 0.13, 0.1)
    this.tone('sawtooth', 1320, 1320, 0.4, 0.15, 0.2)
    this.tone('sine', 110, 55, 0.4, 0.26)
  }
  victory() {
    const seq = [[330, 0], [415, 0.14], [494, 0.28], [660, 0.42], [830, 0.64]]
    seq.forEach(([f, d]) => { this.tone('triangle', f, f, 0.32, 0.13, d); this.tone('sawtooth', f / 2, f / 2, 0.3, 0.05, d) })
    this.noise(0.9, 0.07, 'highpass', 1200, 4200, 0.42, 0.7)
  }
  defeat() {
    const seq = [[392, 0], [330, 0.18], [262, 0.36], [196, 0.58]]
    seq.forEach(([f, d]) => { this.tone('sawtooth', f, f * 0.98, 0.42, 0.1, d); this.tone('sine', f / 2, f / 2, 0.46, 0.12, d) })
  }

  // ---- music ----
  startMusic() {
    if (!this.ready || this.musicOn) return
    this.musicOn = true
    const ctx = this.ctx
    // low pad drones
    this.pads = []
    for (const [f, det, vol, type] of [[55, 5, 0.09, 'sawtooth'], [82.41, -4, 0.06, 'sawtooth'], [110, 7, 0.045, 'triangle'], [164.81, -6, 0.028, 'triangle']]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det
      const g = ctx.createGain(); g.gain.value = 0
      const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 380; filt.Q.value = 3
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + Math.random() * 0.05
      const lg = ctx.createGain(); lg.gain.value = 180
      lfo.connect(lg).connect(filt.frequency); lfo.start()
      o.connect(filt).connect(g).connect(this.musicBus)
      g.gain.setTargetAtTime(vol, ctx.currentTime, 2.2)
      o.start()
      this.pads.push(o)
    }
    const scale = [0, 3, 5, 7, 10, 12, 15] // minor pentatonic-ish
    const root = 110
    const pattern = [0, 3, 2, 4, 1, 5, 3, 2, 0, 4, 5, 3, 2, 1, 4, 6]
    const tick = () => {
      if (!this.ctx || !this.musicOn) return
      const s = this.step++
      const stepDur = 0.24
      // arpeggio plucks
      const note = root * Math.pow(2, scale[pattern[s % pattern.length]] / 12) * (s % 32 >= 16 ? 1.5 : 1)
      if (s % 2 === 0) {
        this.tone('triangle', note, note, 0.42, 0.055, 0, this.musicBus)
        this.tone('sine', note * 2, note * 2, 0.3, 0.018, 0.02, this.musicBus)
      }
      // bass pulse
      if (s % 4 === 0) {
        this.tone('sine', 55, 46, 0.5, 0.16, 0, this.musicBus)
      }
      // airy percussion
      if (s % 8 === 4) this.noise(0.12, 0.035, 'highpass', 5200, 7000, 0, 0.8, this.musicBus)
      if (s % 16 === 8) this.noise(0.2, 0.045, 'bandpass', 1200, 500, 0, 1, this.musicBus)
    }
    tick()
    this.musicTimer = setInterval(tick, 240)
  }

  stopMusic() { this.musicOn = false }
}
