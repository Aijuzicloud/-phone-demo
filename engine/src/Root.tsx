import React from 'react';
import { Composition, staticFile } from 'remotion';
import { type Caption, fitOf, FPS, type Frame, FRAMES, OUTRO, Promo, type CameraKey, type PromoProps, type TutorialAspect, TUTORIAL_SIZES } from './Promo';

type FocusSpec = { x: number; y: number; s?: number; hold: number | 'end'; delay?: number };
type RecEvent = { t: number; type: string; x?: number; y?: number; zoom?: number; focus?: FocusSpec; text?: string };
type Meta = { durationMs: number; events: RecEvent[]; device?: 'phone' | 'android' | 'browser'; theme?: 'light' | 'dark'; bar?: 'dark' | 'light' };
type Item = { t: number; x: number; y: number; detail?: number; hold: number };

const MOVE_MS = 1400; // every camera move takes 1.2–1.8s
const PULL_MS = 1800; // long pull out at the end
const TAP_HOLD_MS = 1100;

/**
 * Telegram-style camera: whole device for a beat, one push in to the part of the screen where the action is,
 * pan only when a tap would fall outside the frame, a stronger push for zoom taps and focused marks, and a long
 * pull out at the end. Never a zoom per tap.
 */
function cameraFor({ events, durationMs }: Meta, fr: Frame, W: number, H: number): CameraKey[] {
  const { screen, edge, zoom: ZOOM, detail: DETAIL } = fr;
  const center = { x: screen.width / 2, y: screen.height / 2 };
  const per = (z: number) => fitOf(fr, W, H) * z * fr.k;
  const halfH = (z: number) => H / per(z) / 2;
  const halfW = (z: number) => W / per(z) / 2;
  const clampY = (y: number, z: number) =>
    halfH(z) * 2 >= screen.height + edge.top + edge.bottom ? center.y : Math.min(Math.max(y, halfH(z) - edge.top), screen.height - halfH(z) + edge.bottom);
  const clampX = (x: number, z: number) =>
    halfW(z) >= center.x + edge.side ? center.x : Math.min(Math.max(x, halfW(z) - edge.side), screen.width - halfW(z) + edge.side);
  const TOP = clampY(0, ZOOM);
  const BOTTOM = clampY(screen.height, ZOOM);
  const regionFor = (y: number) => (Math.abs(y - TOP) <= Math.abs(y - BOTTOM) + 80 ? TOP : BOTTOM);
  const inView = (p: { x: number; y: number }, c: { x: number; y: number }, z: number) =>
    Math.abs(p.y - c.y) <= halfH(z) - fr.margin && Math.abs(p.x - c.x) <= halfW(z) - fr.margin;

  const items: Item[] = [
    ...events
      .filter((e) => e.type === 'tap' && e.x !== undefined && e.y !== undefined)
      .map((e) => ({ t: e.t, x: e.x!, y: e.y!, detail: e.zoom ? DETAIL : undefined, hold: TAP_HOLD_MS })),
    ...events
      .filter((e) => e.focus)
      .map((e) => {
        const f = e.focus!;
        const t = e.t + (f.delay ?? 200);
        return { t, x: f.x, y: f.y, detail: Math.min(fr.maxDetail, Math.max(f.s ?? DETAIL, DETAIL)), hold: f.hold === 'end' ? durationMs - t : f.hold };
      }),
  ].sort((a, b) => a.t - b.t);

  const keys: CameraKey[] = [{ t: 0, s: 1, ...center }];
  let cur = { s: 1, ...center };
  let busy = 0;
  const go = (start: number, arrive: number, s: number, x: number, y: number) => {
    const last = keys[keys.length - 1];
    start = Math.max(start, last.t);
    arrive = Math.max(arrive, start + 450);
    if (start > last.t) keys.push({ t: start, ...cur });
    keys.push({ t: arrive, s, x, y });
    cur = { s, x, y };
  };
  const work = (p: { x: number; y: number }) => ({ x: clampX(p.x, ZOOM), y: regionFor(p.y) });

  const first = items[0];
  const openAt = Math.max(250, Math.min(1000, (first?.t ?? 2600) - MOVE_MS - 200));
  const open = first ? work(first) : { x: center.x, y: TOP };
  go(openAt, openAt + MOVE_MS, ZOOM, open.x, open.y);

  for (const item of items) {
    if (cur.s !== ZOOM && item.t - 150 > busy + MOVE_MS) {
      const back = work(cur);
      go(busy, busy + MOVE_MS, ZOOM, back.x, back.y);
    }
    const arrive = item.t - 150;
    if (item.detail) go(Math.max(busy, arrive - MOVE_MS), arrive, item.detail, clampX(item.x, item.detail), clampY(item.y, item.detail));
    else if (cur.s !== ZOOM || !inView(item, cur, ZOOM)) {
      const to = work(item);
      go(Math.max(busy, arrive - MOVE_MS), arrive, ZOOM, to.x, to.y);
    }
    busy = Math.max(busy, item.t + (item.detail ? item.hold : 200));
  }
  go(Math.min(Math.max(busy, durationMs - PULL_MS), durationMs - 900), durationMs, 1, center.x, center.y);
  return keys;
}

/** Each caption stays until the next one, long enough to read, and never past the end of the recording. */
function captionsFor({ events, durationMs }: Meta): Caption[] {
  const says = events.filter((e) => e.type === 'say' && e.text);
  return says.map((e, i) => {
    const next = says[i + 1]?.t ?? Infinity;
    const read = Math.max(2200, 1400 + 90 * e.text!.length);
    return { t: e.t, end: Math.min(next - 100, e.t + read, durationMs - 300), text: e.text! };
  });
}

type Props = Omit<PromoProps, 'captions'> & { flow: string; preview?: boolean; aspect?: TutorialAspect; captions?: Caption[] | boolean };

export const Root: React.FC = () => (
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
      const device = meta.device ?? 'phone';
      const fr = FRAMES[device === 'browser' ? 'browser' : 'phone'];
      return {
        fps,
        width,
        height,
        durationInFrames: Math.round((meta.durationMs / 1000 + OUTRO) * fps),
        props: {
          ...props,
          video: `${props.flow}.mp4`,
          durationMs: meta.durationMs,
          device,
          theme: meta.theme ?? 'light',
          look: { ...props.look, statusBar: props.look?.statusBar ?? meta.bar },
          camera: cameraFor(meta, fr, width, height),
          captions: props.captions === false ? [] : captionsFor(meta),
          taps: meta.events.filter((e) => e.type === 'tap').map((e) => ({ t: e.t, x: e.x!, y: e.y! })),
        },
      };
    }}
  />
);
