import React from 'react';
import { Composition, staticFile } from 'remotion';
import type { DeviceKind } from './devices';
import { type Aspect, ASPECTS, Film, FILM_FPS, type FilmProps, type FilmScene, type Look, type SceneKind, type Stat } from './Film';
import { type Motif, MOTIFS } from './look';
import type { Callout, Source } from './scenes/Flat';
import type { Place } from './scenes/Globe';
import { type Chart, type Compare, type Feature, iconOf, type Quote, type Step } from './scenes/Panels';
import { K, SCREEN_CSS } from './Phone';
import { fitOf, FPS, OUTRO, Promo, type CameraKey, type PromoProps, type TutorialAspect, TUTORIAL_SIZES } from './Promo';
import { type Enter, ENTERS, type Exit, EXITS, type Move, MOVES, RHYTHM_NAMES, rhythmAt, type RhythmName } from './shots';

type FocusSpec = { x: number; y: number; s?: number; hold: number | 'end'; delay?: number };
type RecEvent = { t: number; type: string; x?: number; y?: number; zoom?: number; focus?: FocusSpec };
type Meta = { durationMs: number; events: RecEvent[]; device?: string };
type Item = { t: number; x: number; y: number; detail?: number; hold: number };

const CENTER = { x: SCREEN_CSS.width / 2, y: SCREEN_CSS.height / 2 };
const ZOOM = 1.3; // working framing: top or bottom half of the phone
const DETAIL = 1.55; // one stronger push for something the viewer must read
const MOVE_MS = 1400; // every camera move takes 1.2–1.8s
const PULL_MS = 1800; // long pull out at the end
const TAP_HOLD_MS = 1100;
const EDGE = 27; // show this much past the screen edge so the phone's rim and Dynamic Island stay in frame

/**
 * Telegram-style camera: whole phone for a beat, one push in to the half of the phone where the action is,
 * pan between top and bottom only when a tap would fall outside the frame, a stronger push for zoom taps and
 * focused marks, and a long pull out at the end. Never a zoom per tap.
 */
function cameraFor({ events, durationMs }: Meta, W: number, H: number): CameraKey[] {
  const per = (z: number) => fitOf(W, H) * z * K;
  const halfH = (z: number) => H / per(z) / 2;
  const halfW = (z: number) => W / per(z) / 2;
  const TOP = halfH(ZOOM) - EDGE;
  const BOTTOM = SCREEN_CSS.height - halfH(ZOOM) + EDGE;
  const clampY = (y: number, z: number) => Math.min(Math.max(y, halfH(z) - EDGE), SCREEN_CSS.height - halfH(z) + EDGE);
  const clampX = (x: number, z: number) =>
    halfW(z) >= CENTER.x + EDGE ? CENTER.x : Math.min(Math.max(x, halfW(z) - EDGE), SCREEN_CSS.width - halfW(z) + EDGE);
  const regionFor = (y: number) => (Math.abs(y - TOP) <= Math.abs(y - BOTTOM) + 80 ? TOP : BOTTOM);
  const inView = (y: number, cy: number, z: number) => Math.abs(y - cy) <= halfH(z) - 70;

  const items: Item[] = [
    ...events
      .filter((e) => e.type === 'tap' && e.x !== undefined && e.y !== undefined)
      .map((e) => ({ t: e.t, x: e.x!, y: e.y!, detail: e.zoom ? Math.max(e.zoom, DETAIL) : undefined, hold: TAP_HOLD_MS })),
    ...events
      .filter((e) => e.focus)
      .map((e) => {
        const f = e.focus!;
        const t = e.t + (f.delay ?? 200);
        return { t, x: f.x, y: f.y, detail: Math.min(1.8, Math.max(f.s ?? DETAIL, DETAIL)), hold: f.hold === 'end' ? durationMs - t : f.hold };
      }),
  ].sort((a, b) => a.t - b.t);

  const keys: CameraKey[] = [{ t: 0, s: 1, ...CENTER }];
  let cur = { s: 1, ...CENTER };
  let busy = 0;
  const go = (start: number, arrive: number, s: number, x: number, y: number) => {
    const last = keys[keys.length - 1];
    start = Math.max(start, last.t);
    arrive = Math.max(arrive, start + 450);
    if (start > last.t) keys.push({ t: start, ...cur });
    keys.push({ t: arrive, s, x, y });
    cur = { s, x, y };
  };

  const first = items[0];
  const openAt = Math.max(250, Math.min(1000, (first?.t ?? 2600) - MOVE_MS - 200));
  go(openAt, openAt + MOVE_MS, ZOOM, CENTER.x, first ? regionFor(first.y) : TOP);

  for (const item of items) {
    if (cur.s !== ZOOM && item.t - 150 > busy + MOVE_MS) go(busy, busy + MOVE_MS, ZOOM, CENTER.x, regionFor(cur.y));
    const arrive = item.t - 150;
    if (item.detail) go(Math.max(busy, arrive - MOVE_MS), arrive, item.detail, clampX(item.x, item.detail), clampY(item.y, item.detail));
    else if (cur.s !== ZOOM || !inView(item.y, cur.y, ZOOM)) go(Math.max(busy, arrive - MOVE_MS), arrive, ZOOM, CENTER.x, regionFor(item.y));
    busy = Math.max(busy, item.t + (item.detail ? item.hold : 200));
  }
  go(Math.min(Math.max(busy, durationMs - PULL_MS), durationMs - 900), durationMs, 1, CENTER.x, CENTER.y);
  return keys;
}

type Props = PromoProps & { flow: string; preview?: boolean; aspect?: TutorialAspect };

type StoryScene = {
  clip?: string;
  device?: DeviceKind;
  brand?: boolean;
  stats?: Stat[];
  features?: Feature[];
  steps?: Step[];
  compare?: Compare;
  chart?: Chart;
  quotes?: Quote[];
  logos?: string[];
  globe?: Place[];
  callout?: Callout & { image?: string };
  media?: string;
  badge?: string;
  motif?: Motif;
  enter?: Enter;
  exit?: Exit;
  move?: Move;
  beats?: number;
  seconds?: number;
  title?: string;
  subtitle?: string;
  from?: number;
  focus?: [number, number];
  zoom?: number;
  transition?: 'cut' | 'dip';
};

type Storyboard = {
  rhythm?: RhythmName;
  look?: Partial<Look>;
  music?: { file: string; volume?: number };
  scenes: StoryScene[];
  outro: { name: string; highlight?: string; subtitle?: string; beats?: number; seconds?: number };
};

/** Written by promo.sh film: the storyboard plus what it measured (clip sizes, music tempo). */
type FilmBundle = {
  film: Storyboard;
  clips: Record<string, { src: string; width: number; height: number; device: DeviceKind; durationMs: number }>;
  beats: { bpm: number; downbeat: number } | null;
  music: string | null;
  logo: string | null;
  host: string;
  /** Pictures and footage the storyboard names, by their path in the project. */
  assets: Record<string, Omit<Source, 'from'>>;
};

function check<T extends string>(i: number, field: string, value: T | undefined, allowed: T[]) {
  if (value !== undefined && !allowed.includes(value)) throw new Error(`scene ${i + 1}: unknown ${field} "${value}" (use ${allowed.join(', ')})`);
}

const CONTENT = ['features', 'steps', 'compare', 'chart', 'quotes', 'logos', 'globe', 'media', 'stats', 'brand'] as const;

/** A scene is whatever its one content field says; a clip alone is a device, a callout is a flat close-up of a clip or picture. */
function kindOf(s: StoryScene, i: number): SceneKind {
  const fields = CONTENT.filter((k) => s[k] !== undefined && s[k] !== false);
  if (fields.length > 1 || (fields.length && (s.clip || s.callout))) throw new Error(`scene ${i + 1}: use one of ${[...fields, s.clip ? 'clip' : '', s.callout ? 'callout' : ''].filter(Boolean).join(', ')} per scene`);
  if (s.callout) return 'callout';
  if (s.clip) return 'device';
  return fields[0] ?? 'statement';
}

function validate(s: StoryScene, kind: SceneKind, i: number) {
  const fail = (msg: string) => {
    throw new Error(`scene ${i + 1}: ${msg}`);
  };
  check(i, 'motif', s.motif, MOTIFS);
  const list = (v: unknown[] | undefined, name: string, min: number, max: number) => {
    if (!Array.isArray(v) || v.length < min || v.length > max) fail(`${name} needs ${min}–${max} items`);
  };
  if (kind === 'features') {
    list(s.features, 'features', 1, 4);
    for (const f of s.features!) if (!iconOf(f.icon)) fail(`no icon "${f.icon}"; use a Lucide name like shield-check, zap, globe (lucide.dev/icons)`);
  }
  if (kind === 'steps') list(s.steps, 'steps', 2, 4);
  if (kind === 'quotes') list(s.quotes, 'quotes', 1, 3);
  if (kind === 'logos') list(s.logos, 'logos', 1, 8);
  if (kind === 'compare') list(s.compare?.items, 'compare.items', 2, 5);
  if (kind === 'chart') list(s.chart?.values, 'chart.values', 2, 24);
  if (kind === 'globe') {
    list(s.globe, 'globe', 2, 10);
    for (const p of s.globe!) if (typeof p.lat !== 'number' || typeof p.lon !== 'number' || !p.name) fail('every globe place needs name, lat, lon');
  }
  if (kind === 'callout') {
    const box = s.callout!.box;
    if (!Array.isArray(box) || box.length !== 4 || box.some((v) => v < 0 || v > 1)) fail('callout.box is [x, y, w, h] as fractions 0–1 of the picture');
    if (!s.clip && !s.callout!.image) fail('callout needs a clip or callout.image');
  }
}

/** Every length is in beats (of the music, or of the rhythm's tempo without music), so cuts land on beats. */
function timeline(b: FilmBundle): { props: FilmProps; frames: number } {
  const fps = FILM_FPS;
  const name = b.film.rhythm ?? 'steady';
  if (!RHYTHM_NAMES.includes(name)) throw new Error(`unknown rhythm "${name}" (use ${RHYTHM_NAMES.join(', ')})`);
  const motif = b.film.look?.motif;
  if (motif !== undefined && !MOTIFS.includes(motif)) throw new Error(`unknown look.motif "${motif}" (use ${MOTIFS.join(', ')})`);
  const spb = 60 / (b.beats?.bpm ?? rhythmAt(name, 0).bpm);
  const at = (beats: number) => Math.round(beats * spb * fps);
  const count = b.film.scenes.length;
  let cursor = 0;
  let devices = 0;
  const scenes: FilmScene[] = b.film.scenes.map((s, i) => {
    check(i, 'enter', s.enter, ENTERS);
    check(i, 'exit', s.exit, EXITS);
    check(i, 'move', s.move, MOVES);
    const clip = s.clip ? b.clips[s.clip] : undefined;
    if (s.clip && !clip) throw new Error(`scene ${i + 1}: no recording for clip "${s.clip}"`);
    if (clip && s.device && (s.device === 'phone') !== (clip.device === 'phone')) {
      throw new Error(`scene ${i + 1}: clip "${s.clip}" was recorded as ${clip.device}; it can only be shown as ${clip.device === 'phone' ? 'phone' : 'laptop or browser'}`);
    }
    const kind = kindOf(s, i);
    validate(s, kind, i);
    const asset = (path: string) => {
      const a = b.assets[path];
      if (!a) throw new Error(`scene ${i + 1}: file "${path}" was not found in the project`);
      return { ...a, from: s.from ?? 0 };
    };
    const source: Source | undefined =
      kind === 'callout' ? (clip ? { src: clip.src, width: clip.width, height: clip.height, video: true, from: s.from ?? 0 } : asset(s.callout!.image!)) : kind === 'media' ? asset(s.media!) : undefined;
    const rhythm = rhythmAt(name, count > 1 ? i / (count - 1) : 0);
    const n = kind === 'device' ? devices++ : devices;
    const beats =
      s.seconds !== undefined ? s.seconds / spb : (s.beats ?? (kind === 'statement' ? rhythm.textBeats : kind === 'brand' || kind === 'stats' ? Math.max(4, rhythm.textBeats * 2) : rhythm.deviceBeats));
    const start = at(cursor);
    cursor += beats;
    return {
      kind,
      start,
      frames: at(cursor) - start,
      clip: clip && kind === 'device' ? { ...clip, device: s.device ?? clip.device, from: s.from ?? 0 } : undefined,
      enter: s.enter ?? rhythm.enters[n % rhythm.enters.length],
      exit: kind === 'device' ? (s.exit ?? rhythm.exits[n % rhythm.exits.length]) : 'none',
      move: s.move ?? 'none',
      rhythm,
      title: s.title ?? (kind === 'brand' ? b.film.outro.name : undefined),
      subtitle: s.subtitle,
      badge: s.badge,
      stats: s.stats,
      features: s.features,
      steps: s.steps,
      compare: s.compare,
      chart: s.chart,
      quotes: s.quotes,
      logos: s.logos?.map((path) => asset(path).src),
      globe: s.globe,
      callout: s.callout,
      source,
      motif: s.motif ?? b.film.look?.motif ?? 'none',
      focus: s.focus ?? null,
      zoom: s.zoom ?? 0.62,
      transition: s.transition ?? (i === 0 ? 'dip' : rhythm.transition),
    };
  });
  const outroStart = at(cursor);
  const outro = b.film.outro;
  cursor += outro.seconds !== undefined ? outro.seconds / spb : (outro.beats ?? 8);
  const frames = at(cursor);
  const look: Look = { backdrop: 'studio', accent: '#ff9a3d', finish: 'silver', ...b.film.look };
  return {
    frames,
    props: {
      scenes,
      outro: { ...outro, start: outroStart, frames: frames - outroStart, logo: b.logo ?? undefined },
      look,
      host: b.host,
      beatFrames: spb * fps,
      music: b.music && b.beats ? { src: b.music, trimBefore: Math.round(b.beats.downbeat * fps), volume: b.film.music?.volume ?? 0.9 } : undefined,
    },
  };
}

type FilmInput = FilmProps & { bundle: string; aspect: Aspect };

const FilmComposition: React.FC = () => (
  <Composition
    id="Film"
    component={Film as unknown as React.FC<FilmInput>}
    width={1920}
    height={1080}
    fps={FILM_FPS}
    durationInFrames={1}
    defaultProps={{ bundle: '', aspect: '16:9' } as FilmInput}
    calculateMetadata={async ({ props }) => {
      const bundle: FilmBundle = await fetch(staticFile(props.bundle)).then((r) => r.json());
      const { props: film, frames } = timeline(bundle);
      const [width, height] = ASPECTS[props.aspect];
      return { width, height, durationInFrames: frames, props: { ...props, ...film } };
    }}
  />
);

export const Root: React.FC = () => (
  <>
    <FilmComposition />
    <Composition
      id="Promo"
      component={Promo as React.FC<Props>}
      width={1080}
      height={1080}
      fps={FPS}
      durationInFrames={1}
      defaultProps={{ flow: '', video: '', durationMs: 0, camera: [], brand: { name: '' } } as Props}
      calculateMetadata={async ({ props }) => {
        const meta: Meta = await fetch(staticFile(`${props.flow}.json`)).then((r) => r.json());
        const fps = props.preview ? 30 : FPS;
        const aspect = props.aspect ?? '1:1';
        if (!TUTORIAL_SIZES[aspect]) throw new Error(`unknown tutorial aspect "${aspect}" (use ${Object.keys(TUTORIAL_SIZES).join(', ')})`);
        const [width, height] = TUTORIAL_SIZES[aspect];
        return {
          fps,
          width,
          height,
          durationInFrames: Math.round((meta.durationMs / 1000 + OUTRO) * fps),
          props: { ...props, video: `${props.flow}.mp4`, durationMs: meta.durationMs, camera: cameraFor(meta, width, height), look: { ...props.look, model: meta.device === 'android' ? 'android' : 'iphone' } },
        };
      }}
    />
  </>
);
