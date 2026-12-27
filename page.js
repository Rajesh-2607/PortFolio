// Work list follows the scroll; dotted lines join the portrait to each job.
(() => {
  const watch = (items, pick) => {
    const seen = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) pick(e.target); }, { rootMargin: '-49% 0px -50% 0px' });
    items.forEach(i => seen.observe(i));
  };
  const links = [...document.querySelectorAll('.index a')];
  watch([...document.querySelectorAll('.project')], p => links.forEach(a => {
    if (a.hash === '#' + p.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }));

  const box = document.querySelector('.jobs'), svg = box?.querySelector('svg'), face = box?.querySelector('canvas'), rows = box ? [...box.querySelectorAll('li')] : [];
  if (!svg) return;
  const paths = rows.map(() => svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')));
  const choose = row => rows.forEach((r, i) => { r.classList.toggle('on', r === row); paths[i].classList.toggle('on', r === row); });
  function lines() {
    const b = box.getBoundingClientRect(), f = face.getBoundingClientRect(), x0 = f.right - b.left + 14, y0 = f.top + f.height / 2 - b.top;
    svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    rows.forEach((r, i) => {
      const q = r.getBoundingClientRect(), x1 = q.left - b.left - 18, y1 = q.top - b.top + 44, m = (x0 + x1) / 2;
      paths[i].setAttribute('d', `M${x0} ${y0} C${m} ${y0} ${m} ${y1} ${x1} ${y1}`);
    });
  }
  new ResizeObserver(lines).observe(box); document.fonts?.ready.then(lines);
  rows.forEach(r => r.addEventListener('pointerenter', () => choose(r)));
  watch(rows, choose); choose(rows[0]); lines();
})();
