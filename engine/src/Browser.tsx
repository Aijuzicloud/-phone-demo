import React from 'react';

export const VIEW_CSS = { width: 1440, height: 900 };
export const BAR = 52;
export const WINDOW = { width: VIEW_CSS.width, height: VIEW_CSS.height + BAR };

/** Flat desktop browser window, light by default; the page fills everything under the toolbar. */
export const Browser: React.FC<{ children: React.ReactNode; host?: string; dark?: boolean }> = ({ children, host, dark = false }) => (
  <div
    style={{
      width: WINDOW.width,
      height: WINDOW.height,
      borderRadius: 16,
      overflow: 'hidden',
      background: dark ? '#111317' : '#ffffff',
      boxShadow: dark
        ? '0 50px 120px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.08)'
        : '0 50px 120px rgba(16,24,40,0.16), 0 14px 36px rgba(16,24,40,0.10), 0 0 0 1px rgba(16,24,40,0.08)',
    }}
  >
    <div style={{ height: BAR, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 9, background: dark ? '#1c1f24' : '#f4f5f7', borderBottom: `1px solid ${dark ? '#2a2d33' : '#e3e5e9'}` }}>
      {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
        <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: dark ? '#3a3d44' : c }} />
      ))}
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
        {host ? (
          <div
            style={{
              width: 520,
              padding: '7px 0',
              textAlign: 'center',
              borderRadius: 9,
              background: dark ? '#111317' : '#ffffff',
              boxShadow: dark ? 'none' : 'inset 0 0 0 1px #e3e5e9',
              color: dark ? '#8b9099' : '#6e6e73',
              fontFamily: '"Inter", "Noto Sans", "Noto Sans CJK SC", sans-serif',
              fontSize: 17,
            }}
          >
            {host}
          </div>
        ) : null}
      </div>
      <div style={{ width: 75 }} />
    </div>
    <div style={{ position: 'relative', width: VIEW_CSS.width, height: VIEW_CSS.height, overflow: 'hidden' }}>{children}</div>
  </div>
);
