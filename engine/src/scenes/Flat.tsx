import React from 'react';
import { AbsoluteFill, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { backdropOf, fontOf, type Look } from '../look';

/** A picture or recording; from is where a recording starts, in seconds. */
export type Source = { src: string; width: number; height: number; video: boolean; from: number };

/** box and label point at one area of the source, box as [x, y, w, h] fractions of it. */
export type Callout = { box: [number, number, number, number]; label?: string };

const Picture: React.FC<{ source: Source; style: React.CSSProperties }> = ({ source, style }) => {
  const { fps } = useVideoConfig();
  return source.video ? (
    <OffthreadVideo src={staticFile(source.src)} muted trimBefore={Math.round(source.from * fps)} style={style} />
  ) : (
    <Img src={staticFile(source.src)} style={style} />
  );
};

/** Where flat media sits: beside the title in landscape, under it in portrait, centred without one. */
const stageOf = (width: number, height: number, texted: boolean) => {
  if (!texted) return { x: width * 0.06, y: height * 0.08, w: width * 0.88, h: height * 0.84 };
  if (width > height) return { x: width * 0.47, y: height * 0.1, w: width * 0.47, h: height * 0.8 };
  return { x: width * 0.06, y: height * 0.32, w: width * 0.88, h: height * 0.62 };
};

/** The screenshot sits flat in a rounded window, then the window crops in on the box and grows to fill the stage, so the box reads large; the box outlines itself and gets its label. */
export const CalloutView: React.FC<{ source: Source; callout: Callout; texted: boolean; look: Look; beatFrames: number }> = ({ source, callout, texted, look, beatFrames }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  const stage = stageOf(width, height, texted);
  const W = source.width;
  const H = source.height;
  const [bx, by, bw, bh] = callout.box;
  const scaleFor = (w: number, h: number) => Math.min(stage.w / (w * W), stage.h / (h * H));
  let cropW = Math.min(1, bw + 0.08);
  let cropH = Math.min(1, bh + 0.1);
  const grow = Math.max(1, scaleFor(cropW, cropH) / scaleFor(1, 1) / 3);
  cropW = Math.min(1, cropW * grow);
  cropH = Math.min(1, cropH * grow);
  const cropX = Math.max(0, Math.min(1 - cropW, bx + bw / 2 - cropW / 2));
  const cropY = Math.max(0, Math.min(1 - cropH, by + bh / 2 - cropH / 2));
  const appear = spring({ frame, fps, config: { damping: 22, stiffness: 120 } });
  const z = interpolate(frame, [beatFrames * 1.25, beatFrames * 2.75], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
  const r = { x: cropX * z, y: cropY * z, w: 1 + (cropW - 1) * z, h: 1 + (cropH - 1) * z };
  const k = scaleFor(r.w, r.h);
  const winW = r.w * W * k;
  const winH = r.h * H * k;
  const winX = stage.x + (stage.w - winW) / 2;
  const winY = stage.y + (stage.h - winH) / 2;
  const outline = interpolate(frame, [beatFrames * 2.75, beatFrames * 3.5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const labelIn = spring({ frame: frame - Math.round(beatFrames * 3.25), fps, config: { damping: 18, stiffness: 150 } });
  const pad = 10 * unit;
  const rx = (bx - r.x) * W * k - pad;
  const ry = (by - r.y) * H * k - pad;
  const rw = bw * W * k + pad * 2;
  const rh = bh * H * k + pad * 2;
  const perimeter = 2 * (rw + rh) + pad * 8;
  const outside = winY + winH + 100 * unit < height;
  const dark = backdropOf(look).dark;
  return (
    <AbsoluteFill style={{ opacity: appear, transform: `translateY(${(1 - appear) * 40}px) scale(${0.95 + 0.05 * appear})` }}>
      <div
        style={{
          position: 'absolute',
          left: winX,
          top: winY,
          width: winW,
          height: winH,
          borderRadius: 28 * unit,
          overflow: 'hidden',
          boxShadow: dark ? '0 40px 120px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08)' : '0 30px 80px rgba(16,24,40,0.2), 0 0 0 1px rgba(13,15,18,0.06)',
        }}
      >
        <div style={{ position: 'absolute', left: -r.x * W * k, top: -r.y * H * k, width: W * k, height: H * k }}>
          <Picture source={source} style={{ width: '100%', height: '100%', display: 'block' }} />
        </div>
        <svg width={winW} height={winH} style={{ position: 'absolute', inset: 0 }}>
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            rx={16 * unit}
            fill="none"
            stroke={look.accent}
            strokeWidth={6 * unit}
            strokeDasharray={perimeter}
            strokeDashoffset={perimeter * (1 - outline)}
            style={{ filter: `drop-shadow(0 0 12px ${look.accent})` }}
          />
        </svg>
      </div>
      {callout.label ? (
        <div
          style={{
            position: 'absolute',
            left: winX + Math.max(0, Math.min(winW, rx + rw / 2)),
            top: outside ? winY + winH + 28 * unit : winY + Math.min(winH - 70 * unit, ry + rh + 18 * unit),
            transform: `translateX(-50%) scale(${labelIn})`,
            padding: `${12 * unit}px ${26 * unit}px`,
            borderRadius: 40 * unit,
            background: look.accent,
            color: '#fff',
            fontFamily: fontOf(look),
            fontSize: 30 * unit,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            boxShadow: '0 12px 30px rgba(0,0,0,0.3)',
          }}
        >
          {callout.label}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** The user's own picture or footage fills the frame with a slow push; a dark wash keeps titles readable. */
export const MediaView: React.FC<{ source: Source; texted: boolean; frames: number }> = ({ source, texted, frames }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = frame / Math.max(1, frames);
  const s = interpolate(t, [0, 1], [1.12, 1.02]);
  const landscape = width > height;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Picture source={source} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${s}) translateX(${(t - 0.5) * -2}%)` }} />
      {texted ? (
        <AbsoluteFill
          style={{
            background: landscape
              ? 'linear-gradient(90deg, rgba(5,6,8,0.85) 0%, rgba(5,6,8,0.55) 40%, rgba(5,6,8,0) 70%)'
              : 'linear-gradient(180deg, rgba(5,6,8,0.85) 0%, rgba(5,6,8,0.5) 35%, rgba(5,6,8,0) 60%)',
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
