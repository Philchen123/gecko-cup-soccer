// Keyboard + mouse input. Tracks held keys, cursor position in canvas
// coordinates, and one-shot actions (shoot / pass consumed once per press).
export class Controls {
  constructor(canvas, onClick) {
    this.keys = new Set();
    this.shootQueued = false;
    this.passQueued = false;
    this.clickPoint = null;
    this.mouse = { x: canvas.width / 2, y: canvas.height / 2, inside: false };
    this.onClick = onClick;

    const toCanvas = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      };
    };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key === ' ') this.shootQueued = true;
      if (e.key.toLowerCase() === 'x') this.passQueued = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));

    canvas.addEventListener('mousemove', (e) => {
      const pt = toCanvas(e);
      this.mouse.x = pt.x;
      this.mouse.y = pt.y;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => {
      this.mouse.inside = false;
    });
    canvas.addEventListener('mousedown', (e) => {
      const pt = toCanvas(e);
      this.mouse.x = pt.x;
      this.mouse.y = pt.y;
      this.mouse.inside = true;
      this.clickPoint = pt;
      if (this.onClick) this.onClick(pt.x, pt.y);
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  moveVector() {
    let mx = 0;
    let my = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
    const len = Math.hypot(mx, my) || 1;
    return { mx: mx / len, my: my / len, sprint: this.keys.has('shift') };
  }

  takeActions() {
    const actions = { shoot: this.shootQueued, pass: this.passQueued };
    this.shootQueued = false;
    this.passQueued = false;
    return actions;
  }

  pressed(key) {
    return this.keys.has(key);
  }
}
