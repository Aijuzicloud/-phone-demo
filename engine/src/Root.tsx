import React from 'react';
import { Composition, staticFile } from 'remotion';
import { FPS, H, OUTRO, Promo, W, type CameraKey, type PromoProps } from './Promo';

type FocusSpec = { x: number; y: number; s: number; hold: number | 'end'; delay?: number };
type RecEvent = { t: number; type: string; x?: number; y?: number; zoom?: number; focus?: FocusSpec };
type Focus = { t: number; x: number; y: number; s: number; hold: number };
type Meta = { durationMs: number; events: RecEvent[] };

const BASE = { s: 1, x: 195, y: 422 };
const TAP_HOLD_MS = 900;
const EASE_MS = 600;
const MERGE_GAP_MS = 1600;

/** Push in only on taps marked zoom and on mark() with a focus; pan between close moments, ease back out between far ones. */
function cameraFor({ events, durationMs }: Meta): CameraKey[] {
  const taps: Focus[] = events
    .filter((e) => e.type === 'tap' && e.zoom && e.x !== undefined && e.y !== undefined)
    .map((e) => ({ t: e.t, x: e.x!, y: e.y!, s: e.zoom!, hold: TAP_HOLD_MS }));
  const marks: Focus[] = events
    .filter((e) => e.focus)
    .map((e) => {
      const f = e.focus!;
      const t = e.t + (f.delay ?? 200);
      return { t, x: f.x, y: f.y, s: f.s, hold: f.hold === 'end' ? durationMs - t : f.hold };
    });
  const items = [...taps, ...marks].sort((a, b) => a.t - b.t);
  const keys: CameraKey[] = [{ t: 0, ...BASE }];
  const push = (t: number, s: number, x: number, y: number) => {
    const last = keys[keys.length - 1];
    keys.push({ t: Math.max(t, last.t + 1), s, x, y });
  };
  let prev: Focus | null = null;
  for (const item of items) {
    const arrive = item.t - 80;
    if (prev) {
      const prevEnd = prev.t + prev.hold;
      push(Math.min(prevEnd, arrive - 1), prev.s, prev.x, prev.y);
      if (arrive - prevEnd >= MERGE_GAP_MS) {
        push(prevEnd + EASE_MS, BASE.s, BASE.x, BASE.y);
        push(arrive - EASE_MS, BASE.s, BASE.x, BASE.y);
      }
    } else {
      push(arrive - EASE_MS, BASE.s, BASE.x, BASE.y);
    }
    push(arrive, item.s, item.x, item.y);
    prev = item;
  }
  if (prev) push(prev.t + prev.hold, prev.s, prev.x, prev.y);
  return keys;
}

type Props = PromoProps & { flow: string; preview?: boolean };

export const Root: React.FC = () => (
  <Composition
    id="Promo"
    component={Promo as React.FC<Props>}
    width={W}
    height={H}
    fps={FPS}
    durationInFrames={1}
    defaultProps={{ flow: '', video: '', durationMs: 0, camera: [], brand: { name: '' } } as Props}
    calculateMetadata={async ({ props }) => {
      const meta: Meta = await fetch(staticFile(`${props.flow}.json`)).then((r) => r.json());
      const fps = props.preview ? 30 : FPS;
      return {
        fps,
        durationInFrames: Math.round((meta.durationMs / 1000 + OUTRO) * fps),
        props: { ...props, video: `${props.flow}.mp4`, durationMs: meta.durationMs, camera: cameraFor(meta) },
      };
    }}
  />
);
