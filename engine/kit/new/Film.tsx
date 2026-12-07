// A starting point only. Replace all of it with the film your storyboard describes.
// Rules that matter (SKILL.md → 导演模式): one idea, one visual motif, three motion behaviours, cuts on the beat.
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { Reveal, Rule, prog, useStage } from './kit';

export const title = '__TITLE__';
// 120 BPM at 30fps: beat = 15 frames, bar = 60. Put every cut on a bar or a beat.
export const TOTAL = 600;

// Light by default. Go dark only when the user asks for it or the brand is dark.
const BG = '#fbfbfd', INK = '#1d1d1f', MUTED = '#6e6e73', ACCENT = '__ACCENT__';
const FONT = '"Noto Sans CJK SC", "PingFang SC", sans-serif';

const Hook: React.FC = () => {
  const { u, P } = useStage();
  return (
    <AbsoluteFill style={{ background: BG, alignItems: 'center', justifyContent: 'center', fontFamily: FONT }}>
      <Reveal at={10} size={(P ? 96 : 84) * u} color={INK}>一句说出观众的痛点</Reveal>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const f = useCurrentFrame();
  const { u } = useStage();
  return (
    <AbsoluteFill style={{ background: BG, alignItems: 'center', justifyContent: 'center', fontFamily: FONT }}>
      <Img src={staticFile('logo.png')} style={{ width: 120 * u, height: 120 * u, borderRadius: 30 * u, opacity: prog(f, 0, 18), marginBottom: 30 * u }} />
      <Reveal at={4} size={104 * u} weight={900} color={INK}>__NAME__</Reveal>
      <Rule at={12} width={300 * u} color={ACCENT} thick={4 * u} style={{ margin: `${14 * u}px 0 ${34 * u}px` }} />
      <Reveal at={16} size={46 * u} weight={500} color={MUTED}>__HOST__</Reveal>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ background: BG, color: INK }}>
    <Sequence durationInFrames={480}><Hook /></Sequence>
    <Sequence from={480} durationInFrames={120}><End /></Sequence>
    <Audio src={staticFile('score.wav')} />
  </AbsoluteFill>
);
