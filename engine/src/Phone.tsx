import React from 'react';

export const SCREEN_CSS = { width: 390, height: 844 };
export const K = 700 / SCREEN_CSS.width;
export const SCREEN = { width: SCREEN_CSS.width * K, height: SCREEN_CSS.height * K };
const BEZEL = 17;
const RING = 6;
export const PHONE = { width: SCREEN.width + (BEZEL + RING) * 2, height: SCREEN.height + (BEZEL + RING) * 2 };
const SCREEN_RADIUS = 55 * K;
const ink = '#0b0f17';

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

const StatusBar: React.FC = () => (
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

export const Phone: React.FC<{ children: React.ReactNode; finish?: PhoneFinish }> = ({ children, finish = 'silver' }) => (
  <div
    style={{
      position: 'relative',
      width: PHONE.width,
      height: PHONE.height,
      borderRadius: SCREEN_RADIUS + BEZEL + RING,
      background: FINISH[finish].rim,
      padding: RING,
      boxShadow: `0 60px 120px rgba(16,24,40,0.18), 0 24px 48px rgba(16,24,40,0.12), ${FINISH[finish].edge}`,
    }}
  >
    {[
      { side: 'left', top: 230, h: 64 },
      { side: 'left', top: 330, h: 112 },
      { side: 'left', top: 462, h: 112 },
      { side: 'right', top: 380, h: 170 },
    ].map((b, i) => (
      <div
        key={i}
        style={{
          position: 'absolute',
          [b.side]: -5,
          top: b.top,
          width: 6,
          height: b.h,
          borderRadius: 3,
          background: FINISH[finish].button,
        }}
      />
    ))}
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: SCREEN_RADIUS + BEZEL,
        background: '#050506',
        padding: BEZEL,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: SCREEN.width,
          height: SCREEN.height,
          borderRadius: SCREEN_RADIUS,
          overflow: 'hidden',
          background: '#eef5fd',
        }}
      >
        {children}
        <StatusBar />
        <div
          style={{
            position: 'absolute',
            top: 11 * K,
            left: '50%',
            width: 125 * K,
            height: 37 * K,
            marginLeft: (-125 * K) / 2,
            borderRadius: 999,
            background: '#000',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 8 * K,
            left: '50%',
            width: 134 * K,
            height: 5 * K,
            marginLeft: (-134 * K) / 2,
            borderRadius: 999,
            background: ink,
            opacity: 0.88,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: SCREEN_RADIUS,
            boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.25)',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  </div>
);
