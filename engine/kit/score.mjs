// node score.mjs <score.json> <out.wav>
// Synthesizes a music-and-effects track from a cue list, so every sound lands on a picture event.
// Cue time: "at" in seconds, or "f" in frames (score.fps, default 30). Sounds: see SOUNDS below.
import { readFileSync, writeFileSync } from 'node:fs';

const spec = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const OUT = process.argv[3];
const RATE = 44100, FPS = spec.fps ?? 30, BPM = spec.bpm ?? 120, BEAT = 60 / BPM;
const DUR = spec.duration ?? (spec.frames ? spec.frames / FPS : null);
if (!DUR) throw new Error('score.json needs "duration" (seconds) or "frames"');
const N = Math.ceil(RATE * DUR);
const L = new Float32Array(N), R = new Float32Array(N), VL = new Float32Array(N), VR = new Float32Array(N);

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const time = (c, k = 'at', fk = 'f') => (c[fk] != null ? c[fk] / FPS : c[k]);
const put = (t0, buf, pan = 0, send = 0) => {
  const i0 = Math.floor(t0 * RATE), gl = Math.cos(((pan + 1) * Math.PI) / 4), gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < buf.length; i++) {
    const j = i0 + i;
    if (j < 0 || j >= N) continue;
    L[j] += buf[i] * gl; R[j] += buf[i] * gr; VL[j] += buf[i] * gl * send; VR[j] += buf[i] * gr * send;
  }
};
const gen = (dur, fn) => { const b = new Float32Array(Math.max(1, Math.floor(dur * RATE))); for (let i = 0; i < b.length; i++) b[i] = fn(i / RATE, i); return b; };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const chord = (name) => {
  const m = /^([A-G])([#b]?)(m?)/.exec(name);
  if (!m) throw new Error('bad chord ' + name);
  const root = 48 + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return { root, tones: [0, m[3] ? 3 : 4, 7].map((i) => root + 12 + i) };
};

const kick = (amp) => { let ph = 0; return gen(0.45, (t) => { ph += (2 * Math.PI * (45 + 90 * Math.exp(-t * 28))) / RATE; return Math.sin(ph) * Math.exp(-t * 7) * amp; }); };
const hat = (amp) => { let p = 0; return gen(0.07, (t) => { const n = rnd(), h = n - p; p = n; return h * Math.exp(-t * 60) * amp; }); };
const pad = (dur, midis, amp, atk = 0.6, rel = 1.2) => gen(dur + rel, (t) => {
  const env = Math.min(1, t / atk) * (t > dur ? Math.exp((-(t - dur) * 3) / rel) : 1);
  let s = 0;
  for (const m of midis) for (const d of [-0.07, 0.07]) { const f = hz(m + d); s += Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t); }
  return (s / (midis.length * 2)) * env * amp;
});
const bass = (dur, m, amp) => gen(dur, (t) => { const f = hz(m); return (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * Math.min(1, t / 0.01) * Math.exp(-t * 1.6) * amp; });
const pluck = (m, amp) => {
  const len = Math.round(RATE / hz(m)), ring = Float32Array.from({ length: len }, rnd);
  let k = 0;
  return gen(1.6, () => { const v = ring[k]; ring[k] = 0.996 * 0.5 * (v + ring[(k + 1) % len]); k = (k + 1) % len; return v * amp; });
};
const ping = (m, amp) => gen(2.2, (t) => { const f = hz(m); return (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.01 * t)) * Math.exp(-t * 3) * Math.min(1, t / 0.003) * amp; });
const swell = (dur, amp, peak) => { let lp = 0; return gen(dur, (t) => { const x = t / dur, env = x < peak ? Math.pow(x / peak, 2) : Math.exp(-(x - peak) * 8); lp += (0.02 + 0.3 * env) * (rnd() - lp); return lp * env * amp; }); };
const glitch = (amp) => gen(0.05, (t, i) => (Math.floor(i / 40) % 2 ? 1 : -1) * rnd() * Math.exp(-t * 50) * amp);
const drone = (dur, amp) => gen(dur, (t) => Math.min(1, t / 1.5) * Math.min(1, (dur - t) / 0.3) * (Math.sin(2 * Math.PI * 55 * t) + 0.5 * Math.sin(2 * Math.PI * 82.6 * t + Math.sin(t * 0.7))) * amp);

const SOUNDS = {
  /** low bed for tension: dur */
  drone: (t, c) => put(t, drone(c.dur ?? 4, 0.16 * (c.gain ?? 1))),
  /** quiet kick every beat, from at to "to": tension pulse */
  pulse: (t, c) => { for (let x = t; x < (c.to ?? t + 4); x += BEAT) put(x, kick(0.28 * (c.gain ?? 1))); },
  /** uneasy pad: dur, notes (midi) */
  unease: (t, c) => put(t, pad(c.dur ?? 4, c.notes ?? [57, 58, 64], 0.06, 1.5, 0.3), 0, 0.4),
  /** stutter clicks from at to "to": stalls, errors, packet loss */
  glitch: (t, c) => { for (let x = t; x < (c.to ?? t + 0.6); x += 0.09 + Math.abs(rnd()) * 0.07) put(x, glitch(0.18), rnd() * 0.6); },
  /** air swelling up to the next cut: dur */
  riser: (t, c) => put(t, swell(c.dur ?? 1, 0.5, 0.97), 0, 0.3),
  /** short movement: dur, pan */
  whoosh: (t, c) => put(t, swell(c.dur ?? 0.5, 0.35, 0.6), c.pan ?? 0, 0.4),
  /** the turn: kick + air + chord. size "small" for accents */
  hit: (t, c) => {
    const small = c.size === 'small';
    put(t, kick(small ? 0.8 : 0.9));
    put(t, swell(small ? 0.4 : 0.9, small ? 0.3 : 0.5, 0.05), 0, 0.6);
    if (!small) put(t, pad(1, chord(c.chord ?? 'C').tones.concat([chord(c.chord ?? 'C').root, chord(c.chord ?? 'C').root + 7]), 0.25, 0.01, 2.5), 0, 0.7);
  },
  /** bright bell: note (midi, default 88) */
  ping: (t, c) => put(t, ping(c.note ?? 88, 0.15 * (c.gain ?? 1)), c.pan ?? 0, 0.7),
  /** plucked string: note */
  pluck: (t, c) => { put(t, pluck(c.note ?? 72, 0.35), c.pan ?? 0, 0.5); put(t - 0.12, swell(0.3, 0.12, 0.5)); },
  /** many tiny bells: count, every (seconds) */
  ticks: (t, c) => { for (let i = 0; i < (c.count ?? 8); i++) put(t + i * (c.every ?? 0.1), ping(96 + (i % 3) * 2, 0.035), rnd() * 0.8, 0.6); },
  /** music bed until "to": chords (one per bar), kickFrom, hatFrom, lift (louder drums from here) */
  groove: (t, c) => {
    const to = c.to ?? DUR, names = c.chords ?? ['C', 'G', 'Am', 'F'];
    for (let bar = 0; t + bar * 4 * BEAT < to; bar++) {
      const t0 = t + bar * 4 * BEAT, ch = chord(names[bar % names.length]);
      put(t0, pad(Math.min(4 * BEAT, to - t0), ch.tones.map((m) => m + 12), 0.08, 0.3, 0.6), 0, 0.5);
      for (let b = 0; b < 4 && t0 + b * BEAT < to; b++) {
        const x = t0 + b * BEAT, loud = c.lift != null && x >= c.lift;
        if (x >= (c.kickFrom ?? t)) put(x, kick(loud ? 0.55 : 0.42));
        put(x, bass(0.45, ch.root - 12 + (b === 3 ? 7 : 0), 0.22));
        if (x >= (c.hatFrom ?? t)) put(x + BEAT / 2, hat(loud ? 0.16 : 0.1), 0.3);
      }
    }
  },
  /** soft UI click for taps: gain */
  tap: (t, c) => { const a = 0.22 * (c.gain ?? 1); let p = 0; put(t, gen(0.04, (x) => { const n = rnd(), h = n - p; p = n; return (h * 0.5 + Math.sin(2 * Math.PI * 1900 * x) * 0.6) * Math.exp(-x * 140) * a; }), c.pan ?? 0, 0.15); },
  /** light music bed without drums until "to": soft pads plus an eighth-note pluck arpeggio; chords (one per bar), gain */
  bed: (t, c) => {
    const to = c.to ?? DUR, names = c.chords ?? ['F', 'C', 'Dm', 'Bb'], g = c.gain ?? 1;
    for (let bar = 0; t + bar * 4 * BEAT < to; bar++) {
      const t0 = t + bar * 4 * BEAT, ch = chord(names[bar % names.length]);
      put(t0, pad(Math.min(4 * BEAT, to - t0), ch.tones, 0.05 * g, 0.8, 1.2), 0, 0.6);
      const arp = [ch.tones[0] + 12, ch.tones[1] + 12, ch.tones[2] + 12, ch.tones[1] + 24];
      for (let k = 0; k < 8 && t0 + (k * BEAT) / 2 < to - 0.3; k++) put(t0 + (k * BEAT) / 2, pluck(arp[k % 4], (k % 2 ? 0.06 : 0.09) * g), k % 2 ? 0.35 : -0.35, 0.5);
    }
  },
  /** final chord that rings out */
  end: (t, c) => { const ch = chord(c.chord ?? 'C'); put(t, kick(0.8)); put(t, pad(1.5, [ch.root, ch.root + 7, ...ch.tones, ch.tones[0] + 12], 0.22, 0.02, 2.5), 0, 0.8); put(t, ping(84, 0.12), 0, 0.8); },
};

for (const c of spec.cues) {
  const fn = SOUNDS[c.sound];
  if (!fn) throw new Error(`unknown sound "${c.sound}"; use one of: ${Object.keys(SOUNDS).join(', ')}`);
  const t = time(c);
  if (t == null) throw new Error(`cue ${JSON.stringify(c)} needs "at" (seconds) or "f" (frames)`);
  if (c.to == null && c.toF != null) c.to = c.toF / FPS;
  if (c.lift == null && c.liftF != null) c.lift = c.liftF / FPS;
  if (c.kickFrom == null && c.kickFromF != null) c.kickFrom = c.kickFromF / FPS;
  if (c.hatFrom == null && c.hatFromF != null) c.hatFrom = c.hatFromF / FPS;
  fn(t, c);
}

const verb = (x, off) => {
  const y = new Float32Array(N);
  for (const d of [1557, 1617, 1491, 1422].map((v) => v + off)) {
    const buf = new Float32Array(d); let k = 0, lp = 0;
    for (let i = 0; i < N; i++) { const o = buf[k]; lp = o * 0.8 + lp * 0.2; buf[k] = x[i] + lp * 0.84; y[i] += o * 0.25; k = (k + 1) % d; }
  }
  for (const d of [225 + off, 556 + off]) {
    const buf = new Float32Array(d); let k = 0;
    for (let i = 0; i < N; i++) { const b = buf[k], v = y[i] + b * 0.5; buf[k] = v; y[i] = b - v * 0.5; k = (k + 1) % d; }
  }
  return y;
};
const vl = verb(VL, 0), vr = verb(VR, 23);
let peak = 1e-9;
for (let i = 0; i < N; i++) { L[i] += vl[i] * 0.5; R[i] += vr[i] * 0.5; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const g = 0.9 / peak, fade = RATE * 1.5;
const wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const k = i > N - fade ? (N - i) / fade : 1;
  wav.writeInt16LE(Math.round(Math.tanh(L[i] * g) * k * 32767), 44 + i * 4);
  wav.writeInt16LE(Math.round(Math.tanh(R[i] * g) * k * 32767), 46 + i * 4);
}
writeFileSync(OUT, wav);
console.log(`score: ${spec.cues.length} cues, ${DUR.toFixed(1)}s -> ${OUT}`);
