// Draws the dot portrait: dots gather into a face, glasses drop on, then it idles.
(() => {
  const P = window.PORTRAIT, canvas = document.getElementById('portrait'), button = document.getElementById('motion');
  if (!P || !canvas) return;
  const ctx = canvas.getContext('2d');
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const tone = bytes(P.tone), lid = bytes(P.lid), halo = bytes(P.halo), frame = bytes(P.frame), lens = bytes(P.lens), depth = bytes(P.depth);
  const ROW = Math.sqrt(3) / 2, W = P.w + 1, H = (P.h + 1) * ROW;

  const make = (keep, val) => {
    const list = [];
    for (let i = 0; i < tone.length; i++) if (keep(i)) {
      const row = (i / P.w) | 0, col = i % P.w;
      list.push({ x: col + .5 + (row % 2) / 2, y: (row + .5) * ROW, z: depth[i] / 255 * 1.35, i, r: val(i),
        a: Math.random() * 6.283, s: Math.random(), ox: 0, oy: 0, vx: 0, vy: 0 });
    }
    return list;
  };
  const dots = make(i => tone[i] > 10 || lid[i] > 10, i => tone[i] / 255);
  const specs = make(i => frame[i] > 0, i => frame[i] / 255 * .84);

  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const ease = v => 1 - Math.pow(1 - clamp(v), 4);
  const settle = v => { v = clamp(v); return v === 1 ? 1 : 1 - Math.pow(2, -9 * v) * Math.cos(v * 9); };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GATHER = 2.3, DROP = 1.1;

  let unit = 1, offX = 0, offY = 0, t = still ? 60 : 0, last = 0, raf = 0;
  let playing = !still, visible = true, turnX = 0, turnY = 0, aimX = 0, aimY = 0, px = -99, py = -99, force = 0, nextBlink = 5, nextGlint = GATHER + DROP + .3;

  function size() {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.width * dpr); canvas.height = Math.round(box.height * dpr);
    unit = Math.min(canvas.width / W, canvas.height / H);
    offX = (canvas.width - W * unit) / 2; offY = canvas.height - H * unit;
    draw(0);
  }

  function dot(x, y, r) {
    r *= unit * .56;
    if (r < .3) return;
    if (r < 1) { ctx.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8); return; }
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832);
  }

  function push(d, x, y, dt) {
    const dx = x + d.ox - px, dy = y + d.oy - py, q = dx * dx + dy * dy;
    if (q < 90) { const f = (1 - q / 90) * 95 * force * dt / (Math.sqrt(q) + .5); d.vx += dx * f; d.vy += dy * f; }
    d.vx += -d.ox * 70 * dt; d.vy += -d.oy * 70 * dt;
    const drag = Math.exp(-9 * dt); d.vx *= drag; d.vy *= drag;
    d.ox += d.vx * dt; d.oy += d.vy * dt;
  }

  function draw(dt) {
    force *= Math.exp(-1.6 * dt); // the face closes up again once the pointer rests
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff'; ctx.beginPath();
    turnX += (aimX - turnX) * Math.min(1, dt * 5); turnY += (aimY - turnY) * Math.min(1, dt * 5);
    if (t > nextBlink + .24) nextBlink = t + 2.5 + Math.random() * 3.5;
    const b = t - nextBlink, shut = b > 0 && b < .24 ? Math.sin(b / .24 * Math.PI) : 0;
    const wear = clamp((t - GATHER) / DROP), drop = (settle(wear) - 1) * 34;
    if (t > nextGlint + 1.1) nextGlint = t + 6 + Math.random() * 3;
    const sweep = 18 + (t - nextGlint) * 80, on = clamp(wear * 3 - 2);

    for (const d of dots) {
      let r = d.r + (lid[d.i] / 255 - d.r) * shut;
      r *= 1 - halo[d.i] / 255 * on;
      if (on && lens[d.i] > 120 && t > nextGlint) { const g = 1 - Math.abs(d.x + d.y * .45 - sweep - 14) / 5; if (g > 0) r += (0.95 - r) * g; }
      let x = d.x + turnX * (d.z - .55) * 2.6, y = d.y + turnY * (d.z - .55) * 1.8;
      const k = ease((t - d.s * .7) / (GATHER - .7));
      if (k < 1) { const far = (1 - k) * (26 + d.s * 60), a = d.a + (1 - k) * 1.6; x += Math.cos(a) * far; y += Math.sin(a) * far; r = r * k + .28 * (1 - k); }
      if (dt) push(d, x, y, dt);
      dot(offX + (x + d.ox) * unit, offY + (y + d.oy) * unit, r);
    }
    if (wear > 0) for (const d of specs) {
      const x = d.x + turnX * 1.7, y = d.y + turnY * 1.2 + drop;
      if (dt) push(d, x, y, dt);
      dot(offX + (x + d.ox) * unit, offY + (y + d.oy) * unit, d.r * clamp(wear * 6));
    }
    ctx.fill();
  }

  function tick(now) {
    const dt = Math.min(.033, (now - last) / 1000 || 0); last = now; t += dt; draw(dt);
    raf = requestAnimationFrame(tick);
  }
  function run() {
    cancelAnimationFrame(raf); raf = 0;
    if (playing && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
    button.textContent = playing ? 'Pause animation' : 'Play animation';
  }

  button.hidden = false;
  button.addEventListener('click', () => { if (!playing && t >= 60) t = 0, nextBlink = 5, nextGlint = GATHER + DROP + .3; playing = !playing; run(); });
  addEventListener('pointermove', e => {
    const c = canvas.getBoundingClientRect();
    aimX = Math.max(-1, Math.min(1, (e.clientX - c.left - c.width / 2) / (innerWidth / 2)));
    aimY = Math.max(-1, Math.min(1, (e.clientY - c.top - c.height / 2) / (innerHeight / 2)));
    force = 1;
    const s = canvas.width / c.width; px = ((e.clientX - c.left) * s - offX) / unit; py = ((e.clientY - c.top) * s - offY) / unit;
  }, { passive: true });
  const leave = () => { px = py = -99; aimX = aimY = 0; };
  document.documentElement.addEventListener('pointerleave', leave);
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
  addEventListener('pointercancel', leave);
  document.addEventListener('visibilitychange', run);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  new ResizeObserver(size).observe(canvas);
  size(); run();
})();
