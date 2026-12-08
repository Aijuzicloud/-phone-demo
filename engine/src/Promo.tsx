import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { K, PHONE, Phone, type PhoneFinish, type PhoneModel, SCREEN_CSS } from './Phone';

export const FPS = 60;
export const OUTRO = 2.1;

export type TutorialAspect = '1:1' | '9:16' | '16:9';
export const TUTORIAL_SIZES: Record<TutorialAspect, [number, number]> = { '1:1': [1080, 1080], '9:16': [1080, 1920], '16:9': [1920, 1080] };

/** Camera keys: s = zoom over the fitted phone (1 = whole phone), x/y = screen CSS pixel at the frame centre; t = ms of the recording. */
export type CameraKey = { t: number; s: number; x: number; y: number };

/** name: outro wordmark; highlight: substring of name drawn in accent; logo: file in public/ (square, shown round). */
export type Brand = { name: string; highlight?: string; accent?: string; logo?: string };

/** bg: one colour, or [centre, edge] for a soft radial gradient; model follows the recorded device. */
export type TutorialLook = { bg?: string | [string, string]; phone?: PhoneFinish; model?: PhoneModel };

export type PromoProps = { video: string; durationMs: number; camera: CameraKey[]; brand: Brand; look?: TutorialLook };

/** Scale that makes the whole phone fill 93% of the frame height (or 86% of its width, whichever is tighter). */
export const fitOf = (W: number, H: number) => Math.min((H * 0.93) / PHONE.height, (W * 0.86) / PHONE.width);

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

const background = (bg: TutorialLook['bg']) => {
  const [c0, c1] = Array.isArray(bg) ? bg : bg ? [bg, bg] : ['#f2f2f6', '#dfe0e7'];
  return `radial-gradient(ellipse 75% 75% at 50% 45%, ${c0} 0%, ${c1} 100%)`;
};

export const Promo: React.FC<PromoProps> = ({ video, durationMs, camera, brand, look = {} }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const endFrame = Math.round((durationMs / 1000) * fps);

  const enter = interpolate(frame, [0, fps * 1.0], [0, 1], { extrapolateRight: 'clamp', easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const leave = interpolate(frame, [endFrame - Math.round(fps / 15), endFrame + Math.round(fps * 0.43)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic) });
  const phoneScale = (0.94 + 0.06 * enter) * (1 - 0.12 * leave);
  const phoneOpacity = Math.min(1, frame / (fps * 0.25)) * (1 - leave);

  const cam = cameraAt(camera, ms);
  const S = fitOf(W, H) * cam.s;
  const inset = (PHONE.width - SCREEN_CSS.width * K) / 2;
  const px = inset + cam.x * K;
  const py = inset + cam.y * K;

  const logoIn = spring({ frame: frame - endFrame - Math.round(fps * 0.23), fps, config: { damping: 14, mass: 0.8, stiffness: 140 } });
  const wordIn = spring({ frame: frame - endFrame - Math.round(fps * 0.43), fps, config: { damping: 20, stiffness: 120 } });
  const u = Math.min(W, H) / 1080;

  return (
    <AbsoluteFill style={{ background: background(look.bg) }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transformOrigin: '0 0',
          transform: `translate(${W / 2 - px * S}px, ${H / 2 - py * S}px) scale(${S})`,
        }}
      >
        <div style={{ opacity: phoneOpacity, transform: `scale(${phoneScale})`, transformOrigin: '50% 50%' }}>
          <Phone finish={look.phone} model={look.model}>
            <OffthreadVideo src={staticFile(video)} muted style={{ width: '100%', height: '100%', display: 'block' }} />
          </Phone>
        </div>
      </div>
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
