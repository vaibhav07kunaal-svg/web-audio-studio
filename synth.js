/* synth.js — playable keyboard (mouse, touch, computer keys), waveform and
   envelope controls, and a live oscilloscope. The DOM is built from JS. */
(() => {
  const BASE = 48;                 // MIDI note of the lowest key (C3)
  const TOTAL = 24;                // 25 keys: two octaves + top C
  const BLACK = [1, 3, 6, 8, 10];
  const KEYMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16 };
  const HINT = Object.fromEntries(Object.entries(KEYMAP).map(([k, v]) => [v, k.toUpperCase()]));

  let octave = 0, wave = 'sawtooth';
  const env = { attack: 0.02, release: 0.4 };
  const kb = document.getElementById('keyboard');
  const display = document.getElementById('noteDisplay');
  const keyEls = new Map();
  const voices = new Map();

  const midiOf = (off) => BASE + octave * 12 + off;

  function makeKey(off, color) {
    const k = App.el('div', `key ${color}`);
    k.dataset.offset = off;
    k.setAttribute('role', 'button');
    if (HINT[off]) k.appendChild(App.el('span', 'hint', HINT[off]));
    keyEls.set(off, k);
    return k;
  }

  function build() {
    kb.textContent = '';
    for (let i = 0; i <= TOTAL; i++) {
      if (BLACK.includes(i % 12)) continue;
      const white = makeKey(i, 'white');
      if (BLACK.includes((i + 1) % 12) && i + 1 <= TOTAL) white.appendChild(makeKey(i + 1, 'black'));
      kb.appendChild(white);
    }
  }

  function press(off) {
    if (off == null || voices.has(off)) return;
    const v = AudioEngine.startNote(midiOf(off), { type: wave, ...env });
    if (!v) { App.toast('Web Audio is not supported in this browser'); return; }
    voices.set(off, v);
    keyEls.get(off).classList.add('active');
    display.textContent = AudioEngine.midiName(midiOf(off));
  }

  function release(off) {
    const v = voices.get(off);
    if (!v) return;
    v.stop();
    voices.delete(off);
    keyEls.get(off).classList.remove('active');
  }

  function releaseAll() { [...voices.keys()].forEach(release); }

  /* ---- pointer input with glissando (drag across keys) ---- */
  const pointers = new Map();
  kb.addEventListener('pointerdown', (e) => {
    const k = e.target.closest('.key');
    if (!k) return;
    e.preventDefault();
    if (e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    const off = +k.dataset.offset;
    pointers.set(e.pointerId, off);
    press(off);
  });
  window.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const k = under && under.closest ? under.closest('.key') : null;
    const off = k ? +k.dataset.offset : null;
    const prev = pointers.get(e.pointerId);
    if (off === prev) return;
    if (prev != null) release(prev);
    pointers.set(e.pointerId, off);
    press(off);
  });
  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    release(pointers.get(e.pointerId));
    pointers.delete(e.pointerId);
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  /* ---- computer keyboard ---- */
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    const key = e.key.toLowerCase();
    if (key in KEYMAP) press(KEYMAP[key]);
    else if (key === 'z') shiftOctave(-1);
    else if (key === 'x') shiftOctave(1);
  });
  window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (key in KEYMAP) release(KEYMAP[key]);
  });
  window.addEventListener('blur', releaseAll);

  /* ---- controls built dynamically ---- */
  const waveBox = document.getElementById('waves');
  ['sine', 'triangle', 'sawtooth', 'square'].forEach((w) => {
    const b = App.el('button', 'chip-btn' + (w === wave ? ' on' : ''), w);
    b.addEventListener('click', () => {
      wave = w;
      waveBox.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    });
    waveBox.appendChild(b);
  });

  function bindSlider(id, outId, fmt, apply) {
    const s = document.getElementById(id), o = document.getElementById(outId);
    const upd = () => { o.textContent = fmt(+s.value); apply(+s.value); };
    s.addEventListener('input', upd);
    upd();
  }
  bindSlider('attack', 'attackOut', (v) => `${(v * 1000) | 0} ms`, (v) => { env.attack = v; });
  bindSlider('release', 'releaseOut', (v) => `${(v * 1000) | 0} ms`, (v) => { env.release = v; });
  bindSlider('volume', 'volumeOut', (v) => `${Math.round(v * 100)}%`, (v) => AudioEngine.setVolume(v));

  const octOut = document.getElementById('octOut');
  function shiftOctave(d) {
    const next = Math.max(-2, Math.min(2, octave + d));
    if (next === octave) return;
    releaseAll();
    octave = next;
    octOut.textContent = `C${3 + octave} – C${5 + octave}`;
  }
  document.getElementById('octDown').addEventListener('click', () => shiftOctave(-1));
  document.getElementById('octUp').addEventListener('click', () => shiftOctave(1));

  /* ---- demo melody (Ode to Joy, public domain) ---- */
  const demoBtn = document.getElementById('demoBtn');
  const MELODY = [[4,1],[4,1],[5,1],[7,1],[7,1],[5,1],[4,1],[2,1],[0,1],[0,1],[2,1],[4,1],[4,1.5],[2,0.5],[2,2]];
  demoBtn.addEventListener('click', () => {
    if (!AudioEngine.init()) return;
    demoBtn.disabled = true;
    const beat = 0.42;
    let t = 0;
    MELODY.forEach(([off, beats]) => {
      const o = 12 + off, d = beats * beat;
      AudioEngine.playNoteAt(midiOf(o), AudioEngine.now() + 0.05 + t, d * 0.9, { type: wave, ...env, release: 0.3 });
      setTimeout(() => keyEls.get(o).classList.add('active'), t * 1000);
      setTimeout(() => keyEls.get(o).classList.remove('active'), (t + d * 0.9) * 1000);
      t += d;
    });
    setTimeout(() => { demoBtn.disabled = false; }, t * 1000 + 300);
  });

  /* ---- oscilloscope ---- */
  const canvas = document.getElementById('scope');
  const c2 = canvas.getContext('2d');
  let buf = null;
  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(t) {
    const w = canvas.width, h = canvas.height;
    c2.clearRect(0, 0, w, h);
    const grad = c2.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#8b5cf6');
    grad.addColorStop(1, '#22d3ee');
    c2.strokeStyle = grad;
    c2.lineWidth = 2 * (window.devicePixelRatio || 1);
    c2.beginPath();
    const an = AudioEngine.getAnalyser();
    if (an) {
      if (!buf) buf = new Uint8Array(an.fftSize);
      an.getByteTimeDomainData(buf);
      for (let i = 0; i < buf.length; i++) {
        const x = (i / (buf.length - 1)) * w;
        const y = (buf[i] / 255) * h;
        i ? c2.lineTo(x, y) : c2.moveTo(x, y);
      }
    } else {
      for (let x = 0; x <= w; x += 4) {
        const y = h / 2 + Math.sin(x / 40 + t / 600) * 4;
        x ? c2.lineTo(x, y) : c2.moveTo(x, y);
      }
    }
    c2.stroke();
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  build();
})();
