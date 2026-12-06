import { useThree } from '@react-three/fiber';
import { Audio } from '@remotion/media';
import { ThreeCanvas } from '@remotion/three';
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, Img, interpolate, random, Sequence, spring, staticFile, useCurrentFrame, useRemotionEnvironment, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BrowserModel, boundsFor, type Clip, type DeviceKind, LaptopModel, PhoneModel } from './devices';
import { Badge, backdropOf, fontOf, inkOf, Kinetic, type Look, type Motif, subInkOf } from './look';
import { type Callout, CalloutView, MediaView, type Source } from './scenes/Flat';
import { GLOBE_FOV, GlobeLabels, GlobeStage, type Place, useGlobeLayout } from './scenes/Globe';
import { type Chart, ChartView, type Compare, CompareView, type Feature, FeaturesView, LogosView, type Quote, QuotesView, type Step, StepsView } from './scenes/Panels';
import { type Enter, type Exit, type Move, poseAt, type Rhythm } from './shots';

export type { Look } from './look';

export const FILM_FPS = 30;
export const ASPECTS = { '16:9': [1920, 1080], '9:16': [1080, 1920] } as const;
export type Aspect = keyof typeof ASPECTS;

const FOV = 30;

export type Stat = { value: string; label: string };

export type SceneKind = 'device' | 'statement' | 'brand' | 'stats' | 'features' | 'steps' | 'compare' | 'chart' | 'quotes' | 'logos' | 'globe' | 'callout' | 'media';

/** device: a recording in a 3D device. statement: big words. brand: logo, product name, one-line position. stats: numbers that count up. The rest are in reference.md. */
export type FilmScene = {
  kind: SceneKind;
  start: number;
  frames: number;
  clip?: Clip & { device: DeviceKind };
  enter: Enter;
  exit: Exit;
  move: Move;
  rhythm: Rhythm;
  title?: string;
  subtitle?: string;
  badge?: string;
  stats?: Stat[];
  features?: Feature[];
  steps?: Step[];
  compare?: Compare;
  chart?: Chart;
  quotes?: Quote[];
  logos?: string[];
  globe?: Place[];
  callout?: Callout;
  source?: Source;
  motif: Motif;
  focus: [number, number] | null;
  zoom: number;
  transition: 'cut' | 'dip';
};

export type Outro = { start: number; frames: number; name: string; highlight?: string; subtitle?: string; logo?: string };

export type FilmProps = {
  scenes: FilmScene[];
  outro: Outro;
  look: Look;
  host: string;
  beatFrames: number;
  music?: { src: string; trimBefore: number; volume: number };
};

const Backdrop: React.FC<{ look: Look }> = ({ look }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const b = backdropOf(look);
  const t = frame / fps;
  const size = Math.max(width, height) * 0.7;
  const blob = (x: number, y: number, color: string, opacity: number): React.CSSProperties => ({
    position: 'absolute',
    left: x - size / 2,
    top: y - size / 2,
    width: size,
    height: size,
    borderRadius: '50%',
    background: `radial-gradient(circle, ${color} 0%, transparent 65%)`,
    opacity,
  });
  return (
    <AbsoluteFill style={{ background: b.bg, overflow: 'hidden' }}>
      <div style={blob(width * (0.72 + 0.06 * Math.sin(t * 0.21)), height * (0.3 + 0.05 * Math.cos(t * 0.17)), look.accent, b.glow)} />
      <div style={blob(width * (0.25 + 0.05 * Math.cos(t * 0.13)), height * (0.78 + 0.04 * Math.sin(t * 0.19)), b.dark ? '#5b6cff' : '#9fb4ff', b.glow * 0.6)} />
    </AbsoluteFill>
  );
};

const Env: React.FC = () => {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.7;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
};

const shadowTexture = () => {
  const c = new OffscreenCanvas(256, 256);
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.18)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
};

/** Fraction of the frame the device may fill, [width, height], by layout. */
function fitFor(landscape: boolean, texted: boolean): [number, number] {
  if (landscape) return texted ? [0.52, 0.86] : [0.84, 0.9];
  return texted ? [0.9, 0.64] : [0.9, 0.84];
}

const useLogoTexture = (src?: string) => {
  const { advance, invalidate } = useThree();
  const { isRendering } = useRemotionEnvironment();
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [handle] = useState(() => (src ? delayRender(`logo ${src}`) : null));
  useLayoutEffect(() => {
    if (!src || handle === null) return;
    new THREE.TextureLoader().load(
      staticFile(src),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        setTexture(t);
        continueRender(handle);
      },
      undefined,
      () => continueRender(handle),
    );
  }, [src, handle]);
  useLayoutEffect(() => {
    if (!texture) return;
    if (isRendering) advance(performance.now());
    else invalidate();
  }, [texture, advance, invalidate, isRendering]);
  return texture;
};

const DeviceStage: React.FC<{ scene: FilmScene; look: Look; host: string; beat: number; logo?: string }> = ({ scene, look, host, beat, logo }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const clip = scene.clip!;
  const aspect = width / height;
  const landscape = aspect > 1;
  const texted = Boolean(scene.title || scene.subtitle);
  const b = boundsFor(clip.device, clip.width / clip.height);
  const tan = Math.tan((FOV / 2) * (Math.PI / 180));
  const [fw, fh] = fitFor(landscape, texted);
  const dist = Math.max(b.h / fh, b.w / (fw * aspect)) / (2 * tan);
  const visH = 2 * dist * tan;
  const visW = visH * aspect;
  const sharp = ((b.screenW / visW) * width) / Math.min(clip.width, 2400) >= 0.5;
  const anchor = texted ? (landscape ? [visW * 0.2, 0] : [0, -visH * 0.11]) : [0, 0];
  const pose = poseAt(
    { frames: scene.frames, beat, enter: scene.enter, exit: scene.exit, move: scene.move, rhythm: scene.rhythm, focus: scene.focus !== null && (landscape || !texted), zoom: scene.zoom },
    frame,
    fps,
  );
  const m = Math.max(0.05, 1 + pose.dist);
  const [focusX, focusY] = scene.focus ?? [0.5, 0.5];
  const fx = (focusX - 0.5) * b.screenW;
  const fy = b.screenY + (0.5 - focusY) * b.screenH;
  const x = (anchor[0] + pose.x * visW) * m - fx * pose.focus;
  const y = (anchor[1] + pose.y * visH) * m - fy * pose.focus;
  const z = -dist * m;
  const shadow = useMemo(shadowTexture, []);
  const logoTexture = useLogoTexture(logo);
  const dark = backdropOf(look).dark;
  return (
    <>
      <Env />
      <ambientLight intensity={dark ? 0.35 : 0.6} />
      <directionalLight position={[-3, 4, 5]} intensity={2.2} />
      <directionalLight position={[4, 1.5, -3]} intensity={1.6} color={look.accent} />
      <directionalLight position={[0, -3, 2]} intensity={0.4} />
      <group position={[x, y, z]}>
        <group rotation={[pose.pitch + Math.atan2(y, -z), pose.yaw - Math.atan2(x, -z), pose.roll, 'YXZ']}>
          {clip.device === 'laptop' ? (
            <LaptopModel clip={clip} finish={look.finish} logo={logoTexture} sharp={sharp} />
          ) : clip.device === 'browser' ? (
            <BrowserModel clip={clip} host={host} dark={dark} sharp={sharp} />
          ) : (
            <PhoneModel clip={clip} finish={look.finish} logo={logoTexture} sharp={sharp} />
          )}
        </group>
        <mesh position={[0, b.floor - 0.12, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[b.w * 1.5, b.w * 0.6]} />
          <meshBasicMaterial map={shadow} transparent opacity={(dark ? 0.9 : 0.55) * (1 - pose.focus) * Math.max(0, 1 - Math.abs(pose.y) * 2)} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
};

/** A moving pattern over the backdrop: drifting particles, a perspective grid rolling toward the viewer, or flowing lines. */
const MotifLayer: React.FC<{ motif: Motif; look: Look }> = ({ motif, look }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const dark = backdropOf(look).dark;
  const ink = dark ? '255,255,255' : '13,15,18';
  const t = frame / fps;
  if (motif === 'particles') {
    return (
      <AbsoluteFill>
        {Array.from({ length: 70 }, (_, i) => {
          const size = 2 + random(`s${i}`) * 5;
          const speed = 12 + random(`v${i}`) * 30;
          const y = (random(`y${i}`) * (height + 100) - t * speed) % (height + 100);
          const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + random(`t${i}`)) + i));
          const accent = random(`c${i}`) < 0.3;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: random(`x${i}`) * width + Math.sin(t * 0.5 + i) * 20,
                top: y < 0 ? y + height + 100 : y,
                width: size,
                height: size,
                borderRadius: '50%',
                background: accent ? look.accent : `rgba(${ink},0.8)`,
                opacity: twinkle * (accent ? 0.9 : 0.5),
                boxShadow: accent ? `0 0 ${size * 3}px ${look.accent}` : undefined,
              }}
            />
          );
        })}
      </AbsoluteFill>
    );
  }
  if (motif === 'grid') {
    const cell = 90;
    return (
      <AbsoluteFill style={{ perspective: 600, perspectiveOrigin: '50% 30%', overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            left: '-50%',
            width: '200%',
            top: '45%',
            height: '120%',
            transform: 'rotateX(72deg)',
            transformOrigin: '50% 0%',
            backgroundImage: `linear-gradient(rgba(${ink},0.14) 2px, transparent 2px), linear-gradient(90deg, rgba(${ink},0.14) 2px, transparent 2px)`,
            backgroundSize: `${cell}px ${cell}px`,
            backgroundPosition: `0 ${(t * 60) % cell}px`,
            maskImage: 'linear-gradient(180deg, transparent 0%, black 30%, black 70%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, black 30%, black 70%, transparent 100%)',
          }}
        />
      </AbsoluteFill>
    );
  }
  if (motif === 'lines') {
    return (
      <AbsoluteFill>
        <svg width={width} height={height}>
          {Array.from({ length: 6 }, (_, k) => {
            const pts = Array.from({ length: 41 }, (_, i) => {
              const x = (i / 40) * width;
              const y = height * (0.55 + k * 0.05) + Math.sin(i / 6 + t * (0.5 + k * 0.12) + k) * height * 0.06 + Math.sin(i / 13 - t * 0.3) * height * 0.04;
              return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
            }).join(' ');
            return <path key={k} d={pts} fill="none" stroke={k % 2 ? `rgba(${ink},0.16)` : look.accent} strokeOpacity={k % 2 ? 1 : 0.35} strokeWidth={2} />;
          })}
        </svg>
      </AbsoluteFill>
    );
  }
  return null;
};

const Titles: React.FC<{ scene: FilmScene; look: Look; beatFrames: number; solo: boolean }> = ({ scene, look, beatFrames, solo }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const landscape = width > height;
  const bar = spring({ frame: frame - 2, fps, config: { damping: 20, stiffness: 160 } });
  const subIn = spring({ frame: frame - Math.max(6, Math.round(beatFrames)), fps, config: { damping: 22, stiffness: 120 } });
  const exitF = scene.exit === 'none' ? 0 : Math.round(scene.rhythm.exitBeats * beatFrames);
  const out = exitF ? interpolate(frame, [scene.frames - exitF, scene.frames - exitF / 2], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
  const centred = solo || !landscape;
  const chars = Array.from(scene.title ?? '').length;
  const titleSize = solo ? Math.max(landscape ? 88 : 72, Math.min(landscape ? 132 : 104, Math.floor((width * 0.84) / Math.max(1, chars)))) : landscape ? 88 : 80;
  const box: React.CSSProperties = solo
    ? { left: '8%', right: '8%', top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', textAlign: 'center' }
    : landscape
      ? { left: '7%', width: '40%', top: 0, bottom: 0, justifyContent: 'center', alignItems: 'flex-start', textAlign: 'left' }
      : { left: '7%', right: '7%', top: '8%', alignItems: 'center', textAlign: 'center' };
  return (
    <div style={{ position: 'absolute', display: 'flex', flexDirection: 'column', gap: 26, fontFamily: fontOf(look), opacity: out, ...box }}>
      {scene.badge ? (
        <Badge text={scene.badge} look={look} size={Math.round(titleSize * 0.3)} />
      ) : (
        <div style={{ width: 64, height: 6, borderRadius: 3, background: look.accent, transform: `scaleX(${bar})`, transformOrigin: centred ? 'center' : 'left' }} />
      )}
      {scene.title ? (
        <div style={{ color: inkOf(look), fontSize: titleSize, fontWeight: 800, lineHeight: 1.12, letterSpacing: '-0.01em' }}>
          <Kinetic text={scene.title} delay={3} stagger={solo ? Math.max(1, scene.rhythm.stagger - 1) : scene.rhythm.stagger} />
        </div>
      ) : null}
      {scene.subtitle ? (
        <div
          style={{
            color: subInkOf(look),
            fontSize: Math.round(titleSize * 0.42),
            fontWeight: 500,
            lineHeight: 1.45,
            opacity: subIn,
            transform: `translateY(${(1 - subIn) * 18}px)`,
          }}
        >
          {scene.subtitle}
        </div>
      ) : null}
    </div>
  );
};

/** Logo turns in like a coin, then the product name rises and the one-line position follows on the next beat. */
const BrandView: React.FC<{ scene: FilmScene; look: Look; logo?: string; beatFrames: number }> = ({ scene, look, logo, beatFrames }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  const turn = spring({ frame, fps, config: { damping: 16, stiffness: 90, mass: 0.9 } });
  const halo = interpolate(frame, [0, beatFrames * 2], [0.4, 1], { extrapolateRight: 'clamp' });
  const subIn = spring({ frame: frame - Math.round(beatFrames * 1.5), fps, config: { damping: 22, stiffness: 120 } });
  const dark = backdropOf(look).dark;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 40 * unit, fontFamily: fontOf(look), perspective: 1200 }}>
      {logo ? (
        <div style={{ position: 'relative', width: 240 * unit, height: 240 * unit }}>
          <div
            style={{
              position: 'absolute',
              inset: -140 * unit,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${look.accent} 0%, transparent 62%)`,
              opacity: (dark ? 0.35 : 0.22) * halo,
              transform: `scale(${0.6 + 0.4 * halo})`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              overflow: 'hidden',
              transform: `rotateY(${(1 - turn) * -180}deg) scale(${0.7 + 0.3 * turn})`,
              opacity: Math.min(1, turn * 2),
              boxShadow: dark ? '0 30px 90px rgba(0,0,0,0.55)' : '0 24px 60px rgba(16,24,40,0.18)',
            }}
          >
            <Img src={staticFile(logo)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        </div>
      ) : null}
      {scene.title ? (
        <div style={{ color: inkOf(look), fontSize: 110 * unit, fontWeight: 800, letterSpacing: '0.02em', lineHeight: 1.1 }}>
          <Kinetic text={scene.title} delay={Math.round(beatFrames * 0.75)} stagger={scene.rhythm.stagger} />
        </div>
      ) : null}
      {scene.subtitle ? (
        <div style={{ color: subInkOf(look), fontSize: 40 * unit, fontWeight: 500, opacity: subIn, transform: `translateY(${(1 - subIn) * 18}px)`, textAlign: 'center', maxWidth: '84%' }}>
          {scene.subtitle}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** Each number counts up from zero, one after another; prefix and suffix (like "+" or "ms") stay put. */
const StatsView: React.FC<{ scene: FilmScene; look: Look; beatFrames: number }> = ({ scene, look, beatFrames }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const landscape = width > height;
  const unit = Math.min(width, height) / 1080;
  const titleIn = spring({ frame, fps, config: { damping: 20, stiffness: 140 } });
  const stats = scene.stats ?? [];
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 70 * unit, fontFamily: fontOf(look) }}>
      {scene.title ? (
        <div style={{ color: subInkOf(look), fontSize: 44 * unit, fontWeight: 600, opacity: titleIn, transform: `translateY(${(1 - titleIn) * 16}px)` }}>{scene.title}</div>
      ) : null}
      <div style={{ display: 'flex', flexDirection: landscape ? 'row' : 'column', gap: (landscape ? 120 : 70) * unit, alignItems: 'center' }}>
        {stats.map((stat, i) => {
          const delay = Math.round(beatFrames * 0.5 * i) + 4;
          const appear = spring({ frame: frame - delay, fps, config: { damping: 20, stiffness: 150 } });
          const count = interpolate(frame - delay, [0, beatFrames * 1.5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
          const m = stat.value.match(/^(\D*)([\d.,]+)(.*)$/);
          let shown = stat.value;
          if (m) {
            const target = Number(m[2].replace(/,/g, ''));
            const decimals = (m[2].split('.')[1] ?? '').length;
            const n = (target * count).toFixed(decimals);
            shown = m[1] + (m[2].includes(',') ? Number(n).toLocaleString('en-US', { minimumFractionDigits: decimals }) : n) + m[3];
          }
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 * unit, opacity: appear, transform: `translateY(${(1 - appear) * 30}px)` }}>
              <div style={{ color: look.accent, fontSize: 150 * unit, fontWeight: 800, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{shown}</div>
              <div style={{ color: inkOf(look), fontSize: 40 * unit, fontWeight: 600 }}>{stat.label}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const SceneView: React.FC<{ scene: FilmScene; next?: FilmScene; props: FilmProps }> = ({ scene, next, props }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const dip = Math.round(fps * 0.25);
  const fadeIn = scene.transition === 'dip' ? interpolate(frame, [0, dip], [0, 1], { extrapolateRight: 'clamp' }) : 1;
  const fadeOut = next?.transition === 'dip' ? interpolate(frame, [scene.frames - dip, scene.frames], [1, 0], { extrapolateLeft: 'clamp' }) : 1;
  const panel = { title: scene.title, subtitle: scene.subtitle, badge: scene.badge, look: props.look, beatFrames: props.beatFrames, stagger: scene.rhythm.stagger };
  const texted = Boolean(scene.title || scene.subtitle);
  const titled = ['device', 'statement', 'globe', 'callout', 'media'].includes(scene.kind) && (texted || scene.badge);
  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
      {scene.kind !== 'media' ? <MotifLayer motif={scene.motif} look={props.look} /> : null}
      {scene.kind === 'features' ? <FeaturesView {...panel} items={scene.features!} /> : null}
      {scene.kind === 'steps' ? <StepsView {...panel} items={scene.steps!} /> : null}
      {scene.kind === 'compare' ? <CompareView {...panel} compare={scene.compare!} /> : null}
      {scene.kind === 'chart' ? <ChartView {...panel} chart={scene.chart!} /> : null}
      {scene.kind === 'quotes' ? <QuotesView {...panel} items={scene.quotes!} /> : null}
      {scene.kind === 'logos' ? <LogosView {...panel} items={scene.logos!} /> : null}
      {scene.kind === 'globe' ? <GlobeView scene={scene} look={props.look} beatFrames={props.beatFrames} texted={texted} /> : null}
      {scene.kind === 'callout' ? <CalloutView source={scene.source!} callout={scene.callout!} texted={texted} look={props.look} beatFrames={props.beatFrames} /> : null}
      {scene.kind === 'media' ? <MediaView source={scene.source!} texted={texted} frames={scene.frames} /> : null}
      {scene.kind === 'device' ? (
        <ThreeCanvas width={width} height={height} camera={{ fov: FOV, position: [0, 0, 0], near: 0.05, far: 50 }} gl={{ antialias: true }}>
          <DeviceStage scene={scene} look={props.look} host={props.host} beat={props.beatFrames} logo={props.outro.logo} />
        </ThreeCanvas>
      ) : null}
      {scene.kind === 'brand' ? <BrandView scene={scene} look={props.look} logo={props.outro.logo} beatFrames={props.beatFrames} /> : null}
      {scene.kind === 'stats' ? <StatsView scene={scene} look={props.look} beatFrames={props.beatFrames} /> : null}
      {titled ? (
        <Titles scene={scene} look={scene.kind === 'media' ? { ...props.look, backdrop: 'midnight' } : props.look} beatFrames={props.beatFrames} solo={scene.kind === 'statement'} />
      ) : null}
    </AbsoluteFill>
  );
};

const GlobeView: React.FC<{ scene: FilmScene; look: Look; beatFrames: number; texted: boolean }> = ({ scene, look, beatFrames, texted }) => {
  const { width, height } = useVideoConfig();
  const layout = useGlobeLayout(scene.globe!, texted, beatFrames, scene.frames);
  return (
    <>
      <ThreeCanvas width={width} height={height} camera={{ fov: GLOBE_FOV, position: [0, 0, 0], near: 0.05, far: 50 }} gl={{ antialias: true }}>
        <GlobeStage layout={layout} look={look} beatFrames={beatFrames} />
      </ThreeCanvas>
      <GlobeLabels layout={layout} places={scene.globe!} look={look} beatFrames={beatFrames} />
    </>
  );
};

const Wordmark: React.FC<{ outro: Outro; accent: string }> = ({ outro, accent }) => {
  const at = outro.highlight ? outro.name.indexOf(outro.highlight) : -1;
  if (at < 0) return <>{outro.name}</>;
  return (
    <>
      {outro.name.slice(0, at)}
      <span style={{ color: accent }}>{outro.highlight}</span>
      {outro.name.slice(at + outro.highlight!.length)}
    </>
  );
};

const OutroView: React.FC<{ outro: Outro; look: Look; beatFrames: number }> = ({ outro, look, beatFrames }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const dark = backdropOf(look).dark;
  const logoIn = spring({ frame, fps, config: { damping: 14, mass: 0.8, stiffness: 140 } });
  const wordIn = spring({ frame: frame - 6, fps, config: { damping: 20, stiffness: 120 } });
  const subIn = spring({ frame: frame - Math.max(10, Math.round(beatFrames)), fps, config: { damping: 22, stiffness: 120 } });
  const unit = Math.min(width, height) / 1080;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 36 * unit, fontFamily: fontOf(look) }}>
      {outro.logo ? (
        <div
          style={{
            width: 200 * unit,
            height: 200 * unit,
            borderRadius: '50%',
            overflow: 'hidden',
            transform: `scale(${0.6 + 0.4 * logoIn})`,
            opacity: Math.min(1, logoIn * 1.5),
            boxShadow: dark ? '0 30px 80px rgba(0,0,0,0.5)' : '0 24px 60px rgba(16,24,40,0.16)',
          }}
        >
          <Img src={staticFile(outro.logo)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      ) : null}
      <div
        style={{
          color: dark ? '#f5f6f8' : '#0d0f12',
          fontWeight: 800,
          fontSize: 84 * unit,
          letterSpacing: 2,
          opacity: wordIn,
          transform: `translateY(${(1 - wordIn) * 24}px)`,
        }}
      >
        <Wordmark outro={outro} accent={look.accent} />
      </div>
      {outro.subtitle ? (
        <div style={{ color: dark ? 'rgba(245,246,248,0.6)' : 'rgba(13,15,18,0.55)', fontSize: 36 * unit, fontWeight: 500, opacity: subIn }}>{outro.subtitle}</div>
      ) : null}
    </AbsoluteFill>
  );
};

export const Film: React.FC<FilmProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const { scenes, outro, look, music } = props;
  return (
    <AbsoluteFill>
      <Backdrop look={look} />
      {scenes.map((scene, i) => (
        <Sequence key={i} from={scene.start} durationInFrames={scene.frames} layout="none">
          <SceneView scene={scene} next={scenes[i + 1]} props={props} />
        </Sequence>
      ))}
      <Sequence from={outro.start} durationInFrames={outro.frames} layout="none">
        <OutroView outro={outro} look={look} beatFrames={props.beatFrames} />
      </Sequence>
      {music ? (
        <Audio
          src={staticFile(music.src)}
          trimBefore={music.trimBefore}
          volume={(f) => music.volume * interpolate(f, [durationInFrames - fps * 1.5, durationInFrames - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
        />
      ) : null}
    </AbsoluteFill>
  );
};
