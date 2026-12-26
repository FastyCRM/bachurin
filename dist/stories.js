(() => {
  const gallery = document.getElementById('stories');
  const hooks = gallery.querySelectorAll('.cases-hook');
  const articles = gallery.querySelectorAll('.cases-story');
  const toggle = gallery.querySelector('.cases-toggle');
  const body = document.getElementById('cases-body');
  const next = gallery.querySelector('.cases-next');
  const photos = gallery.querySelectorAll('.cases-photo');
  const headlines = [...hooks].map(hook => {
    const heading = hook.querySelector('h2');
    return [...heading.childNodes].map(node =>
      (node.nodeName === 'EM' ? ' ' : '') + node.textContent
    ).join('');
  });
  gallery.querySelector('.cases-total').textContent = String(articles.length).padStart(2, '0');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;

  function showCover() {
    gallery.scrollIntoView({behavior:motion.matches ? 'instant' : 'smooth', block:'start'});
  }

  function change(step) {
    active = (active + step + articles.length) % articles.length;
    const photo = photos[active];
    if (!photo.hasAttribute('src')) photo.src = photo.dataset.src;
    photo.decode().then(() => {
      if (photos[active] === photo) {
        photos.forEach(item => item.classList.toggle('current', item === photo));
      }
    }).catch(() => {
      if (photos[active] === photo) photos.forEach(item => item.classList.remove('current'));
    });
    hooks.forEach((hook, i) => {
      hook.hidden = articles[i].hidden = i !== active;
    });
    gallery.querySelector('.cases-count').textContent = String(active + 1).padStart(2, '0');
    next.querySelector('strong').textContent = headlines[(active + 1) % headlines.length];
    if (!body.hidden) showCover();
  }

  toggle.addEventListener('click', () => {
    body.hidden = !body.hidden;
    toggle.setAttribute('aria-expanded', String(!body.hidden));
    toggle.querySelector('span').textContent = body.hidden ? 'Читать историю' : 'Свернуть историю';
    if (body.hidden) return showCover();

    const top = document.getElementById('topbar').offsetHeight + 32;
    const distance = Math.min(gallery.getBoundingClientRect().bottom - innerHeight,
      body.getBoundingClientRect().top - top);
    if (distance > 0) scrollBy({top:distance, behavior:motion.matches ? 'instant' : 'smooth'});
  });

  gallery.querySelectorAll('.cases-pager button').forEach((button, i) => {
    button.addEventListener('click', () => change(i ? 1 : -1));
  });
  next.addEventListener('click', () => change(1));
  gallery.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    change(e.key === 'ArrowRight' ? 1 : -1);
  });

  let start;
  gallery.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  gallery.addEventListener('touchcancel', () => { start = null; });
  gallery.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(50, 1.6 * Math.abs(dy))) change(dx < 0 ? 1 : -1);
  }, {passive:true});
})();
