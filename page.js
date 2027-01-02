(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wait = ms => new Promise(r => setTimeout(r, calm.matches ? 0 : ms));

  /* ---------- the cursor: a blue ring trailing an amber dot, the same as on my first site ---------- */
  let box, ring, dot;
  // project pages open above everything else, so the cursor has to be lifted over them
  const lift = () => {
    if (!box?.showPopover) return;
    if (box.matches(':popover-open')) box.hidePopover();
    box.showPopover();
  };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return box?.classList.remove('on'); // fingers don't need one
    if (!box) {
      document.body.insertAdjacentHTML('beforeend', '<div class="cursor" popover="manual" aria-hidden="true"><i></i><i></i></div>');
      box = $('.cursor');
      [ring, dot] = box.children;
      lift();
    }
    const fresh = !box.classList.contains('on');
    if (fresh) ring.style.transition = 'none'; // start under the mouse, not in the corner
    ring.style.transform = dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    if (!fresh) return;
    void ring.offsetWidth;
    ring.style.transition = '';
    box.classList.add('on');
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => box?.classList.remove('on'));

  /* ---------- the cards at the top ---------- */
  const wallet = $('.wallet'), passes = $$('.pass'), top = passes.length - 1;
  const rank = p => +p.style.getPropertyValue('--n');
  const place = (p, n) => p.style.setProperty('--n', n);
  passes.forEach(p => p.style.setProperty('--n0', rank(p)));
  let busy = false;

  // the light behind the cards takes the colour of the one in front
  const light = p => $('.hero').style.setProperty('--glow', p.dataset.pass === 'me' ? '#2b68ff' : getComputedStyle(p).getPropertyValue('--c1').trim());

  const settle = () => passes.forEach(p => {
    const front = rank(p) === top;
    p.toggleAttribute('data-front', front);
    $('.tab', p).setAttribute('aria-label', front ? 'Next card' : `Show ${$('.tab b', p).textContent}`);
    if (p.dataset.pass === 'me') return;
    $('.face', p).inert = !front;
  });

  const turn = on => {
    const me = $('.me');
    me.classList.toggle('flipped', on);
    $('.front', me).inert = on || rank(me) !== top;
    $('.back', me).inert = !on || rank(me) !== top;
  };

  async function bring(p, side) {
    const n = rank(p);
    if (busy || n === top) return;
    busy = true;
    passes.forEach(q => (q.style.animation = 'none'));
    const leaving = passes.filter(q => rank(q) > n).sort((a, b) => rank(a) - rank(b));
    leaving.forEach(q => {
      if (side) q.style.setProperty('--side', side);
      q.classList.remove('held');
      q.classList.add(side ? 'aside' : 'off');
    });
    passes.filter(q => rank(q) < n).forEach(q => place(q, rank(q) + leaving.length));
    place(p, top);
    light(p);
    await wait(side ? 260 : 320);
    leaving.forEach((q, i) => {
      q.classList.add('tuck');
      q.classList.remove('off', 'aside');
      q.style.removeProperty('--x');
      q.style.removeProperty('--r');
      place(q, i);
    });
    void wallet.offsetWidth;
    leaving.forEach(q => q.classList.remove('tuck'));
    settle();
    turn(false);
    await wait(260);
    busy = false;
  }
  const next = side => bring(passes.find(p => rank(p) === top - 1), side);

  passes.forEach(p => $('.tab', p).addEventListener('click', () => (rank(p) === top ? next() : bring(p))));
  $$('[data-turn]').forEach(b => b.addEventListener('click', () => {
    const on = !$('.me').classList.contains('flipped');
    turn(on);
    $(on ? '.back [data-turn]' : '.front [data-turn]', $('.me')).focus({ preventScroll: true });
  }));

  // swipe the front card away
  passes.forEach(p => {
    let from = null, x = 0;
    p.addEventListener('pointerdown', e => {
      if (rank(p) !== top || busy || e.target.closest('a, [data-turn]') || e.button) return;
      from = { x: e.clientX, y: e.clientY, id: e.pointerId };
      x = 0;
    });
    p.addEventListener('pointermove', e => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      if (!x && Math.abs(dx) < 10) return;
      if (!x) { p.setPointerCapture(e.pointerId); p.classList.add('held'); p.style.animation = 'none'; }
      x = dx;
      p.style.setProperty('--x', `${dx}px`);
      p.style.setProperty('--r', `${dx * .03}deg`);
    });
    const drop = () => {
      if (!from) return;
      from = null;
      if (!x) return;
      p.classList.remove('held');
      // a drag with the mouse also ends in a click: ignore that one
      const stop = e => { e.stopPropagation(); e.preventDefault(); };
      p.addEventListener('click', stop, true);
      setTimeout(() => { p.removeEventListener('click', stop, true); x = 0; }, 60);
      if (Math.abs(x) > 70) next(Math.sign(x));
      else { p.style.removeProperty('--x'); p.style.removeProperty('--r'); }
    };
    p.addEventListener('pointerup', drop);
    p.addEventListener('pointercancel', drop);
    p.addEventListener('dragstart', e => e.preventDefault());
    p.style.touchAction = 'pan-y';
  });
  settle();
  turn(false);

  // the cards lean towards the mouse
  if (!calm.matches) {
    const hero = $('.hero');
    hero.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const b = wallet.getBoundingClientRect();
      wallet.style.setProperty('--ry', `${clamp((e.clientX - b.left - b.width / 2) / innerWidth, -.6, .6) * 13}deg`);
      wallet.style.setProperty('--rx', `${clamp((b.top + b.height / 2 - e.clientY) / innerHeight, -.6, .6) * 9}deg`);
    });
    hero.addEventListener('pointerleave', () => { wallet.style.setProperty('--ry', '0deg'); wallet.style.setProperty('--rx', '0deg'); });
  }

  /* ---------- the steps inside each large project ---------- */
  $$('.panel').forEach(panel => {
    const steps = $$('.steps button', panel), screens = $$('.screen', panel), flow = $('.flow', panel);
    const n = steps.length;
    let at = 0, touched = false;
    const go = i => {
      at = (i + n) % n;
      steps.forEach((b, k) => b.setAttribute('aria-pressed', k === at));
      screens.forEach((s, k) => {
        const d = ((k - at + 1 + n) % n) - 1;
        s.style.setProperty('--d', d);
        s.style.setProperty('--a', Math.abs(d));
      });
    };
    const choose = i => { touched = true; go(i); };
    steps.forEach((b, i) => b.addEventListener('click', () => choose(i)));
    let sx = null;
    flow.addEventListener('pointerdown', e => (sx = e.clientX));
    flow.addEventListener('pointerup', e => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      sx = null;
      if (Math.abs(dx) > 34) return choose(at + (dx < 0 ? 1 : -1));
      const s = e.target.closest('.screen');
      if (s) choose(screens.indexOf(s));
    });
    flow.addEventListener('pointercancel', () => (sx = null));
    flow.addEventListener('dragstart', e => e.preventDefault());

    // play the three steps once by themselves, only while the project is on screen
    if (!calm.matches && 'IntersectionObserver' in window) {
      const order = [1, 2, 0];
      let k = 0, timer;
      const io = new IntersectionObserver(([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting) timer = setTimeout(play, k ? 1200 : 2400);
      }, { threshold: .6 });
      const play = () => {
        if (touched || k === order.length) return io.disconnect();
        go(order[k++]);
        timer = setTimeout(play, 2600);
      };
      io.observe(flow);
    }
  });

  /* ---------- scrolling: stacked projects and the timeline ---------- */
  const panels = $$('.panel'), jobs = $('.jobs'), bar = $('.bar');
  const wide = matchMedia('(min-width: 901px)');
  let due = false;
  const paint = () => {
    due = false;
    bar.classList.toggle('on', scrollY > 24);
    if (!calm.matches) {
      if (wide.matches) {
        const box = panels.map(p => ({ t: p.offsetTop - 0, r: p.getBoundingClientRect() }));
        panels.forEach((p, i) => {
          const after = panels[i + 1];
          const v = after ? clamp(1 - (after.getBoundingClientRect().top - box[i].r.top - 12) / p.offsetHeight, 0, 1) : 0;
          p.style.setProperty('--p', v.toFixed(3));
        });
      }
      const j = jobs.getBoundingClientRect();
      jobs.style.setProperty('--t', clamp((innerHeight * .62 - j.top) / j.height, 0, 1).toFixed(3));
    }
  };
  const ask = () => { if (!due) { due = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint();

  /* ---------- where am I ---------- */
  const links = $$('.links a, .dock a');
  if ('IntersectionObserver' in window) {
    const sections = $$('main > section'), inside = new Set();
    const seen = new IntersectionObserver(es => {
      es.forEach(e => inside[e.isIntersecting ? 'add' : 'delete'](e.target));
      const now = sections.findLast(s => inside.has(s));
      if (now) links.forEach(a => (a.hash === `#${now.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => seen.observe(s));
  }

  /* ---------- full explanations ---------- */
  const remember = (hash, add) => { try { history[add ? 'pushState' : 'replaceState'](null, '', hash || location.pathname + location.search); } catch { /* some previews don't allow this */ } };
  let opener = null;
  const open = (key, quiet) => {
    const d = document.getElementById(`s-${key}`), was = $('.sheet[open]');
    if (!d || d === was) return;
    if (was) { was.dataset.swap = '1'; was.close(); }
    d.showModal();
    lift();
    d.scrollTop = 0;
    if (!quiet) remember(`#s-${key}`, !was);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-open]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (!$('.sheet[open]')) opener = a;
    open(a.dataset.open);
  });
  $$('.sheet').forEach(d => {
    d.addEventListener('click', e => { if (!e.target.closest('.page') || e.target.closest('[data-close]')) d.close(); });
    d.addEventListener('close', () => {
      if (d.dataset.swap) return delete d.dataset.swap;
      if (location.hash.startsWith('#s-')) remember('');
      opener?.focus({ preventScroll: true });
      opener = null;
    });
  });
  const sync = () => {
    const key = location.hash.startsWith('#s-') && location.hash.slice(3);
    if (key) open(key, true);
    else $('.sheet[open]')?.close();
  };
  addEventListener('popstate', sync);
  if (location.hash.startsWith('#s-')) sync();

  /* ---------- smaller projects ---------- */
  const items = $$('.grid > li'), filters = $$('.filter button');
  filters.forEach(b => b.addEventListener('click', () => {
    const show = () => {
      filters.forEach(f => f.setAttribute('aria-pressed', f === b));
      items.forEach(li => (li.hidden = !!b.dataset.tag && !li.dataset.tags.split(' ').includes(b.dataset.tag)));
    };
    if (!calm.matches && document.startViewTransition) document.startViewTransition(show);
    else show();
  }));
  items.forEach((li, i) => (li.style.viewTransitionName = `project-${i}`));
  $$('.mini').forEach(m => m.addEventListener('pointermove', e => {
    const b = m.getBoundingClientRect();
    m.style.setProperty('--mx', `${e.clientX - b.left}px`);
    m.style.setProperty('--my', `${e.clientY - b.top}px`);
  }));

  /* ---------- skills ---------- */
  const extra = { '@upstride': '<li>Upstride internship</li>', '@langchain': '<li><a href="https://github.com/Rajesh-2607/LangChain_WorkShop">My LangChain workshop</a></li>' };
  const pills = $$('.pills button');
  $$('.set').forEach(s => s.insertAdjacentHTML('beforeend', '<div class="used" role="status"><div></div></div>'));
  pills.forEach(b => b.addEventListener('click', () => {
    const set = b.closest('.set'), on = b.getAttribute('aria-pressed') !== 'true';
    pills.forEach(p => p.setAttribute('aria-pressed', on && p === b));
    $$('.used').forEach(u => u.classList.toggle('on', on && set.contains(u)));
    if (!on) return;
    const list = b.dataset.in.split(' ').map(k => extra[k] || `<li><a href="#s-${k}" data-open="${k}">${window.PROJECTS[k].replace('&', '&amp;')}</a></li>`).join('');
    $('.used > div', set).innerHTML = `<p>Where I’ve used ${b.textContent}</p><ul>${list}</ul>`;
  }));

  /* ---------- small things ---------- */
  const cv = $('.cv');
  document.addEventListener('click', e => { if (cv.open && (!cv.contains(e.target) || e.target.closest('a'))) cv.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && cv.open) { cv.open = false; $('summary', cv).focus(); } });

  $('#copy').addEventListener('click', async e => {
    const label = $('span', e.currentTarget), address = $('.mail a');
    try {
      await navigator.clipboard.writeText(address.textContent);
      label.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren(address);
      label.textContent = 'Selected';
    }
    setTimeout(() => (label.textContent = 'Copy'), 2200);
  });
})();
