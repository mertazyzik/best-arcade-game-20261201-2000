// NOVA DRIFT — bootstrap: canvas setup, the 60fps loop, resize-to-fit, and
// the ?shot= staging hook for screenshots. Test hooks live on
// window.__nova so a headless playtest can drive the game.
import { CONFIG } from './config.js';
import { Input } from './input.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CONFIG.width;
canvas.height = CONFIG.height;

const input = new Input(canvas);
const game = new Game(input);
const renderer = new Renderer(canvas);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.width, window.innerHeight / CONFIG.height);
  canvas.style.width = `${Math.floor(CONFIG.width * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Screenshot staging: ?shot=title|play|wave|gameover poses the game, then
// the frame freezes a moment later so the shot is stable.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let frozen = false;
if (shot) {
  applyShot(game, shot);
  if (shot !== 'title') {
    // Let one frame of particles and the banner settle, then hold still.
    setTimeout(() => {
      frozen = true;
    }, 450);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    game.update(dt);
    input.endFrame();
  }
  renderer.draw(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless playtest hooks (also handy while tuning in the browser).
window.__nova = {
  game,
  input,
  start: () => game.startGame(),
  state: () => ({
    phase: game.phase,
    score: game.score,
    lives: game.lives,
    wave: game.wave,
    enemies: game.enemies.length,
    shards: game.shards.length,
    bullets: game.bullets.length,
    multiplier: game.multiplier,
  }),
};
