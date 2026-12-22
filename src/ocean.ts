// @ts-nocheck
// Procedural ocean surf, synthesised in the browser (Web Audio). No audio files.
// SETTINGS come from the "Ocean surf sandbox". Background = Bed 1 + Bed 2 (always on after the dive).
// Hits 1 plays once as the dive transition, together with two sine "drops". Muted beds are not created.

const SETTINGS = {
  master: { volume: -13.5, reverbDecay: 4.8, voiceLimit: 6, steal: "quietest" },
  beds: [
    { name: "Bed 1", mute: false, volume: -6, cutoff: 322, breathRate: 0.08, breathFilter: 0.6, breathLevel: 0.35, rateRand: 0.4, levelRand: 0.54, resonance: -6, pan: 0, width: 0.8, reverb: 0.19 },
    { name: "Bed 2", mute: false, volume: -34, cutoff: 680, breathRate: 0.205, breathFilter: 0.58, breathLevel: 0.4, rateRand: 0.81, levelRand: 0.73, resonance: -6, pan: 0, width: 0.78, reverb: 0.33 },
    { name: "Bed 3", mute: true, volume: -48, cutoff: 4000, breathRate: 0.06, breathFilter: 0.3, breathLevel: 0.3, rateRand: 0.82, levelRand: 0.72, resonance: -4, pan: 0.3, width: 0.73, reverb: 0.2 },
  ],
  // Dive transition: one hit, no repeats (Hits 1 from the sandbox).
  transition: { volume: -27.5, attack: 0.15, filterBase: 400, filterPeak: 4500, decayMin: 2, decayMax: 4.5, filterClose: 0.6, resonance: -6, levelRand: 0, panRange: 0.3, reverb: 0.15 }, // one-shot, always full level
  // Click: two sine drops at once, pitch rises (log curve) by a fifth over 0.125 s, own 2.5 s reverb.
  drops: { volume: -14, high: 1200, low: 300, lowLevel: 0.9, rise: 1.5, length: 0.125, attack: 0.004, reverbSecs: 2.5, reverbMix: 0.28 },
};

const FADE_IN = 3;    // seconds, when the sound starts
const FADE_OUT = 0.6; // seconds, when it is switched off or the tab is hidden

const dB = (v) => Math.pow(10, v / 20);
const rnd = (a, b) => a + Math.random() * (Math.max(a, b) - a);

let ctx = null, out, duck, master, revIn, pink, beds = [], trans = null, dropsOut = null, voices = [], breathTimer = 0;
let videoOn = false; // a portfolio video is playing
let wanted = false;   // the visitor wants sound
let playing = false;  // scheduling is running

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
  out = ctx.createGain(); out.gain.value = 0;                 // on/off fades
  master = ctx.createGain(); master.gain.value = dB(SETTINGS.master.volume);
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.25;
  duck = ctx.createGain(); duck.gain.value = videoOn ? 0 : 1;           // silenced while a video plays
  master.connect(lim).connect(out).connect(duck).connect(ctx.destination);
  revIn = ctx.createGain(); const conv = ctx.createConvolver(); conv.buffer = makeIR(SETTINGS.master.reverbDecay);
  revIn.connect(conv).connect(master);

  beds = SETTINGS.beds.filter(p => !p.mute).map((p, i) => {
    const src = noise(), flt = ctx.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.value = p.cutoff; flt.Q.value = p.resonance;
    const amp = ctx.createGain(), chan = ctx.createGain(), wid = widthNode(p.width), pan = ctx.createStereoPanner(), send = ctx.createGain();
    const mod = ctx.createConstantSource(); mod.offset.value = 0;
    const toF = ctx.createGain(), toA = ctx.createGain();
    toF.gain.value = p.breathFilter * 1200; amp.gain.value = 1 - p.breathLevel * 0.5; toA.gain.value = p.breathLevel * 0.5;
    mod.connect(toF).connect(flt.detune); mod.connect(toA).connect(amp.gain);
    chan.gain.value = dB(p.volume); pan.pan.value = p.pan; send.gain.value = p.reverb;
    src.connect(flt).connect(amp).connect(wid.input); wid.output.connect(pan).connect(chan);
    chan.connect(master); chan.connect(send).connect(revIn);
    src.start(0, Math.random() * pink.duration); mod.start();
    return { p, mod, next: ctx.currentTime + i * 1.7, sign: 1, cur: 0 };
  });
  { const p = SETTINGS.transition, chan = ctx.createGain(), send = ctx.createGain();
    chan.gain.value = dB(p.volume); send.gain.value = p.reverb;
    chan.connect(master); chan.connect(send).connect(revIn);
    trans = { p, chan }; }
  { // drops go straight to the output (not through the ocean master), with their own short reverb
    const d = SETTINGS.drops, g = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), conv = ctx.createConvolver();
    g.gain.value = dB(d.volume); dry.gain.value = 1 - d.reverbMix; wet.gain.value = d.reverbMix * 1.5;
    conv.buffer = makeIR(d.reverbSecs);
    g.connect(dry).connect(ctx.destination); g.connect(conv).connect(wet).connect(ctx.destination);
    dropsOut = g; }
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

function level(v, t) {
  if (t < v.t0) return 0;
  if (t < v.tp) return v.peak * (t - v.t0) / (v.tp - v.t0);
  return v.peak * Math.exp(-(t - v.tp) / v.tau);
}
function hit(bus, when, levelMul, filterMul) {
  const p = bus.p;
  voices = voices.filter(v => !v.dead && v.end > ctx.currentTime);
  if (voices.length >= SETTINGS.master.voiceLimit) {
    if (SETTINGS.master.steal === "skip") return;  // only one transition hit exists now, kept for safety
    let q = null, ql = Infinity; for (const v of voices) { const l = level(v, when); if (l < ql) { ql = l; q = v; } }
    const t = ctx.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setValueAtTime(level(q, t), t);
    q.g.gain.linearRampToValueAtTime(0, t + 0.05); q.src.stop(t + 0.07); q.dead = true;
    voices = voices.filter(v => v !== q);
  }
  const src = noise(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), pan = ctx.createStereoPanner();
  flt.type = "lowpass"; flt.Q.value = p.resonance;
  const peak = levelMul * (1 - p.levelRand * Math.random());
  const decay = rnd(p.decayMin, p.decayMax), tau = decay / 4.5;
  const fBase = p.filterBase, fPeak = Math.max(fBase + 1, p.filterPeak * filterMul * (1 - 0.35 * p.levelRand * Math.random()));
  const t0 = when, tp = when + p.attack, end = tp + decay * 1.1;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, tp); g.gain.setTargetAtTime(0, tp, tau);
  flt.frequency.setValueAtTime(fBase, t0); flt.frequency.exponentialRampToValueAtTime(fPeak, tp);
  flt.frequency.setTargetAtTime(fBase, tp, Math.max(0.02, tau * p.filterClose));
  pan.pan.value = (Math.random() * 2 - 1) * p.panRange;
  src.connect(flt).connect(g).connect(pan).connect(bus.chan);
  src.start(t0, Math.random() * pink.duration); src.stop(end + 0.05);
  const v = { src, g, t0, tp, tau, peak, end, dead: false };
  src.onended = () => { v.dead = true; };
  voices.push(v);
}
function drop(f0, level, when) {
  const d = SETTINGS.drops, o = ctx.createOscillator(), g = ctx.createGain(), n = 64, curve = new Float32Array(n);
  for (let k = 0; k < n; k++) { const x = k / (n - 1); curve[k] = f0 * Math.pow(d.rise, Math.log1p(9 * x) / Math.log(10)); }
  o.type = "sine"; o.frequency.setValueCurveAtTime(curve, when, d.length);
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level, when + d.attack);
  g.gain.setTargetAtTime(0, when + d.attack, d.length / 5);
  o.connect(g).connect(dropsOut); o.start(when); o.stop(when + d.length * 1.6);
}
function diveSounds() {
  const now = ctx.currentTime + 0.02, d = SETTINGS.drops;
  drop(d.high, 1, now); drop(d.low, d.lowLevel, now);
  hit(trans, now, 1, 1);
}

function begin() {
  if (playing || !ctx) return;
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
// scroll, the sound waits for the next click / tap / key press.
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
// Called on every dive (click / tap / key). Plays the drops and the transition hit if sound is allowed now;
// after a wheel-scroll dive the browser does not allow sound yet, so nothing plays.
export function playDive() {
  if (!ctx && !build()) return;
  if (ctx.state === "running") diveSounds();
  else ctx.resume().then(() => { if (ctx.state === "running") diveSounds(); }).catch(() => {});
}
// Ocean background goes silent while any video plays, and comes back when it is paused or ends.
export function setVideoPlaying(on) {
  videoOn = on;
  if (!ctx || !duck) return;
  const t = ctx.currentTime;
  duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(duck.gain.value, t);
  duck.gain.linearRampToValueAtTime(on ? 0 : 1, t + (on ? 0.8 : 2.5));
}
export function stopSound() {
  wanted = false;
  UNLOCK.forEach(e => window.removeEventListener(e, unlockOnce, true));
  halt(true);
}

// Hidden tab: fade out and let the browser stop computing audio; back on the tab: fade in again.
document.addEventListener("visibilitychange", () => {
  if (!ctx || !wanted) return;
  if (document.hidden) halt(true);
  else ctx.resume().then(() => { if (ctx.state === "running") begin(); });
});
