import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Finish } from './devices';

/** backdrop: a preset name or any CSS background (then set dark to match it). motif: moving pattern behind every scene. */
export type Look = { backdrop: string; dark?: boolean; accent: string; font?: string; finish: Finish; motif?: Motif };
export type Motif = 'none' | 'particles' | 'grid' | 'lines';
export const MOTIFS: Motif[] = ['none', 'particles', 'grid', 'lines'];

export const BACKDROPS: Record<string, { bg: string; dark: boolean; glow: number }> = {
  midnight: { bg: 'radial-gradient(120% 90% at 50% 38%, #262a33 0%, #0d0e12 55%, #050506 100%)', dark: true, glow: 0.22 },
  studio: { bg: 'radial-gradient(120% 90% at 50% 32%, #ffffff 0%, #eef0f3 50%, #d6d9df 100%)', dark: false, glow: 0.14 },
  aurora: { bg: 'radial-gradient(120% 90% at 50% 40%, #12141c 0%, #07080c 70%)', dark: true, glow: 0.55 },
};

export const backdropOf = (look: Look) => BACKDROPS[look.backdrop] ?? { bg: look.backdrop, dark: look.dark ?? true, glow: 0.2 };
export const fontOf = (look: Look) => look.font ?? '"Noto Sans CJK SC", "Lato", sans-serif';
export const inkOf = (look: Look) => (backdropOf(look).dark ? '#f5f6f8' : '#0d0f12');
export const subInkOf = (look: Look) => (backdropOf(look).dark ? 'rgba(245,246,248,0.66)' : 'rgba(13,15,18,0.58)');
export const cardOf = (look: Look) => (backdropOf(look).dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.75)');
export const lineOf = (look: Look) => (backdropOf(look).dark ? 'rgba(255,255,255,0.12)' : 'rgba(13,15,18,0.1)');

/** Words (or characters, for text without spaces) rise out of a mask one after another. */
export const Kinetic: React.FC<{ text: string; delay: number; stagger: number }> = ({ text, delay, stagger }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tokens: string[] = [];
  for (const tok of /\s/.test(text.trim()) ? text.split(/(\s+)/) : Array.from(text)) {
    if (tokens.length && /^[，。！？、；：,.!?;:）)」』》%]+$/.test(tok)) tokens[tokens.length - 1] += tok;
    else tokens.push(tok);
  }
  let n = 0;
  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok.trim()) return <span key={i}>{tok}</span>;
        const s = spring({ frame: frame - delay - n * stagger, fps, config: { damping: 18, stiffness: 140, mass: 0.7 } });
        n += 1;
        return (
          <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '0.08em' }}>
            <span style={{ display: 'inline-block', transform: `translateY(${(1 - s) * 105}%)`, opacity: Math.min(1, s * 2) }}>{tok}</span>
          </span>
        );
      })}
    </>
  );
};

/** Small accent pill above a title, like NEW or 限时. */
export const Badge: React.FC<{ text: string; look: Look; size: number }> = ({ text, look, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  return (
    <div
      style={{
        padding: `${size * 0.28}px ${size * 0.8}px`,
        borderRadius: size,
        background: look.accent,
        color: '#fff',
        fontSize: size,
        fontWeight: 800,
        letterSpacing: '0.08em',
        transform: `scale(${0.6 + 0.4 * s})`,
        opacity: Math.min(1, s * 2),
      }}
    >
      {text}
    </div>
  );
};
