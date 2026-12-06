import { icons } from 'lucide-react';
import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Badge, cardOf, fontOf, inkOf, Kinetic, lineOf, type Look, subInkOf } from '../look';

export type Feature = { icon: string; title: string; text?: string };
export type Step = { title: string; text?: string };
export type Bar = { label: string; value: number; highlight?: boolean };
export type Compare = { unit?: string; items: Bar[] };
export type Chart = { values: number[]; labels?: string[]; unit?: string };
export type Quote = { text: string; name: string; role?: string };

/** Lucide icon by kebab-case name, e.g. shield-check. */
export const iconOf = (name: string) => icons[name.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase()) as keyof typeof icons];

type PanelProps = { title?: string; subtitle?: string; badge?: string; look: Look; beatFrames: number; stagger: number };

const useUnit = () => {
  const { width, height } = useVideoConfig();
  return { unit: Math.min(width, height) / 1080, landscape: width > height };
};

const rise = (frame: number, fps: number, delay: number) => spring({ frame: frame - delay, fps, config: { damping: 20, stiffness: 140 } });

/** Title block shared by every panel, then the panel's content below it. */
const Panel: React.FC<PanelProps & { children: React.ReactNode }> = ({ title, subtitle, badge, look, beatFrames, stagger, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, landscape } = useUnit();
  const subIn = rise(frame, fps, Math.round(beatFrames * 0.75));
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: (landscape ? 72 : 90) * unit, fontFamily: fontOf(look), padding: `0 ${landscape ? 7 : 6}%` }}>
      {title || subtitle || badge ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 * unit, textAlign: 'center' }}>
          {badge ? <Badge text={badge} look={look} size={30 * unit} /> : null}
          {title ? (
            <div style={{ color: inkOf(look), fontSize: (landscape ? 76 : 80) * unit, fontWeight: 800, lineHeight: 1.15 }}>
              <Kinetic text={title} delay={2} stagger={stagger} />
            </div>
          ) : null}
          {subtitle ? <div style={{ color: subInkOf(look), fontSize: 36 * unit, fontWeight: 500, opacity: subIn, transform: `translateY(${(1 - subIn) * 14}px)` }}>{subtitle}</div> : null}
        </div>
      ) : null}
      {children}
    </AbsoluteFill>
  );
};

/** Two to four selling points, each an icon in an accent disc with a short line under it. */
export const FeaturesView: React.FC<PanelProps & { items: Feature[] }> = ({ items, ...p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, landscape } = useUnit();
  const row = landscape || items.length <= 2;
  const list = !row && items.length === 3;
  return (
    <Panel {...p}>
      <div style={{ display: 'grid', gridTemplateColumns: row ? `repeat(${items.length}, 1fr)` : list ? '1fr' : '1fr 1fr', gap: 36 * unit, width: '100%', maxWidth: (landscape ? 1640 : 960) * unit }}>
        {items.map((item, i) => {
          const s = rise(frame, fps, Math.round(p.beatFrames * (0.6 + 0.5 * i)));
          const Icon = iconOf(item.icon);
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                flexDirection: list ? 'row' : 'column',
                alignItems: 'center',
                textAlign: list ? 'left' : 'center',
                gap: (list ? 36 : 22) * unit,
                padding: list ? `${36 * unit}px ${44 * unit}px` : `${48 * unit}px ${28 * unit}px`,
                borderRadius: 32 * unit,
                background: cardOf(p.look),
                border: `1px solid ${lineOf(p.look)}`,
                opacity: s,
                transform: `translateY(${(1 - s) * 60}px) scale(${0.92 + 0.08 * s})`,
              }}
            >
              <div style={{ flex: 'none', width: 112 * unit, height: 112 * unit, borderRadius: '50%', background: p.look.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 16px 48px ${p.look.accent}55` }}>
                {Icon ? <Icon size={56 * unit} color="#fff" strokeWidth={2} /> : null}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 * unit }}>
                <div style={{ color: inkOf(p.look), fontSize: 40 * unit, fontWeight: 700 }}>{item.title}</div>
                {item.text ? <div style={{ color: subInkOf(p.look), fontSize: 28 * unit, lineHeight: 1.45 }}>{item.text}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
};

/** Numbered steps joined by a line that draws from one to the next. */
export const StepsView: React.FC<PanelProps & { items: Step[] }> = ({ items, ...p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, landscape } = useUnit();
  const gap = p.beatFrames * 0.9;
  const line = interpolate(frame, [p.beatFrames * 0.6, p.beatFrames * 0.6 + gap * (items.length - 1)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const disc = 96 * unit;
  return (
    <Panel {...p}>
      <div style={{ position: 'relative', display: 'flex', flexDirection: landscape ? 'row' : 'column', gap: (landscape ? 40 : 56) * unit, width: landscape ? '100%' : 'auto', maxWidth: 1640 * unit }}>
        <div
          style={
            landscape
              ? { position: 'absolute', top: disc / 2 - 2, height: 4, left: `${50 / items.length}%`, width: `${(100 * (items.length - 1)) / items.length * line}%`, background: p.look.accent, borderRadius: 2 }
              : { position: 'absolute', left: disc / 2 - 2, width: 4, top: disc / 2, height: `calc(${line} * (100% - ${disc}px))`, background: p.look.accent, borderRadius: 2 }
          }
        />
        {items.map((item, i) => {
          const s = rise(frame, fps, Math.round(p.beatFrames * 0.6 + gap * i));
          return (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: landscape ? 'column' : 'row', alignItems: 'center', gap: (landscape ? 28 : 36) * unit, textAlign: landscape ? 'center' : 'left', opacity: Math.min(1, s * 1.5) }}>
              <div
                style={{
                  flex: 'none',
                  width: disc,
                  height: disc,
                  borderRadius: '50%',
                  background: p.look.accent,
                  color: '#fff',
                  fontSize: 46 * unit,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `scale(${0.5 + 0.5 * s})`,
                  position: 'relative',
                }}
              >
                {i + 1}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 * unit, transform: `translateY(${(1 - s) * 24}px)` }}>
                <div style={{ color: inkOf(p.look), fontSize: 42 * unit, fontWeight: 700 }}>{item.title}</div>
                {item.text ? <div style={{ color: subInkOf(p.look), fontSize: 28 * unit, lineHeight: 1.45, maxWidth: 520 * unit }}>{item.text}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
};

const countUp = (frame: number, delay: number, beatFrames: number) =>
  interpolate(frame - delay, [0, beatFrames * 1.5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });

const fmt = (v: number, like: number) => v.toFixed(Number.isInteger(like) ? 0 : (String(like).split('.')[1] ?? '').length);

/** Horizontal bars grow to their values; the highlighted one (yours) is in the accent colour. */
export const CompareView: React.FC<PanelProps & { compare: Compare }> = ({ compare, ...p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, landscape } = useUnit();
  const max = Math.max(...compare.items.map((b) => b.value));
  return (
    <Panel {...p}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 34 * unit, width: '100%', maxWidth: (landscape ? 1400 : 940) * unit }}>
        {compare.items.map((bar, i) => {
          const delay = Math.round(p.beatFrames * (0.6 + 0.5 * i));
          const s = rise(frame, fps, delay);
          const grow = countUp(frame, delay, p.beatFrames);
          const color = bar.highlight ? p.look.accent : lineOf(p.look).replace(/[\d.]+\)$/, '0.28)');
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 12 * unit, opacity: s }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: bar.highlight ? inkOf(p.look) : subInkOf(p.look), fontSize: 34 * unit, fontWeight: bar.highlight ? 800 : 600 }}>
                <span>{bar.label}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: bar.highlight ? p.look.accent : undefined }}>
                  {fmt(bar.value * grow, bar.value)}
                  {compare.unit ?? ''}
                </span>
              </div>
              <div style={{ height: (bar.highlight ? 30 : 22) * unit, borderRadius: 15 * unit, background: lineOf(p.look), overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${(bar.value / max) * 100 * grow}%`, borderRadius: 15 * unit, background: color, boxShadow: bar.highlight ? `0 0 32px ${p.look.accent}88` : undefined }} />
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
};

/** A line draws left to right over a soft area fill; the last value is called out at the end of the line. */
export const ChartView: React.FC<PanelProps & { chart: Chart }> = ({ chart, ...p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, landscape } = useUnit();
  const W = (landscape ? 1400 : 920) * unit;
  const H = (landscape ? 480 : 620) * unit;
  const vs = chart.values;
  const min = Math.min(0, ...vs);
  const max = Math.max(...vs);
  const pts = vs.map((v, i) => [(i / Math.max(1, vs.length - 1)) * W, H - ((v - min) / (max - min || 1)) * H * 0.9] as const);
  const draw = interpolate(frame, [p.beatFrames * 0.5, p.beatFrames * 3], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 2) });
  const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const len = pts.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]) : 0), 0);
  const tipIn = rise(frame, fps, Math.round(p.beatFrames * 3));
  const [tx, ty] = pts[pts.length - 1];
  return (
    <Panel {...p}>
      <div style={{ position: 'relative', width: W, height: H + 60 * unit }}>
        <svg width={W} height={H} style={{ overflow: 'visible' }}>
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={p.look.accent} stopOpacity={0.35} />
              <stop offset="100%" stopColor={p.look.accent} stopOpacity={0} />
            </linearGradient>
            <clipPath id="reveal">
              <rect x={0} y={-40} width={W * draw} height={H + 80} />
            </clipPath>
          </defs>
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke={lineOf(p.look)} strokeWidth={1.5} />
          ))}
          <path d={`${path} L${W},${H} L0,${H} Z`} fill="url(#area)" clipPath="url(#reveal)" />
          <path d={path} fill="none" stroke={p.look.accent} strokeWidth={7 * unit} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
          <circle cx={tx} cy={ty} r={14 * unit * tipIn} fill={p.look.accent} />
        </svg>
        <div style={{ position: 'absolute', left: tx, top: ty - 110 * unit, transform: `translateX(-100%) scale(${tipIn})`, transformOrigin: 'right bottom', color: p.look.accent, fontSize: 64 * unit, fontWeight: 800, whiteSpace: 'nowrap' }}>
          {fmt(vs[vs.length - 1], vs[vs.length - 1])}
          {chart.unit ?? ''}
        </div>
        {chart.labels ? (
          <div style={{ position: 'absolute', top: H + 18 * unit, left: 0, width: W, display: 'flex', justifyContent: 'space-between', color: subInkOf(p.look), fontSize: 26 * unit }}>
            {chart.labels.map((l, i) => (
              <span key={i}>{l}</span>
            ))}
          </div>
        ) : null}
      </div>
    </Panel>
  );
};

/** One to three customer quotes as cards. */
export const QuotesView: React.FC<PanelProps & { items: Quote[] }> = ({ items, ...p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, landscape } = useUnit();
  return (
    <Panel {...p}>
      <div style={{ display: 'flex', flexDirection: landscape ? 'row' : 'column', gap: 36 * unit, width: '100%', maxWidth: (landscape ? 1640 : 940) * unit }}>
        {items.map((q, i) => {
          const s = rise(frame, fps, Math.round(p.beatFrames * (0.6 + 0.6 * i)));
          return (
            <div
              key={i}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                gap: 28 * unit,
                padding: `${48 * unit}px ${44 * unit}px`,
                borderRadius: 32 * unit,
                background: cardOf(p.look),
                border: `1px solid ${lineOf(p.look)}`,
                opacity: s,
                transform: `translateY(${(1 - s) * 50}px)`,
              }}
            >
              <div style={{ color: p.look.accent, fontSize: 110 * unit, lineHeight: 0.5, fontWeight: 800, height: 40 * unit }}>“</div>
              <div style={{ color: inkOf(p.look), fontSize: (items.length > 1 ? 34 : 46) * unit, fontWeight: 600, lineHeight: 1.5 }}>{q.text}</div>
              <div style={{ color: subInkOf(p.look), fontSize: 28 * unit }}>
                <span style={{ color: inkOf(p.look), fontWeight: 700 }}>{q.name}</span>
                {q.role ? ` · ${q.role}` : ''}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
};

/** Customer or partner logos pop in on a grid of soft tiles. */
export const LogosView: React.FC<PanelProps & { items: string[] }> = ({ items, ...p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, landscape } = useUnit();
  const cols = landscape ? Math.min(items.length, 4) : Math.min(items.length, 2);
  return (
    <Panel {...p}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 32 * unit, width: '100%', maxWidth: (landscape ? 1500 : 900) * unit }}>
        {items.map((src, i) => {
          const s = rise(frame, fps, Math.round(p.beatFrames * 0.6 + i * 3));
          return (
            <div
              key={i}
              style={{
                height: 180 * unit,
                borderRadius: 28 * unit,
                background: 'rgba(255,255,255,0.92)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 36 * unit,
                opacity: s,
                transform: `scale(${0.8 + 0.2 * s})`,
              }}
            >
              <Img src={staticFile(src)} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
            </div>
          );
        })}
      </div>
    </Panel>
  );
};
