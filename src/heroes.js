// Hero definitions shared by the player, AI, HUD and landing screen.
export const HEROES = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    role: 'DUELIST',
    hp: 200,
    speed: 7.05,
    radius: 0.42,
    bodyR: 0.46,
    eye: 1.66,
    jump: 7.35,
    ultGain: 0.17,
    ultPassive: 1.6,
    color: 0xff7a2f,
    colorCss: '#ff7a2f',
    color2: '#ffc857',
    glowColor: 0xffb060,
    helmetIcon: 'i-helmet-ember',
    weapon: {
      name: 'PULSE REPEATER', type: 'hitscan', tag: 'HITSCAN // RAPID',
      damage: 11, headMult: 1.4, rate: 10.5, mag: 32, reload: 1.12, spread: 0.0065, range: 72,
    },
    abilities: {
      shift: { name: 'BLINK', short: 'BLINK', icon: 'i-blink', cd: 4.0, key: 'SHIFT' },
      e: { name: 'ARC GRENADE', short: 'GRENADE', icon: 'i-grenade', cd: 7.0, key: 'E', radius: 4.3, damage: 72 },
    },
    ult: { name: 'SOLAR OVERDRIVE', short: 'OVERDRIVE', icon: 'i-sun', duration: 4.2, fireMult: 1.8, damageMult: 1.5 },
  },
  warden: {
    id: 'warden',
    name: 'WARDEN',
    role: 'BULWARK',
    hp: 300,
    speed: 5.75,
    radius: 0.54,
    bodyR: 0.62,
    eye: 1.76,
    jump: 6.7,
    ultGain: 0.15,
    ultPassive: 1.5,
    color: 0x2edcff,
    colorCss: '#2edcff',
    color2: '#a6fff6',
    glowColor: 0x6fefff,
    helmetIcon: 'i-helmet-warden',
    weapon: {
      name: 'PLASMA MORTAR', type: 'rocket', tag: 'EXPLOSIVE // SPLASH',
      damage: 74, splash: 40, splashR: 3.0, rate: 1.12, mag: 6, reload: 1.78, spread: 0.004, range: 80,
      projSpeed: 33, projGravity: 2.8,
    },
    abilities: {
      e: { name: 'AEGIS BARRIER', short: 'AEGIS', icon: 'i-shield', cd: 8.5, key: 'E', duration: 3.6, shield: 140 },
      shift: { name: 'SEISMIC SLAM', short: 'SLAM', icon: 'i-slam', cd: 6.5, key: 'SHIFT', radius: 5.4, damage: 56 },
    },
    ult: { name: 'ORBITAL BARRAGE', short: 'BARRAGE', icon: 'i-meteor', duration: 2.5, strikes: 7, damage: 46, radius: 2.15 },
  },
}

export const HERO_IDS = ['ember', 'warden']
export const otherHero = (id) => (id === 'ember' ? 'warden' : 'ember')
