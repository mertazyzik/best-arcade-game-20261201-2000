// Deterministic staging for screenshots: ?shot=title|play|wave|gameover
// poses the game with a fixed state so each screenshot is reproducible and
// shows a different face of the game. These are real renders of the game's
// own code — the stager only sets up a state the game itself can reach.
import { CONFIG } from './config.js';
import { Enemy, Shard } from './entities.js';
import { Random } from './random.js';

function scatterEnemies(game, rng, count, kinds) {
  for (let i = 0; i < count; i++) {
    const kind = kinds[i % kinds.length];
    const x = rng.range(90, CONFIG.width - 90);
    const y = rng.range(110, CONFIG.height - 120);
    if (Math.hypot(x - game.player.x, y - game.player.y) < 180) continue;
    const e = new Enemy(kind, x, y, 1 + (game.wave - 1) * 0.06);
    e.spawnT = 0;
    e.wobble = rng.next() * 6;
    game.enemies.push(e);
  }
}

function scatterShards(game, rng, count, nearEnemy) {
  for (let i = 0; i < count; i++) {
    let x;
    let y;
    if (nearEnemy && game.enemies.length > 0) {
      const e = game.enemies[i % game.enemies.length];
      x = e.x + rng.range(-90, 90);
      y = e.y + rng.range(-70, 70);
    } else {
      x = rng.range(90, CONFIG.width - 90);
      y = rng.range(120, CONFIG.height - 100);
    }
    x = Math.max(30, Math.min(CONFIG.width - 30, x));
    y = Math.max(30, Math.min(CONFIG.height - 30, y));
    const s = new Shard(x, y, rng);
    s.vx = 0;
    s.vy = 0;
    s.life = 8;
    game.shards.push(s);
  }
}

export function applyShot(game, shot) {
  const rng = new Random(20261202);
  if (shot === 'title') {
    game.phase = 'title';
    game.titleT = 0;
    return;
  }
  game.phase = 'play';
  game.paused = false;
  if (shot === 'play') {
    // Wave 2, mid-fight: a chaser closing in, shards on the field, combo hot.
    game.wave = 2;
    game.score = 2450;
    game.lives = 3;
    game.combo = 7;
    game.multiplier = 3;
    game.comboT = 2.4;
    game.player.x = 640;
    game.player.y = 400;
    game.player.angle = -0.5;
    game.player.invulnerableT = 0; // never stage the ship mid-blink
    scatterEnemies(game, rng, 6, ['drifter', 'chaser', 'weaver', 'chaser', 'drifter', 'weaver']);
    scatterShards(game, rng, 7, true);
    game.enemiesLeft = game.enemies.length;
    game.particles.floatText(640, 300, '+750', '#ffd23e', 20);
    return;
  }
  if (shot === 'wave') {
    // Wave 5, the arena at its busiest: weavers firing, a charged shard
    // glowing red beside a chaser, combo at x6, one life lost.
    game.wave = 5;
    game.score = 12850;
    game.lives = 2;
    game.combo = 15;
    game.multiplier = 6;
    game.comboT = 2.8;
    game.player.x = 560;
    game.player.y = 480;
    game.player.angle = -1.2;
    game.player.invulnerableT = 0; // never stage the ship mid-blink
    game.player.dashCooldown = 0.6;
    scatterEnemies(game, rng, 11, ['weaver', 'chaser', 'drifter', 'chaser', 'weaver', 'chaser', 'drifter', 'weaver', 'chaser', 'drifter', 'chaser']);
    scatterShards(game, rng, 9, true);
    game.enemiesLeft = game.enemies.length;
    game.banner = { text: 'WAVE 5', sub: 'the swarm is getting faster', t: 99 };
    return;
  }
  if (shot === 'gameover') {
    // The end of a run: final score, the death reason, the run's numbers.
    game.phase = 'over';
    game.wave = 6;
    game.score = 18400;
    game.best = 18400;
    game.lives = 0;
    game.kills = 47;
    game.shardsCollected = 63;
    game.nearMisses = 9;
    game.enemiesLeft = 3; // HUD behind the overlay reads "3 hostiles left"
    game.deathReason = 'RAMMED BY A CHASER';
    return;
  }
}
