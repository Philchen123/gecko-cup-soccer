// Keyboard + mouse input. Tracks held keys and one-shot actions
// (shoot / pass are consumed once per press).
export class Controls {
  constructor(canvas, onClick) {
    this.keys = new Set();
    this.shootQueued = false;
    this.passQueued = false;
    this.clickPoint = null;
    this.onClick = onClick;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key === ' ') this.shootQueued = true;
      if (e.key.toLowerCase() === 'x') this.passQueued = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      this.clickPoint = { x, y };
      if (this.onClick) this.onClick(x, y);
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
