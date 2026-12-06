import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { K, PHONE, Phone, SCREEN_CSS } from './Phone';

export const W = 1080;
export const H = 1920;
export const FPS = 60;
export const OUTRO = 2.1;

/** Camera keys in screen CSS pixels; time in ms of the recording. */
export type CameraKey = { t: number; s: number; x: number; y: number };

/** name: outro wordmark; highlight: substring of name drawn in accent; logo: file in public/ (square, shown round). */
export type Brand = { name: string; highlight?: string; accent?: string; logo?: string };

export type PromoProps = { video: string; durationMs: number; camera: CameraKey[]; brand: Brand };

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

const smooth = Easing.bezier(0.65, 0, 0.35, 1);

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

const Backdrop: React.FC = () => <AbsoluteFill style={{ background: '#fff' }} />;

export const Promo: React.FC<PromoProps> = ({ video, durationMs, camera, brand }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const endFrame = Math.round((durationMs / 1000) * fps);

  const enter = spring({ frame, fps, config: { damping: 22, mass: 0.9, stiffness: 120 } });
  const leave = interpolate(frame, [endFrame - Math.round(fps / 15), endFrame + Math.round(fps * 0.43)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic) });
  const phoneScale = (0.94 + 0.06 * enter) * (1 - 0.12 * leave);
  const phoneY = (1 - enter) * 140 + leave * 40;
  const phoneOpacity = Math.min(1, enter * 1.4) * (1 - leave);

  const cam = cameraAt(camera, ms);
  const left = (W - PHONE.width) / 2;
  const top = (H - PHONE.height) / 2;
  const inset = (PHONE.width - SCREEN_CSS.width * K) / 2;
  const px = left + inset + cam.x * K;
  const py = top + inset + cam.y * K;
  const pull = 1 - 1 / cam.s;
  const tx = (W / 2 - px) * pull;
  const ty = (H / 2 - py) * pull;

  const logoIn = spring({ frame: frame - endFrame - Math.round(fps * 0.23), fps, config: { damping: 14, mass: 0.8, stiffness: 140 } });
  const wordIn = spring({ frame: frame - endFrame - Math.round(fps * 0.43), fps, config: { damping: 20, stiffness: 120 } });

  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill
        style={{
          transformOrigin: `${px}px ${py}px`,
          transform: `translate(${tx}px, ${ty}px) scale(${cam.s})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left,
            top,
            opacity: phoneOpacity,
            transform: `translateY(${phoneY}px) scale(${phoneScale})`,
          }}
        >
          <Phone>
            <OffthreadVideo src={staticFile(video)} muted style={{ width: '100%', height: '100%', display: 'block' }} />
          </Phone>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 40, opacity: logoIn > 0.001 ? 1 : 0 }}>
        {brand.logo ? <div
          style={{
            width: 220,
            height: 220,
            borderRadius: '50%',
            overflow: 'hidden',
            transform: `scale(${0.6 + 0.4 * logoIn})`,
            opacity: Math.min(1, logoIn * 1.5),
            boxShadow: '0 0 0 1px rgba(16,24,40,0.06), 0 24px 60px rgba(16,24,40,0.16)',
          }}
        >
          <Img src={staticFile(brand.logo)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div> : null}
        <div
          style={{
            color: '#101828',
            fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", sans-serif',
            fontWeight: 800,
            fontSize: 72,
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
