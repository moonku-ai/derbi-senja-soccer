// Input: keyboard + mouse + touch, dibaca sebagai state (bukan event).
export function createInput(canvas) {
  const keys = {};
  const pressed = {}; // ditekan frame ini (dikonsumsi update)
  const input = {
    keys, pressed,
    mx: 0, my: 0, mouseDown: false, mousePressed: false,
    touch: null, // {dx,dy} joystick virtual
    touchButtons: { shoot: false, pass: false },
    consume(k) { const v = !!pressed[k]; if (v) pressed[k] = false; return v; },
    isDown(k) { return !!keys[k]; },
    axis() {
      let x = 0, y = 0;
      if (keys['arrowleft'] || keys['a']) x -= 1;
      if (keys['arrowright'] || keys['d']) x += 1;
      if (keys['arrowup'] || keys['w']) y -= 1;
      if (keys['arrowdown'] || keys['s']) y += 1;
      if (input.touch) { x += input.touch.dx; y += input.touch.dy; }
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      return { x, y };
    },
  };
  const norm = (k) => k.toLowerCase();
  window.addEventListener('keydown', (e) => {
    const k = norm(e.key);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys[k]) pressed[k] = true;
    keys[k] = true;
  });
  window.addEventListener('keyup', (e) => { keys[norm(e.key)] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; input.touch = null; });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mx = (e.clientX - r.left) * (canvas.width / r.width);
    input.my = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true; input.mousePressed = true;
    const r = canvas.getBoundingClientRect();
    input.mx = (e.clientX - r.left) * (canvas.width / r.width);
    input.my = (e.clientY - r.top) * (canvas.height / r.height);
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  // Sentuh: setengah kiri = joystick gerak, tombol di kanan bawah (digambar render.js).
  let joyId = null; let joyOX = 0; let joyOY = 0;
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    for (const t of e.changedTouches) {
      const x = (t.clientX - r.left) * (canvas.width / r.width);
      const y = (t.clientY - r.top) * (canvas.height / r.height);
      if (x < canvas.width * 0.45 && joyId === null) { joyId = t.identifier; joyOX = x; joyOY = y; input.touch = { dx: 0, dy: 0 }; }
      else if (x > canvas.width - 220 && y > canvas.height - 150) { input.touchButtons.shoot = true; }
      else if (x > canvas.width - 340 && y > canvas.height - 150) { input.touchButtons.pass = true; }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        const x = (t.clientX - r.left) * (canvas.width / r.width);
        const y = (t.clientY - r.top) * (canvas.height / r.height);
        let dx = (x - joyOX) / 48, dy = (y - joyOY) / 48;
        const len = Math.hypot(dx, dy);
        if (len > 1) { dx /= len; dy /= len; }
        input.touch = { dx, dy };
      }
    }
  }, { passive: false });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) { joyId = null; input.touch = null; }
    }
    input.touchButtons.shoot = false; input.touchButtons.pass = false;
  };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);
  return input;
}
