/* app.js — shared page chrome: injected nav/footer, page transitions,
   scroll-reveal animations and toasts. Runs on every page. */
(() => {
  const PAGES = [
    ['home', 'index.html', 'Home'],
    ['synth', 'synth.html', 'Synth'],
    ['sequencer', 'sequencer.html', 'Sequencer'],
    ['about', 'about.html', 'About'],
  ];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function buildChrome() {
    const current = document.body.dataset.page;

    const header = el('header', 'nav');
    const inner = el('div', 'nav-inner');

    const brand = el('a', 'brand');
    brand.href = 'index.html';
    brand.append(el('span', 'brand-dot'), document.createTextNode('Web Audio Studio'));

    const toggle = el('button', 'nav-toggle', 'Menu');
    toggle.setAttribute('aria-label', 'Toggle navigation');
    toggle.setAttribute('aria-expanded', 'false');

    const links = el('nav', 'nav-links');
    PAGES.forEach(([id, href, label]) => {
      const a = el('a', id === current ? 'active' : '', label);
      a.href = href;
      if (id === current) a.setAttribute('aria-current', 'page');
      links.appendChild(a);
    });

    const mute = el('button', 'mute-btn', 'Sound: On');
    mute.setAttribute('aria-pressed', 'false');
    mute.addEventListener('click', () => {
      const m = !AudioEngine.isMuted();
      AudioEngine.setMuted(m);
      mute.textContent = m ? 'Sound: Off' : 'Sound: On';
      mute.setAttribute('aria-pressed', String(m));
    });
    links.appendChild(mute);

    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });

    inner.append(brand, toggle, links);
    header.appendChild(inner);
    document.body.prepend(header);

    const footer = el('footer', 'footer');
    footer.append(
      el('p', '', 'Built with HTML5, CSS3, vanilla JavaScript and the native Web Audio API. No audio files, no frameworks.')
    );
    document.body.appendChild(footer);
  }

  // Fade the page out before navigating between internal pages.
  function pageTransitions() {
    if (reduceMotion) return;
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      e.preventDefault();
      document.body.classList.add('leaving');
      setTimeout(() => { location.href = url.href; }, 220);
    });
    window.addEventListener('pageshow', () => document.body.classList.remove('leaving'));
  }

  function scrollReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) {
      items.forEach((i) => i.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.15 });
    items.forEach((item, i) => {
      item.style.transitionDelay = `${(i % 4) * 90}ms`;
      io.observe(item);
    });
  }

  function toast(msg) {
    const t = el('div', 'toast', msg);
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 300);
    }, 1800);
  }

  window.App = { toast, el, reduceMotion };
  buildChrome();
  pageTransitions();
  scrollReveal();
})();
