// All drawing: the neon arena, the starfield, every entity, the HUD
// (score top-centre, lives top-left, wave top-right), banners, and the
// title / pause / game-over screens. Nothing here changes game state.
import { CONFIG } from './config.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    // A fixed starfield, drawn once per frame from a seeded list.
    this.stars = [];
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 140; i++) {
      this.stars.push({
        x: rnd() * CONFIG.width,
        y: rnd() * CONFIG.height,
        r: 0.6 + rnd() * 1.8,
        tw: rnd() * TAU,
        depth: 0.3 + rnd() * 0.7,
      });
    }
  }

  draw(game) {
    const ctx = this.ctx;
    this.drawBackground(game.time);
    if (game.phase === 'title') {
      this.drawDemoWorld(game);
      this.drawTitle(game);
      return;
    }
    this.drawShards(game);
    this.drawEnemies(game);
    this.drawBullets(game);
    this.drawPlayer(game);
    this.drawParticles(game);
    this.drawHud(game);
    if (game.banner && game.banner.t > 0) this.drawBanner(game);
    if (game.paused) this.drawPaused();
    if (game.phase === 'over') this.drawGameOver(game);
  }

  drawBackground(time) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
    g.addColorStop(0, '#0a0e2a');
    g.addColorStop(0.55, '#070a1a');
    g.addColorStop(1, '#12082a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    // Twinkling stars.
    for (const s of this.stars) {
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.4 * s.depth + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cfe0ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Faint grid so motion reads at a glance.
    ctx.strokeStyle = CONFIG.colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 80; x < CONFIG.width; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CONFIG.height);
    }
    for (let y = 80; y < CONFIG.height; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(CONFIG.width, y);
    }
    ctx.stroke();

    // Arena border.
    ctx.strokeStyle = 'rgba(57, 213, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, CONFIG.width - 8, CONFIG.height - 8);
  }

  // On the title screen the demo plays behind a dim veil.
  drawDemoWorld(game) {
    this.drawShards(game);
    this.drawEnemies(game);
    this.drawBullets(game);
    this.drawPlayer(game);
    this.drawParticles(game);
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  }

  drawPlayer(game) {
    const ctx = this.ctx;
    const p = game.player;
    if (!p.alive || game.phase === 'over') return;
    // Engine trail.
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i];
      const f = i / p.trail.length;
      ctx.globalAlpha = f * 0.35;
      ctx.fillStyle = '#39d5ff';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 3 + f * 5, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Blink while invulnerable after a respawn or a dash.
    if (p.invulnerableT > 0 && Math.floor(game.time * 14) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    // The spark-ship: a bold cyan dart with a white core.
    ctx.fillStyle = '#39d5ff';
    ctx.strokeStyle = '#eaf2ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -12);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Dash cooldown ring under the ship.
    if (!p.dashReady) {
      const frac = 1 - p.dashCooldown / CONFIG.player.dashCooldown;
      ctx.strokeStyle = 'rgba(57, 213, 255, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 8, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
      ctx.stroke();
    }
  }

  drawEnemies(game) {
    const ctx = this.ctx;
    for (const e of game.enemies) {
      const scale = e.spawnT > 0 ? 1 - e.spawnT / 0.35 : 1;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.scale(scale, scale);
      ctx.rotate(e.angle);
      if (e.flashT > 0) ctx.fillStyle = '#ffffff';
      else ctx.fillStyle = e.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      if (e.kind === 'drifter') {
        // Spiked mine: a circle with teeth — slow, obvious, pink.
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU;
          const r = i % 2 === 0 ? e.radius + 7 : e.radius - 2;
          ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1a0512';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, TAU);
        ctx.fill();
      } else if (e.kind === 'chaser') {
        // Arrowhead hunter — always points at the ship, orange.
        ctx.beginPath();
        ctx.moveTo(e.radius + 6, 0);
        ctx.lineTo(-e.radius, -e.radius * 0.8);
        ctx.lineTo(-e.radius * 0.4, 0);
        ctx.lineTo(-e.radius, e.radius * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(4, 0, 3.5, 0, TAU);
        ctx.fill();
      } else {
        // Weaver: a rotating purple diamond that shoots orbs.
        ctx.rotate(game.time * 1.5);
        ctx.beginPath();
        ctx.moveTo(0, -e.radius - 4);
        ctx.lineTo(e.radius, 0);
        ctx.lineTo(0, e.radius + 4);
        ctx.lineTo(-e.radius, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // Hit-point pips for the tougher kinds.
      if (e.maxHp > 1 && e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < e.maxHp; i++) {
          ctx.beginPath();
          ctx.arc(e.x - (e.maxHp - 1) * 5 + i * 10, e.y - e.radius - 12, 3, 0, TAU);
          ctx.fillStyle = i < e.hp ? '#ffffff' : 'rgba(255,255,255,0.25)';
          ctx.fill();
        }
      }
    }
  }

  drawBullets(game) {
    const ctx = this.ctx;
    for (const b of game.bullets) {
      ctx.strokeStyle = '#7df3ff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3, 0, TAU);
      ctx.fill();
    }
    for (const o of game.orbs) {
      ctx.fillStyle = '#b46bff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.radius, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(o.x, o.y, 3, 0, TAU);
      ctx.fill();
    }
  }

  drawShards(game) {
    const ctx = this.ctx;
    for (const s of game.shards) {
      const blink = s.life < 2 ? (Math.floor(game.time * 8) % 2 === 0 ? 0.35 : 1) : 1;
      const pulse = 1 + 0.25 * Math.sin(s.pulse);
      const r = s.radius * pulse;
      ctx.globalAlpha = blink;
      if (s.charged) {
        // Charged shards burn red with a danger ring: 5x, but an enemy is near.
        ctx.strokeStyle = 'rgba(255, 77, 109, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r + 9, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = '#ff4d6d';
      } else {
        ctx.fillStyle = '#ffd23e';
      }
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.pulse * 0.4);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.7, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  drawParticles(game) {
    const ctx = this.ctx;
    for (const p of game.particles.list) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of game.particles.texts) {
      ctx.globalAlpha = Math.min(1, t.life / 0.5);
      ctx.font = `bold ${t.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  drawHud(game) {
    const ctx = this.ctx;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Top-left corner: lives as ship icons + a "LIVES" label.
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.hudDim;
    ctx.fillText('LIVES', 20, 34);
    for (let i = 0; i < CONFIG.player.lives; i++) {
      const x = 24 + i * 30;
      const y = 58;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = i < game.lives ? '#39d5ff' : 'rgba(143, 163, 217, 0.25)';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Top-centre: the score, big and impossible to miss.
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.hudDim;
    ctx.fillText('SCORE', CONFIG.width / 2, 34);
    ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.hud;
    ctx.fillText(String(game.score).padStart(6, '0'), CONFIG.width / 2, 72);

    // Combo meter under the score.
    if (game.multiplier > 1) {
      ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = game.multiplier >= 5 ? '#ff4d6d' : '#ffd23e';
      ctx.fillText(`COMBO x${game.multiplier}`, CONFIG.width / 2, 100);
      const w = 120 * (game.comboT / CONFIG.combo.window);
      ctx.fillStyle = 'rgba(255, 210, 62, 0.35)';
      ctx.fillRect(CONFIG.width / 2 - 60, 108, 120, 5);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(CONFIG.width / 2 - 60, 108, Math.max(0, w), 5);
    }

    // Top-right corner: the wave number.
    ctx.textAlign = 'right';
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.hudDim;
    ctx.fillText('WAVE', CONFIG.width - 20, 34);
    ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.hud;
    ctx.fillText(String(Math.max(1, game.wave)), CONFIG.width - 20, 72);
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.hudDim;
    const left = game.enemiesLeft + game.spawnQueue.length;
    ctx.fillText(left > 0 ? `${left} hostiles left` : 'wave clear!', CONFIG.width - 20, 96);

    // Bottom hint line, quiet.
    ctx.textAlign = 'center';
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(143, 163, 217, 0.7)';
    ctx.fillText('WASD move · mouse aim · hold click to fire · SPACE dash · P pause · M mute', CONFIG.width / 2, CONFIG.height - 14);
  }

  drawBanner(game) {
    const ctx = this.ctx;
    const b = game.banner;
    const alpha = Math.min(1, b.t / 0.4);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf2ff';
    ctx.shadowColor = '#39d5ff';
    ctx.shadowBlur = 24;
    ctx.fillText(b.text, CONFIG.width / 2, 240);
    ctx.shadowBlur = 0;
    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8fa3d9';
    ctx.fillText(b.sub, CONFIG.width / 2, 276);
    ctx.globalAlpha = 1;
  }

  drawTitle(game) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#39d5ff';
    ctx.shadowBlur = 30;
    ctx.font = 'bold 92px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf2ff';
    ctx.fillText('NOVA DRIFT', CONFIG.width / 2, 190);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#39d5ff';
    ctx.fillText('BLAST THE SWARM · HARVEST THE STARS · DARE THE RED SHARDS', CONFIG.width / 2, 232);

    // How-to card.
    ctx.fillStyle = 'rgba(7, 10, 26, 0.78)';
    ctx.strokeStyle = 'rgba(57, 213, 255, 0.4)';
    ctx.lineWidth = 1.5;
    const cw = 620;
    const ch = 218;
    const cx = (CONFIG.width - cw) / 2;
    const cy = 280;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, ch, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    const lines = [
      ['WASD / ARROWS', 'fly the spark-ship'],
      ['MOUSE + HOLD CLICK', 'aim and fire plasma'],
      ['SPACE', 'dash through danger (brief shield)'],
      ['STAR SHARDS', 'chain pickups to raise your combo to x8'],
      ['RED SHARDS', 'worth 5x — but an enemy is right there'],
    ];
    lines.forEach(([k, v], i) => {
      const y = cy + 38 + i * 34;
      ctx.fillStyle = '#39d5ff';
      ctx.fillText(k, cx + 28, y);
      ctx.fillStyle = '#c7d4f2';
      ctx.font = '18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(v, cx + 250, y);
      ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
    });

    ctx.textAlign = 'center';
    const blink = Math.floor(game.time * 2) % 2 === 0;
    if (blink) {
      ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffd23e';
      ctx.fillText('PRESS ENTER TO FLY', CONFIG.width / 2, 560);
    }
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8fa3d9';
    ctx.fillText('3 ships · waves get faster and meaner · the demo flies itself if you wait', CONFIG.width / 2, 596);
    if (game.best > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`BEST SCORE ${game.best}`, CONFIG.width / 2, 628);
    }
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4, 6, 18, 0.6)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 56px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf2ff';
    ctx.fillText('PAUSED', CONFIG.width / 2, 340);
    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8fa3d9';
    ctx.fillText('P to resume · ENTER to restart', CONFIG.width / 2, 380);
  }

  drawGameOver(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4, 6, 18, 0.72)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 72px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ff4d6d';
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 26;
    ctx.fillText('GAME OVER', CONFIG.width / 2, 210);
    ctx.shadowBlur = 0;
    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#c7d4f2';
    ctx.fillText(game.deathReason || 'THE SWARM GOT YOU', CONFIG.width / 2, 250);

    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.hudDim;
    ctx.fillText('FINAL SCORE', CONFIG.width / 2, 320);
    ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(String(game.score), CONFIG.width / 2, 388);

    // The run's numbers, so the loss still tells a story.
    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf2ff';
    const stats = `WAVE ${game.wave}  ·  ${game.kills} kills  ·  ${game.shardsCollected} shards  ·  ${game.nearMisses} near-misses`;
    ctx.fillText(stats, CONFIG.width / 2, 440);
    if (game.score >= game.best && game.score > 0) {
      ctx.fillStyle = '#39d5ff';
      ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('★ NEW BEST SCORE ★', CONFIG.width / 2, 478);
    }
    const blink = Math.floor(game.time * 2) % 2 === 0;
    if (blink) {
      ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffd23e';
      ctx.fillText('PRESS ENTER TO FLY AGAIN', CONFIG.width / 2, 556);
    }
  }
}
