// Particles and floating score text: explosions, sparks, engine embers and
// the "+250" popups that tell the player exactly what just paid off.
export class Particles {
  constructor() {
    this.list = []; // {x, y, vx, vy, life, maxLife, size, color}
    this.texts = []; // {x, y, text, life, color, size}
  }

  burst(x, y, color, count = 18, speed = 260) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.9);
      this.list.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.5 + Math.random() * 0.45,
        maxLife: 0.95,
        size: 2 + Math.random() * 4,
        color,
      });
    }
  }

  sparks(x, y, color, count = 6) {
    this.burst(x, y, color, count, 160);
  }

  floatText(x, y, text, color = '#eaf2ff', size = 18) {
    this.texts.push({ x, y, text, life: 1.1, color, size });
  }

  update(dt) {
    for (const p of this.list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - Math.min(1, dt * 3);
      p.vy *= 1 - Math.min(1, dt * 3);
      p.life -= dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
    for (const t of this.texts) {
      t.y -= 42 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
  }
}
