import React, { useMemo } from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import land from 'world-atlas/land-110m.json';
import { backdropOf, fontOf, type Look } from '../look';

/** The first place is the hub; an arc flies from it to each of the others in turn. */
export type Place = { name: string; lat: number; lon: number };

export const GLOBE_FOV = 30;
const RAD = Math.PI / 180;

const vec = (lat: number, lon: number) => new THREE.Vector3(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD));

let landDots: Float32Array | null = null;

/** Evenly spread points on the sphere, kept where the 1:110m land map is filled. */
const dotsOnLand = () => {
  if (landDots) return landDots;
  const W = 2048;
  const H = 1024;
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  const geo = feature(land as never, (land as { objects: { land: never } }).objects.land) as unknown as { features: { geometry: { type: string; coordinates: number[][][][] | number[][][] } }[] };
  for (const f of geo.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]);
    for (const poly of polys) {
      ctx.beginPath();
      for (const ring of poly) ring.forEach(([lon, lat], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, ((lon + 180) / 360) * W, ((90 - lat) / 180) * H));
      ctx.fill('evenodd');
    }
  }
  const px = ctx.getImageData(0, 0, W, H).data;
  const N = 42000;
  const out: number[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const a = golden * i;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const lat = Math.asin(y) / RAD;
    const lon = Math.atan2(x, z) / RAD;
    const u = Math.min(W - 1, Math.floor(((lon + 180) / 360) * W));
    const v = Math.min(H - 1, Math.floor(((90 - lat) / 180) * H));
    if (px[(v * W + u) * 4 + 3] > 128) out.push(x, y, z);
  }
  landDots = new Float32Array(out);
  return landDots;
};

/** Points along the great circle from a to b, lifted into an arc. */
const arcPoints = (a: THREE.Vector3, b: THREE.Vector3, upto: number) => {
  const angle = a.angleTo(b);
  const lift = 0.08 + 0.32 * (angle / Math.PI);
  const n = Math.max(2, Math.ceil(64 * upto));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * upto;
    const p = new THREE.Vector3().copy(a).multiplyScalar(Math.sin((1 - t) * angle)).addScaledVector(b, Math.sin(t * angle)).divideScalar(Math.sin(angle) || 1).normalize();
    pts.push(p.multiplyScalar(1.004 + lift * Math.sin(Math.PI * t)));
  }
  return pts;
};

/** Where the globe sits and how it turns this frame; shared by the 3D stage and the HTML labels. */
export const useGlobeLayout = (places: Place[], texted: boolean, beatFrames: number, frames: number) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const aspect = width / height;
  const landscape = aspect > 1;
  const tan = Math.tan((GLOBE_FOV / 2) * RAD);
  const [fw, fh] = texted ? (landscape ? [0.5, 0.84] : [0.86, 0.58]) : [0.8, 0.84];
  const dist = Math.max(2.3 / fh, 2.3 / (fw * aspect)) / (2 * tan);
  const visH = 2 * dist * tan;
  const visW = visH * aspect;
  const center = new THREE.Vector3(...(texted ? (landscape ? [visW * 0.2, 0, -dist] : [0, -visH * 0.13, -dist]) : [0, 0, -dist]));
  const pts = places.map((p) => vec(p.lat, p.lon));
  const aim = pts.slice(1).reduce((s, p) => s.add(p), new THREE.Vector3()).add(pts[0].clone().multiplyScalar(Math.max(1, pts.length - 1))).normalize();
  const aimLat = Math.max(-30, Math.min(40, Math.asin(aim.y) / RAD));
  const aimLon = Math.atan2(aim.x, aim.z) / RAD;
  const settle = spring({ frame, fps, config: { damping: 26, stiffness: 50 } });
  const drift = interpolate(frame, [0, frames], [-6, 6]);
  const euler = new THREE.Euler((aimLat - 8) * RAD, (-aimLon - 50 * (1 - settle) + drift) * RAD, 0, 'XYZ');
  const scale = 0.82 + 0.18 * settle;
  const arrive = (i: number) => beatFrames * (0.9 + 0.55 * (i - 1)) + beatFrames * 1.4;
  return { frame, width, height, tan, dist, center, pts, euler, scale, arrive, settle };
};

type Layout = ReturnType<typeof useGlobeLayout>;

export const GlobeStage: React.FC<{ layout: Layout; look: Look; beatFrames: number }> = ({ layout, look, beatFrames }) => {
  const { frame, center, pts, euler, scale, width, height, settle } = layout;
  const { fps } = useVideoConfig();
  const dark = backdropOf(look).dark;
  const dots = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(dotsOnLand(), 3));
    return g;
  }, []);
  const glow = useMemo(() => {
    const c = new OffscreenCanvas(256, 256);
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 60, 128, 128, 128);
    g.addColorStop(0, look.accent);
    g.addColorStop(0.35, look.accent + '55');
    g.addColorStop(1, look.accent + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }, [look.accent]);
  const unit = Math.min(width, height) / 1080;
  return (
    <>
      <mesh position={[center.x, center.y, center.z - 1.2]} scale={scale}>
        <planeGeometry args={[3.3, 3.3]} />
        <meshBasicMaterial map={glow} transparent opacity={(dark ? 0.5 : 0.3) * settle} depthWrite={false} />
      </mesh>
      <group position={center} rotation={euler} scale={scale}>
        <mesh>
          <sphereGeometry args={[0.995, 96, 64]} />
          <meshBasicMaterial color={dark ? '#0c0f15' : '#e9ecf2'} />
        </mesh>
        <points geometry={dots}>
          <pointsMaterial size={3.4 * unit} sizeAttenuation={false} color={dark ? '#8f9bb3' : '#7b8496'} transparent opacity={0.85} />
        </points>
        {pts.slice(1).map((p, j) => {
          const i = j + 1;
          const go = interpolate(frame, [layout.arrive(i) - beatFrames * 1.4, layout.arrive(i)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 2) });
          if (go <= 0) return null;
          const line = arcPoints(pts[0], p, go);
          const curve = new THREE.CatmullRomCurve3(line);
          const head = line[line.length - 1];
          return (
            <group key={i}>
              <mesh>
                <tubeGeometry args={[curve, Math.max(4, line.length), 0.007, 6, false]} />
                <meshBasicMaterial color={look.accent} />
              </mesh>
              {go < 1 ? (
                <mesh position={head}>
                  <sphereGeometry args={[0.022, 16, 12]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              ) : null}
            </group>
          );
        })}
        {pts.map((p, i) => {
          const at = i === 0 ? beatFrames * 0.6 : layout.arrive(i);
          const on = spring({ frame: frame - at, fps, config: { damping: 14, stiffness: 160 } });
          const pulse = ((frame - at) % 36) / 36;
          if (frame < at) return null;
          return (
            <group key={`p${i}`} position={p.clone().multiplyScalar(1.004)}>
              <mesh scale={on}>
                <sphereGeometry args={[i === 0 ? 0.03 : 0.02, 16, 12]} />
                <meshBasicMaterial color={i === 0 ? '#ffffff' : look.accent} />
              </mesh>
              <mesh scale={(i === 0 ? 0.03 : 0.02) * (1 + pulse * 3)}>
                <sphereGeometry args={[1, 16, 12]} />
                <meshBasicMaterial color={look.accent} transparent opacity={0.45 * (1 - pulse)} depthWrite={false} />
              </mesh>
            </group>
          );
        })}
      </group>
    </>
  );
};

/** Place names, drawn as HTML at each point's projected position while it faces the camera. */
export const GlobeLabels: React.FC<{ layout: Layout; places: Place[]; look: Look; beatFrames: number }> = ({ layout, places, look, beatFrames }) => {
  const { frame, width, height, tan, center, pts, euler, scale } = layout;
  const { fps } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  const dark = backdropOf(look).dark;
  return (
    <>
      {pts.map((p, i) => {
        const at = (i === 0 ? beatFrames * 0.6 : layout.arrive(i)) + 3;
        if (frame < at) return null;
        const v = p.clone().applyEuler(euler);
        if (v.z < 0.2) return null;
        const w = v.clone().multiplyScalar(1.004 * scale).add(center);
        const x = ((w.x / -w.z / (tan * (width / height)) + 1) / 2) * width;
        const y = ((1 - w.y / -w.z / tan) / 2) * height;
        const s = spring({ frame: frame - at, fps, config: { damping: 18, stiffness: 160 } });
        const facing = Math.min(1, (v.z - 0.2) / 0.25);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x + 18 * unit,
              top: y,
              transform: `translateY(-50%) translateX(${(1 - s) * -12}px)`,
              opacity: s * facing,
              padding: `${6 * unit}px ${16 * unit}px`,
              borderRadius: 30 * unit,
              background: i === 0 ? look.accent : dark ? 'rgba(14,16,22,0.78)' : 'rgba(255,255,255,0.88)',
              border: i === 0 ? 'none' : `1px solid ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(13,15,18,0.1)'}`,
              color: i === 0 ? '#fff' : dark ? '#f5f6f8' : '#0d0f12',
              fontFamily: fontOf(look),
              fontSize: (i === 0 ? 30 : 26) * unit,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {places[i].name}
          </div>
        );
      })}
    </>
  );
};
