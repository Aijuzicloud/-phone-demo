import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BAR, Browser, VIEW_CSS, WINDOW } from './Browser';
import { K, PHONE, Phone, type PhoneFinish, SCREEN_CSS } from './Phone';

export const FPS = 60;
export const OUTRO = 2.1;

export type TutorialAspect = '1:1' | '9:16' | '16:9';
export const TUTORIAL_SIZES: Record<TutorialAspect, [number, number]> = { '1:1': [1080, 1080], '9:16': [1080, 1920], '16:9': [1920, 1080] };

/**
 * Where the recorded page sits inside its device: screen size in CSS px, k = frame units per CSS px, the screen's
 * offset inside the device, how much of the video frame the whole device fills, and the camera's zoom levels.
 */
export type FrameKind = 'phone' | 'browser';
export type Frame = {
  screen: { width: number; height: number };
  k: number;
  outer: { width: number; height: number };
  inset: { x: number; y: number };
  fill: { height: number; width: number };
  zoom: number;
  detail: number;
  maxDetail: number;
  edge: { top: number; bottom: number; side: number };
  margin: number;
};
const PHONE_INSET = (PHONE.width - SCREEN_CSS.width * K) / 2;
export const FRAMES: Record<FrameKind, Frame> = {
  phone: {
    screen: SCREEN_CSS,
    k: K,
    outer: PHONE,
    inset: { x: PHONE_INSET, y: PHONE_INSET },
    fill: { height: 0.93, width: 0.86 },
    zoom: 1.3,
    detail: 1.55,
    maxDetail: 1.8,
    edge: { top: 27, bottom: 27, side: 27 },
    margin: 70,
  },
  browser: {
    screen: VIEW_CSS,
    k: 1,
    outer: WINDOW,
    inset: { x: 0, y: BAR },
    fill: { height: 0.86, width: 0.88 },
    zoom: 1.6,
    detail: 2,
    maxDetail: 2.4,
    edge: { top: BAR + 12, bottom: 12, side: 12 },
    margin: 110,
  },
};

/** Scale that makes the whole device fill its share of the frame. */
export const fitOf = (fr: Frame, W: number, H: number) => Math.min((H * fr.fill.height) / fr.outer.height, (W * fr.fill.width) / fr.outer.width);

/** Camera keys: s = zoom over the fitted device (1 = whole device), x/y = screen CSS pixel at the frame centre; t = ms of the recording. */
export type CameraKey = { t: number; s: number; x: number; y: number };
export type Caption = { t: number; end: number; text: string };
export type Point = { t: number; x: number; y: number };
export type Track = { src: string; volume?: number; loop?: boolean };

/** name: outro wordmark; highlight: substring of name drawn in accent; logo: file in public/ (square, shown round). */
export type Brand = { name: string; highlight?: string; accent?: string; logo?: string };

/** bg: one colour, or [centre, edge] for a soft radial gradient; statusBar: text colour over the page (default: measured from the page). */
export type TutorialLook = { bg?: string | [string, string]; phone?: PhoneFinish; statusBar?: 'dark' | 'light' };

export type PromoProps = {
  video: string;
  durationMs: number;
  camera: CameraKey[];
  brand: Brand;
  look?: TutorialLook;
  device?: 'phone' | 'android' | 'browser';
  theme?: 'light' | 'dark';
  host?: string;
  captions?: Caption[];
  taps?: Point[];
  audio?: Track[];
};

const Wordmark: React.FC<{ brand: Brand }> = ({ brand }) => {
  const at = brand.highlight ? brand.name.indexOf(brand.highlight) : -1;
  if (at < 0) return <>{brand.name}</>;
  return (
    <>
      {brand.name.slice(0, at)}
      <span style={{ color: brand.accent ?? '#ff9a3d' }}>{brand.highlight}</span>
      {brand.name.slice(at + brand.highlight!.length)}
    </>
  );
};

// Soft in-out, close to the slow camera of Telegram's feature videos.
const smooth = Easing.bezier(0.7, 0, 0.3, 1);

function cameraAt(keys: CameraKey[], t: number): CameraKey {
  if (t <= keys[0].t) return keys[0];
  for (let i = 1; i < keys.length; i += 1) {
    const a = keys[i - 1];
    const b = keys[i];
    if (t <= b.t) {
      const p = smooth((t - a.t) / Math.max(1, b.t - a.t));
      return { t, s: a.s + (b.s - a.s) * p, x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
    }
  }
  return keys[keys.length - 1];
}

/** Desktop pointer: rests, then glides to each click and arrives just before it. */
function cursorAt(taps: Point[], t: number, rest: { x: number; y: number }) {
  let from = rest;
  let prevT = -Infinity;
  for (const tap of taps) {
    const startMove = Math.max(prevT + 150, tap.t - 750);
    if (t < startMove) return from;
    if (t < tap.t - 60) {
      const p = smooth((t - startMove) / Math.max(1, tap.t - 60 - startMove));
      return { x: from.x + (tap.x - from.x) * p, y: from.y + (tap.y - from.y) * p };
    }
    from = tap;
    prevT = tap.t;
  }
  return from;
}

const background = (bg: TutorialLook['bg']) => {
  const [c0, c1] = Array.isArray(bg) ? bg : bg ? [bg, bg] : ['#f2f2f6', '#dfe0e7'];
  return `radial-gradient(ellipse 75% 75% at 50% 45%, ${c0} 0%, ${c1} 100%)`;
};

const Pointer: React.FC = () => (
  <svg width={26} height={34} viewBox="0 0 26 34" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.3))' }}>
    <path d="M2 2v26l7-6.5 4.6 10.2 4.4-2-4.6-10H23Z" fill="#111" stroke="#fff" strokeWidth={2} strokeLinejoin="round" />
  </svg>
);

export const Promo: React.FC<PromoProps> = ({ video, durationMs, camera, brand, look = {}, device = 'phone', theme = 'light', host, captions = [], taps = [], audio = [] }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H, durationInFrames } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const endFrame = Math.round((durationMs / 1000) * fps);
  const desktop = device === 'browser';
  const fr = FRAMES[desktop ? 'browser' : 'phone'];

  const enter = interpolate(frame, [0, fps * 1.0], [0, 1], { extrapolateRight: 'clamp', easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const leave = interpolate(frame, [endFrame - Math.round(fps / 15), endFrame + Math.round(fps * 0.43)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic) });
  const deviceScale = (0.94 + 0.06 * enter) * (1 - 0.12 * leave);
  const deviceOpacity = Math.min(1, frame / (fps * 0.25)) * (1 - leave);

  const cam = cameraAt(camera, ms);
  const S = fitOf(fr, W, H) * cam.s;
  const px = fr.inset.x + cam.x * fr.k;
  const py = fr.inset.y + cam.y * fr.k;

  const logoIn = spring({ frame: frame - endFrame - Math.round(fps * 0.23), fps, config: { damping: 14, mass: 0.8, stiffness: 140 } });
  const wordIn = spring({ frame: frame - endFrame - Math.round(fps * 0.43), fps, config: { damping: 20, stiffness: 120 } });
  const u = Math.min(W, H) / 1080;

  const page = <OffthreadVideo src={staticFile(video)} muted style={{ width: '100%', height: '100%', display: 'block' }} />;
  const pointer = desktop ? cursorAt(taps, ms, { x: fr.screen.width * 0.62, y: fr.screen.height * 0.72 }) : null;
  const caption = captions.find((c) => ms >= c.t - 150 && ms < c.end);
  const captionIn = caption ? Math.max(0, Math.min(1, (ms - caption.t + 150) / 260, (caption.end - ms) / 260)) : 0;

  return (
    <AbsoluteFill style={{ background: background(look.bg) }}>
      {audio.map((a) => (
        <Audio key={a.src} src={staticFile(a.src)} loop={a.loop} volume={(f) => (a.volume ?? 1) * Math.min(1, (durationInFrames - f) / fps)} />
      ))}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transformOrigin: '0 0',
          transform: `translate(${W / 2 - px * S}px, ${H / 2 - py * S}px) scale(${S})`,
        }}
      >
        <div style={{ position: 'relative', opacity: deviceOpacity, transform: `scale(${deviceScale})`, transformOrigin: '50% 50%' }}>
          {desktop ? (
            <Browser host={host} dark={theme === 'dark'}>
              {page}
            </Browser>
          ) : (
            <Phone finish={look.phone} model={device === 'android' ? 'android' : 'iphone'} bar={look.statusBar ?? 'dark'}>
              {page}
            </Phone>
          )}
          {pointer ? (
            <div style={{ position: 'absolute', left: fr.inset.x + pointer.x * fr.k - 2, top: fr.inset.y + pointer.y * fr.k - 2 }}>
              <Pointer />
            </div>
          ) : null}
        </div>
      </div>
      {caption ? (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: H * 0.045, display: 'flex', justifyContent: 'center', opacity: captionIn * (1 - leave) }}>
          <div
            style={{
              maxWidth: W * 0.84,
              padding: `${16 * u}px ${32 * u}px`,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.94)',
              color: '#1d1d1f',
              fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif',
              fontWeight: 600,
              fontSize: 36 * u,
              lineHeight: 1.25,
              textAlign: 'center',
              boxShadow: '0 0 0 1px rgba(16,24,40,0.06), 0 14px 40px rgba(16,24,40,0.16)',
              transform: `translateY(${(1 - captionIn) * 14 * u}px)`,
            }}
          >
            {caption.text}
          </div>
        </div>
      ) : null}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 40 * u, opacity: logoIn > 0.001 ? 1 : 0 }}>
        {brand.logo ? (
          <div
            style={{
              width: 220 * u,
              height: 220 * u,
              borderRadius: '50%',
              overflow: 'hidden',
              transform: `scale(${0.6 + 0.4 * logoIn})`,
              opacity: Math.min(1, logoIn * 1.5),
              boxShadow: '0 0 0 1px rgba(16,24,40,0.06), 0 24px 60px rgba(16,24,40,0.16)',
            }}
          >
            <Img src={staticFile(brand.logo)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        ) : null}
        <div
          style={{
            color: '#101828',
            fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", sans-serif',
            fontWeight: 800,
            fontSize: 72 * u,
            letterSpacing: 2,
            opacity: wordIn,
            transform: `translateY(${(1 - wordIn) * 24}px)`,
          }}
        >
          <Wordmark brand={brand} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
