import { Easing } from 'remotion';

/** How a device arrives. Every move ends facing the camera, so the screen is readable while it holds. */
export type Enter = 'rise' | 'drop' | 'left' | 'right' | 'turn' | 'spin' | 'flip' | 'zoom' | 'none';
/** How it leaves at the end of the scene. zoom flies into the screen, best right before a hard cut. */
export type Exit = 'fall' | 'lift' | 'left' | 'right' | 'spin' | 'zoom' | 'none';
/** One flourish in the middle of the hold; the device comes back to facing the camera afterwards. */
export type Move = 'spin' | 'flip' | 'peek' | 'nod' | 'none';

export const ENTERS: Enter[] = ['rise', 'drop', 'left', 'right', 'turn', 'spin', 'flip', 'zoom', 'none'];
export const EXITS: Exit[] = ['fall', 'lift', 'left', 'right', 'spin', 'zoom', 'none'];
export const MOVES: Move[] = ['spin', 'flip', 'peek', 'nod', 'none'];

export type RhythmName = 'calm' | 'steady' | 'punchy' | 'build';
export const RHYTHM_NAMES: RhythmName[] = ['calm', 'steady', 'punchy', 'build'];

/**
 * Pacing of a whole film. bpm is only used when there is no music.
 * Lengths are in beats; enters/exits are cycled through device scenes that do not pick their own.
 */
export type Rhythm = {
  bpm: number;
  deviceBeats: number;
  textBeats: number;
  enterBeats: number;
  exitBeats: number;
  moveBeats: number;
  transition: 'cut' | 'dip';
  enters: Enter[];
  exits: Exit[];
  pulse: number;
  drift: number;
  stagger: number;
};

const RHYTHMS: Record<Exclude<RhythmName, 'build'>, Rhythm> = {
  calm: { bpm: 84, deviceBeats: 8, textBeats: 4, enterBeats: 2.5, exitBeats: 1.5, moveBeats: 3, transition: 'dip', enters: ['rise', 'turn', 'zoom'], exits: ['none'], pulse: 0, drift: 1, stagger: 4 },
  steady: { bpm: 112, deviceBeats: 8, textBeats: 4, enterBeats: 1.5, exitBeats: 1, moveBeats: 2, transition: 'cut', enters: ['rise', 'left', 'turn', 'right'], exits: ['none'], pulse: 0, drift: 0.7, stagger: 3 },
  punchy: { bpm: 128, deviceBeats: 8, textBeats: 2, enterBeats: 1, exitBeats: 0.75, moveBeats: 1.5, transition: 'cut', enters: ['spin', 'left', 'drop', 'right', 'flip'], exits: ['zoom', 'none'], pulse: 0.025, drift: 0.4, stagger: 2 },
};

/** at: 0..1 position of the scene in the film. build starts calm and turns punchy past the middle. */
export function rhythmAt(name: RhythmName, at: number): Rhythm {
  if (name !== 'build') return RHYTHMS[name];
  if (at < 0.5) return { ...RHYTHMS.calm, bpm: 120, enterBeats: 2, enters: ['rise', 'turn', 'zoom'] };
  return { ...RHYTHMS.punchy, bpm: 120, deviceBeats: 4, enters: ['spin', 'flip', 'left', 'right'] };
}

/** Offsets from facing the camera at rest. x, y in frame widths/heights; dist adds to the framing distance (1). */
export type Pose = { yaw: number; pitch: number; roll: number; dist: number; x: number; y: number; focus: number };

export type Plan = {
  frames: number;
  beat: number;
  enter: Enter;
  exit: Exit;
  move: Move;
  rhythm: Rhythm;
  focus: boolean;
  zoom: number;
};

const ENTER_FROM: Record<Enter, Partial<Pose>> = {
  rise: { y: -0.7, pitch: 0.35, dist: 0.15 },
  drop: { y: 0.7, pitch: -0.3, dist: 0.1 },
  left: { x: -1.3, yaw: 0.7 },
  right: { x: 1.3, yaw: -0.7 },
  turn: { yaw: -Math.PI / 2, dist: 0.1 },
  spin: { yaw: -Math.PI * 2, dist: 0.5 },
  flip: { pitch: -Math.PI, dist: 0.3, y: -0.15 },
  zoom: { dist: 2.2 },
  none: {},
};

const EXIT_TO: Record<Exit, Partial<Pose>> = {
  fall: { y: -1.3, pitch: 0.5 },
  lift: { y: 1.3, pitch: -0.4 },
  left: { x: -1.5, yaw: -0.6 },
  right: { x: 1.5, yaw: 0.6 },
  spin: { yaw: Math.PI * 2, dist: 0.8 },
  zoom: { dist: -0.85 },
  none: {},
};

const settle = Easing.bezier(0.16, 1, 0.3, 1);
const smooth = Easing.bezier(0.65, 0, 0.35, 1);
const turn = Easing.bezier(0.4, 0, 0.12, 1);
const accelerate = Easing.bezier(0.55, 0, 1, 0.45);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const KEYS = ['yaw', 'pitch', 'roll', 'dist', 'x', 'y'] as const;

export function poseAt(plan: Plan, frame: number, fps: number): Pose {
  const { rhythm, beat, frames } = plan;
  const pose: Pose = { yaw: 0, pitch: 0, roll: 0, dist: 0, x: 0, y: 0, focus: 0 };
  const add = (offset: Partial<Pose>, k: number) => {
    for (const key of KEYS) pose[key] += (offset[key] ?? 0) * k;
  };
  const enterF = plan.enter === 'none' ? 0 : rhythm.enterBeats * beat;
  const exitF = plan.exit === 'none' ? 0 : Math.min(rhythm.exitBeats * beat, frames * 0.3);
  const holdStart = enterF;
  const holdEnd = Math.max(holdStart + 1, frames - exitF);

  const turning = plan.enter === 'spin' || plan.enter === 'flip';
  if (enterF) add(ENTER_FROM[plan.enter], 1 - (turning ? turn : settle)(clamp(frame / enterF)));
  if (exitF) add(EXIT_TO[plan.exit], accelerate(clamp((frame - holdEnd) / exitF)));

  const moveF = Math.min(rhythm.moveBeats * beat, (holdEnd - holdStart) * 0.8);
  const a = smooth(clamp((frame - ((holdStart + holdEnd) / 2 - moveF / 2)) / moveF));
  if (plan.move === 'spin') pose.yaw += Math.PI * 2 * a;
  if (plan.move === 'flip') pose.pitch += Math.PI * 2 * a;
  if (plan.move === 'peek') pose.yaw += 0.6 * Math.sin(Math.PI * a);
  if (plan.move === 'nod') pose.pitch += 0.22 * Math.sin(Math.PI * a);

  const t = frame / fps;
  pose.yaw += 0.035 * rhythm.drift * Math.sin(t * 0.7);
  pose.pitch += 0.02 * rhythm.drift * Math.sin(t * 0.5 + 1);
  pose.y += 0.004 * rhythm.drift * Math.sin(t * 0.9);
  pose.dist -= 0.05 * smooth(clamp((frame - holdStart) / (holdEnd - holdStart)));
  if (rhythm.pulse) pose.dist -= rhythm.pulse * Math.exp(-((frame % beat) / beat) * 6);

  if (plan.focus) {
    pose.focus = settle(clamp((frame - holdStart - beat * 0.25) / (beat * 1.25)));
    pose.dist += (plan.zoom - 1) * pose.focus;
  }
  return pose;
}
