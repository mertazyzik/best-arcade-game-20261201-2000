// Keyboard + mouse input. Tracks held keys, edge-triggered presses, and the
// mouse position in game coordinates (the canvas is scaled to fit the
// window, so mouse pixels are mapped back into the 1280x720 arena).
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed once per frame
    this.mouse = { x: 640, y: 360, down: false };
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
    };
    this._onMouseDown = (e) => {
      if (e.button === 0) this.mouse.down = true;
      this._onMouseMove(e);
    };
    this._onMouseUp = (e) => {
      if (e.button === 0) this.mouse.down = false;
    };
    this._onBlur = () => {
      this.keys.clear();
      this.mouse.down = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('blur', this._onBlur);
  }

  // True while any of the codes is held down.
  held(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  // True once, on the frame the key went down. Consumed by the caller.
  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  endFrame() {
    this.pressed.clear();
  }

  // Virtual input for the demo autopilot and the screenshot stager: the
  // game reads these instead of the real keys when they are set.
  setVirtual(move, aim, firing) {
    this.virtual = { move, aim, firing };
  }

  clearVirtual() {
    this.virtual = null;
  }
}
