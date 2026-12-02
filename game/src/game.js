// NOVA DRIFT — the game itself: phases (title / play / over), the update
// loop, collisions, the combo and risk-reward scoring, wave flow, lives and
// the reason for every death. Rendering lives in render.js; this file only
// decides what happens.
import { CONFIG } from './config.js';
import { Random } from './random.js';
import { Player, Enemy, Bullet, EnemyOrb, Shard } from './entities.js';
import { Particles } from './particles.js';
import { SoundBank } from './audio.js';
import { buildWave, waveEnemyCount } from './waves.js';

export class Game {
  constructor(input) {
    this.input = input;
    this.sounds = new SoundBank();
    this.rng = new Random((Math.random() * 1e9) | 0);
    this.particles = new Particles();
    this.phase = 'title'; // 'title' | 'play' | 'over'
    this.paused = false;
    this.time = 0;
    this.titleT = 0; // seconds on the title screen (drives the demo)
    this.reset();
  }

  reset() {
    this.player = new Player(CONFIG.width / 2, CONFIG.height / 2 + 60);
    this.enemies = [];
    this.bullets = [];
    this.orbs = [];
    this.shards = [];
    this.score = 0;
    this.best = this.best || 0;
    this.lives = CONFIG.player.lives;
    this.wave = 0;
    this.combo = 0;
    this.comboT = 0;
    this.multiplier = 1;
    this.spawnQueue = [];
    this.spawnT = 0;
    this.enemiesLeft = 0; // spawned + queued, still to clear
    this.banner = null; // {text, sub, t}
    this.deathReason = '';
    this.kills = 0;
    this.shardsCollected = 0;
    this.nearMisses = 0;
    this.paused = false;
    this.time = 0;
    this.demo = false;
  }

  startGame() {
    this.input.clearVirtual();
    this.demo = false;
    this.reset();
    this.phase = 'play';
    this.nextWave();
    this.sounds.waveStart();
  }

  nextWave() {
    this.wave += 1;
    this.spawnQueue = buildWave(this.wave, this.rng, this.player);
    this.spawnT = 0;
    this.enemiesLeft = this.spawnQueue.length;
    const total = waveEnemyCount(this.wave);
    this.banner = {
      text: `WAVE ${this.wave}`,
      sub: `${total} hostiles inbound — grab charged shards for 5x`,
      t: 2.2,
    };
    this.sounds.waveStart();
  }

  // ---- scoring: every point flows through here, so the combo math is one place ----
  addScore(base, x, y, label) {
    const gained = base * this.multiplier;
    this.score += gained;
    this.particles.floatText(x, y, `+${gained}`, '#ffd23e', 18);
    if (label) this.particles.floatText(x, y - 22, label, '#8fa3d9', 13);
    return gained;
  }

  collectShard(shard) {
    this.shardsCollected += 1;
    this.combo += 1;
    this.comboT = CONFIG.combo.window;
    this.multiplier = Math.min(CONFIG.combo.maxMultiplier, 1 + Math.floor(this.combo / 3));
    const value = shard.charged ? CONFIG.shard.chargedValue : CONFIG.shard.baseValue;
    this.addScore(value, shard.x, shard.y, shard.charged ? 'CHARGED 5x!' : null);
    if (shard.charged) this.sounds.pickupCharged(this.combo);
    else this.sounds.pickup(this.combo);
    this.particles.sparks(shard.x, shard.y, shard.charged ? '#ff4d6d' : '#ffd23e', 8);
  }

  killEnemy(enemy) {
    this.kills += 1;
    this.addScore(enemy.score, enemy.x, enemy.y, enemy.kind.toUpperCase());
    this.particles.burst(enemy.x, enemy.y, enemy.color, enemy.kind === 'weaver' ? 26 : 18, 300);
    this.sounds.explosion(enemy.kind === 'weaver');
    // A kill drops 1-2 shards; weavers always drop 2.
    const drops = enemy.kind === 'weaver' ? 2 : 1 + (this.rng.next() < 0.35 ? 1 : 0);
    for (let i = 0; i < drops; i++) {
      this.shards.push(new Shard(enemy.x, enemy.y, this.rng));
    }
    this.enemiesLeft -= 1;
  }

  // The player dies. The reason names the killer, so the death is never a mystery.
  killPlayer(reason) {
    if (this.player.invulnerableT > 0) return;
    // In the title-screen demo the ship just respawns: the demo never ends.
    if (this.demo) {
      this.particles.burst(this.player.x, this.player.y, '#39d5ff', 40, 420);
      this.sounds.playerHit();
      this.player = new Player(CONFIG.width / 2, CONFIG.height / 2);
      return;
    }
    this.lives -= 1;
    this.deathReason = reason;
    this.particles.burst(this.player.x, this.player.y, '#39d5ff', 40, 420);
    this.particles.burst(this.player.x, this.player.y, '#ffffff', 16, 260);
    this.sounds.playerHit();
    this.combo = 0;
    this.multiplier = 1;
    this.comboT = 0;
    if (this.lives <= 0) {
      this.phase = 'over';
      this.best = Math.max(this.best, this.score);
      this.sounds.gameOver();
      return;
    }
    // Respawn at the centre with a shield, and clear nearby bullets so the
    // player is never killed twice by the same volley.
    this.player = new Player(CONFIG.width / 2, CONFIG.height / 2);
    this.orbs = this.orbs.filter((o) => Math.hypot(o.x - this.player.x, o.y - this.player.y) > 220);
    this.banner = { text: 'SHIP LOST', sub: reason, t: 1.8 };
  }

  // ---- input: movement, aim, fire, dash ----
  readMove() {
    const v = this.input.virtual;
    if (v) return v.move;
    const i = this.input;
    let x = 0;
    let y = 0;
    if (i.held('KeyA', 'ArrowLeft')) x -= 1;
    if (i.held('KeyD', 'ArrowRight')) x += 1;
    if (i.held('KeyW', 'ArrowUp')) y -= 1;
    if (i.held('KeyS', 'ArrowDown')) y += 1;
    return { x, y };
  }

  readAim() {
    const v = this.input.virtual;
    if (v) return v.aim;
    return this.input.mouse;
  }

  readFiring() {
    const v = this.input.virtual;
    if (v) return v.firing;
    return this.input.mouse.down;
  }

  // ---- per-frame update ----
  update(dt) {
    this.time += dt;
    if (this.banner && this.banner.t > 0) this.banner.t -= dt;
    this.particles.update(dt);

    if (this.phase === 'title') {
      this.titleT += dt;
      if (this.titleT > 14 && !this.demo) this.startDemo();
      if (this.input.wasPressed('Enter', 'Space')) {
        this.sounds.ensure();
        this.startGame();
      }
      return;
    }
    if (this.phase === 'over') {
      if (this.input.wasPressed('Enter', 'KeyR', 'Space')) this.startGame();
      return;
    }

    // In play.
    if (this.input.wasPressed('KeyP', 'Escape')) this.paused = !this.paused;
    if (this.paused) return;
    if (this.input.wasPressed('KeyM')) this.sounds.toggleMute();
    if (this.demo) {
      this.demoStep(dt);
      if (this.input.wasPressed('Enter')) {
        this.stopDemo();
        this.startGame();
        return;
      }
    }

    const p = this.player;
    const move = this.readMove();
    const aim = this.readAim();
    p.angle = Math.atan2(aim.y - p.y, aim.x - p.x);

    if (this.input.wasPressed('Space', 'ShiftLeft', 'ShiftRight') || (this.input.virtual && this.input.virtual.dash)) {
      if (p.startDash(move.x, move.y)) this.sounds.dash();
    }
    p.steer(move.x, move.y, dt);
    p.update(dt);

    // Fire toward the mouse while held.
    if (this.readFiring() && p.fireT <= 0 && p.dashT <= 0) {
      p.fireT = CONFIG.player.fireCooldown;
      const nx = p.x + Math.cos(p.angle) * (p.radius + 8);
      const ny = p.y + Math.sin(p.angle) * (p.radius + 8);
      this.bullets.push(new Bullet(nx, ny, p.angle));
      this.sounds.shoot();
    }

    // Combo decay.
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) {
        this.combo = 0;
        this.multiplier = 1;
      }
    }

    // Trickle the wave's spawn queue in.
    if (this.spawnQueue.length > 0) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        const s = this.spawnQueue.shift();
        this.enemies.push(new Enemy(s.kind, s.x, s.y, s.speedScale));
        this.spawnT = s.delay || 0.5;
      }
    }

    for (const e of this.enemies) {
      e.update(dt, p);
      if (e.wantsToShoot) {
        e.resetShotTimer();
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        this.orbs.push(new EnemyOrb(e.x, e.y, a));
      }
    }
    for (const b of this.bullets) b.update(dt);
    for (const o of this.orbs) o.update(dt);
    for (const s of this.shards) {
      s.update(dt, p);
      // A shard is charged (5x) while any live enemy is close to it —
      // grabbing it means flying into danger.
      s.charged = this.enemies.some(
        (e) => e.spawnT <= 0 && Math.hypot(e.x - s.x, e.y - s.y) < CONFIG.shard.chargedRadius,
      );
    }
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.orbs = this.orbs.filter((o) => !o.dead);
    this.shards = this.shards.filter((s) => !s.dead);

    this.collideBullets();
    this.collidePlayer();
    this.collectShards();

    // Wave cleared: bonus, then the next wave.
    if (this.enemiesLeft <= 0 && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      const bonus = CONFIG.wave.clearBonus * this.wave;
      this.score += bonus;
      this.particles.floatText(p.x, p.y - 40, `WAVE CLEAR +${bonus}`, '#39d5ff', 22);
      this.nextWave();
    }
  }

  collideBullets() {
    for (const b of this.bullets) {
      for (const e of this.enemies) {
        if (e.spawnT > 0) continue;
        const rr = e.radius + b.radius;
        if (Math.hypot(e.x - b.x, e.y - b.y) < rr) {
          b.life = 0;
          e.hp -= 1;
          e.flashT = 0.12;
          this.particles.sparks(b.x, b.y, '#ffffff', 4);
          if (e.hp <= 0) this.killEnemy(e);
          break;
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  collidePlayer() {
    const p = this.player;
    if (p.invulnerableT > 0) return;
    for (const e of this.enemies) {
      if (e.spawnT > 0) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist < e.radius + p.radius) {
        this.killPlayer(`RAMMED BY A ${e.kind.toUpperCase()}`);
        return;
      }
      // Near-miss: an enemy sweeping past at speed pays for the nerve.
      if (!e.nearMissed && dist < CONFIG.nearMissRadius + e.radius && dist > e.radius + p.radius) {
        e.nearMissed = true;
        this.nearMisses += 1;
        this.addScore(CONFIG.nearMissValue, p.x, p.y - 24, 'CLOSE!');
        this.sounds.nearMiss();
      }
    }
    for (const o of this.orbs) {
      if (Math.hypot(o.x - p.x, o.y - p.y) < o.radius + p.radius) {
        o.life = 0;
        this.killPlayer('CAUGHT BY A WEAVER ORB');
        return;
      }
    }
    this.orbs = this.orbs.filter((o) => o.life > 0);
  }

  collectShards() {
    const p = this.player;
    for (const s of this.shards) {
      if (Math.hypot(s.x - p.x, s.y - p.y) < s.radius + p.radius + 4) {
        s.life = 0;
        this.collectShard(s);
      }
    }
    this.shards = this.shards.filter((s) => s.life > 0);
  }

  // ---- demo autopilot: the title screen plays itself after 14 idle seconds ----
  startDemo() {
    this.demo = true;
    this.reset();
    this.phase = 'play';
    this.demo = true;
    this.nextWave();
    this._demoT = 0;
  }

  stopDemo() {
    this.demo = false;
    this.input.clearVirtual();
    this.phase = 'title';
    this.titleT = 0;
    this.reset();
  }

  // Simple autopilot: drift toward the nearest shard, shoot at the nearest
  // enemy, dash away when one gets too close. Only used on the title screen.
  demoStep(dt) {
    this._demoT = (this._demoT || 0) + dt;
    const p = this.player;
    let target = null;
    let bestDist = Infinity;
    for (const s of this.shards) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bestDist) { bestDist = d; target = s; }
    }
    let threat = null;
    let threatDist = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < threatDist) { threatDist = d; threat = e; }
    }
    let move = { x: 0, y: 0 };
    let aim = { x: p.x, y: p.y - 100 };
    if (threat && threatDist < 130) {
      // Flee: move directly away from the threat.
      move = { x: p.x - threat.x, y: p.y - threat.y };
      const len = Math.hypot(move.x, move.y) || 1;
      move = { x: move.x / len, y: move.y / len };
    } else if (target) {
      move = { x: target.x - p.x, y: target.y - p.y };
      const len = Math.hypot(move.x, move.y) || 1;
      move = { x: move.x / len, y: move.y / len };
    } else {
      move = { x: Math.cos(this._demoT * 0.7), y: Math.sin(this._demoT * 0.5) };
    }
    if (threat) aim = { x: threat.x, y: threat.y };
    else if (target) aim = { x: target.x, y: target.y };
    const firing = !!threat;
    const dash = threat && threatDist < 70 && p.dashReady;
    this.input.setVirtual(move, aim, firing);
    if (dash) this.input.virtual.dash = true;
    else if (this.input.virtual) this.input.virtual.dash = false;
  }
}
