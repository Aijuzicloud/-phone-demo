import { useThree } from '@react-three/fiber';
import { Video } from '@remotion/media';
import React, { useCallback, useMemo, useState } from 'react';
import { staticFile, useRemotionEnvironment, useVideoConfig } from 'remotion';
import * as THREE from 'three';

export type DeviceKind = 'phone' | 'laptop' | 'browser';

/** Recording as seen by a device: file in public/, its pixel size, and where to start in it. */
export type Clip = { src: string; width: number; height: number; from: number };

/** body: frame finish. */
export type Finish = 'graphite' | 'silver' | 'gold' | 'midnight';

const FINISH: Record<Finish, { body: string; metal: number; rough: number }> = {
  graphite: { body: '#3a3d43', metal: 0.85, rough: 0.3 },
  silver: { body: '#d9dbde', metal: 0.9, rough: 0.25 },
  gold: { body: '#e6cfae', metal: 0.9, rough: 0.28 },
  midnight: { body: '#1d2230', metal: 0.8, rough: 0.32 },
};

/** Framing size in world units; the screen is centred on x at height screenY; floor is the lowest point (for the shadow). */
export type Bounds = { w: number; h: number; screenW: number; screenH: number; screenY: number; floor: number };

const MAX_TEX = 2400;

export function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function slab(w: number, h: number, r: number, depth: number, bevel: number): THREE.ExtrudeGeometry {
  const g = new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, h - bevel * 2, Math.max(0.001, r - bevel)), {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 6,
    curveSegments: 24,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Flat rounded rectangle whose UVs span its own box, so a texture fills it exactly. */
function panel(w: number, h: number, r: number): THREE.ShapeGeometry {
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 24);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/**
 * Plays the clip headless and paints each decoded frame into a texture.
 * sharp skips mipmaps: crisper text when the screen shows at least half the recording's pixels, shimmer when smaller.
 */
const useClipTexture = (clip: Clip, sharp: boolean) => {
  const { fps } = useVideoConfig();
  const [tex] = useState(() => {
    const k = Math.min(1, MAX_TEX / Math.max(clip.width, clip.height));
    const w = Math.round(clip.width * k);
    const h = Math.round(clip.height * k);
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    if (sharp) {
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
    }
    return { ctx, texture, w, h };
  });
  const { advance, invalidate } = useThree();
  const { isRendering } = useRemotionEnvironment();
  const onVideoFrame = useCallback(
    (f: CanvasImageSource) => {
      tex.ctx.drawImage(f, 0, 0, tex.w, tex.h);
      tex.texture.needsUpdate = true;
      if (isRendering) advance(performance.now());
      else invalidate();
    },
    [tex, advance, invalidate, isRendering],
  );
  const video = <Video src={staticFile(clip.src)} trimBefore={Math.round(clip.from * fps)} onVideoFrame={onVideoFrame} muted headless />;
  return { texture: tex.texture, video };
};

const Screen: React.FC<{ texture: THREE.Texture; w: number; h: number; r: number; z: number; y?: number }> = ({ texture, w, h, r, z, y = 0 }) => {
  const geo = useMemo(() => panel(w, h, r), [w, h, r]);
  return (
    <mesh geometry={geo} position={[0, y, z]}>
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
};

/** Glass reflection over a screen: a faint diagonal sheen that moves with the device. */
const Glass: React.FC<{ w: number; h: number; r: number; z: number; y?: number }> = ({ w, h, r, z, y = 0 }) => {
  const geo = useMemo(() => panel(w, h, r), [w, h, r]);
  return (
    <mesh geometry={geo} position={[0, y, z]}>
      <meshPhysicalMaterial transparent opacity={0.06} roughness={0.05} metalness={0} clearcoat={1} color="#ffffff" depthWrite={false} />
    </mesh>
  );
};

/** Round brand mark on the back of a device, seen when it spins or flips. */
const BackLogo: React.FC<{ logo: THREE.Texture | null; r: number; z: number; y?: number }> = ({ logo, r, z, y = 0 }) => {
  if (!logo) return null;
  return (
    <mesh position={[0, y, z]} rotation={[0, Math.PI, 0]}>
      <circleGeometry args={[r, 48]} />
      <meshStandardMaterial map={logo} metalness={0.2} roughness={0.35} />
    </mesh>
  );
};

const PhoneCamera: React.FC<{ x: number; y: number; z: number }> = ({ x, y, z }) => {
  const bump = useMemo(() => slab(0.27, 0.27, 0.075, 0.012, 0.004), []);
  return (
    <group position={[x, y, z]}>
      <mesh geometry={bump}>
        <meshPhysicalMaterial color="#1b1d21" metalness={0.6} roughness={0.25} clearcoat={1} />
      </mesh>
      {[[-0.055, 0.055], [-0.055, -0.055], [0.06, 0]].map(([lx, ly], i) => (
        <mesh key={i} position={[lx, ly, -0.0105]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.042, 32]} />
          <meshPhysicalMaterial color="#050608" metalness={0.9} roughness={0.08} clearcoat={1} />
        </mesh>
      ))}
    </group>
  );
};

export function phoneBounds(aspect: number): Bounds {
  const screenH = 1.56;
  const screenW = screenH * aspect;
  return { w: screenW + 0.06, h: screenH + 0.06, screenW, screenH, screenY: 0, floor: -(screenH + 0.06) / 2 };
}

export const PhoneModel: React.FC<{ clip: Clip; finish: Finish; logo: THREE.Texture | null; sharp: boolean }> = ({ clip, finish, logo, sharp }) => {
  const b = phoneBounds(clip.width / clip.height);
  const { texture, video } = useClipTexture(clip, sharp);
  const f = FINISH[finish];
  const body = useMemo(() => slab(b.w, b.h, 0.13, 0.07, 0.022), [b.w, b.h]);
  const bezel = useMemo(() => panel(b.w - 0.012, b.h - 0.012, 0.122), [b.w, b.h]);
  const island = useMemo(() => panel(0.2, 0.058, 0.029), []);
  const button = useMemo(() => slab(0.02, 0.16, 0.008, 0.02, 0.004), []);
  const z = 0.035 + 0.022;
  return (
    <group>
      {video}
      <mesh geometry={body}>
        <meshPhysicalMaterial color={f.body} metalness={f.metal} roughness={f.rough} clearcoat={0.7} clearcoatRoughness={0.2} />
      </mesh>
      <mesh geometry={bezel} position={[0, 0, z + 0.0005]}>
        <meshBasicMaterial color="#050506" />
      </mesh>
      <Screen texture={texture} w={b.screenW - 0.02} h={b.screenH - 0.02} r={0.105} z={z + 0.001} />
      <mesh geometry={island} position={[0, b.screenH / 2 - 0.07, z + 0.0015]}>
        <meshBasicMaterial color="#000000" />
      </mesh>
      <Glass w={b.screenW - 0.02} h={b.screenH - 0.02} r={0.105} z={z + 0.002} />
      <PhoneCamera x={b.w / 2 - 0.2} y={b.h / 2 - 0.2} z={-z - 0.006} />
      <BackLogo logo={logo} r={0.13} z={-z - 0.0005} />
      <mesh geometry={button} position={[b.w / 2 + 0.006, 0.28, 0]} rotation={[0, Math.PI / 2, 0]}>
        <meshPhysicalMaterial color={f.body} metalness={f.metal} roughness={f.rough} />
      </mesh>
      <mesh geometry={button} position={[-b.w / 2 - 0.006, 0.36, 0]} rotation={[0, Math.PI / 2, 0]}>
        <meshPhysicalMaterial color={f.body} metalness={f.metal} roughness={f.rough} />
      </mesh>
      <mesh geometry={button} position={[-b.w / 2 - 0.006, 0.14, 0]} rotation={[0, Math.PI / 2, 0]}>
        <meshPhysicalMaterial color={f.body} metalness={f.metal} roughness={f.rough} />
      </mesh>
    </group>
  );
};

const LID_TILT = 0.2;

export function laptopBounds(aspect: number): Bounds {
  const screenW = 2.4;
  const screenH = screenW / aspect;
  const lidH = screenH + 0.16;
  return { w: (screenW + 0.14) * 1.12, h: lidH + 1.0, screenW, screenH, screenY: 0.36, floor: 0.36 - lidH / 2 - 0.04 - lidH * 0.92 * Math.sin(LID_TILT) };
}

function keyboardTexture(w: number, h: number): THREE.CanvasTexture {
  const px = 1024;
  const ph = Math.round((px * h) / w);
  const canvas = new OffscreenCanvas(px, ph);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0e0f12';
  ctx.fillRect(0, 0, px, ph);
  const rows = [14, 14, 13, 12, 0];
  const gap = px * 0.006;
  const keyH = (ph - gap * 6) / 5;
  ctx.fillStyle = '#1e2025';
  rows.forEach((count, r) => {
    const y = gap + r * (keyH + gap);
    const widths = count ? Array.from({ length: count }, () => 1) : [1.2, 1.2, 1.4, 5.6, 1.4, 1.2, 1.2];
    const total = widths.reduce((a, b) => a + b, 0);
    const unit = (px - gap * (widths.length + 1)) / total;
    let x = gap;
    for (const k of widths) {
      ctx.beginPath();
      ctx.roundRect(x, y, unit * k, keyH, keyH * 0.14);
      ctx.fill();
      x += unit * k + gap;
    }
  });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Lid hinge sits at the bottom of the screen frame; the base reaches toward the camera. Tipped forward so the screen faces the camera and the keyboard shows. */
export const LaptopModel: React.FC<{ clip: Clip; finish: Finish; logo: THREE.Texture | null; sharp: boolean }> = ({ clip, finish, logo, sharp }) => {
  const b = laptopBounds(clip.width / clip.height);
  const { texture, video } = useClipTexture(clip, sharp);
  const f = FINISH[finish];
  const lidW = b.screenW + 0.12;
  const lidH = b.screenH + 0.16;
  const baseW = lidW + 0.02;
  const baseD = lidH * 0.92;
  const lid = useMemo(() => slab(lidW, lidH, 0.06, 0.02, 0.008), [lidW, lidH]);
  const bezel = useMemo(() => panel(lidW - 0.01, lidH - 0.01, 0.055), [lidW, lidH]);
  const base = useMemo(() => slab(baseW, baseD, 0.08, 0.035, 0.012), [baseW, baseD]);
  const keys = useMemo(() => panel(baseW * 0.86, baseD * 0.42, 0.02), [baseW, baseD]);
  const keyTexture = useMemo(() => keyboardTexture(baseW * 0.86, baseD * 0.42), [baseW, baseD]);
  const pad = useMemo(() => panel(baseW * 0.36, baseD * 0.3, 0.03), [baseW, baseD]);
  const hingeY = -lidH / 2;
  return (
    <group position={[0, b.screenY, -baseD / 2]} rotation={[LID_TILT, 0, 0]}>
      {video}
      <group position={[0, hingeY, 0]} rotation={[-LID_TILT, 0, 0]}>
        <group position={[0, lidH / 2, 0]}>
          <mesh geometry={lid}>
            <meshPhysicalMaterial color={f.body} metalness={f.metal} roughness={f.rough} clearcoat={0.3} />
          </mesh>
          <mesh geometry={bezel} position={[0, 0, 0.0185]}>
            <meshBasicMaterial color="#050506" />
          </mesh>
          <Screen texture={texture} w={b.screenW} h={b.screenH} r={0.01} z={0.019} y={0.02} />
          <Glass w={lidW - 0.01} h={lidH - 0.01} r={0.055} z={0.0195} />
          <BackLogo logo={logo} r={0.2} z={-0.0185} />
        </group>
      </group>
      <group position={[0, hingeY - 0.02, baseD / 2 - 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh geometry={base}>
          <meshPhysicalMaterial color={f.body} metalness={f.metal} roughness={f.rough} clearcoat={0.3} />
        </mesh>
        <mesh geometry={keys} position={[0, baseD * 0.2, 0.0302]}>
          <meshStandardMaterial map={keyTexture} roughness={0.6} />
        </mesh>
        <mesh geometry={pad} position={[0, -baseD * 0.24, 0.0301]}>
          <meshPhysicalMaterial color={f.body} metalness={f.metal * 0.8} roughness={f.rough + 0.15} />
        </mesh>
      </group>
    </group>
  );
};

const BAR = 0.13;

export function browserBounds(aspect: number): Bounds {
  const screenW = 2.4;
  const screenH = screenW / aspect;
  return { w: screenW, h: screenH + BAR, screenW, screenH, screenY: -BAR / 2, floor: -(screenH + BAR) / 2 };
}

function barTexture(host: string, dark: boolean, w: number): THREE.CanvasTexture {
  const px = 1600;
  const ph = Math.round((px * BAR) / w);
  const canvas = new OffscreenCanvas(px, ph);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = dark ? '#24262b' : '#eceef1';
  ctx.fillRect(0, 0, px, ph);
  const dot = ph * 0.13;
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(ph * 0.55 + i * dot * 3.2, ph / 2, dot, 0, Math.PI * 2);
    ctx.fill();
  });
  const pillW = px * 0.42;
  const pillH = ph * 0.56;
  const x = (px - pillW) / 2;
  const y = (ph - pillH) / 2;
  ctx.fillStyle = dark ? '#33363c' : '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x, y, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = dark ? '#c9ccd2' : '#4a4f57';
  ctx.font = `500 ${Math.round(pillH * 0.48)}px "Noto Sans CJK SC", "Lato", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(host, px / 2, ph / 2 + 1);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A floating browser window: title bar with traffic lights and the site's host, page below. */
export const BrowserModel: React.FC<{ clip: Clip; host: string; dark: boolean; sharp: boolean }> = ({ clip, host, dark, sharp }) => {
  const b = browserBounds(clip.width / clip.height);
  const { texture, video } = useClipTexture(clip, sharp);
  const frame = useMemo(() => slab(b.w + 0.02, b.h + 0.02, 0.05, 0.03, 0.006), [b.w, b.h]);
  const bar = useMemo(() => barTexture(host, dark, b.w), [host, dark, b.w]);
  const barGeo = useMemo(() => new THREE.PlaneGeometry(b.w, BAR), [b.w]);
  const top = useMemo(() => {
    const s = roundedRect(b.w, b.h, 0.045);
    return new THREE.ShapeGeometry(s, 24);
  }, [b.w, b.h]);
  return (
    <group>
      {video}
      <mesh geometry={frame}>
        <meshPhysicalMaterial color={dark ? '#2a2c31' : '#f4f5f7'} metalness={0.1} roughness={0.35} clearcoat={0.8} />
      </mesh>
      <mesh geometry={top} position={[0, 0, 0.0215]}>
        <meshBasicMaterial color={dark ? '#24262b' : '#eceef1'} toneMapped={false} />
      </mesh>
      <mesh geometry={barGeo} position={[0, b.h / 2 - BAR / 2 - 0.004, 0.022]}>
        <meshBasicMaterial map={bar} toneMapped={false} transparent />
      </mesh>
      <Screen texture={texture} w={b.screenW - 0.008} h={b.screenH - 0.004} r={0.04} z={0.022} y={b.screenY - 0.002} />
    </group>
  );
};

export function boundsFor(kind: DeviceKind, aspect: number): Bounds {
  if (kind === 'laptop') return laptopBounds(aspect);
  if (kind === 'browser') return browserBounds(aspect);
  return phoneBounds(aspect);
}
