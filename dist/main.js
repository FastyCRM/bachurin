(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const story = one('.story');
  const topbar = one('#topbar');
  const scenes = all('.stage .scene');
  // Preserve published scene links when inserting an unnumbered chapter.
  const pages = [one('#about'), ...all('main > .chapter:not(#independence, #cost-of-error)')];
  // Keep the original finale link (?scene=16) after retiring the price section.
  pages.push(one('#contact'));
  const portraitIndex = scenes.length;
  const steps = all('.steps button');
  // Alternate portraits can be compared on the same layout via direct links.
  const look = new URLSearchParams(location.search).get('look');
  if (look === 'suit') {
    const portrait = one('.bio-photo');
    portrait.src = 'assets/film-06-suit.webp';
    portrait.alt = 'Борис Бачурин в тёмно-синем костюме идёт навстречу камере по набережной порта.';
    one('.portrait').style.setProperty('--photo', 'url("assets/film-06-suit.webp")');
  } else if (look === 'studio' || look === 'desk') {
    const portrait = one('.bio-photo');
    one('#about').dataset.look = look;
    portrait.src = 'assets/film-06-' + look + '.webp' + (look === 'desk' ? '?v=79' : '');
    portrait.alt = look === 'desk'
      ? 'Борис Бачурин за ноутбуком в кабинете.'
      : 'Борис Бачурин в тёмно-синем пиджаке на светлом фоне.';
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let active = -1;
  let stride = 0;
  let raf = 0;
  let stops = [];
  let glideFrame = 0;
  let destination = -1;
  let glideDir = 0;
  let wheelLanding = 0;
  let lastAdvance = -Infinity;
  let returning = false;

  // Keep the addressable page position in sync with the visible scene.
  function paint() {
    raf = 0;
    // Catch touch momentum crossing from the free-scrolling content.
    if (returning && stride && scrollY <= stops.at(-1)) {
      returning = false;
      window.scrollTo({top:stops.at(-1),behavior:'instant'});
    }
    const rect = story.getBoundingClientRect();
    topbar.classList.toggle('solid', rect.bottom <= topbar.offsetHeight + 2);
    if (!stride) return;
    const position = Math.max(0, Math.min(scenes.length - 1, -rect.top / stride));
    const selected = Math.round(position);
    if (selected === active) return;
    scenes.forEach((s, i) => {
      s.classList.toggle('current', i === selected);
      s.classList.toggle('past', i < selected);
      s.inert = i !== selected;
      if (selected === i) steps[i].setAttribute('aria-current', 'step');
      else steps[i].removeAttribute('aria-current');
    });
    active = selected;
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(paint);
  }
  function measure() {
    returning = false;
    wheelLanding = 0;
    const keep = destination >= 0 ? destination : stops.findIndex(y => Math.abs(y - scrollY) <= 2);
    stopGlide();
    const pinned = !reduce.matches && innerHeight >= 540 && innerWidth >= 320;
    document.documentElement.classList.toggle('film', pinned);
    if (!pinned) {
      scenes.forEach(s => { s.inert = false; s.classList.remove('past'); });
      stride = 0;
      stops = [];
      active = -1;
    } else {
      stride = Math.ceil(one('.stage').offsetHeight * .82);
      story.style.setProperty('--travel', (scenes.length - 1) * stride + 'px');
      const top = story.getBoundingClientRect().top + scrollY;
      stops = [
        ...scenes.map((_, i) => top + i * stride),
        pages[0].getBoundingClientRect().top + scrollY - topbar.offsetHeight
      ];
      if (keep >= 0) window.scrollTo({top:stops[keep],behavior:'instant'});
    }
    schedule();
  }
  function goToScene(i) {
    if (!stride) return;
    // The photos fade in CSS. The scroll anchor must settle immediately in either direction.
    window.scrollTo({top:story.getBoundingClientRect().top + scrollY + stride * i,behavior:'instant'});
    paint();
  }

  // The portrait is the last stop. Everything below it scrolls natively.
  function stopGlide() {
    cancelAnimationFrame(glideFrame);
    glideFrame = 0;
    destination = -1;
  }
  function glideTo(index, fast = false) {
    const target = stops[index];
    stopGlide();
    const from = scrollY;
    const distance = target - from;
    const page = Math.max(1, one('.stage').offsetHeight - topbar.offsetHeight);
    const duration = (fast ? 340 : 840) * Math.min(1, Math.sqrt(Math.abs(distance) / page));
    if (reduce.matches || Math.abs(distance) < 2) {
      window.scrollTo({top:target,behavior:'instant'});
      return;
    }
    destination = index;
    glideDir = Math.sign(distance);
    const start = performance.now();
    function frame(now) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = fast ? 1 - (1 - t) ** 3 : t * (2 - t);
      window.scrollTo({top:from + distance * eased,behavior:'instant'});
      if (t < 1) glideFrame = requestAnimationFrame(frame);
      else stopGlide();
    }
    glideFrame = requestAnimationFrame(frame);
  }
  function advance(index) {
    wheelLanding = 0;
    const now = performance.now();
    const fast = destination >= 0 || now - lastAdvance < 720;
    lastAdvance = now;
    story.classList.toggle('quick', fast);
    if (index < scenes.length && scrollY <= stops[scenes.length - 1] + 2) {
      stopGlide();
      goToScene(index);
    } else {
      glideTo(index, fast);
    }
  }
  function nextStop(dir) {
    if (!stride || document.querySelector('dialog[open],nav.open')) return -1;
    if (destination === portraitIndex) {
      if (dir === glideDir) return destination;
      if (dir > 0) { stopGlide(); return -1; }
    }
    if (destination >= 0) return destination + dir;
    const y = scrollY;
    if (y < -2 || y > stops.at(-1) + 2) return -1;
    // Inside the pinned film, follow the visible shot even if focus or
    // scroll restoration nudged the document off its exact pixel anchor.
    if (y <= stops[portraitIndex - 1] + 2) {
      return Math.round((y - stops[0]) / stride) + dir;
    }
    if (dir > 0) return stops.findIndex(top => top > y + 2);
    return stops.findLastIndex(top => top < y - 2);
  }
  window.addEventListener('hashchange',stopGlide);
  document.addEventListener('click',e => {
    returning = false;
    if (e.target.closest('a[href^="#"],[data-contact]')) stopGlide();
  });

  // A trackpad produces many diminishing deltas after the fingers lift.
  // Accept notches, reversals, a renewed push and sustained scrolling without
  // waiting for an idle period or for a visual transition to finish.
  let wheelTime = -Infinity, wheelDir = 0, lastDelta = 0;
  let wheelStep = -Infinity, travel = 0, peak = 0, peakTime = 0;
  function wheelIntent(event, dir) {
    const now = event.timeStamp;
    const delta = Math.abs(event.deltaY);
    const gap = now - wheelTime;
    const fresh = gap > 95 || wheelDir !== dir;
    const notch = event.deltaMode !== 0 || (delta >= 100 && delta === lastDelta) ||
      (delta >= 40 && gap >= 30 && delta >= lastDelta * .95);
    const push = delta >= 5 && delta > lastDelta * 1.55 && lastDelta < peak * .55;
    wheelTime = now;
    wheelDir = dir;
    lastDelta = delta;
    if (fresh || now - peakTime > 200) { peak = 0; travel = 0; }
    if (delta >= peak) { peak = delta; peakTime = now; }
    travel += delta;
    const sustained = now - wheelStep >= 180 && travel >= 100 &&
      delta >= Math.max(2, peak * .78);
    if (!fresh && !notch && !sustained && !(push && now - wheelStep >= 65)) return false;
    wheelStep = peakTime = now;
    peak = delta;
    travel = 0;
    return true;
  }
  window.addEventListener('wheel', e => {
    if (!stride || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented ||
        !e.cancelable || Math.abs(e.deltaY) <= Math.abs(e.deltaX) ||
        document.querySelector('dialog[open],nav.open')) return;
    const dir = Math.sign(e.deltaY);
    // Let a new stroke or a reversal through, but never let the tail of
    // the arriving gesture carry the portrait off screen.
    if (wheelLanding) {
      const delta = Math.abs(e.deltaY);
      const renewed = lastDelta < 8 && delta >= 12 && delta > lastDelta * 2;
      if (dir === wheelLanding && e.timeStamp - wheelTime < 130 &&
          (destination === portraitIndex ||
           (Math.abs(scrollY - stops[portraitIndex]) <= 2 && !renewed))) {
        e.preventDefault();
        wheelTime = e.timeStamp;
        lastDelta = delta;
        return;
      }
      wheelLanding = 0;
    }
    const index = nextStop(dir);
    if (index >= 0) {
      e.preventDefault();
      if (wheelIntent(e,dir) && index !== destination) advance(index);
      if (destination === portraitIndex) wheelLanding = dir;
      return;
    }
    // Do not let a large upward wheel delta jump across the page boundary.
    const distance = scrollY - stops.at(-1);
    if (dir < 0 && distance > 2) {
      const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1;
      if (distance <= Math.abs(e.deltaY) * unit + 2) {
        e.preventDefault();
        advance(portraitIndex);
        wheelTime = e.timeStamp;
        wheelDir = wheelLanding = dir;
        lastDelta = Math.abs(e.deltaY);
      }
    }
  }, {passive:false});

  window.addEventListener('scrollend', () => { returning = false; });

  // Keep taps, pinching and horizontal gestures native.
  let swipe;
  window.addEventListener('touchstart', e => {
    returning = false;
    const t = e.touches[0];
    swipe = stride && e.touches.length === 1 && !e.target.closest('dialog,nav.open')
      ? {x:t.clientX,y:t.clientY,done:false} : null;
  }, {passive:true});
  window.addEventListener('touchmove', e => {
    if (!swipe || e.touches.length !== 1 || !e.cancelable) { swipe = null; return; }
    if (swipe.done) { e.preventDefault(); return; }
    const t = e.touches[0];
    const dy = swipe.y - t.clientY;
    if (Math.abs(t.clientX - swipe.x) > Math.abs(dy)) { swipe = null; return; }
    if (!dy) return;
    const next = nextStop(Math.sign(dy));
    if (next < 0) {
      returning = dy < 0 && scrollY > stops.at(-1);
      swipe = null;
      return;
    }
    e.preventDefault();
    if (Math.abs(dy) >= 28) { swipe.done = true; if (next !== destination) advance(next); }
  }, {passive:false});
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented ||
        e.target.closest('input,textarea,select,[contenteditable],dialog') ||
        (e.key === ' ' && e.target.closest('button,summary,a'))) return;
    returning = false;
    if (e.key === 'Home' || e.key === 'End') { stopGlide(); return; }
    const dir = {ArrowDown:1,PageDown:1,ArrowUp:-1,PageUp:-1,' ':e.shiftKey ? -1 : 1}[e.key];
    if (!dir || document.querySelector('dialog[open],nav.open')) return;
    if (e.repeat && stride && Math.abs(scrollY - stops[portraitIndex]) <= 2) {
      e.preventDefault();
      return;
    }
    const next = nextStop(dir);
    if (next < 0) {
      const distance = scrollY - stops.at(-1);
      const step = e.key === 'ArrowUp' ? 45 : innerHeight;
      if (stride && dir < 0 && distance > 2 && distance <= step) {
        e.preventDefault();
        advance(stops.length - 1);
      }
      return;
    }
    e.preventDefault();
    if (next !== destination && (!e.repeat || performance.now() - lastAdvance >= 180)) advance(next);
  });
  steps.forEach((b, i) => b.addEventListener('click', () => {
    stopGlide();
    advance(i);
  }));
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize',measure);
  window.addEventListener('pageshow', event => {
    measure();
    // On first load, measuring the pinned story can cancel the browser's
    // initial anchor scroll. Leave restored history positions alone.
    if (!event.persisted && location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target?.matches('main > section')) {
        target.scrollIntoView({behavior:'instant', block:'start'});
        paint();
      }
    }
  });
  reduce.addEventListener('change',measure);
  measure();
  // Open a shared shot directly, including in the unpinned layout.
  if (location.hash && document.getElementById(location.hash.slice(1))?.matches('main > section')) {
    history.scrollRestoration = 'manual';
  }
  const requested = Number(new URLSearchParams(location.search).get('scene')) - 1;
  if (!location.hash && Number.isInteger(requested) && requested >= 0 && requested < scenes.length + pages.length) {
    // A saved pixel offset can override the requested shot on reload.
    history.scrollRestoration = 'manual';
    if (requested >= scenes.length) {
      pages[requested - scenes.length].scrollIntoView({behavior:'instant', block:'start'});
      paint();
    } else if (stride) goToScene(requested);
    else scenes[requested].scrollIntoView({behavior:'instant', block:'start'});
  }
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('ready')));

  const nav = one('nav');
  const menu = one('.menu');
  function openMenu(on) {
    menu.setAttribute('aria-expanded',String(on));
    menu.textContent = on ? 'Закрыть' : 'Меню';
    nav.classList.toggle('open',on);
  }
  menu.addEventListener('click',() => openMenu(!nav.classList.contains('open')));
  document.addEventListener('click',e => {
    if (e.target !== menu && nav.classList.contains('open')) openMenu(false);
  });
  document.addEventListener('keydown',e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { openMenu(false); menu.focus(); }
  });

  // Reveal the quotes once without capturing wheel or touch input.
  const quotes = one('.quotes');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      quotes.classList.replace('waiting','revealed');
      observer.disconnect();
    }, {rootMargin:'0px 0px -6% 0px'});
    quotes.classList.add('waiting');
    observer.observe(quotes);
  }

  const dialog = one('dialog');
  const field = one('#draft');
  const result = one('#result');
  all('[data-contact]').forEach(b=>b.addEventListener('click',()=>{
    result.textContent='';
    dialog.showModal();
  }));
  dialog.addEventListener('click',e=>{
    if (e.target !== dialog) return;
    const r=dialog.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
  });
  field.addEventListener('input',()=>{result.textContent=''});
  one('#copy').addEventListener('click',async()=>{
    if (!field.value.trim()) {field.focus();result.textContent='Сначала опишите задачу.';return;}
    try { await navigator.clipboard.writeText(field.value.trim()); result.textContent='Запрос скопирован.'; }
    catch { field.select(); result.textContent='Текст выделен. Выберите «Копировать» или нажмите Ctrl+C / ⌘C.'; }
  });
})();
