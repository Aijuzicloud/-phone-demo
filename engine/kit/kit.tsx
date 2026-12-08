// Small toolkit for hand-written films. Import what helps; write everything else yourself.
import React from 'react';
import { Easing, Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Browser, WINDOW } from './Browser';
import { CLIPS } from './clips';
import { Phone, PHONE, type PhoneFinish } from './Phone';

/* ---------- time ---------- */
export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
/** 0→1 between start and start+dur frames, clamped. */
export const prog = (f: number, start: number, dur: number, ease = out) =>
  interpolate(f, [start, start + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frames per beat. 120 BPM at 30fps = 15 frames. */
export const beat = (bpm: number, fps = 30) => (60 / bpm) * fps;

/* ---------- layout ---------- */
/** W/H in px, P = portrait, u = 1 at 1080 on the short side; size everything in u. */
export const useStage = () => {
  const { width: W, height: H } = useVideoConfig();
  return { W, H, P: H > W, u: Math.min(W, H) / 1080 };
};

/* ---------- type ---------- */
/** One line of type that rises out of a mask at frame `at`. */
export const Reveal: React.FC<{
  at: number; size: number; color?: string; weight?: number; dur?: number; children: React.ReactNode; style?: React.CSSProperties;
}> = ({ at, size, color = '#1d1d1f', weight = 800, dur = 16, children, style }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, dur);
  return (
    <div style={{ overflow: 'hidden', paddingBottom: size * 0.12 }}>
      <div
        style={{
          transform: `translateY(${(1 - p) * 105}%)`, opacity: f < at ? 0 : 1, fontSize: size, fontWeight: weight, color,
          letterSpacing: weight >= 700 ? '-0.02em' : '0.01em', lineHeight: 1.18, whiteSpace: 'nowrap', ...style,
        }}
      >
        {children}
      </div>
    </div>
  );
};

/** A rule that draws outward from its centre. */
export const Rule: React.FC<{ at: number; width: number; color: string; thick?: number; dur?: number; style?: React.CSSProperties }> = ({
  at, width, color, thick = 4, dur = 20, style,
}) => {
  const f = useCurrentFrame();
  return <div style={{ width: width * prog(f, at, dur, inOut), height: thick, background: color, borderRadius: thick / 2, ...style }} />;
};

/* ---------- paths ---------- */
export type Pt = [number, number];
/** Smooth curve through points (Catmull-Rom), sampled as a polyline. */
export const catmull = (pts: Pt[], seg = 28): Pt[] => {
  const o: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < seg; k++) {
      const s = k / seg, s2 = s * s, s3 = s2 * s;
      const c = (j: 0 | 1) =>
        0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * s + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * s2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * s3);
      o.push([c(0), c(1)]);
    }
  }
  o.push(pts[pts.length - 1]);
  return o;
};
/** Arc from a to b bowing upward by `bulge` × distance. */
export const arc = (a: Pt, b: Pt, bulge = 0.2, n = 64): Pt[] => {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  if (ny > 0) { nx = -nx; ny = -ny; }
  const c: Pt = [mx + nx * len * bulge, my + ny * len * bulge];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, s = 1 - t;
    return [s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]] as Pt;
  });
};
/** Measured polyline: point at fraction t, and SVG `d` for the part between t0 and t1. */
export const track = (pts: Pt[]) => {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  const at = (t: number): Pt => {
    const L = total * Math.min(1, Math.max(0, t));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < L) i++;
    const k = (L - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)];
  };
  const d = (t0 = 0, t1 = 1) => {
    if (t1 <= t0) return '';
    const mid = pts.filter((_, i) => cum[i] > t0 * total && cum[i] < t1 * total);
    return [at(t0), ...mid, at(t1)].map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  };
  return { at, d, total };
};

/* ---------- dot map (public/dots.png from `promo.sh studio <p> <film> map`; white dots, add filter: 'invert(1)' on a light film) ---------- */
export const DOTS_W = 7200, DOTS_H = 3600;
export type Cam = { lon: number; lat: number; deg: number };
/** Camera looking at lon/lat with `deg` degrees of longitude across the frame width. */
export const mapCam = (cam: Cam, W: number, H: number) => {
  const ix = (lon: number) => ((lon + 180) / 360) * DOTS_W;
  const iy = (lat: number) => ((90 - lat) / 180) * DOTS_H;
  const s = W / ((cam.deg / 360) * DOTS_W);
  return {
    /** screen point for a lon/lat */
    at: (lon: number, lat: number): Pt => [(ix(lon) - ix(cam.lon)) * s + W / 2, (iy(lat) - iy(cam.lat)) * s + H / 2],
    /** CSS transform for an <Img src=dots.png> sized DOTS_W×DOTS_H with transformOrigin '0 0' */
    transform: `translate(${W / 2 - ix(cam.lon) * s}px, ${H / 2 - iy(cam.lat) * s}px) scale(${s})`,
  };
};
/** Blend two cameras; zoom is interpolated in log space so it feels even. */
export const mixCam = (a: Cam, b: Cam, t: number): Cam => ({
  lon: lerp(a.lon, b.lon, t), lat: lerp(a.lat, b.lat, t), deg: Math.exp(lerp(Math.log(a.deg), Math.log(b.deg), t)),
});

/* ---------- evidence ---------- */
/** Flat, front-facing browser window around a screenshot. `dark` for a dark film. */
export const BrowserFrame: React.FC<{ width: number; src: string; ratio?: number; host?: string; u: number; dark?: boolean; style?: React.CSSProperties }> = ({
  width, src, ratio = 900 / 1440, host, u, dark = false, style,
}) => (
  <div
    style={{
      width, borderRadius: 14 * u, overflow: 'hidden', background: dark ? '#111317' : '#ffffff',
      boxShadow: dark
        ? `0 ${40 * u}px ${120 * u}px rgba(0,0,0,.6), 0 0 0 ${u}px rgba(255,255,255,.08)`
        : `0 ${30 * u}px ${90 * u}px rgba(16,24,40,.16), 0 ${8 * u}px ${24 * u}px rgba(16,24,40,.08), 0 0 0 ${u}px rgba(16,24,40,.08)`,
      ...style,
    }}
  >
    <div style={{ height: 40 * u, display: 'flex', alignItems: 'center', padding: `0 ${16 * u}px`, gap: 8 * u }}>
      {[0, 1, 2].map((i) => <div key={i} style={{ width: 11 * u, height: 11 * u, borderRadius: 6 * u, background: dark ? '#3a3d44' : '#d9dbe0' }} />)}
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
        {host && <div style={{ padding: `${4 * u}px ${40 * u}px`, borderRadius: 8 * u, background: dark ? '#1c1f24' : '#f1f2f5', color: dark ? '#8b9099' : '#6e6e73', fontSize: 16 * u }}>{host}</div>}
      </div>
    </div>
    <Img src={src} style={{ width, height: width * ratio, display: 'block', objectFit: 'cover', objectPosition: 'top' }} />
  </div>
);

/* ---------- recorded clips ---------- */
/**
 * A recorded flow in its device (iPhone, Android or browser window, whichever it was recorded as), flat to camera.
 * name = flow name; record it first with `promo.sh make <project> <flow> preview`. height = device height in px;
 * from = seconds into the recording. Wrap it in your own transforms for camera moves.
 */
export const DeviceClip: React.FC<{ name: string; height: number; from?: number; finish?: PhoneFinish; host?: string; style?: React.CSSProperties }> = ({
  name, height, from = 0, finish = 'silver', host, style,
}) => {
  const { fps } = useVideoConfig();
  const clip = CLIPS[name];
  if (!clip) throw new Error(`no recording for clip "${name}"`);
  const desktop = clip.device === 'browser';
  const box = desktop ? WINDOW : PHONE;
  const s = height / box.height;
  const page = <OffthreadVideo src={staticFile(`clip-${name}.mp4`)} trimBefore={Math.round(from * fps)} muted style={{ width: '100%', height: '100%', display: 'block' }} />;
  return (
    <div style={{ width: box.width * s, height, ...style }}>
      <div style={{ width: box.width, height: box.height, transform: `scale(${s})`, transformOrigin: '0 0' }}>
        {desktop ? (
          <Browser host={host} dark={clip.theme === 'dark'}>{page}</Browser>
        ) : (
          <Phone finish={finish} model={clip.device === 'android' ? 'android' : 'iphone'} bar={clip.theme === 'dark' ? 'light' : 'dark'}>{page}</Phone>
        )}
      </div>
    </div>
  );
};
