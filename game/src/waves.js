// Wave plans: how each wave escalates. Wave 1 is a gentle introduction
// (drifters only, from the edges); later waves mix chasers and weavers,
// spawn faster, and move faster. A wave is a queue of spawns the game
// trickles in, so the arena never floods at once.
import { CONFIG } from './config.js';

const EDGE_MARGIN = 50;

// Pick a spawn point on a random arena edge, away from the player.
function edgeSpawn(rng, player) {
  for (let tries = 0; tries < 8; tries++) {
    const side = rng.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = rng.range(EDGE_MARGIN, CONFIG.width - EDGE_MARGIN); y = EDGE_MARGIN; }
    else if (side === 1) { x = rng.range(EDGE_MARGIN, CONFIG.width - EDGE_MARGIN); y = CONFIG.height - EDGE_MARGIN; }
    else if (side === 2) { x = EDGE_MARGIN; y = rng.range(EDGE_MARGIN, CONFIG.height - EDGE_MARGIN); }
    else { x = CONFIG.width - EDGE_MARGIN; y = rng.range(EDGE_MARGIN, CONFIG.height - EDGE_MARGIN); }
    if (Math.hypot(x - player.x, y - player.y) > 260) return { x, y };
  }
  return { x: CONFIG.width / 2, y: EDGE_MARGIN };
}

// The enemy mix for a wave: drifters early, chasers from wave 2, weavers
// from wave 3, and the mix keeps shifting toward the faster kinds.
export function waveComposition(wave) {
  const kinds = [];
  const drifters = Math.max(2, 4 - Math.floor(wave / 2));
  const chasers = wave >= 2 ? 1 + Math.floor(wave / 2) : 0;
  const weavers = wave >= 3 ? Math.floor((wave - 1) / 2) : 0;
  for (let i = 0; i < drifters; i++) kinds.push('drifter');
  for (let i = 0; i < chasers; i++) kinds.push('chaser');
  for (let i = 0; i < weavers; i++) kinds.push('weaver');
  return kinds;
}

// Build the spawn queue for a wave: shuffled kinds, each with a position
// and a delay from the previous spawn.
export function buildWave(wave, rng, player) {
  const kinds = waveComposition(wave);
  // Shuffle the kinds so the wave never arrives in one predictable clump.
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const speedScale = 1 + (wave - 1) * CONFIG.wave.speedGrowth;
  const interval = Math.max(0.28, CONFIG.wave.spawnInterval - wave * 0.03);
  return kinds.map((kind, i) => ({
    kind,
    ...edgeSpawn(rng, player),
    delay: i === 0 ? 0.4 : interval,
    speedScale,
  }));
}

// How many enemies a wave holds in total.
export function waveEnemyCount(wave) {
  return waveComposition(wave).length;
}
