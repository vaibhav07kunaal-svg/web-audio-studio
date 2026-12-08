/* home.js — hero visualiser: bars react to real audio when a chord plays,
   and idle-wave when silent. */
(() => {
  const eq = document.getElementById('eq');
  const N = 32;
  const bars = [];
  for (let i = 0; i < N; i++) {
    const b = App.el('span', 'eq-bar');
    eq.appendChild(b);
    bars.push(b);
  }

  let data = null;
  function frame(t) {
    const an = AudioEngine.getAnalyser();
    if (an) {
      if (!data) data = new Uint8Array(an.frequencyBinCount);
      an.getByteFrequencyData(data);
    }
    bars.forEach((b, i) => {
      const idle = 0.12 + 0.08 * Math.sin(t / 500 + i * 0.6);
      let v = 0;
      if (data) v = data[Math.floor(Math.pow(i / N, 1.6) * data.length * 0.5)] / 255;
      b.style.transform = `scaleY(${Math.max(idle, v).toFixed(3)})`;
    });
    requestAnimationFrame(frame);
  }
  if (!App.reduceMotion) requestAnimationFrame(frame);

  // Cmaj7 arpeggio, synthesised on click.
  document.getElementById('chordBtn').addEventListener('click', () => {
    if (!AudioEngine.init()) { App.toast('Web Audio is not supported in this browser'); return; }
    const t = AudioEngine.now() + 0.05;
    [60, 64, 67, 71, 72].forEach((m, i) =>
      AudioEngine.playNoteAt(m, t + i * 0.12, 1.4, { type: 'triangle', release: 0.8, gain: 0.22 }));
    App.toast('Cmaj7, generated live from oscillators');
  });

  // Subtle parallax on the background blobs.
  if (!App.reduceMotion) {
    const blobs = document.querySelectorAll('.blob');
    window.addEventListener('pointermove', (e) => {
      const x = (e.clientX / innerWidth - 0.5) * 30;
      const y = (e.clientY / innerHeight - 0.5) * 30;
      blobs.forEach((b, i) => { b.style.translate = `${x * (i + 1)}px ${y * (i + 1)}px`; });
    });
  }
})();
