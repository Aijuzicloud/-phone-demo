import React from 'react';

export const SCREEN_CSS = { width: 390, height: 844 };
export const K = 700 / SCREEN_CSS.width;
export const SCREEN = { width: SCREEN_CSS.width * K, height: SCREEN_CSS.height * K };
// Both models share the outer size, so camera framing is the same; only the rim/bezel split and corners differ.
const EDGE = 23;
export const PHONE = { width: SCREEN.width + EDGE * 2, height: SCREEN.height + EDGE * 2 };
const GEOMETRY: Record<PhoneModel, { ring: number; radius: number; buttons: { side: 'left' | 'right'; top: number; h: number }[] }> = {
  iphone: {
    ring: 6,
    radius: 55 * K,
    buttons: [
      { side: 'left', top: 230, h: 64 },
      { side: 'left', top: 330, h: 112 },
      { side: 'left', top: 462, h: 112 },
      { side: 'right', top: 380, h: 170 },
    ],
  },
  android: {
    ring: 5,
    radius: 38 * K,
    buttons: [
      { side: 'right', top: 300, h: 96 },
      { side: 'right', top: 440, h: 180 },
    ],
  },
};

export type PhoneModel = 'iphone' | 'android';
export type PhoneFinish = 'silver' | 'graphite';
const FINISH: Record<PhoneFinish, { rim: string; button: string; edge: string }> = {
  silver: {
    rim: 'linear-gradient(145deg, #f7f8fa 0%, #c8ccd3 22%, #e9ebef 50%, #b6bbc3 78%, #f4f5f7 100%)',
    button: 'linear-gradient(90deg, #d5d8dd, #a7acb4)',
    edge: 'inset 0 0 0 1px rgba(0,0,0,0.10)',
  },
  graphite: {
    rim: 'linear-gradient(145deg, #8a8f98 0%, #3b3f46 22%, #23262c 50%, #4a4e56 78%, #9aa0a8 100%)',
    button: 'linear-gradient(90deg, #5d626a, #2c2f35)',
    edge: 'inset 0 0 0 1px rgba(255,255,255,0.12)',
  },
};

const IosStatusBar: React.FC<{ ink: string }> = ({ ink }) => (
  <div
    style={{
      position: 'absolute',
      inset: '0 0 auto 0',
      height: 47 * K,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: `${4 * K}px ${30 * K}px 0 ${44 * K}px`,
      color: ink,
      fontFamily: '"Inter", "Noto Sans", "Noto Sans CJK SC", sans-serif',
      fontWeight: 650,
      fontSize: 17 * K,
      letterSpacing: -0.2,
      pointerEvents: 'none',
    }}
  >
    <span>9:41</span>
    <span style={{ display: 'flex', alignItems: 'center', gap: 6 * K }}>
      <svg width={18 * K} height={12 * K} viewBox="0 0 18 12">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={i * 4.8} y={9 - i * 3} width={3.2} height={3 + i * 3} rx={0.9} fill={ink} />
        ))}
      </svg>
      <svg width={17 * K} height={12 * K} viewBox="0 0 17 12">
        <path d="M8.5 2.2c2.5 0 4.8.9 6.6 2.5l1.3-1.4A11.4 11.4 0 0 0 8.5.3 11.4 11.4 0 0 0 .6 3.3l1.3 1.4a9.5 9.5 0 0 1 6.6-2.5Z" fill={ink} />
        <path d="M8.5 5.9c1.5 0 2.9.5 4 1.5l1.3-1.4a7.8 7.8 0 0 0-10.6 0l1.3 1.4c1.1-1 2.5-1.5 4-1.5Z" fill={ink} />
        <path d="M8.5 9.4c.6 0 1.1.2 1.5.6L8.5 11.7 7 10c.4-.4.9-.6 1.5-.6Z" fill={ink} />
      </svg>
      <svg width={27 * K} height={13 * K} viewBox="0 0 27 13">
        <rect x={0.5} y={0.5} width={23} height={12} rx={3.6} fill="none" stroke={ink} strokeOpacity={0.38} />
        <rect x={2} y={2} width={20} height={9} rx={2.2} fill={ink} />
        <path d="M25 4.4v4.2c.8-.3 1.4-1.1 1.4-2.1s-.6-1.8-1.4-2.1Z" fill={ink} fillOpacity={0.45} />
      </svg>
    </span>
  </div>
);

const AndroidStatusBar: React.FC<{ ink: string }> = ({ ink }) => (
  <div
    style={{
      position: 'absolute',
      inset: '0 0 auto 0',
      height: 40 * K,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: `${2 * K}px ${22 * K}px 0 ${26 * K}px`,
      color: ink,
      fontFamily: '"Roboto", "Noto Sans", "Noto Sans CJK SC", sans-serif',
      fontWeight: 500,
      fontSize: 15 * K,
      pointerEvents: 'none',
    }}
  >
    <span>12:30</span>
    <span style={{ display: 'flex', alignItems: 'center', gap: 5 * K }}>
      <svg width={16 * K} height={13 * K} viewBox="0 0 16 13">
        <path d="M8 13 0 3.2A12.6 12.6 0 0 1 8 .4a12.6 12.6 0 0 1 8 2.8Z" fill={ink} />
      </svg>
      <svg width={14 * K} height={14 * K} viewBox="0 0 14 14">
        <path d="M14 0v14H0Z" fill={ink} />
      </svg>
      <svg width={9 * K} height={15 * K} viewBox="0 0 9 15">
        <rect x={2.6} y={0} width={3.8} height={1.6} rx={0.5} fill={ink} />
        <rect x={0} y={1.3} width={9} height={13.7} rx={1.6} fill={ink} />
      </svg>
    </span>
  </div>
);

/** bar: colour of the status bar text and home indicator; 'light' for dark pages. */
export const Phone: React.FC<{ children: React.ReactNode; finish?: PhoneFinish; model?: PhoneModel; bar?: 'dark' | 'light' }> = ({ children, finish = 'silver', model = 'iphone', bar = 'dark' }) => {
  const { ring, radius, buttons } = GEOMETRY[model];
  const bezel = EDGE - ring;
  const ios = model === 'iphone';
  const ink = bar === 'light' ? '#ffffff' : '#0b0f17';
  return (
    <div
      style={{
        position: 'relative',
        width: PHONE.width,
        height: PHONE.height,
        borderRadius: radius + EDGE,
        background: FINISH[finish].rim,
        padding: ring,
        // Keep blur radii moderate: the shadow is re-rasterised at every zoom level and large blurs slow rendering a lot.
        boxShadow: `0 30px 60px rgba(16,24,40,0.2), 0 8px 20px rgba(16,24,40,0.1), ${FINISH[finish].edge}`,
      }}
    >
      {buttons.map((b, i) => (
        <div key={i} style={{ position: 'absolute', [b.side]: -5, top: b.top, width: 6, height: b.h, borderRadius: 3, background: FINISH[finish].button }} />
      ))}
      <div style={{ width: '100%', height: '100%', borderRadius: radius + bezel, background: '#050506', padding: bezel }}>
        <div style={{ position: 'relative', width: SCREEN.width, height: SCREEN.height, borderRadius: radius, overflow: 'hidden', background: '#eef5fd' }}>
          {children}
          {ios ? <IosStatusBar ink={ink} /> : <AndroidStatusBar ink={ink} />}
          {ios ? (
            <div style={{ position: 'absolute', top: 11 * K, left: '50%', width: 125 * K, height: 37 * K, marginLeft: (-125 * K) / 2, borderRadius: 999, background: '#000' }} />
          ) : (
            <div
              style={{
                position: 'absolute',
                top: 12 * K,
                left: '50%',
                width: 15 * K,
                height: 15 * K,
                marginLeft: (-15 * K) / 2,
                borderRadius: '50%',
                background: 'radial-gradient(circle at 38% 35%, #2a3140 0%, #05070b 55%)',
                boxShadow: '0 0 0 1.5px rgba(0,0,0,0.85)',
              }}
            />
          )}
          <div
            style={{
              position: 'absolute',
              bottom: (ios ? 8 : 10) * K,
              left: '50%',
              width: (ios ? 134 : 108) * K,
              height: (ios ? 5 : 4) * K,
              marginLeft: (-(ios ? 134 : 108) * K) / 2,
              borderRadius: 999,
              background: ink,
              opacity: ios ? 0.88 : 0.7,
            }}
          />
          <div style={{ position: 'absolute', inset: 0, borderRadius: radius, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.25)', pointerEvents: 'none' }} />
        </div>
      </div>
    </div>
  );
};
