// The opening screen: dots gather into a headline and a face, glasses drop on,
// and the headline rearranges itself between the two roles.
(() => {
  const P = window.PORTRAIT, canvas = document.getElementById('portrait'), pause = document.getElementById('motion');
  if (!P || !canvas) return;
  const ctx = canvas.getContext('2d');
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const tone = bytes(P.tone), lid = bytes(P.lid), halo = bytes(P.halo), frame = bytes(P.frame), lens = bytes(P.lens), depth = bytes(P.depth), solid = bytes(P.solid);
  const ROW = Math.sqrt(3) / 2, W = P.w + 1, H = (P.h + 1) * ROW, HAIR = 5, TAU = Math.PI * 2;

  const particle = (x, y, r) => ({ x, y, r, a: Math.random() * TAU, s: Math.random(), ox: 0, oy: 0, vx: 0, vy: 0 });
  const make = (keep, val) => {
    const list = [];
    for (let i = 0; i < tone.length; i++) if (keep(i)) {
      const row = (i / P.w) | 0, d = particle(i % P.w + .5 + (row % 2) / 2, (row + .5) * ROW, val(i));
      d.i = i; d.z = depth[i] / 255 * 1.35; list.push(d);
    }
    return list;
  };
  const dots = make(i => tone[i] > 10 || lid[i] > 10 || solid[i] > 128, i => tone[i] / 255);
  const specs = make(i => frame[i] > 0, i => frame[i] / 255 * .84);

  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const ease = v => 1 - Math.pow(1 - clamp(v), 4);
  const glide = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const settle = v => { v = clamp(v); return v === 1 ? 1 : 1 - Math.pow(2, -9 * v) * Math.cos(v * 9); };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GATHER = 2.3, DROP = 1.1;

  /* The small still portrait beside the experience list */
  function stamp(el) {
    const c = el.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), w = el.clientWidth;
    if (!w) return;
    el.width = w * dpr; el.height = el.clientHeight * dpr;
    const u = Math.min(el.width / W, el.height / H), x0 = (el.width - W * u) / 2;
    c.fillStyle = '#fff'; c.beginPath();
    const put = (d, r) => { r *= u * .56; if (r > .25) { c.moveTo(x0 + d.x * u + r, d.y * u); c.arc(x0 + d.x * u, d.y * u, r, 0, TAU); } };
    for (const d of dots) put(d, d.r * (1 - halo[d.i] / 255));
    for (const d of specs) put(d, d.r);
    c.fill();
  }
  const small = document.getElementById('small-portrait');
  if (small) new ResizeObserver(() => stamp(small)).observe(small);

  /* Headline */
  const words = P.words, count = Math.max(words.ai.dots.length, words.dev.dots.length);
  const letters = Array.from({ length: count }, () => particle(0, 0, 0));
  let role = 'ai', from = 'ai', changed = -99, spots = {}, behind = 0;

  let unit = 1, offX = 0, offY = 0, t = still ? 60 : 0, last = 0, raf = 0;
  let playing = !still, visible = true, turnX = 0, turnY = 0, aimX = 0, aimY = 0, px = -99, py = -99, force = 0, nextBlink = 5, nextGlint = GATHER + DROP + .3;

  function size() {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (box.width * box.height))); // keep large screens smooth
    canvas.width = Math.round(box.width * dpr); canvas.height = Math.round(box.height * dpr);
    const w = canvas.width, h = canvas.height, stacked = box.width < 1000;
    const edge = Math.max(20, Math.min(80, box.width * .05)) * dpr, wide = w - 2 * edge, overlap = stacked ? .3 : .5;
    const cap = wide / words.dev.cells * 7, top = 84 * dpr + cap * (1 - overlap);
    unit = Math.min((h - top) / (H - HAIR), w * (stacked ? .94 : .46) / W);
    offX = (w - W * unit) / 2; offY = h - H * unit;
    const hair = offY + HAIR * unit; behind = hair + cap * overlap + 12 * unit;
    for (const k in words) {
      const cell = wide / words[k].cells, y = hair + cap * overlap - 7 * cell;
      spots[k] = { r: cell * .47 / unit, at: words[k].dots.map(([a, b]) => [(edge + (a + .5) * cell - offX) / unit, (y + (b + .5) * cell - offY) / unit]) };
    }
    draw(0);
  }

  function disc(x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
  function dot(x, y, r) {
    r *= unit * .56;
    if (r < .3) return;
    if (r < 1) ctx.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8); else disc(x, y, r);
  }
  function push(d, x, y, dt) {
    const dx = x + d.ox - px, dy = y + d.oy - py, q = dx * dx + dy * dy;
    if (q < 90) { const f = (1 - q / 90) * 95 * force * dt / (Math.sqrt(q) + .5); d.vx += dx * f; d.vy += dy * f; }
    d.vx += -d.ox * 70 * dt; d.vy += -d.oy * 70 * dt;
    const drag = Math.exp(-9 * dt); d.vx *= drag; d.vy *= drag;
    d.ox += d.vx * dt; d.oy += d.vy * dt;
  }

  function drawWord(dt) {
    const A = spots[from], B = spots[role]; if (!B) return;
    const span = Math.max(A.at.length, B.at.length);
    ctx.beginPath();
    for (let n = 0; n < span; n++) {
      const d = letters[n], a = A.at[n % A.at.length], b = B.at[n % B.at.length];
      const k = still ? 1 : glide((t - changed - d.s * .35) / .75), hop = Math.sin(k * Math.PI) * (3 + d.s * 5);
      let x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k - hop;
      const g = ease((t - d.s * .5) / 1.6);
      if (g < 1) { const far = (1 - g) * (30 + d.s * 70); x += Math.cos(d.a) * far; y += Math.sin(d.a) * far; }
      x -= turnX * .8; y -= turnY * .5;
      if (dt) push(d, x, y, dt);
      disc(offX + (x + d.ox) * unit, offY + (y + d.oy) * unit, (A.r + (B.r - A.r) * k) * unit * (.35 + .65 * g));
    }
    ctx.fill();
  }

  function draw(dt) {
    force *= Math.exp(-1.6 * dt); // the face closes up again once the pointer rests
    turnX += (aimX - turnX) * Math.min(1, dt * 5); turnY += (aimY - turnY) * Math.min(1, dt * 5);
    if (t > nextBlink + .24) nextBlink = t + 2.5 + Math.random() * 3.5;
    const b = t - nextBlink, shut = b > 0 && b < .24 ? Math.sin(b / .24 * Math.PI) : 0;
    const wear = clamp((t - GATHER) / DROP), drop = (settle(wear) - 1) * 34;
    if (t > nextGlint + 1.1) nextGlint = t + 6 + Math.random() * 3;
    const sweep = 18 + (t - nextGlint) * 80, on = clamp(wear * 3 - 2);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff'; drawWord(dt);

    for (const d of dots) {
      let x = d.x + turnX * (d.z - .55) * 2.6, y = d.y + turnY * (d.z - .55) * 1.8;
      const k = d.k = ease((t - d.s * .7) / (GATHER - .7));
      if (k < 1) { const far = (1 - k) * (26 + d.s * 60), a = d.a + (1 - k) * 1.6; x += Math.cos(a) * far; y += Math.sin(a) * far; }
      if (dt) push(d, x, y, dt);
      d.px = offX + (x + d.ox) * unit; d.py = offY + (y + d.oy) * unit;
    }
    // black backing, so the headline passes behind the head
    ctx.fillStyle = '#000'; ctx.beginPath();
    for (const d of dots) if (d.py < behind && solid[d.i] > 100 && d.k > .8) { const r = unit * .75 * (d.k - .8) * 5; ctx.rect(d.px - r, d.py - r, 2 * r, 2 * r); }
    ctx.fill();

    ctx.fillStyle = '#fff'; ctx.beginPath();
    for (const d of dots) {
      let r = d.r + (lid[d.i] / 255 - d.r) * shut;
      r *= 1 - halo[d.i] / 255 * on;
      if (on && lens[d.i] > 120 && t > nextGlint) { const g = 1 - Math.abs(d.x + d.y * .45 - sweep - 14) / 5; if (g > 0) r += (.95 - r) * g; }
      if (d.k < 1) r = r * d.k + .28 * (1 - d.k);
      dot(d.px, d.py, r);
    }
    if (wear > 0) for (const d of specs) {
      const x = d.x + turnX * 1.7, y = d.y + turnY * 1.2 + drop;
      if (dt) push(d, x, y, dt);
      dot(offX + (x + d.ox) * unit, offY + (y + d.oy) * unit, d.r * clamp(wear * 6));
    }
    ctx.fill();
  }

  function tick(now) {
    const dt = Math.min(.033, (now - last) / 1000 || 0); last = now; t += dt;
    if (auto && t - Math.max(changed, 1.5) > 6) setRole(role === 'ai' ? 'dev' : 'ai');
    draw(dt); raf = requestAnimationFrame(tick);
  }
  function run() {
    cancelAnimationFrame(raf); raf = 0;
    if (playing && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
    pause.textContent = playing ? 'Pause animation' : 'Play animation';
  }

  /* Role switch: the headline changes by itself until someone chooses */
  const buttons = [...document.querySelectorAll('[data-role]')], panel = document.getElementById('role-panel');
  let auto = !still;
  function setRole(next) {
    if (next !== role) { from = role; role = next; changed = playing ? t : -99; }
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.role === next);
    for (const p of document.querySelectorAll('[data-for]')) p.hidden = p.dataset.for !== next;
    if (!raf) draw(0);
  }
  for (const b of buttons) b.addEventListener('click', () => { auto = false; setRole(b.dataset.role); });
  for (const e of ['pointerenter', 'focusin']) panel.addEventListener(e, () => { auto = false; });

  pause.hidden = false;
  pause.addEventListener('click', () => {
    if (!playing && t >= 60 && still) { t = 0; changed = -99; nextBlink = 5; nextGlint = GATHER + DROP + .3; }
    playing = !playing; run();
  });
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
