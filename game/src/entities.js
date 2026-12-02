// Entities: the player ship, the three enemy kinds, plasma bolts, enemy
// orbs and star shards. Pure movement and state — collisions and scoring
// live in game.js, drawing lives in render.js.
import { CONFIG } from './config.js';

const TAU = Math.PI * 2;

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2; // aims where the mouse points
    this.radius = CONFIG.player.radius;
    this.fireT = 0;
    this.dashT = 0; // time left dashing
    this.dashCooldown = 0;
    this.invulnerableT = CONFIG.player.respawnInvulnerable;
    this.trail = []; // recent positions, drawn as an engine trail
    this.alive = true;
  }

  // Steer toward the move vector; a dash overrides velocity while it lasts.
  steer(mx, my, dt) {
    if (this.dashT > 0) {
      this.dashT -= dt;
      return;
    }
    const speed = CONFIG.player.speed;
    const len = Math.hypot(mx, my) || 1;
    const tx = (mx / len) * speed;
    const ty = (my / len) * speed;
    // Smooth acceleration so the ship feels weighty but answers same-frame.
    this.vx += (tx - this.vx) * Math.min(1, dt * 14);
    this.vy += (ty - this.vy) * Math.min(1, dt * 14);
  }

  startDash(mx, my) {
    if (this.dashCooldown > 0 || this.dashT > 0) return false;
    let dx = mx;
    let dy = my;
    if (Math.hypot(dx, dy) < 0.1) {
      dx = Math.cos(this.angle);
      dy = Math.sin(this.angle);
    }
    const len = Math.hypot(dx, dy);
    this.vx = (dx / len) * CONFIG.player.dashSpeed;
    this.vy = (dy / len) * CONFIG.player.dashSpeed;
    this.dashT = CONFIG.player.dashTime;
    this.dashCooldown = CONFIG.player.dashCooldown;
    this.invulnerableT = Math.max(this.invulnerableT, CONFIG.player.dashTime + 0.05);
    return true;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(this.radius, Math.min(CONFIG.width - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(CONFIG.height - this.radius, this.y));
    if (this.fireT > 0) this.fireT -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.invulnerableT > 0) this.invulnerableT -= dt;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 14) this.trail.shift();
  }

  get dashReady() {
    return this.dashCooldown <= 0;
  }
}

let enemyId = 0;

export class Enemy {
  constructor(kind, x, y, speedScale = 1) {
    const spec = CONFIG.enemies[kind];
    this.id = enemyId++;
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.speed = spec.speed * speedScale;
    this.radius = spec.radius;
    this.score = spec.score;
    this.color = spec.color;
    this.angle = Math.random() * TAU;
    this.wobble = Math.random() * TAU; // weaver sine phase
    this.shotT = CONFIG.weaverShotCooldown * (0.5 + Math.random());
    this.nearMissed = false; // already paid a near-miss for this enemy
    this.flashT = 0; // white flash on hit
    this.spawnT = 0.35; // scales in on spawn, cannot collide yet
  }

  update(dt, player) {
    if (this.spawnT > 0) this.spawnT -= dt;
    if (this.flashT > 0) this.flashT -= dt;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (this.kind === 'drifter') {
      // Slow wander: drifts toward the player, lazy and readable.
      this.x += (dx / dist) * this.speed * 0.55 * dt;
      this.y += (dy / dist) * this.speed * 0.55 * dt;
      this.angle += dt * 0.6;
    } else if (this.kind === 'chaser') {
      // Homes in, faster the closer it gets — the nearest threat.
      const urgency = 1 + Math.max(0, 1 - dist / 320) * 0.5;
      this.x += (dx / dist) * this.speed * urgency * dt;
      this.y += (dy / dist) * this.speed * urgency * dt;
      this.angle = Math.atan2(dy, dx);
    } else if (this.kind === 'weaver') {
      // Sine-weaves across the arena and fires slow orbs at the player.
      this.wobble += dt * 3.2;
      const px = -dy / dist; // perpendicular
      const py = dx / dist;
      this.x += ((dx / dist) * 0.5 + px * Math.sin(this.wobble) * 0.9) * this.speed * dt;
      this.y += ((dy / dist) * 0.5 + py * Math.sin(this.wobble) * 0.9) * this.speed * dt;
      this.angle = Math.atan2(dy, dx);
      this.shotT -= dt;
    }
    this.x = Math.max(this.radius, Math.min(CONFIG.width - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(CONFIG.height - this.radius, this.y));
  }

  get wantsToShoot() {
    return this.kind === 'weaver' && this.shotT <= 0 && this.spawnT <= 0;
  }

  resetShotTimer() {
    this.shotT = CONFIG.weaverShotCooldown * (0.8 + Math.random() * 0.5);
  }
}

export class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * CONFIG.player.bulletSpeed;
    this.vy = Math.sin(angle) * CONFIG.player.bulletSpeed;
    this.radius = CONFIG.player.bulletRadius;
    this.life = 1.1; // seconds before it fizzles
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }

  get dead() {
    return (
      this.life <= 0 ||
      this.x < -20 || this.x > CONFIG.width + 20 ||
      this.y < -20 || this.y > CONFIG.height + 20
    );
  }
}

export class EnemyOrb {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * CONFIG.enemyOrbSpeed;
    this.vy = Math.sin(angle) * CONFIG.enemyOrbSpeed;
    this.radius = CONFIG.enemyOrbRadius;
    this.life = 6;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }

  get dead() {
    return (
      this.life <= 0 ||
      this.x < -30 || this.x > CONFIG.width + 30 ||
      this.y < -30 || this.y > CONFIG.height + 30
    );
  }
}

export class Shard {
  constructor(x, y, rng) {
    this.x = x;
    this.y = y;
    const a = rng ? rng.next() * TAU : Math.random() * TAU;
    const sp = rng ? rng.range(40, 120) : 40 + Math.random() * 80;
    this.vx = Math.cos(a) * sp;
    this.vy = Math.sin(a) * sp;
    this.radius = CONFIG.shard.radius;
    this.life = CONFIG.shard.lifetime;
    this.charged = false; // recomputed every frame in game.js
    this.pulse = Math.random() * TAU;
  }

  update(dt, player) {
    this.life -= dt;
    this.pulse += dt * 6;
    // Magnet: shards drift toward the ship when it comes close.
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < CONFIG.shard.magnetRadius) {
      const pull = (1 - dist / CONFIG.shard.magnetRadius) * 520;
      this.vx += (dx / dist) * pull * dt;
      this.vy += (dy / dist) * pull * dt;
    }
    this.vx *= 1 - Math.min(1, dt * 2.2);
    this.vy *= 1 - Math.min(1, dt * 2.2);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(10, Math.min(CONFIG.width - 10, this.x));
    this.y = Math.max(10, Math.min(CONFIG.height - 10, this.y));
  }

  get dead() {
    return this.life <= 0;
  }
}
