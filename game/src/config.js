// NOVA DRIFT — tuning constants. One place for every number that shapes
// how the game feels: ship handling, enemy behaviour, wave escalation and
// the risk-reward scoring. Change a number here, not in the logic files.
export const CONFIG = {
  width: 1280,
  height: 720,

  player: {
    radius: 14,
    speed: 360, // px per second
    fireCooldown: 0.14, // seconds between plasma bolts
    bulletSpeed: 720,
    bulletRadius: 5,
    dashCooldown: 2.0, // seconds
    dashTime: 0.16, // seconds of dash (invulnerable)
    dashSpeed: 980,
    lives: 3,
    respawnInvulnerable: 2.0, // seconds
  },

  // Enemy kinds: name, hit points, speed, radius, score, colour.
  enemies: {
    drifter: { hp: 1, speed: 70, radius: 18, score: 100, color: '#ff5d8f' },
    chaser: { hp: 2, speed: 150, radius: 16, score: 150, color: '#ffb020' },
    weaver: { hp: 3, speed: 110, radius: 20, score: 250, color: '#b46bff' },
  },
  weaverShotCooldown: 2.4, // seconds between orb shots
  enemyOrbSpeed: 190,
  enemyOrbRadius: 7,

  // Star shards: what a killed enemy drops, and what they are worth.
  shard: {
    radius: 9,
    baseValue: 50,
    chargedValue: 250, // a shard glowing near a live enemy: 5x, the risk pays
    chargedRadius: 170, // a shard counts as charged while an enemy is this close
    magnetRadius: 130, // shards drift toward the ship inside this range
    lifetime: 9, // seconds before a shard fades
  },

  combo: {
    window: 3.0, // seconds to keep the chain alive with another pickup
    maxMultiplier: 8, // x1 .. x8
    perPickup: 1, // multiplier steps up by 1 per shard, capped above
  },

  nearMissRadius: 52, // an enemy passing this close without hitting pays
  nearMissValue: 25,

  wave: {
    baseCount: 4, // enemies in wave 1
    perWave: 2, // +2 enemies per wave
    spawnInterval: 0.55, // seconds between spawns in a wave
    speedGrowth: 0.06, // +6% enemy speed per wave
    clearBonus: 200, // flat bonus for clearing a wave, times the wave number
  },

  colors: {
    background: '#070a1a',
    grid: 'rgba(90, 120, 255, 0.10)',
    hud: '#eaf2ff',
    hudDim: '#8fa3d9',
    accent: '#39d5ff',
    danger: '#ff4d6d',
    gold: '#ffd23e',
  },
};
