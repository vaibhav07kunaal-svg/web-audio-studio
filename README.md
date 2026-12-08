# Web Audio Studio

An interactive multi-page web app that **synthesises music entirely in the browser** using the native Web Audio API. No audio files, frameworks or build step.

**Live demo:** https://vaibhav07kunaal-svg.github.io/web-audio-studio/

## Pages
| Page | What it does |
|------|--------------|
| `index.html` | Animated landing page with a live audio-reactive visualiser |
| `synth.html` | 25-key playable synth (mouse, touch, keyboard), waveform and envelope controls, oscilloscope |
| `sequencer.html` | 16-step drum and bass sequencer with presets, randomize and saved patterns |
| `about.html` | Explains how the sound synthesis works |

## Highlights
- **Responsive** layout (CSS Grid and Flexbox) with a mobile menu
- **Custom animations**: page transitions, scroll-reveal, animated gradients, audio-reactive equaliser, canvas oscilloscope
- **Dynamic DOM manipulation**: navigation, footer, keyboard, step grid and controls are built in JavaScript
- **Web Audio API synthesis**: oscillators, filters, gain envelopes, filtered noise, compressor and analyser
- **Accurate timing**: look-ahead scheduler on the audio clock
- Accessibility: ARIA labels, keyboard support, `prefers-reduced-motion`

## Run locally
Just open `index.html` in a browser, or serve the folder:
```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy to GitHub Pages
1. Push all files to a repo named `web-audio-studio`.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, set Source to **Deploy from a branch**, Branch to `main` and folder to `/ (root)`, then **Save**.
4. After a minute your site is live at `https://<your-username>.github.io/web-audio-studio/`.

## Files
```
index.html  synth.html  sequencer.html  about.html
style.css   app.js      audio.js        home.js  synth.js  sequencer.js
```
- `audio.js`: synthesis engine (notes, kick, snare, hi-hat)
- `app.js`: shared nav and footer, page transitions, scroll-reveal, toasts

## Controls
- Synth: `A W S E D F T G Y H U J K O L P ;` play notes, `Z` / `X` change octave
- Sequencer: `Space` toggles play

## License
MIT
