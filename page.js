(() => {
  const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];

  // Role switch: headline and résumé change together
  const cv = $('#cv');
  for (const b of all('[data-set]')) b.addEventListener('click', () => {
    const ai = b.dataset.set === 'ai';
    $('.hero').dataset.role = b.dataset.set;
    for (const o of all('[data-set]')) o.setAttribute('aria-pressed', o === b);
    cv.textContent = ai ? 'AI engineer résumé' : 'Developer résumé';
    cv.href = ai ? cv.dataset.ai : cv.dataset.dev;
  });

  // Phone menu
  const nav = $('#nav'), menu = $('.menu');
  const open = on => { nav.classList.toggle('open', on); menu.setAttribute('aria-expanded', on); menu.textContent = on ? 'Close' : 'Menu'; };
  menu.addEventListener('click', () => open(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) open(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { open(false); menu.focus(); } });

  // Mark where the reader is
  const follow = (items, links) => {
    const seen = new IntersectionObserver(list => {
      for (const e of list) if (e.isIntersecting) for (const a of links)
        a.hash === '#' + (e.target.dataset.part || e.target.id) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    }, { rootMargin: '-49% 0px -50% 0px' });
    items.forEach(i => seen.observe(i));
  };
  follow(all('main > section'), all('#nav a'));
  follow(all('.card'), all('.side a'));

  // Experience tabs, with lines from each detail to the portrait
  const tabs = all('[role=tab]'), panels = all('.job');
  function lines(p) {
    const svg = p.querySelector('svg'), b = p.getBoundingClientRect(), f = p.querySelector('.round').getBoundingClientRect(), m = p.querySelector('.firm span').getBoundingClientRect();
    if (!b.width || !svg.getClientRects().length) return;
    const y = f.top + f.height / 2 - b.top, x = f.left - b.left - 14;
    let d = `M${f.right - b.left + 14} ${y}H${m.left - b.left - 16}`;
    for (const r of p.querySelectorAll('dl div')) {
      const q = r.getBoundingClientRect(), x0 = q.right - b.left, y0 = q.top + q.height / 2 - b.top, c = (x0 + x) / 2;
      d += `M${x0} ${y0}C${c} ${y0} ${c} ${y} ${x} ${y}`;
    }
    svg.innerHTML = `<path d="${d}"/>`;
  }
  const pick = n => {
    tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === n); t.tabIndex = i === n ? 0 : -1; panels[i].hidden = i !== n; });
    lines(panels[n]);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { const n = (i + step + tabs.length) % tabs.length; pick(n); tabs[n].focus(); }
    });
  });
  new ResizeObserver(() => lines(panels.find(p => !p.hidden))).observe($('.exp'));
})();
