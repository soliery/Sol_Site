// @ts-nocheck
// Procedural sound for the site, synthesised in the browser (Web Audio). No audio files.
//  - Ocean: Bed 1 + Bed 2 from the "Ocean surf sandbox", always on after the dive, fades in.
//  - Dive (click): a whoosh (one-shot filtered noise) + two sine drops. Both go to their own output,
//    separate from the ocean, so the ocean's fade-in and video ducking never touch them.

const SETTINGS = {
  ocean: { volume: -10.5, reverbDecay: 4.9, lowShelfFreq: 150, lowShelfGain: -6 }, // low shelf trims the ocean bottom
  beds: [
    { name: "Bed 1", volume: -6, cutoff: 322, breathRate: 0.08, breathFilter: 0.6, breathLevel: 0.35, rateRand: 0.4, levelRand: 0.54, resonance: -6, pan: 0, width: 0.8, reverb: 0.19 },
    { name: "Bed 2", volume: -34, cutoff: 680, breathRate: 0.205, breathFilter: 0.58, breathLevel: 0.4, rateRand: 0.81, levelRand: 0.73, resonance: -6, pan: 0, width: 0.78, reverb: 0.33 },
  ],
  // Whoosh: Hits 1 from the sandbox, played once per dive.
  whoosh: { volume: -24, attack: 0.35, filterBase: 300, filterPeak: 2500, decay: 4.2, filterClose: 0.9, resonance: -6, reverb: 0.35 },
  // Drops: two sines at once, pitch rises (log curve) by a fifth over 0.125 s.
  drops: { volume: -14, high: 1200, low: 300, lowLevel: 0.9, rise: 1.5, length: 0.125, attack: 0.004, reverbMix: 0.28 },
  fxReverbSecs: 2.5, // short reverb shared by the whoosh and the drops
};

const FADE_IN = 3;    // seconds, ocean fade-in after the dive
const FADE_OUT = 0.6; // seconds, when switched off or the tab is hidden

const dB = (v) => Math.pow(10, v / 20);

let ctx = null, out, duck, oceanBus, revIn, pink, beds = [], fx, fxRev, breathTimer = 0;
let videoOn = false; // a portfolio video is playing
let wanted = false;  // the visitor wants sound
let note = "";       // last event, shown only with ?debug=audio
const DEBUG = typeof location !== "undefined" && /[?&]debug=audio\b/.test(location.search);
let playing = false; // ocean is running

function makePink(seconds) {
  const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1; // Paul Kellet's pink filter
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    const fade = Math.floor(ctx.sampleRate * 0.05);
    for (let i = 0; i < fade; i++) { const a = i / fade; d[len - fade + i] = d[len - fade + i] * (1 - a) + d[i] * a; }
  }
  return buf;
}
function makeIR(seconds) {
  const len = Math.floor(ctx.sampleRate * seconds), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  return ir;
}
function noise() { const s = ctx.createBufferSource(); s.buffer = pink; s.loop = true; return s; }
function widthNode(w) {
  const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
  const a = (1 + w) / 2, b = (1 - w) / 2;
  const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const ll = g(a), lr = g(b), rl = g(b), rr = g(a);
  split.connect(ll, 0); split.connect(lr, 0); split.connect(rl, 1); split.connect(rr, 1);
  ll.connect(merge, 0, 0); rl.connect(merge, 0, 0); lr.connect(merge, 0, 1); rr.connect(merge, 0, 1);
  return { input: split, output: merge };
}

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  pink = makePink(12);
  const lim = ctx.createDynamicsCompressor(); // safety limiter on everything
  lim.threshold.value = -3; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.25;
  lim.connect(ctx.destination);

  // --- ocean: beds → oceanBus → out (fade) → duck (video) → limiter
  oceanBus = ctx.createGain(); oceanBus.gain.value = dB(SETTINGS.ocean.volume);
  out = ctx.createGain(); out.gain.value = 0;
  duck = ctx.createGain(); duck.gain.value = videoOn ? 0 : 1;
  const shelf = ctx.createBiquadFilter(); shelf.type = "lowshelf"; // gentle slope, no resonance bump
  shelf.frequency.value = SETTINGS.ocean.lowShelfFreq; shelf.gain.value = SETTINGS.ocean.lowShelfGain;
  oceanBus.connect(shelf).connect(out).connect(duck).connect(lim);
  revIn = ctx.createGain(); const conv = ctx.createConvolver(); conv.buffer = makeIR(SETTINGS.ocean.reverbDecay);
  revIn.connect(conv).connect(oceanBus);
  beds = SETTINGS.beds.map((p, i) => {
    const src = noise(), flt = ctx.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.value = p.cutoff; flt.Q.value = p.resonance;
    const amp = ctx.createGain(), chan = ctx.createGain(), wid = widthNode(p.width), pan = ctx.createStereoPanner(), send = ctx.createGain();
    const mod = ctx.createConstantSource(); mod.offset.value = 0;
    const toF = ctx.createGain(), toA = ctx.createGain();
    toF.gain.value = p.breathFilter * 1200; amp.gain.value = 1 - p.breathLevel * 0.5; toA.gain.value = p.breathLevel * 0.5;
    mod.connect(toF).connect(flt.detune); mod.connect(toA).connect(amp.gain);
    chan.gain.value = dB(p.volume); pan.pan.value = p.pan; send.gain.value = p.reverb;
    src.connect(flt).connect(amp).connect(wid.input); wid.output.connect(pan).connect(chan);
    chan.connect(oceanBus); chan.connect(send).connect(revIn);
    src.start(0, Math.random() * pink.duration); mod.start();
    return { p, mod, next: ctx.currentTime + i * 1.7, sign: 1, cur: 0 };
  });

  // --- dive sounds: own output with a short reverb, straight to the limiter
  fx = ctx.createGain(); fx.gain.value = 1; fx.connect(lim);
  fxRev = ctx.createGain(); const fconv = ctx.createConvolver(); fconv.buffer = makeIR(SETTINGS.fxReverbSecs);
  fxRev.connect(fconv).connect(fx);
  return true;
}

// Each half-breath gets its own length and depth; a cosine curve joins them smoothly.
function scheduleBreaths() {
  if (!ctx || !playing) return;
  const ahead = ctx.currentTime + 1.5;
  for (const b of beds) {
    const p = b.p;
    if (b.next < ctx.currentTime) b.next = ctx.currentTime + 0.02;
    while (b.next < ahead) {
      const half = Math.max(0.4, (0.5 / p.breathRate) * (1 + p.rateRand * (Math.random() * 2 - 1)));
      let depth = Math.max(0, 1 + p.levelRand * (Math.random() * 2 - 1));
      const centre = 1 - p.breathLevel * 0.5, swing = p.breathLevel * 0.5;
      if (swing > 0) depth = Math.min(depth, centre / swing);
      const target = b.sign * depth, from = b.cur, n = 64, curve = new Float32Array(n);
      for (let k = 0; k < n; k++) { const x = k / (n - 1); curve[k] = from + (target - from) * (1 - Math.cos(Math.PI * x)) / 2; }
      b.mod.offset.setValueCurveAtTime(curve, b.next, half);
      b.cur = target; b.sign = -b.sign; b.next += half + 0.001;
    }
  }
}

function whoosh(when) {
  const p = SETTINGS.whoosh;
  const src = noise(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), send = ctx.createGain();
  flt.type = "lowpass"; flt.Q.value = p.resonance;
  const tau = p.decay / 4.5, tp = when + p.attack, end = tp + p.decay * 1.1;
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(dB(p.volume), tp); g.gain.setTargetAtTime(0, tp, tau);
  flt.frequency.setValueAtTime(p.filterBase, when); flt.frequency.exponentialRampToValueAtTime(p.filterPeak, tp);
  flt.frequency.setTargetAtTime(p.filterBase, tp, Math.max(0.02, tau * p.filterClose));
  send.gain.value = p.reverb;
  src.connect(flt).connect(g); g.connect(fx); g.connect(send).connect(fxRev);
  src.start(when, Math.random() * pink.duration); src.stop(end + 0.05);
}
function drop(f0, level, when) {
  const d = SETTINGS.drops, o = ctx.createOscillator(), g = ctx.createGain(), n = 64, curve = new Float32Array(n);
  for (let k = 0; k < n; k++) { const x = k / (n - 1); curve[k] = f0 * Math.pow(d.rise, Math.log1p(9 * x) / Math.log(10)); }
  o.type = "sine"; o.frequency.setValueCurveAtTime(curve, when, d.length);
  const peak = dB(d.volume) * level;
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(peak, when + d.attack);
  g.gain.setTargetAtTime(0, when + d.attack, d.length / 5);
  const dry = ctx.createGain(), wet = ctx.createGain(); dry.gain.value = 1 - d.reverbMix; wet.gain.value = d.reverbMix * 1.5;
  o.connect(g); g.connect(dry).connect(fx); g.connect(wet).connect(fxRev);
  o.start(when); o.stop(when + d.length * 1.6);
}
function diveSounds() {
  try {
    const now = ctx.currentTime + 0.02, d = SETTINGS.drops;
    drop(d.high, 1, now); drop(d.low, d.lowLevel, now);
    whoosh(now);
    note = "dive sounds played";
  } catch (e) { note = "dive error: " + (e && e.message); }
}

function begin() {
  if (playing || !ctx) return;
  note = "ocean start";
  playing = true;
  scheduleBreaths();
  breathTimer = window.setInterval(scheduleBreaths, 250);
  const t = ctx.currentTime;
  out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t);
  out.gain.linearRampToValueAtTime(1, t + FADE_IN);
}
function halt(thenSuspend) {
  if (!ctx) return;
  playing = false;
  clearInterval(breathTimer);
  const t = ctx.currentTime;
  out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t);
  out.gain.linearRampToValueAtTime(0, t + FADE_OUT);
  if (thenSuspend) window.setTimeout(() => { if (!playing && ctx) ctx.suspend(); }, FADE_OUT * 1000 + 100);
}

// Browsers only let sound start from a click, tap or key press. If the first action was a wheel
// scroll, the ocean waits for the next click / tap / key press.
const UNLOCK = ["pointerdown", "keydown", "touchend"];
function unlockOnce() {
  if (!ctx || !wanted || document.hidden) return;
  ctx.resume().then(() => { if (ctx.state === "running") { UNLOCK.forEach(e => window.removeEventListener(e, unlockOnce, true)); begin(); } });
}

export function startSound() {
  wanted = true;
  if (!ctx && !build()) return;
  // Without a click / tap / key press the resume promise may never settle, so the fallback listeners go on right away.
  if (ctx.state !== "running") UNLOCK.forEach(e => window.addEventListener(e, unlockOnce, true));
  ctx.resume().then(() => { if (ctx.state === "running" && !document.hidden && wanted) { UNLOCK.forEach(e => window.removeEventListener(e, unlockOnce, true)); begin(); } }).catch(() => {});
}
// Must be called directly inside a click / finger-lift / key press (not later, not after an await):
// that is the only moment iPhone Safari lets a page start sound. Plays one silent sample to open the audio.
export function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* not supported */ }
  if (!ctx && !build()) return;
  try {
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
  } catch { /* ignore */ }
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  note = "unlock";
}
// Called on every dive (click / tap / key). Plays the whoosh and the drops if sound is allowed right now;
// after a wheel-scroll dive the browser does not allow sound yet, so nothing plays.
export function playDive() {
  if (!ctx && !build()) return;
  if (ctx.state === "running") diveSounds();
  else ctx.resume().then(() => { if (ctx.state === "running") diveSounds(); }).catch(() => {});
}
// Ocean goes silent while any video plays, and comes back when it is paused or ends.
export function setVideoPlaying(on) {
  videoOn = on;
  if (!ctx || !duck) return;
  const t = ctx.currentTime;
  duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(duck.gain.value, t);
  duck.gain.linearRampToValueAtTime(on ? 0 : 1, t + (on ? 0.8 : 2.5));
}
export function stopSound() {
  wanted = false;
  try { if (navigator.audioSession) navigator.audioSession.type = "auto"; } catch { /* not supported */ }
  UNLOCK.forEach(e => window.removeEventListener(e, unlockOnce, true));
  halt(true);
}

// Hidden tab: fade out and let the browser stop computing audio; back on the tab: fade in again.
document.addEventListener("visibilitychange", () => {
  if (!ctx || !wanted) return;
  if (document.hidden) halt(true);
  else ctx.resume().then(() => { if (ctx.state === "running") begin(); });
});

// Diagnostics: val.audio/?debug=audio shows the sound state in the corner. Ordinary visitors never see it.
if (DEBUG && typeof document !== "undefined") {
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:6px;bottom:6px;z-index:99999;font:11px/1.3 monospace;color:#fff;background:rgba(0,0,0,.75);padding:4px 6px;border-radius:4px;pointer-events:none;max-width:95vw";
  const show = () => {
    const sess = (navigator as any).audioSession ? (navigator as any).audioSession.type : "n/a";
    box.textContent = `audio: ${ctx ? ctx.state : "none"} | wanted ${wanted} | ocean ${playing} | session ${sess} | ${note}`;
  };
  const add = () => { document.body.appendChild(box); show(); setInterval(show, 300); };
  if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
}
