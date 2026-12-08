/* sequencer.js — 16-step drum/bass sequencer.
   Uses the "two clocks" pattern: a JS timer looks ahead and schedules sounds
   on the sample-accurate audio clock, while requestAnimationFrame only draws. */
(() => {
  const STEPS = 16;
  const TRACKS = [
    { id: 'kick', name: 'Kick' },
    { id: 'snare', name: 'Snare' },
    { id: 'hat', name: 'Hi-hat' },
    { id: 'open', name: 'Open hat' },
    { id: 'bass', name: 'Bass' },
  ];
  const STORE = 'wasPattern';
  const PRESETS = {
    'Four on the floor': { kick: [0,4,8,12], snare: [4,12], hat: [2,6,10,14], open: [], bass: [0,3,6,10] },
    'Breakbeat':         { kick: [0,3,10], snare: [4,12], hat: [0,2,4,6,8,10,12,14], open: [15], bass: [0,10] },
    'Half-time':         { kick: [0,8], snare: [8], hat: [0,2,4,6,8,10,12,14], open: [], bass: [0,6,8] },
  };

  const fromList = (lists) =>
    Object.fromEntries(TRACKS.map((t) => [t.id, Array.from({ length: STEPS }, (_, i) => (lists[t.id] || []).includes(i))]));

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE));
      if (raw && TRACKS.every((t) => Array.isArray(raw[t.id]) && raw[t.id].length === STEPS)) return raw;
    } catch (e) { /* ignore corrupt or unavailable storage */ }
    return null;
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(pattern)); } catch (e) { /* storage unavailable */ }
  }

  let pattern = load() || fromList(PRESETS['Four on the floor']);
  let bpm = 110, playing = false, step = 0, nextTime = 0, timer = null, raf = null;
  const queue = [];
  const cells = {};
  const heads = [];

  /* ---- build grid ---- */
  const grid = document.getElementById('grid');
  const headRow = App.el('div', 'seq-row seq-head');
  headRow.appendChild(App.el('div', 'seq-label', ''));
  for (let i = 0; i < STEPS; i++) {
    const h = App.el('div', 'seq-num', String(i + 1));
    heads.push(h);
    headRow.appendChild(h);
  }
  grid.appendChild(headRow);

  TRACKS.forEach((t) => {
    const row = App.el('div', 'seq-row');
    row.appendChild(App.el('div', 'seq-label', t.name));
    cells[t.id] = [];
    for (let i = 0; i < STEPS; i++) {
      const b = App.el('button', 'step' + (i % 4 === 0 ? ' beat' : ''));
      b.setAttribute('aria-label', `${t.name} step ${i + 1}`);
      b.addEventListener('click', () => {
        pattern[t.id][i] = !pattern[t.id][i];
        paint();
        save();
        if (pattern[t.id][i] && AudioEngine.init()) trigger(t.id, AudioEngine.now() + 0.01);
      });
      cells[t.id].push(b);
      row.appendChild(b);
    }
    grid.appendChild(row);
  });

  function paint() {
    TRACKS.forEach((t) => cells[t.id].forEach((b, i) => {
      b.classList.toggle('on', pattern[t.id][i]);
      b.setAttribute('aria-pressed', String(pattern[t.id][i]));
    }));
  }

  /* ---- sound ---- */
  function trigger(id, when) {
    if (id === 'kick') AudioEngine.kick(when);
    else if (id === 'snare') AudioEngine.snare(when);
    else if (id === 'hat') AudioEngine.hat(when, false);
    else if (id === 'open') AudioEngine.hat(when, true);
    else if (id === 'bass') AudioEngine.playNoteAt(33, when, 0.16, { type: 'square', release: 0.1, gain: 0.3, attack: 0.005 });
  }

  /* ---- scheduler ---- */
  function scheduler() {
    while (nextTime < AudioEngine.now() + 0.12) {
      TRACKS.forEach((t) => { if (pattern[t.id][step]) trigger(t.id, nextTime); });
      queue.push({ step, time: nextTime });
      nextTime += 60 / bpm / 4;            // one 16th note
      step = (step + 1) % STEPS;
    }
  }

  function highlight(s) {
    TRACKS.forEach((t) => cells[t.id].forEach((b, i) => b.classList.toggle('playing', i === s)));
    heads.forEach((h, i) => h.classList.toggle('now', i === s));
  }

  function draw() {
    const now = AudioEngine.now();
    let last = null;
    while (queue.length && queue[0].time <= now) last = queue.shift().step;
    if (last !== null) highlight(last);
    raf = requestAnimationFrame(draw);
  }

  const playBtn = document.getElementById('playBtn');
  function start() {
    if (!AudioEngine.init()) { App.toast('Web Audio is not supported in this browser'); return; }
    playing = true;
    step = 0;
    nextTime = AudioEngine.now() + 0.06;
    timer = setInterval(scheduler, 25);
    raf = requestAnimationFrame(draw);
    playBtn.textContent = 'Stop';
    playBtn.classList.add('playing');
  }
  function stop() {
    playing = false;
    clearInterval(timer);
    cancelAnimationFrame(raf);
    queue.length = 0;
    highlight(-1);
    playBtn.textContent = 'Play';
    playBtn.classList.remove('playing');
  }
  const toggle = () => (playing ? stop() : start());
  playBtn.addEventListener('click', toggle);

  /* ---- controls ---- */
  const bpmEl = document.getElementById('bpm'), bpmOut = document.getElementById('bpmOut');
  bpmEl.addEventListener('input', () => { bpm = +bpmEl.value; bpmOut.textContent = `${bpm} BPM`; });
  bpmOut.textContent = `${bpm} BPM`;

  document.getElementById('clearBtn').addEventListener('click', () => { pattern = fromList({}); paint(); save(); });
  document.getElementById('randBtn').addEventListener('click', () => {
    const prob = { kick: 0.25, snare: 0.18, hat: 0.5, open: 0.1, bass: 0.25 };
    pattern = Object.fromEntries(TRACKS.map((t) => [t.id, Array.from({ length: STEPS }, (_, i) =>
      (t.id === 'kick' && i === 0) || Math.random() < prob[t.id])]));
    paint(); save();
  });

  const presetBox = document.getElementById('presets');
  Object.keys(PRESETS).forEach((name) => {
    const b = App.el('button', 'chip-btn', name);
    b.addEventListener('click', () => { pattern = fromList(PRESETS[name]); paint(); save(); });
    presetBox.appendChild(b);
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); toggle(); }
  });
  // Browsers throttle timers in background tabs, so stop to avoid stuttering.
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) stop(); });

  paint();
})();
