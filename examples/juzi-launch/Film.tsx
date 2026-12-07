// 橘子Cloud 宣传片 (34.5s, 16:9 + 9:16, light). Worked example of 导演模式 — read it for the craft, do not reuse it as a template.
// Idea: overseas servers lag on the way back to China; 橘子Cloud is a better line.
// Motif: one orange line. Tangled grey path → straightened → map routes → underline of the brand.
// Motion: type rising from a mask, lines drawing, one slow push. Hard cuts on the bar (120 BPM, 60 frames).
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import {
  BrowserFrame, Cam, DOTS_H, DOTS_W, Pt, Reveal, Rule, arc, catmull, inOut, lerp, mapCam, mixCam, prog, track, useStage,
} from './kit';

export const title = '橘子Cloud 宣传片';
export const TOTAL = 1035;

const BG = '#fbfbfd', INK = '#1d1d1f', MUTED = '#6e6e73', DIM = '#c4c7ce', ORANGE = '#f47b20', ALARM = '#e5484d';
const FONT = '"Noto Sans CJK SC", "PingFang SC", sans-serif';
const Accent: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ color: ORANGE }}>{children}</span>;

/* 0–300: the problem, then the turn */
const TX = [0, 0.17, 0.1, 0.36, 0.27, 0.55, 0.66, 0.8, 1];
const TY = [0, -0.8, 0.7, -0.35, 0.95, -0.9, 0.45, -0.55, 0];
const STALL1 = 0.3, STALL2 = 0.53, DETOUR = 0.15;

const LineStory: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, P, u } = useStage();
  // a: 0 at 海外 → 1 at 中国大陆; c: sideways wander. Landscape runs left→right, portrait bottom→top.
  const place = (a: number, c: number): Pt =>
    P ? [W / 2 + c * W * 0.3, H * 0.86 - a * H * 0.5] : [W * 0.14 + a * W * 0.72, H * 0.6 + c * H * 0.22];
  const [x0, y0] = place(0, 0), [x1, y1] = place(1, 0);
  const hero = f >= 210;
  const m = prog(f, 210, 14);
  const path = track(catmull(TX.map((x, i) => place(lerp(x, i / (TX.length - 1), m), lerp(TY[i], 0, m)))));

  const t = interpolate(f, [84, 112, 136, 158, 184, 210], [0, STALL1, STALL1 + 0.01, STALL2, STALL2 + 0.01, 0.66], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const stalled = (f > 112 && f < 136) || (f > 158 && f < 184);
  const jitter = stalled ? Math.sin(f * 2.3) * 3 * u : 0;
  const lost = f > 166 && f < 184 && f % 6 < 3;
  const [dx, dy] = path.at(t);
  const run = prog(f, 222, 16, inOut);
  const [hx, hy] = path.at(run);
  const arrived = f >= 238, burst = prog(f, 238, 22), lit = prog(f, 238, 14);

  const knot = (tt: number, at: number, label: string) => {
    if (f < at || hero) return null;
    const [kx, ky] = path.at(tt);
    const k = prog(f, at, 12), ring = ((f - at) % 30) / 30;
    return (
      <g key={label}>
        <circle cx={kx} cy={ky} r={(10 + ring * 26) * u} fill="none" stroke={ALARM} strokeWidth={2 * u} opacity={(1 - ring) * 0.7 * k} />
        <text x={kx + (P ? 40 : 0) * u} y={ky + (P ? 9 : tt === DETOUR ? -34 : 46) * u} fill={ALARM} fontSize={24 * u} fontWeight={600}
          textAnchor={P ? 'start' : 'middle'} opacity={k} letterSpacing="0.15em">{label}</text>
      </g>
    );
  };
  const size = P ? 96 * u : 76 * u;
  return (
    <AbsoluteFill style={{ background: BG }}>
      <svg width={W} height={H} style={{ position: 'absolute' }}>
        <text x={x0} y={y0 + 58 * u} fill={MUTED} fontSize={24 * u} textAnchor="middle" letterSpacing="0.2em" opacity={prog(f, 40, 14)}>海外</text>
        <g opacity={prog(f, 48, 14)}>
          <circle cx={x1} cy={y1} r={11 * u} fill="none" stroke={arrived ? ORANGE : MUTED} strokeWidth={2.5 * u} />
          <text x={x1} y={y1 + (P ? -34 : 58) * u} fill={arrived ? INK : MUTED} fontSize={24 * u} textAnchor="middle" letterSpacing="0.2em">中国大陆</text>
        </g>
        {!hero && <path d={path.d(0, prog(f, 60, 26, inOut))} fill="none" stroke={DIM} strokeWidth={3 * u} strokeLinecap="round" />}
        {hero && (
          <>
            <path d={path.d()} fill="none" stroke={ORANGE} strokeWidth={3 * u} opacity={lerp(0.25, 1, lit)} strokeLinecap="round" />
            <path d={path.d()} fill="none" stroke={ORANGE} strokeWidth={14 * u} opacity={0.18 * lit} strokeLinecap="round" />
            {!arrived && f >= 222 && (
              <>
                <path d={path.d(Math.max(0, run - 0.3), run)} fill="none" stroke={ORANGE} strokeWidth={6 * u} strokeLinecap="round" />
                <path d={path.d(Math.max(0, run - 0.3), run)} fill="none" stroke={ORANGE} strokeWidth={22 * u} opacity={0.25} strokeLinecap="round" />
              </>
            )}
          </>
        )}
        {knot(DETOUR, 98, '绕路')}
        {knot(STALL1, 116, '拥堵')}
        {knot(STALL2, 162, '丢包')}
        {!hero && f >= 20 && (
          <g opacity={lost ? 0.12 : 1} transform={`translate(${dx + jitter} ${dy})`}>
            <circle r={24 * u * (1 + 0.15 * Math.sin(f / 5))} fill={ORANGE} opacity={0.18} />
            <circle r={8 * u * prog(f, 20, 10)} fill={ORANGE} />
          </g>
        )}
        {hero && f >= 222 && !arrived && (
          <g transform={`translate(${hx} ${hy})`}>
            <circle r={26 * u} fill={ORANGE} opacity={0.22} />
            <circle r={9 * u} fill={ORANGE} stroke="#fff" strokeWidth={3 * u} />
          </g>
        )}
        {arrived && (
          <>
            <circle cx={x1} cy={y1} r={(12 + burst * 90) * u} fill="none" stroke={ORANGE} strokeWidth={3 * u} opacity={1 - burst} />
            <circle cx={x1} cy={y1} r={9 * u} fill={ORANGE} />
          </>
        )}
      </svg>
      <div style={{ position: 'absolute', top: H * (P ? 0.1 : 0.11), left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: FONT }}>
        {!hero && P && (<><Reveal at={72} size={size}>海外服务器</Reveal><Reveal at={92} size={size}>回国总是卡？</Reveal></>)}
        {!hero && !P && <Reveal at={72} size={size}>海外服务器，回国总是卡？</Reveal>}
        {hero && <Reveal at={240} size={size * 1.25} weight={900}>换一条<Accent>线</Accent>。</Reveal>}
      </div>
    </AbsoluteFill>
  );
};

/* 300–390: brand */
const Brand: React.FC = () => {
  const f = useCurrentFrame();
  const { u } = useStage();
  const k = prog(f, 0, 20);
  return (
    <AbsoluteFill style={{ background: BG, alignItems: 'center', justifyContent: 'center', fontFamily: FONT }}>
      <Img src={staticFile('logo.png')} style={{ boxShadow: '0 12px 40px rgba(16,24,40,.14)', width: 150 * u, height: 150 * u, borderRadius: 36 * u, opacity: k, transform: `scale(${lerp(0.88, 1, k)})`, marginBottom: 36 * u }} />
      <Reveal at={6} size={128 * u} weight={900}>橘子<Accent>Cloud</Accent></Reveal>
      <Rule at={16} width={380 * u} color={ORANGE} thick={4 * u} dur={22} style={{ margin: `${14 * u}px 0 ${30 * u}px` }} />
      <Reveal at={26} size={40 * u} weight={400} color={MUTED}>优质线路，针对中国大陆优化</Reveal>
    </AbsoluteFill>
  );
};

/* 390–690: the routes, then the world */
const TARGET = { name: '中国大陆', lon: 114.3, lat: 30.6 };
const PREMIUM = [
  { name: '香港', lines: '电信 CN2 GIA · 移动 CMI', lon: 114.17, lat: 22.32, at: 30, dx: 22, dy: 34 },
  { name: '大阪', lines: '三网软银直连', lon: 135.5, lat: 34.69, at: 60, dx: 22, dy: 10 },
  { name: '吉隆坡', lines: '电信 CN2 · 联通 9929 · 移动 CMI', lon: 101.69, lat: 3.14, at: 90, dx: 22, dy: 10 },
];
const STANDARD = [
  [139.69, 35.69], [126.98, 37.57], [-118.24, 34.05], [106.85, -6.21], [151.21, -33.87], [8.68, 50.11], [4.9, 52.37],
  [-0.13, 51.51], [2.35, 48.86], [8.54, 47.37], [-74.0, 40.71], [-73.57, 45.5], [-46.63, -23.55],
];

const MapStory: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, P, u } = useStage();
  const asia: Cam = P ? { lon: 118, lat: 28.5, deg: 46 } : { lon: 106, lat: 18, deg: 68 };
  const world: Cam = P ? { lon: 30, lat: 43, deg: 300 } : { lon: 15, lat: 25, deg: 400 };
  const z = prog(f, 180, 38, inOut);
  const push = interpolate(f, [0, 180], [1, 0.93], { extrapolateRight: 'clamp' });
  const cam = mapCam(mixCam({ ...asia, deg: asia.deg * push }, world, z), W, H);
  const tgt = cam.at(TARGET.lon, TARGET.lat);
  const labels = 1 - prog(f, 176, 12), fadeIn = prog(f, 0, 24);
  const titleBox: React.CSSProperties = P
    ? { position: 'absolute', top: H * 0.09, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }
    : { position: 'absolute', top: H * 0.14, left: W * 0.07, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' };
  const big = (P ? 92 : 84) * u, small = (P ? 36 : 34) * u;
  return (
    <AbsoluteFill style={{ background: BG, overflow: 'hidden', fontFamily: FONT }}>
      <Img src={staticFile('dots.png')} style={{ position: 'absolute', left: 0, top: 0, width: DOTS_W, height: DOTS_H, transformOrigin: '0 0', opacity: 0.16 * fadeIn, filter: 'invert(1)', transform: cam.transform }} />
      <AbsoluteFill style={{ opacity: 1 - z, background: P ? `linear-gradient(180deg, ${BG} 0%, ${BG}dd 20%, transparent 36%)` : `linear-gradient(90deg, ${BG} 0%, ${BG}cc 22%, transparent 48%)` }} />
      <svg width={W} height={H} style={{ position: 'absolute' }}>
        <circle cx={tgt[0]} cy={tgt[1]} r={60 * u} fill={ORANGE} opacity={0.1 * fadeIn} />
        {PREMIUM.map((c) => {
          const a = cam.at(c.lon, c.lat);
          const route = track(arc(a, tgt, 0.18));
          const d = prog(f, c.at, 22, inOut), k = prog(f, c.at - 4, 12), lp = ((f - c.at - 22) % 36) / 36;
          const [px, py] = route.at(lp);
          return (
            <g key={c.name} opacity={f < c.at - 4 ? 0 : 1}>
              <path d={route.d(0, d)} fill="none" stroke={ORANGE} strokeWidth={3 * u} strokeLinecap="round" />
              <path d={route.d(0, d)} fill="none" stroke={ORANGE} strokeWidth={12 * u} opacity={0.15} strokeLinecap="round" />
              {f > c.at + 22 && <circle cx={px} cy={py} r={6 * u} fill={ORANGE} stroke="#fff" strokeWidth={2 * u} opacity={Math.sin(lp * Math.PI)} />}
              <circle cx={a[0]} cy={a[1]} r={8 * u * k} fill={ORANGE} />
              <circle cx={a[0]} cy={a[1]} r={(8 + 20 * prog(f, c.at, 24)) * u} fill="none" stroke={ORANGE} strokeWidth={2 * u} opacity={1 - prog(f, c.at, 24)} />
              <g opacity={k * labels}>
                <text x={a[0] + c.dx * u} y={a[1] + c.dy * u} fill={INK} fontSize={34 * u} fontWeight={700}>{c.name}</text>
                <text x={a[0] + c.dx * u} y={a[1] + (c.dy + 34) * u} fill={MUTED} fontSize={21 * u}>{c.lines}</text>
              </g>
            </g>
          );
        })}
        <circle cx={tgt[0]} cy={tgt[1]} r={9 * u} fill={INK} opacity={fadeIn} />
        <text x={tgt[0] - 20 * u} y={tgt[1] - 18 * u} fill={INK} fontSize={28 * u} fontWeight={700} textAnchor="end" opacity={fadeIn * labels}>{TARGET.name}</text>
        {STANDARD.map(([lon, lat], i) => {
          const at = 214 + i * 3;
          if (f < at) return null;
          const [x, y] = cam.at(lon, lat);
          const k = prog(f, at, 10), r = prog(f, at, 24);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={5 * u * k} fill={INK} opacity={0.9} />
              <circle cx={x} cy={y} r={(5 + 16 * r) * u} fill="none" stroke={INK} strokeWidth={1.5 * u} opacity={(1 - r) * 0.8} />
            </g>
          );
        })}
      </svg>
      <div style={titleBox}>
        {f < 182 ? (
          <><Reveal at={6} size={big}>三地优质线路</Reveal><Reveal at={14} size={small} weight={400} color={MUTED}>针对中国大陆访问优化</Reveal></>
        ) : (
          <><Reveal at={194} size={big}>跨境电商首选</Reveal><Reveal at={202} size={small} weight={400} color={MUTED}>东京 · 洛杉矶 · 法兰克福 · 伦敦 等 16 个地区</Reveal></>
        )}
      </div>
    </AbsoluteFill>
  );
};

/* 690–825: three facts, one per beat-and-a-half */
const Fact: React.FC<{ big: React.ReactNode; sub: string }> = ({ big, sub }) => {
  const { u, P } = useStage();
  return (
    <AbsoluteFill style={{ background: BG, alignItems: 'center', justifyContent: 'center', fontFamily: FONT }}>
      <Reveal at={0} size={(P ? 150 : 170) * u} weight={900} dur={12}>{big}</Reveal>
      <Rule at={6} width={120 * u} color={ORANGE} thick={4 * u} dur={14} style={{ margin: `${18 * u}px 0 ${26 * u}px` }} />
      <Reveal at={8} size={40 * u} weight={400} color={MUTED} dur={12}>{sub}</Reveal>
    </AbsoluteFill>
  );
};

/* 825–915: the real product, once, as evidence */
const Proof: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, P, u } = useStage();
  const k = prog(f, 0, 20);
  return (
    <AbsoluteFill style={{ background: BG, alignItems: 'center', fontFamily: FONT }}>
      <div style={{ marginTop: P ? H * 0.17 : H * 0.08, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Reveal at={4} size={(P ? 110 : 96) * u} weight={900}><Accent>$4.49</Accent> / 月起</Reveal>
        <Reveal at={12} size={34 * u} weight={400} color={MUTED}>透明定价，无额外流量或 CPU 突发费用</Reveal>
      </div>
      <BrowserFrame width={P ? W * 0.9 : W * 0.6} src={staticFile('site-hero.png')} host="vps.juzi.uk" u={u}
        style={{ marginTop: (P ? 90 : 46) * u, opacity: k, transform: `translateY(${(1 - k) * 50 * u}px) scale(${interpolate(f, [0, 90], [1, 1.035])})` }} />
    </AbsoluteFill>
  );
};

/* 915–1035: end card, held */
const End: React.FC = () => {
  const f = useCurrentFrame();
  const { u } = useStage();
  return (
    <AbsoluteFill style={{ background: BG, alignItems: 'center', justifyContent: 'center', fontFamily: FONT }}>
      <Img src={staticFile('logo.png')} style={{ boxShadow: '0 12px 40px rgba(16,24,40,.14)', width: 120 * u, height: 120 * u, borderRadius: 30 * u, opacity: prog(f, 0, 18), marginBottom: 30 * u }} />
      <Reveal at={4} size={104 * u} weight={900}>橘子<Accent>Cloud</Accent></Reveal>
      <Rule at={12} width={300 * u} color={ORANGE} thick={4 * u} style={{ margin: `${14 * u}px 0 ${34 * u}px` }} />
      <Reveal at={16} size={46 * u} weight={500}>vps.juzi.uk</Reveal>
      <div style={{ marginTop: 34 * u, opacity: prog(f, 26, 14), padding: `${14 * u}px ${48 * u}px`, borderRadius: 999, border: `${2 * u}px solid ${ORANGE}`, color: ORANGE, fontSize: 32 * u, fontWeight: 700, letterSpacing: '0.1em' }}>
        立即开通
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ background: BG }}>
    <Sequence durationInFrames={300}><LineStory /></Sequence>
    <Sequence from={300} durationInFrames={90}><Brand /></Sequence>
    <Sequence from={390} durationInFrames={300}><MapStory /></Sequence>
    <Sequence from={690} durationInFrames={45}><Fact big="无需实名" sub="邮箱或 Telegram 即可注册" /></Sequence>
    <Sequence from={735} durationInFrames={45}><Fact big={<>2.5 <span style={{ fontSize: '0.5em' }}>分钟</span></>} sub="最快开通" /></Sequence>
    <Sequence from={780} durationInFrames={45}><Fact big="USDT · TRX" sub="余额支付，按月付费" /></Sequence>
    <Sequence from={825} durationInFrames={90}><Proof /></Sequence>
    <Sequence from={915} durationInFrames={120}><End /></Sequence>
    <Audio src={staticFile('score.wav')} />
  </AbsoluteFill>
);
