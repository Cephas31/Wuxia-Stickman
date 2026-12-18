import { FLOOR_Y, MOVES } from './constants';
import { V1_MOVES, getMoveStartupFrames, getMoveTotalFrames } from './fighterMoves';
import {
  clamp,
  easeOutCubic,
  easeOutQuint,
  footDrop,
  lerp,
  lerpAngle,
  lerpV,
  normV,
  rotV,
  smoothstep,
  solveLimbIK,
} from './rig';
import { Fighter, LocomotionState, MotionData, Pose, Vec2 } from './types';

interface AttackFrameData {
  hip: Vec2;
  lean: number;
  spineBend: number;
  headTilt: number;
  squash: number;
  footA: Vec2;
  footB: Vec2;
  handA: Vec2;
  handB: Vec2;
  toeA: number;
  toeB: number;
  turn: number;
  straight: boolean;
  rear: boolean;
  knee: boolean;
  sweep: boolean;
  tuck: boolean;
  backKick: boolean;
  legSideA: number;
  legSideB: number;
  armSideA?: number;
  armSideB?: number;
}

interface AttackAnimSpec {
  ready: AttackFrameData;
  chamber: AttackFrameData;
  midSwing?: AttackFrameData;
  impact: AttackFrameData;
  followThrough?: AttackFrameData;
  recover?: AttackFrameData;
  coilEnd?: number;
  snapEnd?: number;
  holdEnd?: number;
  followEnd?: number;
  spinMode?: 'none' | 'yawFull' | 'yawHalf';
  spinRange?: [number, number];
}

function baseFrame(
  hip: Vec2 = { x: 0, y: -88 },
  lean = 5,
  fa: Vec2 = { x: 34, y: -5 },
  fb: Vec2 = { x: -36, y: -5 },
  ha: Vec2 = { x: 30, y: -16 },
  hb: Vec2 = { x: 14, y: -14 },
  ta = 0,
  tb = 0
): AttackFrameData {
  return {
    hip: { ...hip },
    lean,
    spineBend: 4,
    headTilt: 0.04,
    squash: 1,
    footA: { ...fa },
    footB: { ...fb },
    handA: { ...ha },
    handB: { ...hb },
    toeA: ta,
    toeB: tb,
    turn: 0,
    straight: false,
    rear: false,
    knee: false,
    sweep: false,
    tuck: false,
    backKick: false,
    legSideA: -1,
    legSideB: -1,
  };
}

function styleReadyFrame(styleId: number): AttackFrameData {
  switch (styleId) {
    case 0: // Mountain: heavy upright braced iron guard
      return baseFrame(
        { x: 0, y: -90 },
        4,
        { x: 34, y: -5 },
        { x: -36, y: -5 },
        { x: 38, y: -6 },
        { x: 10, y: 16 }
      );
    case 1: // Crane: poised high crane-wing stance
      return baseFrame(
        { x: 0, y: -94 },
        -3,
        { x: 28, y: -5 },
        { x: -30, y: -5 },
        { x: 40, y: -24 },
        { x: -28, y: -16 }
      );
    case 2: // Tiger: low coiled stalking stance
      return baseFrame(
        { x: 0, y: -86 },
        12,
        { x: 34, y: -5 },
        { x: -36, y: -5 },
        { x: 46, y: 8 },
        { x: 18, y: -10 }
      );
    default: // Shadow: lean high cross-guard & rear blade hand
      return baseFrame(
        { x: 0, y: -92 },
        -5,
        { x: 30, y: -5 },
        { x: -32, y: -5 },
        { x: 34, y: -14 },
        { x: -26, y: 15 }
      );
  }
}

function cloneFrame(f: AttackFrameData): AttackFrameData {
  return {
    ...f,
    hip: { ...f.hip },
    footA: { ...f.footA },
    footB: { ...f.footB },
    handA: { ...f.handA },
    handB: { ...f.handB },
  };
}

function mixFrames(a: AttackFrameData, b: AttackFrameData, t: number): AttackFrameData {
  return {
    hip: lerpV(a.hip, b.hip, t),
    lean: lerp(a.lean, b.lean, t),
    spineBend: lerp(a.spineBend, b.spineBend, t),
    headTilt: lerp(a.headTilt, b.headTilt, t),
    squash: lerp(a.squash, b.squash, t),
    footA: lerpV(a.footA, b.footA, t),
    footB: lerpV(a.footB, b.footB, t),
    handA: lerpV(a.handA, b.handA, t),
    handB: lerpV(a.handB, b.handB, t),
    toeA: lerp(a.toeA, b.toeA, t),
    toeB: lerp(a.toeB, b.toeB, t),
    turn: lerp(a.turn, b.turn, t),
    straight: t > 0.5 ? b.straight : a.straight,
    rear: t > 0.5 ? b.rear : a.rear,
    knee: t > 0.5 ? b.knee : a.knee,
    sweep: t > 0.5 ? b.sweep : a.sweep,
    tuck: t > 0.5 ? b.tuck : a.tuck,
    backKick: t > 0.5 ? b.backKick : a.backKick,
    legSideA: t > 0.5 ? b.legSideA : a.legSideA,
    legSideB: t > 0.5 ? b.legSideB : a.legSideB,
  };
}

/**
 * Derive a natural recoil/follow-through frame when an explicit followThrough is not specified,
 * so strikes retract smoothly toward guard instead of rewinding backwards through their windup.
 */
function deriveFollowThrough(impact: AttackFrameData, recover: AttackFrameData): AttackFrameData {
  const ft = mixFrames(impact, recover, 0.34);
  ft.straight = false;
  ft.rear = impact.rear;
  ft.tuck = impact.tuck;
  ft.knee = impact.knee;
  ft.sweep = impact.sweep;
  ft.backKick = impact.backKick;
  ft.legSideA = impact.legSideA;
  ft.legSideB = impact.legSideB;
  ft.hip.y = Math.min(-28, impact.hip.y + 2);
  return ft;
}

function buildSpine(
  hip: Vec2,
  leanRad: number,
  spineBend: number,
  squash: number,
  headTilt: number
): { waist: Vec2; chest: Vec2; neck: Vec2; head: Vec2 } {
  const segLen = 29 * clamp(squash, 0.78, 1.15);
  const waistAngle = leanRad - spineBend * 0.014;
  const chestAngle = leanRad + spineBend * 0.02;
  const waist: Vec2 = {
    x: hip.x + Math.sin(waistAngle) * segLen,
    y: hip.y - Math.cos(waistAngle) * segLen,
  };
  const chest: Vec2 = {
    x: waist.x + Math.sin(chestAngle) * segLen,
    y: waist.y - Math.cos(chestAngle) * segLen,
  };
  const neck: Vec2 = {
    x: chest.x + Math.sin(chestAngle + headTilt * 0.35) * 9,
    y: chest.y - Math.cos(chestAngle + headTilt * 0.35) * 9,
  };
  const head: Vec2 = {
    x: chest.x + Math.sin(chestAngle + headTilt * 0.5) * 25,
    y: chest.y - Math.cos(chestAngle + headTilt * 0.5) * 25,
  };
  return { waist, chest, neck, head };
}

function constrainFoot(point: Vec2, angle: number, height: number): Vec2 {
  return { x: point.x, y: Math.min(point.y, height - footDrop(angle)) };
}

function solveAttackFrame(f: Fighter, data: AttackFrameData, extension: number): Pose {
  const hip = { ...data.hip };
  const angle = (data.lean * Math.PI) / 180;
  const { waist, chest, neck, head } = buildSpine(
    hip,
    angle,
    data.spineBend,
    data.squash,
    data.headTilt
  );

  const sa: Vec2 = { x: chest.x + 4 + data.turn, y: chest.y };
  const sb: Vec2 = { x: chest.x - 4 - data.turn, y: chest.y + 3 };
  let ha: Vec2 = { x: chest.x + data.handA.x, y: chest.y + data.handA.y };
  let hb: Vec2 = { x: chest.x + data.handB.x, y: chest.y + data.handB.y };
  let fa = constrainFoot(data.footA, data.toeA, f.y);
  let fb = constrainFoot(data.footB, data.toeB, f.y);

  // Smooth radial contact-plane clamping so strikes land ON the target without distorting strike angle
  if (f.contactClampDist !== null) {
    const spec = MOVES[f.attack];
    const hScale = f.stats?.heightScale ?? 1;
    const maxReachX = f.contactClampDist / hScale;
    if (spec && !spec.isBackAttack) {
      if (spec.limb === 'hand') {
        const minReachOffset = f.attack === 34 || f.attack === 35 ? 10 : 12;
        const targetMaxA = Math.max(sa.x + minReachOffset, maxReachX);
        if (ha.x > targetMaxA) {
          const dx = ha.x - sa.x;
          if (dx > 8) {
            const s = clamp((targetMaxA - sa.x) / dx, 0.35, 1);
            ha = { x: sa.x + dx * s, y: sa.y + (ha.y - sa.y) * s };
          }
        }
        const targetMaxB = Math.max(sb.x + minReachOffset, maxReachX);
        if (hb.x > targetMaxB) {
          const dx = hb.x - sb.x;
          if (dx > 8) {
            const s = clamp((targetMaxB - sb.x) / dx, 0.35, 1);
            hb = { x: sb.x + dx * s, y: sb.y + (hb.y - sb.y) * s };
          }
        }
      } else if (spec.limb === 'foot') {
        const isAirKick = [9, 13, 20, 21, 22, 23].includes(f.attack);
        const minFootScale = isAirKick ? 0.9 : 0.68;
        if (data.rear && fb.x > maxReachX) {
          const dx = fb.x - hip.x;
          if (dx > 18) {
            const s = clamp((maxReachX - hip.x) / dx, minFootScale, 1);
            fb = { x: hip.x + dx * s, y: hip.y + (fb.y - hip.y) * s };
          }
        } else if (!data.rear && fa.x > maxReachX) {
          const dx = fa.x - hip.x;
          if (dx > 18) {
            const s = clamp((maxReachX - hip.x) / dx, minFootScale, 1);
            fa = { x: hip.x + dx * s, y: hip.y + (fa.y - hip.y) * s };
          }
        }
      }
    }
  }

  if (data.straight) {
    if (data.rear) {
      const dist = Math.min(77.999, Math.hypot(hb.x - sb.x, hb.y - sb.y));
      const dir = normV({ x: hb.x - sb.x, y: hb.y - sb.y });
      hb = { x: sb.x + dir.x * dist, y: sb.y + dir.y * dist };
    } else {
      const dist = Math.min(77.999, Math.hypot(ha.x - sa.x, ha.y - sa.y));
      const dir = normV({ x: ha.x - sa.x, y: ha.y - sa.y });
      ha = { x: sa.x + dir.x * dist, y: sa.y + dir.y * dist };
    }
  }

  // Bone-length-preserving IK targets for tucked air leg & spear knee (no post-IK teleporting!)
  let legSideA = data.legSideA;
  let legSideB = data.legSideB;
  if (data.tuck) {
    if (data.rear) {
      fa = constrainFoot({ x: hip.x - 20, y: hip.y + 30 }, data.toeA, f.y);
      legSideA = -1;
    } else {
      fb = constrainFoot({ x: hip.x - 20, y: hip.y + 30 }, data.toeB, f.y);
      legSideB = -1;
    }
  }
  if (data.knee) {
    if (data.rear) {
      fb = constrainFoot({ x: hip.x + 15, y: hip.y + 25 }, data.toeB, f.y);
      legSideB = -1;
    } else {
      fa = constrainFoot({ x: hip.x + 15, y: hip.y + 25 }, data.toeA, f.y);
      legSideA = -1;
    }
  }

  const armA = solveLimbIK(sa, ha, 39, data.armSideA ?? (data.handA.x >= 4 + data.turn ? 1 : -1));
  const armB = solveLimbIK(sb, hb, 39, data.armSideB ?? (data.handB.x >= -4 - data.turn ? 1 : -1));
  const legA = solveLimbIK(hip, fa, 53, legSideA);
  const legB = solveLimbIK(hip, fb, 53, legSideB);

  const worldPt = (p: Vec2): Vec2 => ({
    x: f.x + p.x * f.face,
    y: FLOOR_Y - f.y + p.y,
  });

  const pose: Pose = {
    hip: worldPt(hip),
    waist: worldPt(waist),
    chest: worldPt(chest),
    neck: worldPt(neck),
    head: worldPt(head),
    sa: worldPt(sa),
    sb: worldPt(sb),
    ea: worldPt(armA[0]),
    eb: worldPt(armB[0]),
    handA: worldPt(armA[1]),
    handB: worldPt(armB[1]),
    ka: worldPt(legA[0]),
    kb: worldPt(legB[0]),
    footA: worldPt(legA[1]),
    footB: worldPt(legB[1]),
    toeA: data.toeA,
    toeB: data.toeB,
    extension,
    headTilt: data.headTilt,
    squash: data.squash,
    spineBend: data.spineBend,
  };

  for (const [fk, tk] of [
    ['footA', 'toeA'],
    ['footB', 'toeB'],
  ] as const) {
    const rel = { x: pose[fk].x - f.x, y: pose[fk].y - (FLOOR_Y - f.y) };
    const constrained = constrainFoot(rel, pose[tk], f.y);
    pose[fk] = { x: f.x + constrained.x, y: FLOOR_Y - f.y + constrained.y };
  }

  return pose;
}

/**
 * All 60 combat moves individually choreographed with anticipation, optional curved arc midpoint,
 * crisp impact extension, and natural follow-through (never rewinding through chamber).
 */
function getAttackSpec(id: number, styleId: number): AttackAnimSpec {
  const ready = styleReadyFrame(styleId);
  const chamber = cloneFrame(ready);
  const impact = cloneFrame(ready);

  switch (id) {
    // 0: Jab — snappy lead straight to head, rear hand glued to cheek guard
    case 0: {
      chamber.hip = { x: -4, y: -86 };
      chamber.lean = -4;
      chamber.spineBend = -6;
      chamber.turn = -3;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -38, y: -5 };
      chamber.handA = { x: 10, y: -14 };
      chamber.handB = { x: 18, y: -22 };

      impact.hip = { x: 8, y: -83 };
      impact.lean = 18;
      impact.spineBend = 10;
      impact.headTilt = 0.12;
      impact.turn = 8;
      impact.footA = { x: 39, y: -5 };
      impact.footB = { x: -50, y: -5 };
      impact.handA = { x: 76, y: -18 };
      impact.handB = { x: 19, y: -22 };
      impact.toeB = 0.2;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.hip = { x: 5, y: -85 };
      follow.lean = 11;
      follow.handA = { x: 46, y: -16 };
      follow.turn = 4;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.16, snapEnd: 0.34, holdEnd: 0.48 };
    }

    // 1: Cross — deep rear hip & shoulder rotation driving full-extension straight
    case 1: {
      chamber.hip = { x: -8, y: -83 };
      chamber.lean = -10;
      chamber.spineBend = -12;
      chamber.turn = -8;
      chamber.squash = 0.94;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -46, y: -5 };
      chamber.handA = { x: 24, y: -20 };
      chamber.handB = { x: -2, y: 12 };
      chamber.armSideB = 1;

      impact.hip = { x: 10, y: -79 };
      impact.lean = 24;
      impact.spineBend = 15;
      impact.headTilt = 0.14;
      impact.turn = 14;
      impact.rear = true;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -56, y: -5 };
      impact.handA = { x: 16, y: -22 };
      impact.handB = { x: 76, y: -14 };
      impact.toeB = 0.26;
      impact.straight = true;
      impact.armSideB = 1;

      const follow = cloneFrame(impact);
      follow.hip = { x: 7, y: -82 };
      follow.lean = 14;
      follow.turn = 8;
      follow.handB = { x: 48, y: -15 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.36, holdEnd: 0.5 };
    }

    // 2: Hook — circular horizontal arc (midSwing sweeps wide outward so fist doesn't pass through chest!)
    case 2: {
      chamber.hip = { x: -8, y: -84 };
      chamber.lean = -10;
      chamber.spineBend = -12;
      chamber.turn = -10;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -46, y: -5 };
      chamber.handA = { x: 22, y: -21 };
      chamber.handB = { x: 2, y: 14 };
      chamber.armSideB = 1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 2, y: -81 };
      mid.lean = 10;
      mid.turn = 4;
      mid.rear = true;
      mid.handA = { x: 20, y: -22 };
      mid.handB = { x: 28, y: 10 }; // Sweeps wide below chin level before hooking up
      mid.armSideB = 1;

      impact.hip = { x: 9, y: -79 };
      impact.lean = 22;
      impact.spineBend = 15;
      impact.turn = 16;
      impact.rear = true;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -55, y: -5 };
      impact.handA = { x: 18, y: -22 };
      impact.handB = { x: 48, y: -16 };
      impact.toeB = 0.25;
      impact.armSideB = 1;

      const follow = cloneFrame(impact);
      follow.lean = 16;
      follow.turn = 20;
      follow.handB = { x: 32, y: -22 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.52 };
    }

    // 3: Front Kick — high knee chamber toward chest, piston snap forward, clean knee re-chamber
    case 3: {
      chamber.hip = { x: -4, y: -98 };
      chamber.lean = -6;
      chamber.spineBend = -4;
      chamber.footA = { x: 26, y: -78 };
      chamber.footB = { x: -10, y: -5 };
      chamber.handA = { x: 24, y: -18 };
      chamber.handB = { x: 12, y: -18 };
      chamber.armSideA = 1;

      impact.hip = { x: -2, y: -102 };
      impact.lean = -20;
      impact.spineBend = 10;
      impact.headTilt = -0.06;
      impact.footA = { x: 96, y: -92 };
      impact.footB = { x: -11, y: -5 };
      impact.handA = { x: 4, y: 12 };
      impact.handB = { x: 28, y: -22 };
      impact.toeA = -0.1;
      impact.toeB = -0.04;
      impact.armSideA = 1;

      const follow = cloneFrame(impact);
      follow.lean = -10;
      follow.footA = { x: 46, y: -62 };
      follow.toeA = 0.12;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.38, holdEnd: 0.52 };
    }

    // 4: Roundhouse — pivoted standing hip, high rear knee chamber, sweeping whip arc & follow-through
    case 4: {
      chamber.hip = { x: -4, y: -99 };
      chamber.lean = -14;
      chamber.spineBend = -8;
      chamber.turn = -10;
      chamber.rear = true;
      chamber.footA = { x: -10, y: -5 };
      chamber.footB = { x: 18, y: -98 };
      chamber.handA = { x: 26, y: -18 };
      chamber.handB = { x: -14, y: -14 };

      const mid = cloneFrame(chamber);
      mid.lean = -24;
      mid.turn = 8;
      mid.footB = { x: 56, y: -124 };
      mid.toeB = -0.2;

      impact.hip = { x: -3, y: -103 };
      impact.lean = -32;
      impact.spineBend = 12;
      impact.headTilt = -0.1;
      impact.turn = 18;
      impact.rear = true;
      impact.footA = { x: -11, y: -5 };
      impact.footB = { x: 96, y: -118 };
      impact.handA = { x: 28, y: -22 };
      impact.handB = { x: -24, y: 6 };
      impact.toeA = -0.08;
      impact.toeB = -0.28;

      const follow = cloneFrame(impact);
      follow.lean = -16;
      follow.turn = 12;
      follow.footB = { x: 52, y: -64 };
      follow.toeB = 0.1;
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.39, holdEnd: 0.54 };
    }

    // 5: Side Kick — knee tucked tightly across hip, side-turned torso, piston heel thrust
    case 5: {
      chamber.hip = { x: -6, y: -98 };
      chamber.lean = -16;
      chamber.spineBend = -6;
      chamber.turn = -12;
      chamber.footA = { x: 10, y: -82 };
      chamber.footB = { x: -12, y: -5 };
      chamber.handA = { x: 22, y: -20 };
      chamber.handB = { x: -12, y: -16 };

      impact.hip = { x: -4, y: -102 };
      impact.lean = -36;
      impact.spineBend = 10;
      impact.headTilt = -0.08;
      impact.turn = -14;
      impact.footA = { x: 100, y: -100 };
      impact.footB = { x: -12, y: -5 };
      impact.handA = { x: 28, y: -18 };
      impact.handB = { x: -26, y: -8 };
      impact.toeA = -0.36;
      impact.toeB = -0.06;

      const follow = cloneFrame(impact);
      follow.lean = -18;
      follow.footA = { x: 42, y: -68 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.38, holdEnd: 0.54 };
    }

    // 6: Uppercut — deep crouch scoop (midSwing sweeps under!), skyward drive, high follow-through (no crouch-rewind!)
    case 6: {
      const rearBack = styleId === 1 || styleId === 3;
      chamber.hip = { x: -6, y: -62 };
      chamber.lean = 26;
      chamber.spineBend = -14;
      chamber.squash = 0.87;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: 14, y: 26 };
      chamber.handB = rearBack ? { x: -22, y: -12 } : { x: 22, y: -20 };
      chamber.armSideA = 1;
      chamber.armSideB = rearBack ? -1 : 1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 2, y: -76 };
      mid.lean = 10;
      mid.squash = 0.96;
      mid.handA = { x: 48, y: 8 };

      impact.hip = { x: 8, y: -96 };
      impact.lean = -8;
      impact.spineBend = 16;
      impact.headTilt = -0.18;
      impact.squash = 1.07;
      impact.footA = { x: 34, y: -5 };
      impact.footB = { x: -34, y: -5 };
      impact.handA = { x: 60, y: -48 };
      impact.handB = rearBack ? { x: -24, y: -10 } : { x: 18, y: -18 };
      impact.toeB = 0.22;
      impact.armSideA = 1;
      impact.armSideB = rearBack ? -1 : 1;

      const follow = cloneFrame(impact);
      follow.hip = { x: 4, y: -93 };
      follow.lean = 2;
      follow.squash = 1.01;
      follow.headTilt = -0.06;
      follow.handA = { x: 42, y: -32 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.19, snapEnd: 0.37, holdEnd: 0.52 };
    }

    // 7: Palm Strike — double-hand hip coil, explosive open-palm lunging thrust
    case 7: {
      chamber.hip = { x: -12, y: -78 };
      chamber.lean = -12;
      chamber.spineBend = -12;
      chamber.squash = 0.92;
      chamber.turn = -10;
      chamber.footA = { x: 30, y: -5 };
      chamber.footB = { x: -46, y: -5 };
      chamber.handA = { x: -12, y: 10 };
      chamber.handB = { x: 26, y: -6 };

      impact.hip = { x: 14, y: -75 };
      impact.lean = 28;
      impact.spineBend = 18;
      impact.headTilt = 0.12;
      impact.turn = 12;
      impact.footA = { x: 44, y: -5 };
      impact.footB = { x: -58, y: -5 };
      impact.handA = { x: 78, y: -8 };
      impact.handB = { x: -14, y: 10 };
      impact.toeB = 0.26;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.hip = { x: 10, y: -80 };
      follow.lean = 18;
      follow.handA = { x: 54, y: -12 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.38, holdEnd: 0.54 };
    }

    // 8: Sweep — deep crouched dragon sweep, legSideB=1 keeps support knee above floor, sweeping front leg arc
    case 8: {
      chamber.hip = { x: -8, y: -50 };
      chamber.lean = 12;
      chamber.spineBend = 8;
      chamber.squash = 0.9;
      chamber.footA = { x: -18, y: -12 };
      chamber.footB = { x: -16, y: -5 };
      chamber.handA = { x: 26, y: -10 };
      chamber.handB = { x: -18, y: 24 };
      chamber.legSideB = 1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: -6, y: -38 };
      mid.lean = -14;
      mid.footA = { x: 34, y: -6 };
      mid.footB = { x: -20, y: -5 };
      mid.handB = { x: -22, y: 52 };
      mid.legSideB = 1;

      impact.hip = { x: -4, y: -36 };
      impact.lean = -28;
      impact.spineBend = 8;
      impact.headTilt = 0.22;
      impact.footA = { x: 92, y: -5 };
      impact.footB = { x: -22, y: -5 };
      impact.handA = { x: 26, y: -12 };
      impact.handB = { x: -22, y: 58 };
      impact.toeA = -0.12;
      impact.toeB = 0;
      impact.legSideA = -1;
      impact.legSideB = 1;

      const follow = cloneFrame(impact);
      follow.hip = { x: -4, y: -54 };
      follow.lean = -10;
      follow.footA = { x: 52, y: -10 };
      follow.handB = { x: -12, y: 26 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.4, holdEnd: 0.56 };
    }

    // 9: Flying Kick — forward leap with dominant leg straight to face and supporting leg angular
    case 9: {
      const r = baseFrame({ x: 0, y: -76 }, -10, { x: 30, y: -48 }, { x: -24, y: -24 }, { x: 34, y: -18 }, { x: -24, y: 6 }, 0.1, 0.38);
      const c = baseFrame({ x: -2, y: -74 }, -18, { x: 38, y: -82 }, { x: -24, y: -22 }, { x: 28, y: -20 }, { x: -26, y: 8 }, 0.05, 0.4);
      c.spineBend = -6;
      const imp = baseFrame({ x: 0, y: -72 }, -26, { x: 103, y: -82 }, { x: -24, y: -20 }, { x: 38, y: -16 }, { x: -34, y: 8 }, -0.14, 0.42);
      imp.spineBend = 10;
      const follow = cloneFrame(imp);
      follow.lean = -18;
      follow.footA = { x: 84, y: -64 };
      follow.footB = { x: -24, y: -22 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: r, coilEnd: 0.14, snapEnd: 0.28, holdEnd: 0.7, followEnd: 0.9 };
    }

    // 10: Low Body Punch — crisp slip-and-dig solar-plexus shot
    case 10: {
      chamber.hip = { x: -7, y: -72 };
      chamber.lean = 10;
      chamber.spineBend = -6;
      chamber.squash = 0.91;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: -8, y: 8 };
      chamber.handB = { x: 20, y: -21 };

      impact.hip = { x: 10, y: -68 };
      impact.lean = 30;
      impact.spineBend = 16;
      impact.headTilt = 0.14;
      impact.turn = 8;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -56, y: -5 };
      impact.handA = { x: 74, y: 6 };
      impact.handB = { x: 18, y: -21 };
      impact.toeB = 0.24;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.hip = { x: 6, y: -76 };
      follow.lean = 18;
      follow.handA = { x: 48, y: 0 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.17, snapEnd: 0.35, holdEnd: 0.5 };
    }

    // 11: Rising Knee Finisher — coiled launch -> spear knee driving skyward -> smooth descent
    case 11: {
      const r = baseFrame({ x: 0, y: -82 }, 0, { x: 26, y: -49 }, { x: -24, y: -5 }, { x: 24, y: -18 }, { x: -16, y: 0 });
      r.armSideB = -1;
      const c = baseFrame({ x: -4, y: -74 }, 14, { x: 26, y: -76 }, { x: -24, y: 6 }, { x: 22, y: -22 }, { x: -14, y: 4 });
      c.spineBend = -12;
      c.armSideB = -1;
      const imp = baseFrame({ x: 12, y: -77 }, 14, { x: 26, y: -52 }, { x: -16, y: 26 }, { x: 8, y: 4 }, { x: -24, y: -18 }, 0.55, 0.55);
      imp.knee = true;
      imp.spineBend = 16;
      imp.armSideA = 1;
      imp.armSideB = -1;
      const follow = cloneFrame(imp);
      follow.lean = 6;
      follow.hip = { x: 6, y: -80 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: r, coilEnd: 0.18, snapEnd: 0.36, holdEnd: 0.58 };
    }

    // 12: High Crescent Kick — wide outer sweep -> overhead apex -> sweeping downward arc
    case 12: {
      chamber.hip = { x: -4, y: -99 };
      chamber.lean = -10;
      chamber.spineBend = -8;
      chamber.footA = { x: 46, y: -78 };
      chamber.footB = { x: -12, y: -5 };
      chamber.handA = { x: 26, y: -22 };
      chamber.handB = { x: 14, y: -11 };

      const mid = cloneFrame(chamber);
      mid.lean = -26;
      mid.footA = { x: 86, y: -144 };
      mid.toeA = -0.45;

      impact.hip = { x: -4, y: -103 };
      impact.lean = -38;
      impact.spineBend = 16;
      impact.footA = { x: 64, y: -182 };
      impact.footB = { x: -12, y: -5 };
      impact.handA = { x: -45, y: 17 };
      impact.handB = { x: 31, y: -24 };
      impact.toeA = -0.64;
      impact.toeB = -0.12;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footA = { x: 76, y: -86 };
      follow.toeA = 0.2;
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.52 };
    }

    // 13: Wuxia Sky-Rider Kick — athletic forward jump kick with straight face-level leg & angled support leg
    case 13: {
      const r = baseFrame({ x: 0, y: -76 }, -10, { x: 30, y: -52 }, { x: -24, y: -24 }, { x: 34, y: -18 }, { x: -24, y: 6 }, 0.08, 0.38);
      r.armSideB = -1;
      const c = baseFrame({ x: -4, y: -74 }, -18, { x: 38, y: -84 }, { x: -24, y: -22 }, { x: 26, y: -20 }, { x: -28, y: 8 }, 0.02, 0.4);
      c.spineBend = -8;
      c.armSideB = -1;
      const imp = baseFrame({ x: 0, y: -72 }, -26, { x: 104, y: -84 }, { x: -24, y: -20 }, { x: 42, y: -16 }, { x: -38, y: 6 }, -0.16, 0.44);
      imp.spineBend = 10;
      imp.armSideB = -1;
      const follow = cloneFrame(imp);
      follow.lean = -16;
      follow.footA = { x: 84, y: -62 };
      follow.footB = { x: -24, y: -22 };
      follow.handB = { x: -28, y: 10 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: r, coilEnd: 0.12, snapEnd: 0.24, holdEnd: 0.72, followEnd: 0.92 };
    }

    // 14: Driving Elbow — tight folded forearm smash driving across centerline
    case 14: {
      chamber.hip = { x: -7, y: -83 };
      chamber.lean = -14;
      chamber.spineBend = -12;
      chamber.turn = -10;
      chamber.footA = { x: 30, y: -5 };
      chamber.footB = { x: -42, y: -5 };
      chamber.handA = { x: 6, y: -18 };
      chamber.handB = { x: 18, y: -18 };
      chamber.armSideA = 1;

      impact.hip = { x: 12, y: -78 };
      impact.lean = 28;
      impact.spineBend = 18;
      impact.turn = 14;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -54, y: -5 };
      impact.handA = { x: 24, y: -26 }; // Folded across neck/chin so lead elbow spears cleanly forward!
      impact.handB = { x: 4, y: -14 };
      impact.armSideA = 1;

      const follow = cloneFrame(impact);
      follow.lean = 18;
      follow.turn = 12;
      follow.handA = { x: 20, y: -22 };
      follow.armSideA = 1;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.36, holdEnd: 0.52 };
    }

    // 15: Twin Dragon Palms — deep horse-stance double recoil -> roaring twin-palm surge
    case 15: {
      chamber.hip = { x: -10, y: -74 };
      chamber.lean = -14;
      chamber.spineBend = -14;
      chamber.squash = 0.89;
      chamber.footA = { x: 33, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: -10, y: 12 };
      chamber.handB = { x: -16, y: 16 };

      impact.hip = { x: 14, y: -78 };
      impact.lean = 30;
      impact.spineBend = 20;
      impact.turn = 5;
      impact.footA = { x: 44, y: -5 };
      impact.footB = { x: -58, y: -5 };
      impact.handA = { x: 78, y: -12 };
      impact.handB = { x: 70, y: 4 };
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = 20;
      follow.handA = { x: 56, y: -14 };
      follow.handB = { x: 48, y: 0 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.38, holdEnd: 0.56 };
    }

    // 16: Spinning Heel Finisher — smooth 3D yaw-spin into high sweeping airborne heel
    case 16: {
      const r = baseFrame({ x: 0, y: -78 }, -8, { x: 20, y: -32 }, { x: -28, y: -20 });
      r.tuck = true;
      const c = baseFrame({ x: 0, y: -68 }, 20, { x: 22, y: -96 }, { x: -20, y: -32 }, { x: -38, y: -12 }, { x: 28, y: 8 });
      c.tuck = true;
      const imp = baseFrame({ x: 4, y: -62 }, -36, { x: 103, y: -86 }, { x: -22, y: -30 }, { x: -37, y: 14 }, { x: 25, y: -28 }, -0.15, 0.4);
      imp.tuck = true;
      imp.spineBend = 18;
      const follow = cloneFrame(imp);
      follow.lean = -16;
      follow.footA = { x: 72, y: -42 };
      return {
        ready: r,
        chamber: c,
        impact: imp,
        followThrough: follow,
        recover: r,
        coilEnd: 0.2,
        snapEnd: 0.4,
        holdEnd: 0.6,
        spinMode: 'yawFull',
        spinRange: [0.06, 0.34],
      };
    }

    // 17: Heavenly Axe Descent — vertical overhead leg lift -> crushing downward heel chop
    case 17: {
      const r = baseFrame({ x: 0, y: -72 }, -8, { x: 20, y: -47 }, { x: -22, y: -40 });
      r.tuck = true;
      const c = baseFrame({ x: 0, y: -70 }, -26, { x: 34, y: -168 }, { x: -30, y: -36 }, { x: -32, y: 16 }, { x: 23, y: -28 });
      c.tuck = true;
      c.spineBend = -16;
      const mid = cloneFrame(c);
      mid.lean = 6;
      mid.footA = { x: 90, y: -96 };
      const imp = baseFrame({ x: 8, y: -65 }, 38, { x: 64, y: 16 }, { x: -30, y: -34 }, { x: -38, y: 4 }, { x: 25, y: -25 }, 0.72, 0.3);
      imp.tuck = true;
      imp.spineBend = 20;
      return { ready: r, chamber: c, midSwing: mid, impact: imp, recover: r, coilEnd: 0.24, snapEnd: 0.42, holdEnd: 0.66 };
    }

    // 18: Back Kick — torso pivots forward, peeks over shoulder, blasts heel backward
    case 18: {
      const r = baseFrame({ x: 0, y: -86 }, 12, { x: 16, y: -5 }, { x: -24, y: -5 });
      const c = baseFrame({ x: 0, y: -88 }, 34, { x: -26, y: -58 }, { x: 12, y: -5 }, { x: 24, y: -10 }, { x: -8, y: 14 });
      c.spineBend = -8;
      c.legSideA = -1;
      const imp = baseFrame({ x: 2, y: -86 }, 56, { x: -96, y: -84 }, { x: 16, y: -5 }, { x: 28, y: 8 }, { x: -16, y: 22 }, 0.15, 0);
      imp.backKick = true;
      imp.legSideA = -1;
      imp.legSideB = -1;
      imp.spineBend = -6;
      const follow = cloneFrame(imp);
      follow.lean = 32;
      follow.footA = { x: -36, y: -48 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, coilEnd: 0.19, snapEnd: 0.37, holdEnd: 0.54 };
    }

    // 19: Face Kick — sweeping high rear head kick with crisp arc & descent follow-through
    case 19: {
      chamber.hip = { x: -4, y: -99 };
      chamber.lean = -14;
      chamber.spineBend = -10;
      chamber.rear = true;
      chamber.footA = { x: -10, y: -5 };
      chamber.footB = { x: 24, y: -106 };
      chamber.handA = { x: 24, y: -18 };
      chamber.handB = { x: -10, y: -10 };

      const mid = cloneFrame(chamber);
      mid.lean = -26;
      mid.turn = 10;
      mid.footB = { x: 64, y: -138 };

      impact.hip = { x: -2, y: -103 };
      impact.lean = -34;
      impact.spineBend = 14;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: -11, y: -5 };
      impact.footB = { x: 96, y: -144 };
      impact.handA = { x: 28, y: -22 };
      impact.handB = { x: -24, y: 6 };
      impact.toeA = -0.05;
      impact.toeB = -0.36;

      const follow = cloneFrame(impact);
      follow.lean = -18;
      follow.footB = { x: 56, y: -74 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.19, snapEnd: 0.38, holdEnd: 0.54 };
    }

    // 20: Rising Ascent Kick — springboard forward leap to face height with straight dominant leg
    case 20: {
      const r = baseFrame({ x: 0, y: -78 }, 4, { x: 28, y: -32 }, { x: -26, y: -20 }, { x: 28, y: -18 }, { x: -18, y: 6 }, 0.1, 0.35);
      const c = baseFrame({ x: 0, y: -76 }, -10, { x: 36, y: -80 }, { x: -24, y: -22 }, { x: 28, y: -18 }, { x: -22, y: 8 }, 0.04, 0.4);
      c.spineBend = -6;
      const imp = baseFrame({ x: 2, y: -74 }, -22, { x: 103, y: -86 }, { x: -24, y: -22 }, { x: -26, y: 8 }, { x: 34, y: -18 }, -0.16, 0.42);
      imp.spineBend = 10;
      const follow = cloneFrame(imp);
      follow.lean = -18;
      follow.footA = { x: 88, y: -76 };
      follow.footB = { x: -24, y: -22 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.14, snapEnd: 0.34, holdEnd: 0.68, followEnd: 0.94 };
    }

    // 21: Air Face Kick L — horizontal face-level straight lead leg kick, angled support leg
    case 21: {
      const r = baseFrame({ x: 2, y: -72 }, -18, { x: 42, y: -78 }, { x: -24, y: -22 }, { x: 28, y: -18 }, { x: -22, y: 6 }, -0.05, 0.4);
      const c = baseFrame({ x: 0, y: -72 }, -22, { x: 52, y: -82 }, { x: -24, y: -22 }, { x: 28, y: -18 }, { x: -24, y: 6 }, -0.1, 0.42);
      const imp = baseFrame({ x: 2, y: -72 }, -26, { x: 104, y: -80 }, { x: -24, y: -20 }, { x: -28, y: 6 }, { x: 34, y: -18 }, -0.16, 0.42);
      imp.spineBend = 10;
      const follow = cloneFrame(imp);
      follow.lean = -20;
      follow.footA = { x: 86, y: -74 };
      follow.footB = { x: -24, y: -22 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.14, snapEnd: 0.32, holdEnd: 0.7, followEnd: 0.94 };
    }

    // 22: Air Face Kick R — horizontal face-level straight rear leg kick, angled support leg
    case 22: {
      const r = baseFrame({ x: 2, y: -72 }, -18, { x: -24, y: -22 }, { x: 42, y: -78 }, { x: 28, y: -18 }, { x: -22, y: 6 }, 0.4, -0.05);
      r.rear = true;
      const c = baseFrame({ x: 0, y: -72 }, -22, { x: -24, y: -22 }, { x: 52, y: -82 }, { x: 28, y: -18 }, { x: -24, y: 6 }, 0.42, -0.1);
      c.rear = true;
      const imp = baseFrame({ x: 2, y: -72 }, -26, { x: -24, y: -20 }, { x: 104, y: -80 }, { x: 34, y: -18 }, { x: -28, y: 6 }, 0.42, -0.16);
      imp.rear = true;
      imp.turn = 12;
      imp.spineBend = 10;
      const follow = cloneFrame(imp);
      follow.lean = -20;
      follow.footA = { x: -24, y: -22 };
      follow.footB = { x: 86, y: -74 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.14, snapEnd: 0.32, holdEnd: 0.7, followEnd: 0.94 };
    }

    // 23: Air Tempest Kick — flying straight rear-leg kick at face height with clean angular support leg
    case 23: {
      const r = baseFrame({ x: 2, y: -72 }, -20, { x: -24, y: -22 }, { x: 44, y: -80 }, { x: 30, y: -18 }, { x: -24, y: 6 }, 0.4, -0.05);
      r.rear = true;
      const c = baseFrame({ x: 0, y: -72 }, -24, { x: -24, y: -22 }, { x: 54, y: -84 }, { x: 30, y: -20 }, { x: -28, y: 8 }, 0.42, -0.12);
      c.rear = true;
      const imp = baseFrame({ x: 4, y: -71 }, -28, { x: -24, y: -20 }, { x: 106, y: -82 }, { x: 36, y: -18 }, { x: -34, y: 8 }, 0.44, -0.18);
      imp.rear = true;
      imp.turn = 16;
      imp.spineBend = 12;
      const follow = cloneFrame(imp);
      follow.lean = -20;
      follow.footA = { x: -24, y: -22 };
      follow.footB = { x: 88, y: -72 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.14, snapEnd: 0.3, holdEnd: 0.72, followEnd: 0.94 };
    }

    // 24: Mountain — Shoulder Barge (crushing low-stance shoulder/forearm ram with tucked guard fist)
    case 24: {
      chamber.hip = { x: -12, y: -70 };
      chamber.lean = -10;
      chamber.spineBend = -12;
      chamber.squash = 0.9;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -46, y: -5 };
      chamber.handA = { x: 8, y: -12 };
      chamber.handB = { x: -14, y: 12 };

      impact.hip = { x: 18, y: -74 };
      impact.lean = 36;
      impact.spineBend = 16;
      impact.turn = 14;
      impact.footA = { x: 44, y: -5 };
      impact.footB = { x: -60, y: -5 };
      impact.handA = { x: 22, y: -18 }; // Tucked tightly across chest so elbow & shoulder spear forward!
      impact.handB = { x: -16, y: 12 };
      impact.toeB = 0.25;

      const follow = cloneFrame(impact);
      follow.hip = { x: 12, y: -80 };
      follow.lean = 22;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.36, holdEnd: 0.54 };
    }

    // 25: Mountain — Iron Haymaker (heavy looping rear overhand hook with wide sweep)
    case 25: {
      chamber.hip = { x: -12, y: -78 };
      chamber.lean = -18;
      chamber.spineBend = -16;
      chamber.turn = -12;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -48, y: -5 };
      chamber.handA = { x: 22, y: -21 };
      chamber.handB = { x: -22, y: -14 };
      chamber.armSideB = -1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 2, y: -76 };
      mid.lean = 12;
      mid.rear = true;
      mid.turn = 4;
      mid.handB = { x: 14, y: -36 }; // Overhand arc sweeping over top!
      mid.armSideB = -1;

      impact.hip = { x: 13, y: -74 };
      impact.lean = 28;
      impact.spineBend = 18;
      impact.turn = 16;
      impact.rear = true;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -56, y: -5 };
      impact.handA = { x: 18, y: -22 };
      impact.handB = { x: 48, y: -14 };
      impact.toeB = 0.25;
      impact.armSideB = -1;

      const follow = cloneFrame(impact);
      follow.lean = 18;
      follow.turn = 20;
      follow.handB = { x: 32, y: -18 };
      follow.armSideB = -1;
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.19, snapEnd: 0.38, holdEnd: 0.54 };
    }

    // 26: Crane — Crane Whip (poised high lead whip strike with rear wing-arm poised)
    case 26: {
      chamber.hip = { x: -4, y: -88 };
      chamber.lean = -6;
      chamber.spineBend = -6;
      chamber.footA = { x: 28, y: -5 };
      chamber.footB = { x: -34, y: -5 };
      chamber.handA = { x: 6, y: -22 };
      chamber.handB = { x: -22, y: -14 };

      impact.hip = { x: 7, y: -87 };
      impact.lean = 16;
      impact.spineBend = 10;
      impact.turn = 7;
      impact.footA = { x: 36, y: -5 };
      impact.footB = { x: -48, y: -5 };
      impact.handA = { x: 74, y: -26 };
      impact.handB = { x: -28, y: -16 };
      impact.toeB = 0.18;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = 8;
      follow.handA = { x: 48, y: -24 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.16, snapEnd: 0.34, holdEnd: 0.48 };
    }

    // 27: Crane — Swallow Crescent (sweeping outward-to-inward graceful crescent kick)
    case 27: {
      chamber.hip = { x: -4, y: -98 };
      chamber.lean = -10;
      chamber.spineBend = -8;
      chamber.footA = { x: 42, y: -76 };
      chamber.footB = { x: -12, y: -5 };
      chamber.handA = { x: 24, y: -22 };
      chamber.handB = { x: -22, y: -12 };

      const mid = cloneFrame(chamber);
      mid.lean = -22;
      mid.footA = { x: 76, y: -128 };
      mid.toeA = -0.34;

      impact.hip = { x: -2, y: -104 };
      impact.lean = -30;
      impact.spineBend = 14;
      impact.footA = { x: 86, y: -148 };
      impact.footB = { x: -12, y: -5 };
      impact.handA = { x: -30, y: -6 };
      impact.handB = { x: 32, y: -22 };
      impact.toeA = -0.42;
      impact.toeB = -0.08;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footA = { x: 52, y: -76 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.19, snapEnd: 0.38, holdEnd: 0.52 };
    }

    // 28: Tiger — Tiger Claw (low coiled stalking pounce jab)
    case 28: {
      chamber.hip = { x: -10, y: -70 };
      chamber.lean = 10;
      chamber.squash = 0.9;
      chamber.spineBend = -10;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -46, y: -5 };
      chamber.handA = { x: 14, y: 4 };
      chamber.handB = { x: 18, y: -20 };
      chamber.armSideA = 1;

      impact.hip = { x: 15, y: -69 };
      impact.lean = 32;
      impact.spineBend = 16;
      impact.turn = 8;
      impact.footA = { x: 44, y: -5 };
      impact.footB = { x: -56, y: -5 };
      impact.handA = { x: 74, y: -10 };
      impact.handB = { x: 16, y: -20 };
      impact.toeB = 0.24;
      impact.straight = true;
      impact.armSideA = 1;

      const follow = cloneFrame(impact);
      follow.lean = 22;
      follow.handA = { x: 50, y: -10 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.16, snapEnd: 0.35, holdEnd: 0.48 };
    }

    // 29: Tiger — Fang Hook (looping aggressive rear claw hook)
    case 29: {
      chamber.hip = { x: -8, y: -72 };
      chamber.lean = -8;
      chamber.spineBend = -12;
      chamber.turn = -10;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: 22, y: -21 };
      chamber.handB = { x: 0, y: 12 };
      chamber.armSideB = 1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 2, y: -72 };
      mid.lean = 10;
      mid.rear = true;
      mid.turn = 4;
      mid.handB = { x: 24, y: 12 };
      mid.armSideB = 1;

      impact.hip = { x: 11, y: -73 };
      impact.lean = 26;
      impact.spineBend = 16;
      impact.turn = 15;
      impact.rear = true;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -54, y: -5 };
      impact.handA = { x: 18, y: -22 };
      impact.handB = { x: 46, y: -12 };
      impact.toeB = 0.24;
      impact.armSideB = 1;

      const follow = cloneFrame(impact);
      follow.lean = 18;
      follow.turn = 18;
      follow.handB = { x: 28, y: -16 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.37, holdEnd: 0.5 };
    }

    // 30: Shadow — Mist Thrust (razor-fast low aerodynamic shinobi thrust with trailing blade arm)
    case 30: {
      chamber.hip = { x: -6, y: -78 };
      chamber.lean = 6;
      chamber.spineBend = -4;
      chamber.footA = { x: 30, y: -5 };
      chamber.footB = { x: -40, y: -5 };
      chamber.handA = { x: 6, y: -12 };
      chamber.handB = { x: -24, y: 14 };

      impact.hip = { x: 14, y: -73 };
      impact.lean = 30;
      impact.spineBend = 14;
      impact.turn = 8;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -54, y: -5 };
      impact.handA = { x: 76, y: -14 };
      impact.handB = { x: -32, y: 16 };
      impact.toeB = 0.22;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = 18;
      follow.handA = { x: 50, y: -14 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.15, snapEnd: 0.32, holdEnd: 0.46 };
    }

    // 31: Shadow — Eclipse Snap Kick (whipping shinobi snap kick with low-tucked rear blade arm)
    case 31: {
      chamber.hip = { x: -2, y: -95 };
      chamber.lean = -8;
      chamber.spineBend = -6;
      chamber.footA = { x: 26, y: -88 };
      chamber.footB = { x: -10, y: -5 };
      chamber.handA = { x: 24, y: -16 };
      chamber.handB = { x: -24, y: 14 };

      impact.hip = { x: -2, y: -100 };
      impact.lean = -28;
      impact.spineBend = 12;
      impact.footA = { x: 96, y: -124 };
      impact.footB = { x: -10, y: -5 };
      impact.handA = { x: 28, y: -14 };
      impact.handB = { x: -28, y: 12 };
      impact.toeA = -0.28;
      impact.toeB = -0.05;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footA = { x: 46, y: -64 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.17, snapEnd: 0.35, holdEnd: 0.5 };
    }

    // 32: Dash Belly Punch (Mountain Special opener — heavy rushing gut drive)
    case 32: {
      chamber.hip = { x: -10, y: -66 };
      chamber.lean = 16;
      chamber.squash = 0.9;
      chamber.spineBend = -8;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -46, y: -5 };
      chamber.handA = { x: -8, y: -4 };
      chamber.handB = { x: -16, y: 8 };

      impact.hip = { x: 10, y: -68 };
      impact.lean = 26;
      impact.spineBend = 14;
      impact.turn = 10;
      impact.footA = { x: 38, y: -5 };
      impact.footB = { x: -54, y: -5 };
      impact.handA = { x: 64, y: 6 };
      impact.handB = { x: 8, y: -14 };
      impact.toeB = 0.24;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.handA = { x: 42, y: 4 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.16, snapEnd: 0.34, holdEnd: 0.58 };
    }

    // 33: Crushing Rush Punch (heavy rushing rear-arm body crusher)
    case 33: {
      chamber.hip = { x: -8, y: -68 };
      chamber.lean = -4;
      chamber.squash = 0.9;
      chamber.spineBend = -12;
      chamber.turn = -10;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -46, y: -5 };
      chamber.handA = { x: 16, y: -12 };
      chamber.handB = { x: -24, y: 4 };

      impact.hip = { x: 10, y: -67 };
      impact.lean = 26;
      impact.spineBend = 16;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: 38, y: -5 };
      impact.footB = { x: -54, y: -5 };
      impact.handA = { x: 12, y: -16 };
      impact.handB = { x: 66, y: 4 };
      impact.toeB = 0.26;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.handB = { x: 44, y: 2 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.17, snapEnd: 0.36, holdEnd: 0.6 };
    }

    // 34: Rapid Punch L — compact wing-chun chain flow stopping cleanly at opponent torso
    case 34: {
      const r = baseFrame({ x: 0, y: -76 }, 11, { x: 34, y: -5 }, { x: -48, y: -5 }, { x: 6, y: -2 }, { x: 38, y: 0 }, 0, 0.22);
      const c = baseFrame({ x: 0, y: -76 }, 11, { x: 34, y: -5 }, { x: -48, y: -5 }, { x: 18, y: -2 }, { x: 18, y: -2 });
      c.spineBend = 8;
      const imp = baseFrame({ x: 1, y: -75 }, 13, { x: 36, y: -5 }, { x: -50, y: -5 }, { x: 45, y: -2 }, { x: 6, y: -4 }, 0, 0.22);
      imp.straight = true;
      imp.turn = 6;
      imp.spineBend = 10;
      const nextR = baseFrame({ x: 0, y: -76 }, 11, { x: 34, y: -5 }, { x: -48, y: -5 }, { x: 38, y: 0 }, { x: 6, y: -2 }, 0, 0.22);
      return { ready: r, chamber: c, impact: imp, followThrough: nextR, recover: nextR, coilEnd: 0.22, snapEnd: 0.56, holdEnd: 0.78 };
    }

    // 35: Rapid Punch R — seamless mirror to #34 (compact close-range chain punch)
    case 35: {
      const r = baseFrame({ x: 0, y: -76 }, 11, { x: 34, y: -5 }, { x: -48, y: -5 }, { x: 38, y: 0 }, { x: 6, y: -2 }, 0, 0.22);
      const c = baseFrame({ x: 0, y: -76 }, 11, { x: 34, y: -5 }, { x: -48, y: -5 }, { x: 18, y: -2 }, { x: 18, y: -2 });
      c.spineBend = 8;
      const imp = baseFrame({ x: 1, y: -75 }, 13, { x: 36, y: -5 }, { x: -50, y: -5 }, { x: 6, y: -4 }, { x: 45, y: -2 }, 0, 0.22);
      imp.rear = true;
      imp.straight = true;
      imp.turn = 6;
      imp.spineBend = 10;
      const nextL = baseFrame({ x: 0, y: -76 }, 11, { x: 34, y: -5 }, { x: -48, y: -5 }, { x: 6, y: -2 }, { x: 38, y: 0 }, 0, 0.22);
      return { ready: r, chamber: c, impact: imp, followThrough: nextL, recover: nextL, coilEnd: 0.22, snapEnd: 0.56, holdEnd: 0.78 };
    }

    // 36: Mountain Back Slam — clinch grab -> skyward hoist -> crushing ground slam
    case 36: {
      const r = baseFrame({ x: 6, y: -70 }, 24, { x: 38, y: -5 }, { x: -46, y: -5 }, { x: 54, y: -4 }, { x: 48, y: 4 });
      const c = baseFrame({ x: -4, y: -88 }, -22, { x: 36, y: -5 }, { x: -48, y: -5 }, { x: 36, y: -52 }, { x: 26, y: -46 });
      c.spineBend = -14;
      const mid = cloneFrame(c);
      mid.hip = { x: 6, y: -72 };
      mid.lean = 16;
      mid.handA = { x: 66, y: -18 };
      mid.handB = { x: 58, y: -14 };
      const imp = baseFrame({ x: 14, y: -52 }, 48, { x: 46, y: -5 }, { x: -56, y: -5 }, { x: 66, y: 36 }, { x: 54, y: 40 }, 0, 0.25);
      imp.squash = 0.88;
      imp.spineBend = 24;
      const follow = cloneFrame(imp);
      follow.hip = { x: 8, y: -68 };
      follow.lean = 26;
      return { ready: r, chamber: c, midSwing: mid, impact: imp, followThrough: follow, coilEnd: 0.22, snapEnd: 0.44, holdEnd: 0.66 };
    }

    // 37: Crane — Sweeping Shin Whip (crisp alternating rear low shin whip)
    case 37: {
      chamber.hip = { x: -2, y: -88 };
      chamber.lean = -6;
      chamber.spineBend = -4;
      chamber.rear = true;
      chamber.footA = { x: 10, y: -5 };
      chamber.footB = { x: -16, y: -36 };
      chamber.handA = { x: 24, y: -18 };
      chamber.handB = { x: -16, y: -8 };

      impact.hip = { x: 4, y: -86 };
      impact.lean = -16;
      impact.spineBend = 8;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: 12, y: -5 };
      impact.footB = { x: 86, y: -34 };
      impact.handA = { x: 26, y: -18 };
      impact.handB = { x: -20, y: -4 };
      impact.toeB = 0.14;

      const follow = cloneFrame(impact);
      follow.lean = -8;
      follow.footB = { x: 42, y: -22 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.36, holdEnd: 0.52 };
    }

    // 38: Crane — Knee-to-Face Kick (clear 2-beat: knee drives up to chest, then foot snaps to face!)
    case 38: {
      chamber.hip = { x: 2, y: -96 };
      chamber.lean = 6;
      chamber.spineBend = 4;
      chamber.footA = { x: 16, y: -54 }; // Tight folded knee chamber first
      chamber.footB = { x: -10, y: -5 };
      chamber.handA = { x: 20, y: -18 };
      chamber.handB = { x: -16, y: -6 };

      const mid = cloneFrame(chamber);
      mid.lean = -14;
      mid.footA = { x: 54, y: -108 }; // Knee unfolds upward!

      impact.hip = { x: -2, y: -103 };
      impact.lean = -34;
      impact.spineBend = 14;
      impact.footA = { x: 96, y: -148 };
      impact.footB = { x: -11, y: -5 };
      impact.handA = { x: -22, y: 6 };
      impact.handB = { x: 28, y: -22 };
      impact.toeA = -0.36;
      impact.toeB = -0.05;

      const follow = cloneFrame(impact);
      follow.lean = -16;
      follow.footA = { x: 48, y: -74 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.24, snapEnd: 0.44, holdEnd: 0.58 };
    }

    // 39: Crane — Jade Swan Flick (fast high chin flick with poised rear crane wing)
    case 39: {
      chamber.hip = { x: -3, y: -90 };
      chamber.lean = -2;
      chamber.footA = { x: 28, y: -5 };
      chamber.footB = { x: -32, y: -5 };
      chamber.handA = { x: 12, y: -22 };
      chamber.handB = { x: -24, y: -14 };
      chamber.armSideA = 1;
      chamber.armSideB = -1;

      impact.hip = { x: 7, y: -88 };
      impact.lean = 14;
      impact.spineBend = 10;
      impact.turn = 6;
      impact.footA = { x: 36, y: -5 };
      impact.footB = { x: -46, y: -5 };
      impact.handA = { x: 74, y: -28 };
      impact.handB = { x: -28, y: -16 };
      impact.toeB = 0.18;
      impact.straight = true;
      impact.armSideA = 1;
      impact.armSideB = -1;

      const follow = cloneFrame(impact);
      follow.handA = { x: 48, y: -24 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.15, snapEnd: 0.34, holdEnd: 0.52 };
    }

    // 40: Crane — Lotus Gut Palm (stepping rear gut drive)
    case 40: {
      chamber.hip = { x: -5, y: -82 };
      chamber.lean = 4;
      chamber.turn = -6;
      chamber.footA = { x: 30, y: -5 };
      chamber.footB = { x: -40, y: -5 };
      chamber.handA = { x: 22, y: -21 };
      chamber.handB = { x: -12, y: 2 };

      impact.hip = { x: 10, y: -76 };
      impact.lean = 24;
      impact.spineBend = 16;
      impact.rear = true;
      impact.turn = 12;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -52, y: -5 };
      impact.handA = { x: 20, y: -21 };
      impact.handB = { x: 75, y: 6 };
      impact.toeB = 0.22;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.handB = { x: 46, y: 0 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.15, snapEnd: 0.34, holdEnd: 0.52 };
    }

    // 41: Crane — Silk Thread Palm (low threading lead palm)
    case 41: {
      chamber.hip = { x: -4, y: -78 };
      chamber.lean = 6;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -42, y: -5 };
      chamber.handA = { x: 4, y: 4 };
      chamber.handB = { x: 18, y: -21 };

      impact.hip = { x: 12, y: -74 };
      impact.lean = 26;
      impact.spineBend = 16;
      impact.turn = 6;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -54, y: -5 };
      impact.handA = { x: 75, y: 8 };
      impact.handB = { x: 18, y: -21 };
      impact.toeB = 0.22;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.handA = { x: 48, y: 2 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.15, snapEnd: 0.34, holdEnd: 0.52 };
    }

    // 42: Crane — Swallow Sky Uppercut (graceful rear rising uppercut with scoop arc & tall follow-through)
    case 42: {
      chamber.hip = { x: -6, y: -62 };
      chamber.lean = 24;
      chamber.squash = 0.87;
      chamber.spineBend = -12;
      chamber.rear = true;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: 24, y: -14 };
      chamber.handB = { x: 10, y: 30 };

      const mid = cloneFrame(chamber);
      mid.hip = { x: 4, y: -78 };
      mid.lean = 8;
      mid.squash = 0.97;
      mid.handB = { x: 46, y: 8 };

      impact.hip = { x: 10, y: -96 };
      impact.lean = -10;
      impact.spineBend = 18;
      impact.headTilt = -0.2;
      impact.squash = 1.07;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: 36, y: -5 };
      impact.footB = { x: -34, y: -5 };
      impact.handA = { x: -16, y: 2 };
      impact.handB = { x: 60, y: -48 };
      impact.toeB = 0.22;

      const follow = cloneFrame(impact);
      follow.hip = { x: 4, y: -94 };
      follow.lean = 0;
      follow.squash = 1.01;
      follow.handB = { x: 38, y: -30 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.37, holdEnd: 0.52 };
    }

    // 43: Crane — High Split Axe Kick (180° vertical overhead split chopping down onto rival)
    case 43: {
      chamber.hip = { x: -4, y: -102 };
      chamber.lean = -24;
      chamber.spineBend = -6;
      chamber.footA = { x: 24, y: -184 };
      chamber.footB = { x: -10, y: -5 };
      chamber.handA = { x: -34, y: -18 };
      chamber.handB = { x: 30, y: -22 };
      chamber.toeA = -0.55;
      chamber.toeB = -0.06;

      const mid = cloneFrame(chamber);
      mid.lean = -8;
      mid.footA = { x: 82, y: -136 };

      impact.hip = { x: 2, y: -98 };
      impact.lean = 10;
      impact.spineBend = 14;
      impact.footA = { x: 92, y: -80 };
      impact.footB = { x: -14, y: -5 };
      impact.handA = { x: -38, y: -14 };
      impact.handB = { x: 32, y: -24 };
      impact.toeA = 0.34;
      impact.toeB = -0.04;

      const follow = cloneFrame(impact);
      follow.lean = 4;
      follow.footA = { x: 56, y: -42 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.24, snapEnd: 0.43, holdEnd: 0.58 };
    }

    // 44: Crane — Sky Spring Kick (airborne chest springboard kick pushing off rival)
    case 44: {
      const r = baseFrame({ x: 0, y: -76 }, -10, { x: 28, y: -46 }, { x: -24, y: -26 });
      r.tuck = true;
      const c = baseFrame({ x: -4, y: -72 }, -18, { x: 34, y: -82 }, { x: -22, y: -28 }, { x: -28, y: -18 }, { x: 28, y: -18 });
      c.tuck = true;
      const imp = baseFrame({ x: 2, y: -70 }, -26, { x: 92, y: -84 }, { x: -20, y: -24 }, { x: -42, y: -14 }, { x: 34, y: -24 }, -0.15, 0.44);
      imp.tuck = true;
      imp.spineBend = 14;
      const follow = cloneFrame(imp);
      follow.lean = -16;
      follow.footA = { x: 52, y: -62 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.16, snapEnd: 0.36, holdEnd: 0.56, followEnd: 0.9 };
    }

    // 45: Crane — Reverse Swallow Kick (high mid-air cross-over crescent)
    case 45: {
      const r = baseFrame({ x: 0, y: -70 }, -16, { x: -22, y: -24 }, { x: 26, y: -74 });
      r.rear = true;
      r.tuck = true;
      const c = baseFrame({ x: -2, y: -68 }, -24, { x: -20, y: -24 }, { x: 36, y: -108 }, { x: 28, y: -24 }, { x: -34, y: -12 });
      c.rear = true;
      c.tuck = true;
      const imp = baseFrame({ x: 2, y: -66 }, -38, { x: -22, y: -24 }, { x: 102, y: -124 }, { x: 32, y: -26 }, { x: -44, y: -6 }, 0.44, -0.32);
      imp.rear = true;
      imp.tuck = true;
      imp.turn = 16;
      imp.spineBend = 16;
      const follow = cloneFrame(imp);
      follow.lean = -18;
      follow.footB = { x: 54, y: -82 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.17, snapEnd: 0.38, holdEnd: 0.58, followEnd: 0.92 };
    }

    // 46: Crane — Falling Crane Heel (diving aerial heel slam crashing rival into floor)
    case 46: {
      const r = baseFrame({ x: 0, y: -74 }, -8, { x: 24, y: -60 }, { x: -24, y: -38 });
      r.tuck = true;
      const c = baseFrame({ x: -2, y: -72 }, -24, { x: 34, y: -158 }, { x: -30, y: -40 }, { x: -40, y: -16 }, { x: 32, y: -22 });
      c.tuck = true;
      c.spineBend = -14;
      const mid = cloneFrame(c);
      mid.lean = 10;
      mid.footA = { x: 86, y: -88 };
      const imp = baseFrame({ x: 10, y: -66 }, 44, { x: 76, y: 8 }, { x: -34, y: -44 }, { x: -46, y: -18 }, { x: 26, y: -24 }, 0.72, 0.32);
      imp.tuck = true;
      imp.spineBend = 22;
      const follow = cloneFrame(imp);
      follow.lean = 20;
      follow.footA = { x: 46, y: -16 };
      return { ready: r, chamber: c, midSwing: mid, impact: imp, followThrough: follow, recover: ready, coilEnd: 0.19, snapEnd: 0.4, holdEnd: 0.64, followEnd: 0.86 };
    }

    // 47: Dash Torso Punch (flows smoothly OUT OF sprint/dash lean into explosive torso punch)
    case 47: {
      const r = baseFrame({ x: 2, y: -80 }, 30, { x: 28, y: -10 }, { x: -32, y: -20 }, { x: 22, y: -16 }, { x: -20, y: 8 }, 0, 0.24);
      r.spineBend = 14;
      const c = baseFrame({ x: 4, y: -78 }, 28, { x: 32, y: -10 }, { x: -38, y: -18 }, { x: 4, y: 4 }, { x: 22, y: -16 }, 0, 0.24);
      c.spineBend = 15;
      c.armSideA = 1;
      const imp = baseFrame({ x: 12, y: -76 }, 30, { x: 40, y: -5 }, { x: -46, y: -10 }, { x: 76, y: 4 }, { x: 16, y: -20 }, 0, 0.26);
      imp.straight = true;
      imp.spineBend = 18;
      imp.armSideA = 1;
      const follow = cloneFrame(imp);
      follow.lean = 20;
      follow.handA = { x: 50, y: -4 };
      follow.straight = false;
      return { ready: r, chamber: c, impact: imp, followThrough: follow, coilEnd: 0.16, snapEnd: 0.36, holdEnd: 0.56 };
    }

    // 48: Body Snap Kick L (1st hit of 4-kick spin combo — keeps posture lifted for seamless chain into #49)
    case 48: {
      const r = baseFrame({ x: -2, y: -96 }, -4, { x: 26, y: -32 }, { x: -10, y: -5 }, { x: 26, y: -22 }, { x: -12, y: -20 });
      const c = baseFrame({ x: 0, y: -97 }, -12, { x: 36, y: -68 }, { x: -10, y: -5 }, { x: 20, y: -24 }, { x: -14, y: -18 });
      const imp = baseFrame({ x: 0, y: -98 }, -16, { x: 88, y: -82 }, { x: -10, y: -5 }, { x: -16, y: 2 }, { x: 24, y: -20 }, -0.18, 0);
      const follow = cloneFrame(imp);
      follow.lean = -8;
      follow.footA = { x: 42, y: -54 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.56, followEnd: 0.9 };
    }

    // 49: Body Snap Kick R (2nd hit of 4-kick spin combo — rear leg whips straight into body)
    case 49: {
      const r = baseFrame({ x: -2, y: -96 }, -6, { x: -10, y: -5 }, { x: 26, y: -34 }, { x: 20, y: -20 }, { x: -14, y: -18 });
      r.rear = true;
      const c = baseFrame({ x: 0, y: -97 }, -14, { x: -10, y: -5 }, { x: 36, y: -70 }, { x: 18, y: -22 }, { x: -16, y: -16 });
      c.rear = true;
      const imp = baseFrame({ x: 0, y: -98 }, -18, { x: -10, y: -5 }, { x: 90, y: -84 }, { x: 20, y: -22 }, { x: -20, y: 2 }, 0, -0.2);
      imp.rear = true;
      imp.turn = 14;
      const follow = cloneFrame(imp);
      follow.lean = -10;
      follow.footB = { x: 44, y: -56 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.56, followEnd: 0.9 };
    }

    // 50: Alternate Crescent Kick (3rd hit — rising high-mid crescent arc)
    case 50: {
      const r = baseFrame({ x: -2, y: -98 }, -10, { x: 28, y: -42 }, { x: -11, y: -5 }, { x: 24, y: -20 }, { x: -14, y: -18 });
      const c = baseFrame({ x: 0, y: -100 }, -18, { x: 42, y: -88 }, { x: -11, y: -5 }, { x: 22, y: -22 }, { x: -16, y: -16 });
      const mid = cloneFrame(c);
      mid.lean = -22;
      mid.footA = { x: 76, y: -110 };
      const imp = baseFrame({ x: 2, y: -101 }, -24, { x: 94, y: -112 }, { x: -11, y: -5 }, { x: -20, y: 2 }, { x: 26, y: -22 }, -0.28, 0);
      imp.spineBend = -6;
      const follow = cloneFrame(imp);
      follow.lean = -14;
      follow.footA = { x: 48, y: -64 };
      return { ready: r, chamber: c, midSwing: mid, impact: imp, followThrough: follow, recover: follow, coilEnd: 0.18, snapEnd: 0.4, holdEnd: 0.56, followEnd: 0.9 };
    }

    // 51: Spinning Face Kick (4th hit — smooth 360-spin rear heel launch)
    case 51: {
      const r = baseFrame({ x: -2, y: -98 }, -14, { x: -12, y: -5 }, { x: 28, y: -50 }, { x: 18, y: -22 }, { x: -18, y: -16 });
      r.rear = true;
      const c = baseFrame({ x: 0, y: -100 }, -20, { x: -12, y: -5 }, { x: 34, y: -102 }, { x: 16, y: -22 }, { x: -20, y: -14 });
      c.rear = true;
      const imp = baseFrame({ x: 4, y: -102 }, -34, { x: -12, y: -5 }, { x: 100, y: -144 }, { x: 24, y: -22 }, { x: -24, y: 4 }, 0, -0.35);
      imp.rear = true;
      imp.turn = 16;
      imp.spineBend = -10;
      const follow = cloneFrame(imp);
      follow.lean = -16;
      follow.footB = { x: 54, y: -68 };
      return {
        ready: r,
        chamber: c,
        impact: imp,
        followThrough: follow,
        coilEnd: 0.2,
        snapEnd: 0.4,
        holdEnd: 0.56,
        spinMode: 'yawFull',
        spinRange: [0.05, 0.34],
      };
    }

    // 52: Tiger Rend Slash (savage twin-claw diagonal slash across opponent's torso)
    case 52: {
      chamber.hip = { x: -8, y: -72 };
      chamber.lean = 12;
      chamber.spineBend = -8;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -42, y: -5 };
      chamber.handA = { x: 6, y: -24 };
      chamber.handB = { x: 0, y: -10 };
      chamber.armSideA = 1;
      chamber.armSideB = 1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 2, y: -74 };
      mid.lean = 24;
      mid.handA = { x: 38, y: -28 };
      mid.handB = { x: 30, y: -16 };
      mid.armSideA = 1;
      mid.armSideB = 1;

      impact.hip = { x: 12, y: -75 };
      impact.lean = 30;
      impact.spineBend = 18;
      impact.turn = 14;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -54, y: -5 };
      impact.handA = { x: 78, y: 8 };
      impact.handB = { x: 68, y: -18 };
      impact.toeB = 0.22;
      impact.straight = true;
      impact.armSideA = 1;
      impact.armSideB = 1;

      const follow = cloneFrame(impact);
      follow.lean = 20;
      follow.handA = { x: 54, y: 12 };
      follow.handB = { x: 44, y: -14 };
      follow.straight = false;
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.17, snapEnd: 0.36, holdEnd: 0.52 };
    }

    // 53: Crimson Whip Kick (ferocious mid-high snapping tiger whip kick)
    case 53: {
      chamber.hip = { x: -2, y: -92 };
      chamber.lean = -6;
      chamber.footA = { x: 36, y: -78 };
      chamber.footB = { x: -12, y: -5 };
      chamber.handA = { x: 24, y: -20 };
      chamber.handB = { x: -16, y: -16 };

      const mid = cloneFrame(chamber);
      mid.lean = -16;
      mid.footA = { x: 66, y: -96 };

      impact.hip = { x: 4, y: -97 };
      impact.lean = -24;
      impact.spineBend = -6;
      impact.footA = { x: 96, y: -104 };
      impact.footB = { x: -12, y: -5 };
      impact.handA = { x: -18, y: 4 };
      impact.handB = { x: 24, y: -22 };
      impact.toeA = -0.25;

      const follow = cloneFrame(impact);
      follow.lean = -12;
      follow.footA = { x: 48, y: -56 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.52 };
    }

    // 54: Tiger Pounce Fang (leaping overhead twin-fang downward crush)
    case 54: {
      const r = baseFrame({ x: -4, y: -70 }, -10, { x: 26, y: -42 }, { x: -26, y: -32 }, { x: -16, y: -38 }, { x: -18, y: -32 });
      r.tuck = true;
      const c = baseFrame({ x: 0, y: -68 }, -18, { x: 28, y: -46 }, { x: -24, y: -36 }, { x: 18, y: -56 }, { x: 14, y: -50 });
      c.tuck = true;
      c.spineBend = -12;
      const mid = cloneFrame(c);
      mid.lean = 12;
      mid.handA = { x: 56, y: -24 };
      mid.handB = { x: 50, y: -26 };
      const imp = baseFrame({ x: 10, y: -74 }, 34, { x: 30, y: -34 }, { x: -36, y: -36 }, { x: 74, y: 16 }, { x: 70, y: 6 }, 0.2, 0.28);
      imp.tuck = true;
      imp.spineBend = 20;
      const follow = cloneFrame(imp);
      follow.lean = 22;
      follow.handA = { x: 48, y: 10 };
      follow.handB = { x: 44, y: 2 };
      return { ready: r, chamber: c, midSwing: mid, impact: imp, followThrough: follow, recover: ready, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.62 };
    }

    // 55: Crimson Roar Blast (coiled chi draw -> explosive twin-palm chest cannon)
    case 55: {
      const r = baseFrame({ x: -10, y: -70 }, 10, { x: 32, y: -5 }, { x: -40, y: -5 }, { x: -14, y: -4 }, { x: -16, y: -2 });
      r.squash = 0.88;
      const c = baseFrame({ x: -6, y: -72 }, -8, { x: 34, y: -5 }, { x: -46, y: -5 }, { x: -18, y: 6 }, { x: -20, y: 10 });
      c.spineBend = -14;
      const imp = baseFrame({ x: 14, y: -76 }, 32, { x: 44, y: -5 }, { x: -58, y: -5 }, { x: 86, y: -4 }, { x: 84, y: -14 }, 0, 0.26);
      imp.straight = true;
      imp.squash = 1.06;
      imp.spineBend = 20;
      const follow = cloneFrame(imp);
      follow.lean = 20;
      follow.handA = { x: 58, y: -6 };
      follow.handB = { x: 56, y: -14 };
      follow.straight = false;
      return { ready: r, chamber: c, impact: imp, followThrough: follow, coilEnd: 0.2, snapEnd: 0.38, holdEnd: 0.62 };
    }

    // 56: Shadow Gale Kick (lightning-fast upward rear shinobi whip kick)
    case 56: {
      chamber.hip = { x: -2, y: -92 };
      chamber.lean = -8;
      chamber.rear = true;
      chamber.footA = { x: -10, y: -5 };
      chamber.footB = { x: 28, y: -74 };
      chamber.handA = { x: 22, y: -20 };
      chamber.handB = { x: -22, y: 10 };

      impact.hip = { x: 4, y: -96 };
      impact.lean = -28;
      impact.spineBend = -8;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: -10, y: -5 };
      impact.footB = { x: 94, y: -124 };
      impact.handA = { x: 24, y: -22 };
      impact.handB = { x: -26, y: 8 };
      impact.toeB = -0.32;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footB = { x: 44, y: -62 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.17, snapEnd: 0.36, holdEnd: 0.52 };
    }

    // 57: Mist Flash Slash (low aerodynamic shinobi dash-slice)
    case 57: {
      chamber.hip = { x: -10, y: -64 };
      chamber.lean = 32;
      chamber.squash = 0.86;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: 6, y: 8 };
      chamber.handB = { x: 18, y: -12 };
      chamber.armSideA = 1;

      impact.hip = { x: 16, y: -64 };
      impact.lean = 42;
      impact.spineBend = 18;
      impact.turn = 16;
      impact.footA = { x: 44, y: -5 };
      impact.footB = { x: -62, y: -5 };
      impact.handA = { x: 84, y: 4 };
      impact.handB = { x: -34, y: 8 };
      impact.toeB = 0.26;
      impact.straight = true;
      impact.armSideA = 1;

      const follow = cloneFrame(impact);
      follow.lean = 26;
      follow.handA = { x: 52, y: -6 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.16, snapEnd: 0.37, holdEnd: 0.58 };
    }

    // 58: Phantom Heel Drop (spinning aerial shinobi heel smash crashing rival down)
    case 58: {
      const r = baseFrame({ x: 0, y: -76 }, -12, { x: 24, y: -58 }, { x: -24, y: -36 }, { x: -22, y: -20 }, { x: 22, y: -20 });
      r.tuck = true;
      const c = baseFrame({ x: -2, y: -72 }, -26, { x: 32, y: -148 }, { x: -28, y: -38 }, { x: -36, y: -16 }, { x: 28, y: -22 });
      c.tuck = true;
      c.spineBend = -12;
      const mid = cloneFrame(c);
      mid.lean = 10;
      mid.footA = { x: 88, y: -82 };
      const imp = baseFrame({ x: 8, y: -68 }, 40, { x: 78, y: 10 }, { x: -32, y: -42 }, { x: -42, y: -18 }, { x: 26, y: -24 }, 0.68, 0.28);
      imp.tuck = true;
      imp.spineBend = 22;
      return {
        ready: r,
        chamber: c,
        midSwing: mid,
        impact: imp,
        recover: ready,
        coilEnd: 0.19,
        snapEnd: 0.4,
        holdEnd: 0.66,
        spinMode: 'yawFull',
        spinRange: [0.04, 0.3],
      };
    }

    // 60: Crane Jab (C01) — snappy lead straight with poised rear Crane wing
    case 60: {
      chamber.hip = { x: -3, y: -92 };
      chamber.lean = -2;
      chamber.footA = { x: 28, y: -5 };
      chamber.footB = { x: -32, y: -5 };
      chamber.handA = { x: 14, y: -22 };
      chamber.handB = { x: -24, y: -15 };
      chamber.armSideA = 1;
      chamber.armSideB = -1;

      impact.hip = { x: 7, y: -90 };
      impact.lean = 14;
      impact.spineBend = 9;
      impact.turn = 7;
      impact.footA = { x: 35, y: -5 };
      impact.footB = { x: -45, y: -5 };
      impact.handA = { x: 75, y: -22 };
      impact.handB = { x: -26, y: -16 };
      impact.toeB = 0.18;
      impact.straight = true;
      impact.armSideA = 1;
      impact.armSideB = -1;

      const follow = cloneFrame(impact);
      follow.lean = 7;
      follow.handA = { x: 46, y: -22 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.16, snapEnd: 0.34, holdEnd: 0.5 };
    }

    // 61: Twin Wing Strike (C02) — crisp alternating rear-hand straight punch
    case 61: {
      chamber.hip = { x: -4, y: -88 };
      chamber.lean = 2;
      chamber.turn = -6;
      chamber.rear = true;
      chamber.footA = { x: 30, y: -5 };
      chamber.footB = { x: -38, y: -5 };
      chamber.handA = { x: 24, y: -22 };
      chamber.handB = { x: -8, y: -4 };
      chamber.armSideB = 1;

      impact.hip = { x: 10, y: -85 };
      impact.lean = 20;
      impact.spineBend = 14;
      impact.turn = 12;
      impact.rear = true;
      impact.footA = { x: 38, y: -5 };
      impact.footB = { x: -50, y: -5 };
      impact.handA = { x: 16, y: -22 };
      impact.handB = { x: 77, y: -18 };
      impact.toeB = 0.22;
      impact.straight = true;
      impact.armSideB = 1;

      const follow = cloneFrame(impact);
      follow.lean = 11;
      follow.handB = { x: 48, y: -18 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.17, snapEnd: 0.35, holdEnd: 0.52 };
    }

    // 62: Feather Hook (C03) — fast arcing hook to the head
    case 62: {
      chamber.hip = { x: -6, y: -88 };
      chamber.lean = -8;
      chamber.spineBend = -10;
      chamber.turn = -9;
      chamber.rear = true;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -42, y: -5 };
      chamber.handA = { x: 22, y: -21 };
      chamber.handB = { x: 0, y: 12 };
      chamber.armSideB = 1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 2, y: -86 };
      mid.lean = 10;
      mid.turn = 4;
      mid.handB = { x: 28, y: 8 };
      mid.armSideB = 1;

      impact.hip = { x: 9, y: -85 };
      impact.lean = 20;
      impact.spineBend = 14;
      impact.turn = 15;
      impact.rear = true;
      impact.footA = { x: 38, y: -5 };
      impact.footB = { x: -52, y: -5 };
      impact.handA = { x: 18, y: -22 };
      impact.handB = { x: 50, y: -18 };
      impact.toeB = 0.24;
      impact.armSideB = 1;

      const follow = cloneFrame(impact);
      follow.lean = 13;
      follow.handB = { x: 32, y: -22 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.52 };
    }

    // 63: Wing Elbow (C04) — advancing compact elbow spear
    case 63: {
      chamber.hip = { x: -4, y: -87 };
      chamber.lean = -8;
      chamber.turn = -8;
      chamber.footA = { x: 30, y: -5 };
      chamber.footB = { x: -40, y: -5 };
      chamber.handA = { x: 12, y: -18 };
      chamber.handB = { x: -16, y: -10 };
      chamber.armSideA = 1;

      impact.hip = { x: 12, y: -83 };
      impact.lean = 24;
      impact.spineBend = 16;
      impact.turn = 14;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -52, y: -5 };
      impact.handA = { x: 24, y: -26 };
      impact.handB = { x: -18, y: -10 };
      impact.toeB = 0.22;
      impact.armSideA = 1;

      const follow = cloneFrame(impact);
      follow.lean = 14;
      follow.handA = { x: 20, y: -22 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.36, holdEnd: 0.54 };
    }

    // 64: Feather Body Tap (C06) — crouched low body punch
    case 64: {
      const lowReady = baseFrame({ x: 0, y: -62 }, 16, { x: 34, y: -5 }, { x: -38, y: -5 }, { x: 28, y: -6 }, { x: -16, y: -4 });
      lowReady.squash = 0.9;
      const c = cloneFrame(lowReady);
      c.hip = { x: -4, y: -58 };
      c.handA = { x: -4, y: 8 };
      c.armSideA = 1;

      const imp = cloneFrame(lowReady);
      imp.hip = { x: 10, y: -57 };
      imp.lean = 26;
      imp.spineBend = 14;
      imp.footA = { x: 40, y: -5 };
      imp.footB = { x: -48, y: -5 };
      imp.handA = { x: 74, y: 6 };
      imp.handB = { x: -18, y: -6 };
      imp.toeB = 0.2;
      imp.straight = true;
      imp.armSideA = 1;

      const follow = cloneFrame(imp);
      follow.lean = 16;
      follow.handA = { x: 44, y: 2 };
      follow.straight = false;
      return { ready: lowReady, chamber: c, impact: imp, followThrough: follow, recover: lowReady, coilEnd: 0.17, snapEnd: 0.36, holdEnd: 0.52 };
    }

    // 65: Spinning Feather (C07) — 180-degree turning backfist
    case 65: {
      chamber.hip = { x: -6, y: -88 };
      chamber.lean = -8;
      chamber.turn = -14;
      chamber.rear = true;
      chamber.footA = { x: 30, y: -5 };
      chamber.footB = { x: -38, y: -5 };
      chamber.handA = { x: 22, y: -18 };
      chamber.handB = { x: -24, y: -12 };

      const mid = cloneFrame(chamber);
      mid.lean = 6;
      mid.turn = 0;
      mid.handB = { x: 20, y: -20 };

      impact.hip = { x: 8, y: -86 };
      impact.lean = 18;
      impact.spineBend = 12;
      impact.turn = 16;
      impact.rear = true;
      impact.footA = { x: 38, y: -5 };
      impact.footB = { x: -48, y: -5 };
      impact.handA = { x: -20, y: -10 };
      impact.handB = { x: 76, y: -24 };
      impact.toeB = 0.2;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = 10;
      follow.handB = { x: 44, y: -20 };
      follow.straight = false;
      return {
        ready,
        chamber,
        midSwing: mid,
        impact,
        followThrough: follow,
        coilEnd: 0.22,
        snapEnd: 0.44,
        holdEnd: 0.62,
        spinMode: 'yawFull',
        spinRange: [0.06, 0.38],
      };
    }

    // 66: Flying Wing Punch (C08) — forward airborne jumping punch
    case 66: {
      const r = baseFrame({ x: 0, y: -74 }, 8, { x: 26, y: -40 }, { x: -28, y: -28 }, { x: 20, y: -18 }, { x: -22, y: -10 });
      r.tuck = true;
      const c = baseFrame({ x: -4, y: -70 }, 4, { x: 28, y: -44 }, { x: -28, y: -32 }, { x: -10, y: -8 }, { x: -26, y: -12 });
      c.tuck = true;
      c.spineBend = -8;
      const imp = baseFrame({ x: 10, y: -72 }, 30, { x: 24, y: -36 }, { x: -34, y: -36 }, { x: 76, y: -18 }, { x: -34, y: -14 }, 0.2, 0.38);
      imp.tuck = true;
      imp.straight = true;
      imp.spineBend = 16;
      const follow = cloneFrame(imp);
      follow.lean = 16;
      follow.handA = { x: 44, y: -16 };
      follow.straight = false;
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: r, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.64 };
    }

    // 67: Crane Palm (C09) — retreating hop-back angled palm strike
    case 67: {
      chamber.hip = { x: -4, y: -86 };
      chamber.lean = -10;
      chamber.footA = { x: 28, y: -14 };
      chamber.footB = { x: -34, y: -8 };
      chamber.handA = { x: -8, y: 4 };
      chamber.handB = { x: -22, y: -18 };

      impact.hip = { x: -6, y: -88 };
      impact.lean = -14;
      impact.spineBend = 8;
      impact.footA = { x: 30, y: -18 };
      impact.footB = { x: -38, y: -10 };
      impact.handA = { x: 74, y: -16 };
      impact.handB = { x: -28, y: -18 };
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = -6;
      follow.handA = { x: 46, y: -18 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.36, holdEnd: 0.56 };
    }

    // 68: Crane Front Kick (C10) — fast upright front torso kick
    case 68: {
      chamber.hip = { x: -3, y: -98 };
      chamber.lean = -6;
      chamber.footA = { x: 24, y: -78 };
      chamber.footB = { x: -10, y: -5 };
      chamber.handA = { x: 26, y: -22 };
      chamber.handB = { x: -22, y: -14 };
      chamber.armSideA = 1;

      impact.hip = { x: 0, y: -102 };
      impact.lean = -20;
      impact.spineBend = 10;
      impact.footA = { x: 96, y: -92 };
      impact.footB = { x: -10, y: -5 };
      impact.handA = { x: -10, y: 4 };
      impact.handB = { x: -28, y: -16 };
      impact.toeA = -0.14;
      impact.armSideA = 1;

      const follow = cloneFrame(impact);
      follow.lean = -10;
      follow.footA = { x: 46, y: -60 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.36, holdEnd: 0.54 };
    }

    // 69: Twin Crane Kicks (C11/C26) — alternating rear torso whip kick
    case 69: {
      chamber.hip = { x: -3, y: -98 };
      chamber.lean = -10;
      chamber.rear = true;
      chamber.footA = { x: -10, y: -5 };
      chamber.footB = { x: 24, y: -84 };
      chamber.handA = { x: 28, y: -22 };
      chamber.handB = { x: -18, y: -10 };

      impact.hip = { x: 0, y: -102 };
      impact.lean = -26;
      impact.spineBend = 12;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: -10, y: -5 };
      impact.footB = { x: 96, y: -100 };
      impact.handA = { x: 30, y: -22 };
      impact.handB = { x: -26, y: 4 };
      impact.toeB = -0.22;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footB = { x: 48, y: -60 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.18, snapEnd: 0.37, holdEnd: 0.54 };
    }

    // 70: Rear Wing Kick (C16) — retreating backward-angled face kick
    case 70: {
      chamber.hip = { x: -4, y: -92 };
      chamber.lean = -16;
      chamber.footA = { x: 28, y: -80 };
      chamber.footB = { x: -22, y: -16 };
      chamber.handA = { x: 20, y: -22 };
      chamber.handB = { x: -26, y: -12 };

      impact.hip = { x: -6, y: -94 };
      impact.lean = -32;
      impact.spineBend = 12;
      impact.footA = { x: 92, y: -130 };
      impact.footB = { x: -24, y: -18 };
      impact.handA = { x: -22, y: -2 };
      impact.handB = { x: -30, y: -14 };
      impact.toeA = -0.3;

      const follow = cloneFrame(impact);
      follow.lean = -16;
      follow.footA = { x: 46, y: -64 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.19, snapEnd: 0.38, holdEnd: 0.56 };
    }

    // 71: Crouching Crescent (C19) — drops low, whips rising crescent face kick
    case 71: {
      chamber.hip = { x: -4, y: -54 };
      chamber.lean = 18;
      chamber.squash = 0.88;
      chamber.footA = { x: 22, y: -16 };
      chamber.footB = { x: -24, y: -5 };
      chamber.handA = { x: 22, y: -12 };
      chamber.handB = { x: -20, y: 6 };

      const mid = cloneFrame(chamber);
      mid.hip = { x: 0, y: -88 };
      mid.lean = -16;
      mid.squash = 0.98;
      mid.footA = { x: 64, y: -116 };

      impact.hip = { x: 0, y: -102 };
      impact.lean = -32;
      impact.squash = 1.02;
      impact.spineBend = 14;
      impact.footA = { x: 94, y: -140 };
      impact.footB = { x: -12, y: -5 };
      impact.handA = { x: -26, y: -2 };
      impact.handB = { x: 28, y: -22 };
      impact.toeA = -0.38;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footA = { x: 48, y: -66 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.44, holdEnd: 0.58 };
    }

    // 72: Wing Sweep (C18/C30) — graceful low Crane slide sweep
    case 72: {
      chamber.hip = { x: -6, y: -52 };
      chamber.lean = 10;
      chamber.squash = 0.9;
      chamber.footA = { x: -14, y: -12 };
      chamber.footB = { x: -14, y: -5 };
      chamber.handA = { x: 26, y: -16 };
      chamber.handB = { x: -22, y: 12 };
      chamber.legSideB = 1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: -2, y: -40 };
      mid.lean = -12;
      mid.footA = { x: 38, y: -6 };
      mid.legSideB = 1;

      impact.hip = { x: 2, y: -38 };
      impact.lean = -24;
      impact.spineBend = 8;
      impact.headTilt = 0.16;
      impact.footA = { x: 94, y: -5 };
      impact.footB = { x: -22, y: -5 };
      impact.handA = { x: 24, y: -18 };
      impact.handB = { x: -24, y: 42 };
      impact.toeA = -0.14;
      impact.legSideA = -1;
      impact.legSideB = 1;

      const follow = cloneFrame(impact);
      follow.hip = { x: 0, y: -58 };
      follow.lean = -10;
      follow.footA = { x: 50, y: -10 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.21, snapEnd: 0.41, holdEnd: 0.56 };
    }

    // 73: Wing Guard Counter (C42) — poised deflection stance snapping into palm counter
    case 73: {
      chamber.hip = { x: -6, y: -92 };
      chamber.lean = -8;
      chamber.footA = { x: 24, y: -5 };
      chamber.footB = { x: -32, y: -5 };
      chamber.handA = { x: 42, y: -26 };
      chamber.handB = { x: 22, y: -4 };

      impact.hip = { x: -6, y: -92 };
      impact.lean = -8;
      impact.footA = { x: 24, y: -5 };
      impact.footB = { x: -32, y: -5 };
      impact.handA = { x: 44, y: -28 };
      impact.handB = { x: 24, y: -6 };

      const follow = cloneFrame(impact);
      follow.lean = 12;
      follow.handA = { x: 74, y: -12 };
      follow.straight = true;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.14, snapEnd: 0.3, holdEnd: 0.68, followEnd: 0.85 };
    }

    // 74: Featherstorm (C41) — low evasive dip sliding into sweeping kick
    case 74: {
      chamber.hip = { x: -4, y: -48 };
      chamber.lean = 22;
      chamber.squash = 0.86;
      chamber.footA = { x: 14, y: -12 };
      chamber.footB = { x: -24, y: -5 };
      chamber.handA = { x: 24, y: -8 };
      chamber.handB = { x: -26, y: 12 };
      chamber.legSideB = 1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 4, y: -40 };
      mid.lean = -10;
      mid.footA = { x: 48, y: -6 };
      mid.legSideB = 1;

      impact.hip = { x: 8, y: -38 };
      impact.lean = -24;
      impact.footA = { x: 96, y: -5 };
      impact.footB = { x: -24, y: -5 };
      impact.handA = { x: 26, y: -16 };
      impact.handB = { x: -24, y: 40 };
      impact.toeA = -0.14;
      impact.legSideA = -1;
      impact.legSideB = 1;

      const follow = cloneFrame(impact);
      follow.hip = { x: 2, y: -60 };
      follow.lean = -10;
      follow.footA = { x: 48, y: -10 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.42, holdEnd: 0.6 };
    }

    // 75: Returning Feather (C44) — rising counter-kick out of back-roll
    case 75: {
      chamber.hip = { x: -6, y: -54 };
      chamber.lean = 16;
      chamber.squash = 0.88;
      chamber.footA = { x: 18, y: -26 };
      chamber.footB = { x: -22, y: -5 };
      chamber.handA = { x: 18, y: -8 };
      chamber.handB = { x: -22, y: 4 };

      const mid = cloneFrame(chamber);
      mid.hip = { x: 0, y: -86 };
      mid.lean = -16;
      mid.footA = { x: 56, y: -102 };

      impact.hip = { x: 2, y: -102 };
      impact.lean = -30;
      impact.spineBend = 14;
      impact.footA = { x: 96, y: -134 };
      impact.footB = { x: -12, y: -5 };
      impact.handA = { x: -24, y: 2 };
      impact.handB = { x: 28, y: -22 };
      impact.toeA = -0.32;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footA = { x: 48, y: -64 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.44, holdEnd: 0.62 };
    }

    // 76: Iron Hammer (M06 / M37[3]) — heavy overhead rear fist smash
    case 76: {
      chamber.hip = { x: -6, y: -92 };
      chamber.lean = -14;
      chamber.spineBend = -12;
      chamber.rear = true;
      chamber.turn = -10;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -42, y: -5 };
      chamber.handA = { x: 26, y: -14 };
      chamber.handB = { x: -10, y: -62 };
      chamber.armSideB = -1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 4, y: -88 };
      mid.lean = 8;
      mid.turn = 4;
      mid.handB = { x: 40, y: -54 };

      impact.hip = { x: 14, y: -76 };
      impact.lean = 32;
      impact.spineBend = 18;
      impact.headTilt = 0.14;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -52, y: -5 };
      impact.handA = { x: -12, y: 8 };
      impact.handB = { x: 70, y: 12 };
      impact.toeB = 0.24;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = 18;
      follow.handB = { x: 44, y: 16 };
      follow.straight = false;
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.26, snapEnd: 0.46, holdEnd: 0.62 };
    }

    // 77: Earthquake Stomp (M33) — high raised knee crushing down into rooted ground stomp
    case 77: {
      chamber.hip = { x: -4, y: -92 };
      chamber.lean = -10;
      chamber.footA = { x: 24, y: -68 };
      chamber.footB = { x: -18, y: -5 };
      chamber.handA = { x: 34, y: -26 };
      chamber.handB = { x: -24, y: -20 };
      chamber.legSideA = -1;

      const mid = cloneFrame(chamber);
      mid.hip = { x: 4, y: -84 };
      mid.lean = 10;
      mid.footA = { x: 36, y: -36 };

      impact.hip = { x: 8, y: -70 };
      impact.lean = 18;
      impact.spineBend = 12;
      impact.squash = 0.88;
      impact.footA = { x: 44, y: -5 };
      impact.footB = { x: -46, y: -5 };
      impact.handA = { x: 44, y: 10 };
      impact.handB = { x: -34, y: 12 };
      impact.toeA = -0.04;

      const follow = cloneFrame(impact);
      follow.hip = { x: 4, y: -78 };
      follow.lean = 10;
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.28, snapEnd: 0.42, holdEnd: 0.62 };
    }

    // 78: Iron Fortress (M34) — rooted wide stance with crossed forearms frontal brace
    case 78: {
      chamber.hip = { x: -2, y: -80 };
      chamber.lean = 6;
      chamber.squash = 0.92;
      chamber.footA = { x: 38, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: 24, y: -6 };
      chamber.handB = { x: 18, y: -12 };

      impact.hip = { x: -2, y: -76 };
      impact.lean = 10;
      impact.spineBend = 6;
      impact.squash = 0.9;
      impact.turn = 4;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -48, y: -5 };
      impact.handA = { x: 30, y: -22 };
      impact.handB = { x: 28, y: -10 };
      impact.armSideA = 1;
      impact.armSideB = 1;

      const follow = cloneFrame(impact);
      follow.hip = { x: -1, y: -82 };
      follow.lean = 6;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.16, snapEnd: 0.22, holdEnd: 0.48, followEnd: 0.78 };
    }

    // 79: Earthbreaker (M24) — step-in downward rear fist into falling swept rival
    case 79: {
      chamber.hip = { x: -4, y: -82 };
      chamber.lean = 4;
      chamber.rear = true;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -38, y: -5 };
      chamber.handA = { x: 24, y: -16 };
      chamber.handB = { x: -12, y: -34 };

      impact.hip = { x: 14, y: -66 };
      impact.lean = 40;
      impact.spineBend = 18;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -50, y: -5 };
      impact.handA = { x: -12, y: -10 };
      impact.handB = { x: 64, y: 42 };
      impact.toeB = 0.22;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.hip = { x: 8, y: -76 };
      follow.lean = 20;
      follow.handB = { x: 36, y: 18 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.38, holdEnd: 0.56 };
    }

    // 80: Iron Rising Kick (M39) — towering vertical rising boot anti-air
    case 80: {
      chamber.hip = { x: -4, y: -76 };
      chamber.lean = 8;
      chamber.squash = 0.92;
      chamber.footA = { x: 24, y: -36 };
      chamber.footB = { x: -20, y: -5 };
      chamber.handA = { x: 26, y: -14 };
      chamber.handB = { x: -20, y: 6 };

      const mid = cloneFrame(chamber);
      mid.hip = { x: 2, y: -96 };
      mid.lean = -16;
      mid.footA = { x: 52, y: -96 };

      impact.hip = { x: 4, y: -102 };
      impact.lean = -28;
      impact.spineBend = 12;
      impact.footA = { x: 68, y: -158 };
      impact.footB = { x: -12, y: -5 };
      impact.handA = { x: -26, y: 10 };
      impact.handB = { x: 30, y: -18 };
      impact.toeA = -0.45;

      const follow = cloneFrame(impact);
      follow.lean = -12;
      follow.footA = { x: 44, y: -62 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.42, holdEnd: 0.58 };
    }

    // 81: Rising Dragon (M42) — crouch duck into upward high snap kick
    case 81: {
      chamber.hip = { x: -2, y: -54 };
      chamber.lean = 22;
      chamber.squash = 0.86;
      chamber.footA = { x: 28, y: -5 };
      chamber.footB = { x: -34, y: -5 };
      chamber.handA = { x: 22, y: -10 };
      chamber.handB = { x: -18, y: 4 };

      const mid = cloneFrame(chamber);
      mid.hip = { x: 4, y: -88 };
      mid.lean = -14;
      mid.footA = { x: 48, y: -82 };

      impact.hip = { x: 4, y: -98 };
      impact.lean = -24;
      impact.spineBend = 10;
      impact.footA = { x: 88, y: -124 };
      impact.footB = { x: -16, y: -5 };
      impact.handA = { x: -22, y: 4 };
      impact.handB = { x: 26, y: -18 };
      impact.toeA = -0.28;

      const follow = cloneFrame(impact);
      follow.lean = -10;
      follow.footA = { x: 48, y: -58 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.24, snapEnd: 0.44, holdEnd: 0.58 };
    }

    // 82: Iron Reversal Kick (M41) — rearward shift turning into high spinning heel forward
    case 82: {
      chamber.hip = { x: -8, y: -88 };
      chamber.lean = -6;
      chamber.rear = true;
      chamber.turn = -14;
      chamber.footA = { x: -12, y: -5 };
      chamber.footB = { x: 22, y: -64 };
      chamber.handA = { x: 20, y: -18 };
      chamber.handB = { x: -24, y: 6 };

      const mid = cloneFrame(chamber);
      mid.lean = -22;
      mid.turn = 0;
      mid.footB = { x: 64, y: -112 };

      impact.hip = { x: 2, y: -98 };
      impact.lean = -30;
      impact.spineBend = 12;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: -12, y: -5 };
      impact.footB = { x: 96, y: -132 };
      impact.handA = { x: 28, y: -20 };
      impact.handB = { x: -28, y: 8 };
      impact.toeB = -0.32;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footB = { x: 48, y: -64 };
      return {
        ready,
        chamber,
        midSwing: mid,
        impact,
        followThrough: follow,
        coilEnd: 0.22,
        snapEnd: 0.44,
        holdEnd: 0.6,
        spinMode: 'yawFull',
        spinRange: [0.06, 0.42],
      };
    }

    // 83: Mountain Clinch Reach (M36 / M37[4]) — forward two-hand clinch grab
    case 83: {
      chamber.hip = { x: -4, y: -82 };
      chamber.lean = 8;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -40, y: -5 };
      chamber.handA = { x: 14, y: -16 };
      chamber.handB = { x: 10, y: -22 };

      impact.hip = { x: 10, y: -78 };
      impact.lean = 26;
      impact.spineBend = 14;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -50, y: -5 };
      impact.handA = { x: 68, y: -16 };
      impact.handB = { x: 62, y: -24 };
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = 14;
      follow.handA = { x: 42, y: -16 };
      follow.handB = { x: 36, y: -20 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.36, holdEnd: 0.56 };
    }

    // 84: Tiger Knee (T13/T25/T28/T29/T33/T34) — driving rear knee spear
    case 84: {
      chamber.hip = { x: -6, y: -84 };
      chamber.lean = -4;
      chamber.rear = true;
      chamber.footA = { x: -16, y: -5 };
      chamber.footB = { x: 12, y: -36 };
      chamber.handA = { x: 26, y: -18 };
      chamber.handB = { x: 12, y: -12 };

      impact.hip = { x: 12, y: -86 };
      impact.lean = 14;
      impact.spineBend = 14;
      impact.rear = true;
      impact.knee = true;
      impact.turn = 10;
      impact.footA = { x: -14, y: -5 };
      impact.footB = { x: 26, y: -36 };
      impact.handA = { x: 12, y: 4 };
      impact.handB = { x: -24, y: -18 };
      impact.toeB = 0.45;
      impact.armSideA = 1;
      impact.armSideB = -1;

      const follow = cloneFrame(impact);
      follow.hip = { x: 6, y: -88 };
      follow.lean = 6;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.4, holdEnd: 0.58 };
    }

    // 85: Rising Talon (T14) — high upward anti-air instep launcher
    case 85: {
      chamber.hip = { x: -4, y: -78 };
      chamber.lean = 10;
      chamber.footA = { x: 28, y: -48 };
      chamber.footB = { x: -22, y: -5 };
      chamber.handA = { x: 28, y: -14 };
      chamber.handB = { x: -18, y: 4 };

      const mid = cloneFrame(chamber);
      mid.hip = { x: 2, y: -96 };
      mid.lean = -16;
      mid.footA = { x: 56, y: -102 };

      impact.hip = { x: 4, y: -102 };
      impact.lean = -30;
      impact.spineBend = 14;
      impact.footA = { x: 74, y: -156 };
      impact.footB = { x: -12, y: -5 };
      impact.handA = { x: -26, y: 6 };
      impact.handB = { x: 32, y: -20 };
      impact.toeA = -0.4;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footA = { x: 48, y: -64 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.42, holdEnd: 0.58 };
    }

    // 86: Earth Fang (T30) — high raised heel crushing straight down
    case 86: {
      chamber.hip = { x: -4, y: -98 };
      chamber.lean = -22;
      chamber.footA = { x: 54, y: -154 };
      chamber.footB = { x: -14, y: -5 };
      chamber.handA = { x: -22, y: 4 };
      chamber.handB = { x: 28, y: -22 };
      chamber.toeA = -0.4;

      const mid = cloneFrame(chamber);
      mid.lean = 2;
      mid.footA = { x: 76, y: -94 };

      impact.hip = { x: 10, y: -74 };
      impact.lean = 24;
      impact.spineBend = 16;
      impact.footA = { x: 64, y: -8 };
      impact.footB = { x: -34, y: -5 };
      impact.handA = { x: 26, y: -14 };
      impact.handB = { x: -26, y: 10 };
      impact.toeA = 0.08;

      const follow = cloneFrame(impact);
      follow.hip = { x: 4, y: -82 };
      follow.lean = 12;
      follow.footA = { x: 42, y: -5 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.26, snapEnd: 0.44, holdEnd: 0.6 };
    }

    // 87: Bloodline Break (T31) — planted stopping thrust side kick
    case 87: {
      chamber.hip = { x: -8, y: -88 };
      chamber.lean = -10;
      chamber.footA = { x: 18, y: -54 };
      chamber.footB = { x: -26, y: -5 };
      chamber.handA = { x: 24, y: -18 };
      chamber.handB = { x: -20, y: 4 };

      impact.hip = { x: 6, y: -88 };
      impact.lean = -30;
      impact.spineBend = 10;
      impact.turn = -10;
      impact.footA = { x: 102, y: -84 };
      impact.footB = { x: -16, y: -5 };
      impact.handA = { x: 34, y: -16 };
      impact.handB = { x: -30, y: 6 };
      impact.toeA = -0.1;

      const follow = cloneFrame(impact);
      follow.lean = -16;
      follow.footA = { x: 48, y: -52 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.24, snapEnd: 0.42, holdEnd: 0.58 };
    }

    // 88: Tiger Pounce (T32) — coiled crouch -> explosive leaping pounce strike
    case 88: {
      const r = baseFrame({ x: -2, y: -64 }, 18, { x: 30, y: -5 }, { x: -36, y: -5 }, { x: 34, y: 4 }, { x: -12, y: -8 });
      r.squash = 0.88;
      const c = baseFrame({ x: -6, y: -62 }, 20, { x: 28, y: -18 }, { x: -34, y: -22 }, { x: 24, y: -10 }, { x: -22, y: 4 });
      c.tuck = true;
      const imp = baseFrame({ x: 8, y: -74 }, -18, { x: 102, y: -72 }, { x: -28, y: -28 }, { x: 48, y: -14 }, { x: -34, y: 6 }, -0.15, 0.4);
      imp.spineBend = 14;
      const follow = cloneFrame(imp);
      follow.lean = 10;
      follow.footA = { x: 64, y: -38 };
      return { ready: r, chamber: c, impact: imp, followThrough: follow, recover: ready, coilEnd: 0.2, snapEnd: 0.4, holdEnd: 0.66 };
    }

    // 89: Pouncing Body Blow (T22) — step-in downward rear fist into falling enemy
    case 89: {
      chamber.hip = { x: -4, y: -82 };
      chamber.lean = 6;
      chamber.rear = true;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -36, y: -5 };
      chamber.handA = { x: 22, y: -16 };
      chamber.handB = { x: -10, y: -28 };

      impact.hip = { x: 14, y: -64 };
      impact.lean = 38;
      impact.spineBend = 18;
      impact.rear = true;
      impact.turn = 12;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -48, y: -5 };
      impact.handA = { x: -10, y: -10 };
      impact.handB = { x: 66, y: 40 };
      impact.toeB = 0.22;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.hip = { x: 8, y: -74 };
      follow.lean = 18;
      follow.handB = { x: 38, y: 16 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.36, holdEnd: 0.56 };
    }

    // 90: Lantern Break (SH08 / SH31[0]) — compact dip rising into sharp vertical open chin palm
    case 90: {
      chamber.hip = { x: -4, y: -72 };
      chamber.lean = 14;
      chamber.squash = 0.9;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -36, y: -5 };
      chamber.handA = { x: 8, y: 8 };
      chamber.handB = { x: -20, y: 10 };
      chamber.armSideA = 1;

      impact.hip = { x: 8, y: -98 };
      impact.lean = -8;
      impact.spineBend = 12;
      impact.turn = 10;
      impact.footA = { x: 36, y: -5 };
      impact.footB = { x: -42, y: -5 };
      impact.handA = { x: 44, y: -52 };
      impact.handB = { x: -24, y: 10 };
      impact.straight = true;
      impact.armSideA = 1;

      const follow = cloneFrame(impact);
      follow.hip = { x: 4, y: -92 };
      follow.lean = 2;
      follow.handA = { x: 32, y: -32 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.4, holdEnd: 0.56 };
    }

    // 91: Hollow Point (SH09 / SH32) — low-profile crouched rib slip punch
    case 91: {
      const lowReady = baseFrame({ x: 0, y: -62 }, 18, { x: 32, y: -5 }, { x: -38, y: -5 }, { x: 24, y: -6 }, { x: -20, y: 6 });
      lowReady.squash = 0.88;
      const c = cloneFrame(lowReady);
      c.hip = { x: -6, y: -58 };
      c.handA = { x: -4, y: 6 };
      c.armSideA = 1;

      const imp = cloneFrame(lowReady);
      imp.hip = { x: 12, y: -56 };
      imp.lean = 28;
      imp.spineBend = 14;
      imp.turn = 10;
      imp.footA = { x: 40, y: -5 };
      imp.footB = { x: -50, y: -5 };
      imp.handA = { x: 74, y: 4 };
      imp.handB = { x: -24, y: 8 };
      imp.straight = true;
      imp.armSideA = 1;

      const follow = cloneFrame(imp);
      follow.lean = 16;
      follow.handA = { x: 44, y: 0 };
      follow.straight = false;
      return { ready: lowReady, chamber: c, impact: imp, followThrough: follow, recover: lowReady, coilEnd: 0.18, snapEnd: 0.38, holdEnd: 0.54 };
    }

    // 92: Vanishing Check (SH10 / SH22 / SH36[3]) — rear-shift extended lead check
    case 92: {
      chamber.hip = { x: -6, y: -90 };
      chamber.lean = -10;
      chamber.footA = { x: 28, y: -5 };
      chamber.footB = { x: -38, y: -5 };
      chamber.handA = { x: 16, y: -14 };
      chamber.handB = { x: -22, y: 12 };

      impact.hip = { x: -10, y: -90 };
      impact.lean = -14;
      impact.spineBend = 8;
      impact.turn = 10;
      impact.footA = { x: 34, y: -5 };
      impact.footB = { x: -42, y: -5 };
      impact.handA = { x: 78, y: -14 };
      impact.handB = { x: -26, y: 14 };
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = -8;
      follow.handA = { x: 46, y: -14 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.4, holdEnd: 0.56 };
    }

    // 93: Empty Gate (SH27 / SH33) — retreat bait bursting forward into stiff rear palm
    case 93: {
      chamber.hip = { x: -10, y: -84 };
      chamber.lean = -14;
      chamber.rear = true;
      chamber.turn = -10;
      chamber.footA = { x: 28, y: -5 };
      chamber.footB = { x: -42, y: -5 };
      chamber.handA = { x: 22, y: -16 };
      chamber.handB = { x: -14, y: 4 };

      impact.hip = { x: 14, y: -84 };
      impact.lean = 26;
      impact.spineBend = 16;
      impact.rear = true;
      impact.turn = 14;
      impact.footA = { x: 42, y: -5 };
      impact.footB = { x: -56, y: -5 };
      impact.handA = { x: 12, y: -18 };
      impact.handB = { x: 80, y: -10 };
      impact.toeB = 0.24;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = 14;
      follow.handB = { x: 48, y: -12 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.26, snapEnd: 0.44, holdEnd: 0.58 };
    }

    // 94: Reaper's Exit (SH34) — low evade dip rising into sharp stopping heel kick
    case 94: {
      chamber.hip = { x: -6, y: -56 };
      chamber.lean = 16;
      chamber.squash = 0.88;
      chamber.footA = { x: 20, y: -26 };
      chamber.footB = { x: -24, y: -5 };
      chamber.handA = { x: 20, y: -10 };
      chamber.handB = { x: -22, y: 6 };

      const mid = cloneFrame(chamber);
      mid.hip = { x: 0, y: -88 };
      mid.lean = -16;
      mid.footA = { x: 56, y: -100 };

      impact.hip = { x: 2, y: -98 };
      impact.lean = -30;
      impact.spineBend = 12;
      impact.footA = { x: 96, y: -126 };
      impact.footB = { x: -14, y: -5 };
      impact.handA = { x: -24, y: 4 };
      impact.handB = { x: 28, y: -18 };
      impact.toeA = -0.3;

      const follow = cloneFrame(impact);
      follow.lean = -14;
      follow.footA = { x: 48, y: -62 };
      return { ready, chamber, midSwing: mid, impact, followThrough: follow, coilEnd: 0.24, snapEnd: 0.46, holdEnd: 0.62 };
    }

    // 95: Fading Heel (SH06) — sharp extending heel kick recoiling smoothly back
    case 95: {
      chamber.hip = { x: -2, y: -92 };
      chamber.lean = -6;
      chamber.footA = { x: 24, y: -64 };
      chamber.footB = { x: -18, y: -5 };
      chamber.handA = { x: 24, y: -16 };
      chamber.handB = { x: -22, y: 12 };

      impact.hip = { x: 4, y: -94 };
      impact.lean = -26;
      impact.spineBend = 10;
      impact.footA = { x: 96, y: -96 };
      impact.footB = { x: -16, y: -5 };
      impact.handA = { x: 28, y: -16 };
      impact.handB = { x: -28, y: 10 };
      impact.toeA = -0.18;

      const follow = cloneFrame(impact);
      follow.hip = { x: -8, y: -90 };
      follow.lean = -14;
      follow.footA = { x: 42, y: -44 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.42, holdEnd: 0.56 };
    }

    // 96: Dusk Palm (SH03 / SH30[0] / SH36[4]) — piercing lead palm thrust
    case 96: {
      chamber.hip = { x: -6, y: -88 };
      chamber.lean = -6;
      chamber.turn = -6;
      chamber.footA = { x: 30, y: -5 };
      chamber.footB = { x: -38, y: -5 };
      chamber.handA = { x: 10, y: -12 };
      chamber.handB = { x: -24, y: 14 };

      impact.hip = { x: 12, y: -86 };
      impact.lean = 22;
      impact.spineBend = 14;
      impact.turn = 12;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -50, y: -5 };
      impact.handA = { x: 78, y: -16 };
      impact.handB = { x: -28, y: 14 };
      impact.toeB = 0.22;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.hip = { x: 4, y: -88 };
      follow.lean = 10;
      follow.handA = { x: 44, y: -16 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.4, holdEnd: 0.54 };
    }

    // 97: Wingstep Kick (C26A) — brisk advancing lead front kick
    case 97: {
      chamber.hip = { x: -2, y: -92 };
      chamber.lean = -4;
      chamber.footA = { x: 24, y: -52 };
      chamber.footB = { x: -22, y: -5 };
      chamber.handA = { x: 32, y: -22 };
      chamber.handB = { x: -24, y: -12 };

      impact.hip = { x: 8, y: -92 };
      impact.lean = -16;
      impact.spineBend = 8;
      impact.footA = { x: 94, y: -78 };
      impact.footB = { x: -16, y: -5 };
      impact.handA = { x: 30, y: -20 };
      impact.handB = { x: -28, y: -10 };
      impact.toeA = -0.14;

      const follow = cloneFrame(impact);
      follow.lean = -6;
      follow.footA = { x: 46, y: -42 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.42, holdEnd: 0.56 };
    }

    // 98: Wing Guard Palm (C42 counter trigger) — instant crisp lead deflection palm
    case 98: {
      chamber.hip = { x: -4, y: -92 };
      chamber.lean = -4;
      chamber.footA = { x: 26, y: -5 };
      chamber.footB = { x: -34, y: -5 };
      chamber.handA = { x: 18, y: -20 };
      chamber.handB = { x: 14, y: -6 };

      impact.hip = { x: 10, y: -88 };
      impact.lean = 18;
      impact.spineBend = 12;
      impact.turn = 10;
      impact.footA = { x: 38, y: -5 };
      impact.footB = { x: -48, y: -5 };
      impact.handA = { x: 76, y: -16 };
      impact.handB = { x: -20, y: -10 };
      impact.toeB = 0.2;
      impact.straight = true;

      const follow = cloneFrame(impact);
      follow.lean = 8;
      follow.handA = { x: 46, y: -16 };
      follow.straight = false;
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.1, snapEnd: 0.26, holdEnd: 0.48 };
    }

    // 99: Low Shin Check (T15 / SH16 / SH30[1] / SH36[2]) — compact quick low shin tap
    case 99: {
      chamber.hip = { x: -2, y: -84 };
      chamber.lean = 4;
      chamber.footA = { x: 14, y: -26 };
      chamber.footB = { x: -24, y: -5 };
      chamber.handA = { x: 26, y: -14 };
      chamber.handB = { x: -16, y: 6 };

      impact.hip = { x: 4, y: -80 };
      impact.lean = 12;
      impact.spineBend = 8;
      impact.footA = { x: 80, y: -18 };
      impact.footB = { x: -22, y: -5 };
      impact.handA = { x: 28, y: -12 };
      impact.handB = { x: -22, y: 8 };
      impact.toeA = 0.08;

      const follow = cloneFrame(impact);
      follow.lean = 4;
      follow.footA = { x: 42, y: -16 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.2, snapEnd: 0.4, holdEnd: 0.56 };
    }

    // 100: Rear Heel Retreat (T18 / SH19 / SH28) — back-hop rising check kick
    case 100: {
      chamber.hip = { x: -6, y: -88 };
      chamber.lean = -10;
      chamber.footA = { x: 16, y: -48 };
      chamber.footB = { x: -22, y: -12 };
      chamber.handA = { x: 24, y: -18 };
      chamber.handB = { x: -20, y: 6 };

      impact.hip = { x: -8, y: -90 };
      impact.lean = -24;
      impact.spineBend = 10;
      impact.footA = { x: 88, y: -92 };
      impact.footB = { x: -24, y: -14 };
      impact.handA = { x: 26, y: -18 };
      impact.handB = { x: -26, y: 8 };
      impact.toeA = -0.18;

      const follow = cloneFrame(impact);
      follow.lean = -10;
      follow.footA = { x: 40, y: -32 };
      return { ready, chamber, impact, followThrough: follow, coilEnd: 0.22, snapEnd: 0.42, holdEnd: 0.58 };
    }

    // 101: Fleeting Moon (SH35) — leaping vault spinning crescent descent
    case 101: {
      const r = baseFrame({ x: 0, y: -78 }, -8, { x: 24, y: -46 }, { x: -24, y: -32 }, { x: 24, y: -20 }, { x: -24, y: 6 });
      r.tuck = true;
      const c = baseFrame({ x: -2, y: -76 }, -22, { x: 34, y: -120 }, { x: -26, y: -34 }, { x: -26, y: -10 }, { x: 26, y: -18 });
      c.tuck = true;
      const mid = cloneFrame(c);
      mid.lean = -6;
      mid.footA = { x: 90, y: -92 };
      const imp = baseFrame({ x: 6, y: -72 }, 26, { x: 84, y: -16 }, { x: -30, y: -36 }, { x: -30, y: -14 }, { x: 28, y: -20 }, 0.36, 0.32);
      imp.tuck = true;
      imp.spineBend = 16;
      return {
        ready: r,
        chamber: c,
        midSwing: mid,
        impact: imp,
        recover: ready,
        coilEnd: 0.22,
        snapEnd: 0.44,
        holdEnd: 0.64,
        spinMode: 'yawFull',
        spinRange: [0.08, 0.38],
      };
    }

    default:
      break;
  }

  return { ready, chamber, impact };
}

export function createMotion(f: Fighter): MotionData {
  return {
    state: 'stand',
    cycle: 0,
    direction: 0,
    face: f.face,
    idle: 0,
    blend: 0,
    feet: [
      { x: f.x + f.face * 18, y: FLOOR_Y - 5 },
      { x: f.x - f.face * 18, y: FLOOR_Y - 5 },
    ],
    start: [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ],
    end: [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ],
    swing: [false, false],
    angles: [0, 0],
  };
}

export function isLocomotion(f: Fighter): boolean {
  return (
    f.y <= 0 &&
    f.land <= 0 &&
    f.attack < 0 &&
    f.reaction === '' &&
    f.dash <= 0 &&
    f.evade === '' &&
    !f.crouching
  );
}

export function clampMotionFeet(f: Fighter): void {
  const m = f.motion;
  if (!m) return;
  const maxSpan = 48;
  for (let i = 0; i < 2; i++) {
    m.feet[i].x = clamp(m.feet[i].x, f.x - maxSpan, f.x + maxSpan);
    m.start[i].x = clamp(m.start[i].x, f.x - maxSpan, f.x + maxSpan);
    m.end[i].x = clamp(m.end[i].x, f.x - maxSpan, f.x + maxSpan);
  }
}

export function advanceMotion(
  f: Fighter,
  other: Fighter,
  dx: number,
  dt: number,
  running: boolean
): void {
  if (!f.motion) {
    f.motion = createMotion(f);
  }
  const m = f.motion;
  if (!isLocomotion(f)) {
    m.state = 'action';
    m.idle = 0;
    return;
  }

  const moving = Math.abs(f.vx) > 12 && Math.abs(dx) > 0.001;
  const backward = f.vx * f.face < 0;
  const isSprinting = moving && !backward && Math.abs(f.vx) > 235;
  const guarded = !isSprinting && (f.guard || f.retreat > 0 || Math.abs(f.x - other.x) < 195);
  let state: LocomotionState =
    moving && backward && guarded
      ? 'retreat'
      : moving && backward
      ? 'backward'
      : moving
      ? 'forward'
      : guarded && running
      ? 'guard'
      : running
      ? 'rest'
      : 'stand';

  if (!moving) {
    m.idle += dt;
    if (!guarded && m.idle > 2.0) state = 'stand';
  } else {
    m.idle = 0;
  }

  if (state !== m.state || m.face !== f.face) {
    const prevWasMoving = m.state === 'forward' || m.state === 'backward' || m.state === 'retreat';
    const nextIsMoving = state === 'forward' || state === 'backward' || state === 'retreat';
    const prevFace = m.face;
    m.state = state;
    m.face = f.face;
    m.blend = 0;
    if (!prevWasMoving && !nextIsMoving) {
      // Smoothly settle stance width without abrupt teleport
      const width = state === 'guard' ? 36 : state === 'stand' ? 16 : 22;
      m.feet = [
        lerpV(m.feet[0], { x: f.x + f.face * width, y: FLOOR_Y - 5 }, 0.45),
        lerpV(m.feet[1], { x: f.x - f.face * width, y: FLOOR_Y - 5 }, 0.45),
      ];
      m.swing = [false, false];
      m.cycle = 0;
    } else if (prevFace !== f.face) {
      // Preserve stride continuity when turning around
      m.swing = [false, false];
      clampMotionFeet(f);
    } else if (!nextIsMoving) {
      // Coming to a stop: let feet settle softly onto ground
      m.feet[0].y = FLOOR_Y - 5;
      m.feet[1].y = FLOOR_Y - 5;
      m.swing = [false, false];
    }
  }

  m.blend = Math.min(1, m.blend + dt * 8);
  if (!moving) {
    const targetWidth = state === 'guard' ? 34 : state === 'stand' ? 16 : 22;
    const settleRate = 1 - Math.exp(-dt * 12);
    m.feet[0].x = lerp(m.feet[0].x, f.x + f.face * targetWidth, settleRate);
    m.feet[1].x = lerp(m.feet[1].x, f.x - f.face * targetWidth, settleRate);
    m.feet[0].y = FLOOR_Y - 5;
    m.feet[1].y = FLOOR_Y - 5;
    m.angles = [0, 0];
    clampMotionFeet(f);
    return;
  }

  const cycleLength = state === 'retreat' ? 72 : backward ? 88 : isSprinting ? 112 : 128;
  m.cycle += Math.abs(dx) / cycleLength;
  m.direction = Math.sign(f.vx);

  for (let i = 0; i < 2; i++) {
    const offset = i === 0 ? 0.5 : 0.0;
    const phase = (m.cycle + offset) % 1.0;
    const swing = state === 'retreat' ? phase < 0.48 : phase >= 0.55;
    const t = state === 'retreat' ? phase / 0.48 : (phase - 0.55) / 0.45;

    if (swing) {
      if (!m.swing[i]) {
        m.start[i] = { ...m.feet[i] };
        const ahead =
          state === 'retreat'
            ? (i === 0 ? 28 : -28) * f.face
            : m.direction * cycleLength * (isSprinting ? 0.27 : 0.3);
        const remaining = cycleLength * (state === 'retreat' ? 0.48 : 0.4);
        m.end[i] = {
          x: clamp(f.x + m.direction * remaining + ahead, f.x - 48, f.x + 48),
          y: FLOOR_Y - 5,
        };
      }
      m.swing[i] = true;
      const eased = smoothstep(0, 1, t);
      m.feet[i] = lerpV(m.start[i], m.end[i], eased);
      const lift = state === 'retreat' ? 11 : backward ? 22 : isSprinting ? 39 : 28;
      m.feet[i].y -= Math.sin(Math.PI * t) * lift;
      m.angles[i] = (backward ? -0.2 : isSprinting ? 0.3 : 0.24) * Math.sin(Math.PI * t);
    } else {
      if (m.swing[i]) {
        m.feet[i] = { ...m.end[i] };
        m.swing[i] = false;
      }
      m.feet[i].y = FLOOR_Y - 5;
      m.angles[i] = 0;
    }
  }
  clampMotionFeet(f);
}

function readyPose(f: Fighter, phase: number): Pose {
  const bob = Math.sin(phase * 2.5) * 1.1;
  const breathe = Math.sin(phase * 2.5 - 0.5) * 1.4;
  const stanceHipY = f.style === 0 ? -91 : f.style === 1 ? -95 : f.style === 2 ? -89 : -93;
  const stanceWidth = f.style === 0 ? 34 : f.style === 1 ? 28 : f.style === 2 ? 34 : 30;
  const stanceLean = f.style === 0 ? 0.06 : f.style === 1 ? -0.05 : f.style === 2 ? 0.2 : -0.09;
  const stanceBend = f.style === 0 ? 4 : f.style === 1 ? 3 : f.style === 2 ? 9 : 2;
  const recoilShift = f.guardRecoil * -14;

  const hipLocal: Vec2 = { x: recoilShift * 0.4, y: stanceHipY + bob };
  const { waist, chest, neck, head } = buildSpine(
    hipLocal,
    stanceLean - f.guardRecoil * 0.25,
    stanceBend + breathe * 0.5,
    1.0,
    f.style === 2 ? 0.08 : 0.04
  );
  const sa: Vec2 = { x: chest.x + 10, y: chest.y };
  const sb: Vec2 = { x: chest.x - 10, y: chest.y };

  let targetHandA: Vec2;
  let targetHandB: Vec2;
  if (f.style === 0) {
    targetHandA = { x: chest.x + 42, y: chest.y - 4 + breathe };
    targetHandB = { x: chest.x + 12, y: chest.y + 18 - breathe };
  } else if (f.style === 1) {
    targetHandA = { x: chest.x + 44, y: chest.y - 26 + breathe };
    targetHandB = { x: chest.x - 32, y: chest.y - 16 - breathe };
  } else if (f.style === 2) {
    targetHandA = { x: chest.x + 54, y: chest.y + 10 + breathe };
    targetHandB = { x: chest.x + 20, y: chest.y - 10 - breathe };
  } else {
    targetHandA = { x: chest.x + 36, y: chest.y - 14 + breathe };
    targetHandB = { x: chest.x - 28, y: chest.y + 16 - breathe };
  }

  const aa = solveLimbIK(sa, targetHandA, 39, 1);
  const ab = solveLimbIK(sb, targetHandB, 39, f.style === 2 ? 1 : -1);
  const la = solveLimbIK(hipLocal, { x: stanceWidth, y: -5 }, 53, -1);
  const lb = solveLimbIK(hipLocal, { x: -stanceWidth - 2, y: -5 }, 53, -1);

  const w = (p: Vec2): Vec2 => ({ x: f.x + p.x * f.face, y: FLOOR_Y + p.y });
  return {
    hip: w(hipLocal),
    waist: w(waist),
    chest: w(chest),
    neck: w(neck),
    head: w(head),
    sa: w(sa),
    sb: w(sb),
    ea: w(aa[0]),
    eb: w(ab[0]),
    handA: w(aa[1]),
    handB: w(ab[1]),
    ka: w(la[0]),
    kb: w(lb[0]),
    footA: w(la[1]),
    footB: w(lb[1]),
    toeA: 0,
    toeB: 0,
    extension: 0,
    headTilt: f.style === 2 ? 0.08 : 0.04,
    squash: 1,
    spineBend: stanceBend,
  };
}

function locomotionPose(f: Fighter, phase: number): Pose {
  if (f.motion?.state === 'guard') {
    return readyPose(f, phase);
  }
  const m = f.motion ?? createMotion(f);
  const state = m.state;
  const moving = state === 'forward' || state === 'backward' || state === 'retreat';
  const isSprinting = state === 'forward' && Math.abs(f.vx) > 235;
  const guard = state === 'guard' || state === 'retreat' || f.guard;
  const bob = moving ? Math.sin(m.cycle * Math.PI * 2 * 2) * (isSprinting ? 3.8 : 2.2) : Math.sin(phase * 2.4) * 0.9;
  let height =
    guard ? 92 : state === 'backward' ? 99 : state === 'stand' ? 105 : state === 'rest' ? 102 : isSprinting ? 89 : 95;

  for (const foot of m.feet) {
    if (foot.y >= FLOOR_Y - 5.1) {
      const horiz = Math.min(Math.abs(foot.x - f.x), 56);
      height = Math.min(height, Math.sqrt(105.8 * 105.8 - horiz * horiz) + 5);
    }
  }

  const hip: Vec2 = { x: f.x, y: FLOOR_Y - height + bob };
  for (const foot of m.feet) {
    const horiz = Math.min(Math.abs(foot.x - f.x), 58);
    hip.y = Math.max(hip.y, foot.y - Math.sqrt(105.8 * 105.8 - horiz * horiz));
  }

  const leanBase =
    isSprinting
      ? 20
      : state === 'forward'
      ? 7.5
      : state === 'backward'
      ? -3.5
      : state === 'retreat'
      ? -11.0
      : state === 'rest'
      ? Math.sin(phase * 0.9) * 1.5
      : 0;
  const leanRad = ((leanBase + f.springChestLag * 0.45) * Math.PI) / 180;
  const spineBend = moving ? (isSprinting ? 14 : state === 'forward' ? 8 : -4) : Math.sin(phase * 2.2) * 2 + 2;

  const segLen = 29;
  const wA = leanRad * f.face - spineBend * 0.015 * f.face;
  const cA = leanRad * f.face + spineBend * 0.02 * f.face;
  const waist: Vec2 = { x: hip.x + Math.sin(wA) * segLen, y: hip.y - Math.cos(wA) * segLen };
  const chest: Vec2 = { x: waist.x + Math.sin(cA) * segLen, y: waist.y - Math.cos(cA) * segLen };
  const neck: Vec2 = { x: chest.x + Math.sin(cA) * 9, y: chest.y - Math.cos(cA) * 9 };
  const head: Vec2 = { x: chest.x + Math.sin(cA) * 25, y: chest.y - Math.cos(cA) * 25 };

  const sa: Vec2 = { x: chest.x + f.face * 4, y: chest.y };
  const sb: Vec2 = { x: chest.x - f.face * 4, y: chest.y + 3 };

  let handA: Vec2 =
    state === 'stand'
      ? { x: sa.x + f.face * 5, y: sa.y + 75.7 }
      : isSprinting
      ? { x: sa.x + f.face * 18, y: sa.y + 42 }
      : { x: sa.x + f.face * 8, y: sa.y + 71 };
  let handB: Vec2 =
    state === 'stand'
      ? { x: sb.x - f.face * 5, y: sb.y + 75.7 }
      : isSprinting
      ? { x: sb.x - f.face * 14, y: sb.y + 42 }
      : { x: sb.x - f.face * 8, y: sb.y + 70 };

  if (moving) {
    const amp = isSprinting ? 36 : 26;
    const swing = Math.sin(m.cycle * Math.PI * 2) * amp;
    handA.x -= swing * f.face;
    handB.x += swing * f.face;
    handA.y -= Math.abs(swing) * (isSprinting ? 0.34 : 0.28);
    handB.y -= Math.abs(swing) * (isSprinting ? 0.34 : 0.28);
  }
  if (guard) {
    const breathe = Math.sin(phase * 3.1) * 2;
    const gPush = f.guardRecoil * -14 * f.face;
    if (f.style === 0) {
      handA = { x: chest.x + f.face * 34 + gPush, y: chest.y - 8 + breathe };
      handB = { x: chest.x + f.face * 10 + gPush * 0.6, y: chest.y + 14 - breathe };
    } else if (f.style === 1) {
      handA = { x: chest.x + f.face * 36 + gPush, y: chest.y - 24 + breathe };
      handB = { x: chest.x - f.face * 24 + gPush * 0.6, y: chest.y - 12 - breathe };
    } else if (f.style === 2) {
      handA = { x: chest.x + f.face * 42 + gPush, y: chest.y + 4 + breathe };
      handB = { x: chest.x + f.face * 16 + gPush * 0.6, y: chest.y - 10 - breathe };
    } else {
      handA = { x: chest.x + f.face * 30 + gPush, y: chest.y - 14 + breathe };
      handB = { x: chest.x - f.face * 20 + gPush * 0.6, y: chest.y + 14 - breathe };
    }
  }

  const armA = solveLimbIK(sa, handA, 38, f.face);
  const armB = solveLimbIK(sb, handB, 38, f.face);
  const legA = solveLimbIK(hip, m.feet[0], 53, -f.face);
  const legB = solveLimbIK(hip, m.feet[1], 53, -f.face);

  return {
    hip,
    waist,
    chest,
    neck,
    head,
    sa,
    sb,
    ea: armA[0],
    eb: armB[0],
    handA: armA[1],
    handB: armB[1],
    ka: legA[0],
    kb: legB[0],
    footA: legA[1],
    footB: legB[1],
    toeA: m.angles[0],
    toeB: m.angles[1],
    extension: 0,
    headTilt: 0.04,
    squash: 1,
    spineBend,
  };
}

function recoilPose(f: Fighter, phase: number): Pose {
  const g = readyPose(f, phase);
  const t = f.reactionT;
  const gbMult = f.guardLock > 0.2 ? 1.32 : 1.0;
  const rawAmount = smoothstep(0, 0.05, t) * Math.exp(-Math.max(0, t - 0.05) * (f.guardLock > 0.2 ? 2.4 : 5.2)) * gbMult;
  const rawFollow = smoothstep(0.02, 0.11, t) * Math.exp(-Math.max(0, t - 0.11) * (f.guardLock > 0.2 ? 2.2 : 4.5)) * gbMult;
  const body = f.reaction === 'body';
  const gutFactor = body && f.gutBend > 0.05 ? Math.min(0.95, f.gutBend * 0.55) : 0;
  const amount = Math.max(gutFactor, rawAmount);
  const follow = Math.max(gutFactor * 0.9, rawFollow);
  const bendBoost = body ? 1 + Math.min(0.85, f.gutBend * 0.48) : 1;

  g.hip.x += -f.face * (body ? 12 * bendBoost : 6) * follow;
  g.hip.y = Math.min(FLOOR_Y - 58, g.hip.y + (body ? 11 * bendBoost : 5) * follow);
  g.waist.x += f.face * (body ? 12 * bendBoost : -12) * amount;
  g.waist.y += (body ? 10 * bendBoost : 2) * amount;
  g.chest.x += f.face * (body ? 28 * bendBoost : -24) * amount;
  g.chest.y += body ? 16 * bendBoost * amount : 4 * follow;
  g.neck.x += f.face * (body ? 33 * bendBoost : -29) * amount;
  g.neck.y += body ? 17 * bendBoost * amount : 3 * follow;
  g.head.x += f.face * (body ? 39 * bendBoost : -38) * amount;
  g.head.y += body ? 20 * bendBoost * amount : 1;
  g.headTilt = (body ? Math.min(0.95, 0.52 * bendBoost) : -0.58) * amount;

  g.sa = { x: g.chest.x + f.face * 4, y: g.chest.y };
  g.sb = { x: g.chest.x - f.face * 4, y: g.chest.y + 3 };
  const ha: Vec2 = {
    x: g.chest.x + f.face * (body ? 14 : 24),
    y: g.chest.y + (body ? 18 + Math.min(10, f.gutBend * 5) : -24),
  };
  const hb: Vec2 = {
    x: g.chest.x - f.face * (body ? 4 : 10),
    y: g.chest.y + (body ? 24 + Math.min(8, f.gutBend * 4) : 2),
  };
  g.footB.x -= f.face * 14 * follow;

  const armA = solveLimbIK(g.sa, ha, 38, f.face);
  const armB = solveLimbIK(g.sb, hb, 38, f.face);
  g.ea = armA[0];
  g.handA = armA[1];
  g.eb = armB[0];
  g.handB = armB[1];
  const legA = solveLimbIK(g.hip, g.footA, 53, -f.face);
  const legB = solveLimbIK(g.hip, g.footB, 53, -f.face);
  g.ka = legA[0];
  g.footA = legA[1];
  g.kb = legB[0];
  g.footB = legB[1];
  return g;
}

function groundPose(f: Fighter, base: Pose): Pose {
  const t =
    f.knockdownStage !== '' && f.reaction === 'fall' && f.stun > 0
      ? clamp(f.reactionT / Math.max(0.6, f.reactionT + f.stun), 0, 1) * 1.48
      : f.reactionT;
  const flat: Record<string, Vec2> = {
    hip: { x: 0, y: -7 },
    waist: { x: -24, y: -7 },
    chest: { x: -48, y: -8 },
    neck: { x: -60, y: -8 },
    head: { x: -78, y: -12 },
    sa: { x: -46, y: -8 },
    sb: { x: -50, y: -7 },
    ea: { x: -22, y: -6 },
    eb: { x: -64, y: -6 },
    handA: { x: 4, y: -6 },
    handB: { x: -84, y: -6 },
    ka: { x: 38, y: -7 },
    kb: { x: 35, y: -6 },
    footA: { x: 76, y: -5 },
    footB: { x: 72, y: -5 },
  };

  const down: Pose = { ...base };
  const keys = Object.keys(flat) as Array<keyof typeof flat>;
  const settle = smoothstep(0, 0.24, t);
  for (const k of keys) {
    const pt = { x: f.x + flat[k].x * f.face, y: FLOOR_Y + flat[k].y };
    (down[k as keyof Pose] as Vec2) = lerpV(base[k as keyof Pose] as Vec2, pt, settle);
  }
  down.toeA = 0;
  down.toeB = 0;
  down.extension = 0;
  down.headTilt = -0.3;

  if (f.reaction !== 'ko' && t > 0.72) {
    const kneel: Record<string, Vec2> = {
      hip: { x: 0, y: -48 },
      waist: { x: 4, y: -74 },
      chest: { x: 9, y: -99 },
      neck: { x: 15, y: -108 },
      head: { x: 21, y: -121 },
      sa: { x: 13, y: -99 },
      sb: { x: 5, y: -96 },
      ea: { x: 23, y: -51 },
      eb: { x: -4, y: -54 },
      handA: { x: 30, y: -7 },
      handB: { x: -10, y: -10 },
      ka: { x: 32, y: -50 },
      kb: { x: -22, y: -9 },
      footA: { x: 46, y: -5 },
      footB: { x: -50, y: -5 },
    };
    const rise = smoothstep(0.72, 1.06, t);
    for (const k of keys) {
      const pt = { x: f.x + kneel[k].x * f.face, y: FLOOR_Y + kneel[k].y };
      (down[k as keyof Pose] as Vec2) = lerpV(down[k as keyof Pose] as Vec2, pt, rise);
    }
    if (t > 1.06) {
      const up = readyPose(f, 0);
      const standMix = smoothstep(1.06, 1.44, t);
      for (const k of keys) {
        (down[k as keyof Pose] as Vec2) = lerpV(
          down[k as keyof Pose] as Vec2,
          up[k as keyof Pose] as Vec2,
          standMix
        );
      }
      down.headTilt = lerp(-0.3, 0.05, standMix);
    }
  }

  return down;
}

// 59: Arm-Whip Smackdown — 4-phase close-range grapple throw
function smackdownPose(f: Fighter, duration: number, overrideT?: number): Pose {
  const t = clamp(overrideT ?? f.attackT / Math.max(0.05, duration), 0, 1);
  const grab = baseFrame({ x: 4, y: -76 }, 26, { x: 38, y: -5 }, { x: -38, y: -5 }, { x: 66, y: -10 }, { x: 58, y: -18 }, 0, 0.1);
  grab.spineBend = 14;
  grab.straight = true;

  const lift = baseFrame({ x: 0, y: -86 }, -12, { x: 32, y: -5 }, { x: -36, y: -5 }, { x: 6, y: -68 }, { x: -4, y: -66 });
  lift.spineBend = -10;

  const slam = baseFrame({ x: -8, y: -72 }, -38, { x: 30, y: -5 }, { x: -44, y: -5 }, { x: -68, y: 12 }, { x: -60, y: 6 });
  slam.spineBend = -18;
  slam.headTilt = -0.22;

  const rest = styleReadyFrame(f.style);
  let data: AttackFrameData;
  if (t < 0.22) {
    data = mixFrames(rest, grab, smoothstep(0, 0.16, t));
  } else if (t < 0.48) {
    data = mixFrames(grab, lift, smoothstep(0.22, 0.48, t));
  } else if (t < 0.74) {
    data = mixFrames(lift, slam, easeOutQuint((t - 0.48) / 0.26));
  } else if (t < 0.85) {
    data = cloneFrame(slam);
  } else {
    data = mixFrames(slam, rest, smoothstep(0.85, 1.0, t));
  }
  const extension = smoothstep(0.48, 0.74, t) * (1 - smoothstep(0.84, 1.0, t));
  return solveAttackFrame(f, data, extension);
}

/**
 * 5-stage martial arts attack spline:
 * 0..coilEnd: smooth anticipation into chamber
 * coilEnd..snapEnd: explosive easeOutQuint swing (via midSwing arc if defined!) into impact
 * snapEnd..holdEnd: crisp impact peak
 * holdEnd..followEnd: forward/settling follow-through (never rewinds through chamber!)
 * followEnd..1.0: smooth recovery into style guard (or next chain stance)
 */
function attackPose(f: Fighter, duration: number, overrideT?: number): Pose {
  if (f.attack === 59) {
    return smackdownPose(f, duration, overrideT);
  }
  const spec = getAttackSpec(f.attack, f.style);
  const t = clamp(overrideT ?? f.attackT / Math.max(0.05, duration), 0, 1);

  const coilEnd = spec.coilEnd ?? 0.17;
  const snapEnd = spec.snapEnd ?? 0.35;
  const holdEnd = spec.holdEnd ?? 0.52;
  const followEnd = spec.followEnd ?? 0.74;
  const recover = spec.recover ?? spec.ready;
  const followThrough = spec.followThrough ?? deriveFollowThrough(spec.impact, recover);

  let data: AttackFrameData;
  if (t < coilEnd) {
    data = mixFrames(spec.ready, spec.chamber, smoothstep(0, coilEnd, t));
  } else if (t < snapEnd) {
    const u = easeOutCubic((t - coilEnd) / Math.max(1e-4, snapEnd - coilEnd));
    if (spec.midSwing) {
      if (u < 0.5) {
        data = mixFrames(spec.chamber, spec.midSwing, u * 2);
      } else {
        data = mixFrames(spec.midSwing, spec.impact, (u - 0.5) * 2);
      }
    } else {
      data = mixFrames(spec.chamber, spec.impact, u);
    }
  } else if (t < holdEnd) {
    const u = (t - snapEnd) / Math.max(1e-4, holdEnd - snapEnd);
    data = mixFrames(spec.impact, followThrough, u * 0.12);
  } else if (t < followEnd) {
    data = mixFrames(spec.impact, followThrough, smoothstep(holdEnd, followEnd, t));
  } else {
    data = mixFrames(followThrough, recover, easeOutCubic((t - followEnd) / Math.max(1e-4, 1 - followEnd)));
  }

  const extension = smoothstep(coilEnd, snapEnd, t) * (1 - smoothstep(holdEnd, followEnd + 0.06, t));
  data.rear = spec.impact.rear;
  data.knee = spec.impact.knee;
  data.tuck = spec.impact.tuck;
  data.sweep = spec.impact.sweep;
  data.backKick = spec.impact.backKick;
  data.straight = spec.impact.straight && extension > 0.75;

  const result = solveAttackFrame(f, data, extension);

  // Smooth 3D yaw-spin projection (maintains readable silhouette width without 0px pancake collapse)
  if (spec.spinMode === 'yawFull' && spec.spinRange) {
    const [s0, s1] = spec.spinRange;
    if (t >= s0 && t <= s1) {
      const spinT = smoothstep(s0, s1, t);
      const theta = Math.PI * 2 * spinT;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const widthScale = cosT >= 0 ? Math.max(0.24, cosT) : Math.min(-0.24, cosT);
      const depthShift = sinT * 9 * f.face;

      for (const k of ['hip', 'waist', 'chest', 'neck', 'head'] as const) {
        result[k].x = f.x + (result[k].x - f.x) * widthScale;
      }
      for (const k of ['sa', 'ea', 'handA', 'ka', 'footA'] as const) {
        result[k].x = f.x + (result[k].x - f.x) * widthScale + depthShift;
      }
      for (const k of ['sb', 'eb', 'handB', 'kb', 'footB'] as const) {
        result[k].x = f.x + (result[k].x - f.x) * widthScale - depthShift;
      }
    }
  }

  return result;
}

function dashPose(f: Fighter): Pose {
  const backward = f.dashDir * f.face < 0;
  const target = baseFrame(
    { x: backward ? -6 : 4, y: -82 },
    backward ? -16 : 34,
    { x: backward ? 26 : 28, y: backward ? -8 : -10 },
    { x: backward ? -28 : -30, y: backward ? -14 : -22 },
    { x: 26, y: -16 },
    { x: -24, y: 12 },
    0,
    backward ? 0.1 : 0.24
  );
  target.spineBend = backward ? -12 : 14;
  target.squash = 0.94;
  if (backward) {
    target.handA = { x: 28, y: -20 };
    target.handB = { x: 10, y: -6 };
  }
  const progress = clamp(1 - f.dash / Math.max(0.01, f.dashTotal), 0, 1);
  const weight = smoothstep(0, 0.18, progress) * (1 - smoothstep(0.75, 1, progress));
  return solveAttackFrame(f, mixFrames(styleReadyFrame(f.style), target, weight), 0);
}

function crouchPose(f: Fighter, phase: number): Pose {
  const breathe = Math.sin(phase * 3.0) * 1.2;
  const crouch = baseFrame(
    { x: 0, y: -56 + breathe * 0.5 },
    16,
    { x: 34, y: -5 },
    { x: -36, y: -5 },
    { x: 32, y: -10 + breathe },
    { x: -20, y: -6 - breathe }
  );
  crouch.legSideA = -1;
  crouch.legSideB = -1;
  crouch.squash = 0.88;
  crouch.spineBend = 10;
  return solveAttackFrame(f, crouch, 0);
}

function evadePose(f: Fighter): Pose {
  const dur = Math.max(0.1, f.evadeDuration || 0.34);
  const progress = clamp(f.evadeT / dur, 0, 1);
  if (f.evade === 'sidestep') {
    const weave = Math.sin(progress * Math.PI);
    const slip = baseFrame(
      { x: -2, y: -82 + weave * 14 },
      -8 * weave,
      { x: 30, y: -5 },
      { x: -32, y: -5 },
      { x: 34, y: -22 },
      { x: -26, y: -12 }
    );
    slip.turn = weave * 14;
    slip.squash = 1 - weave * 0.08;
    return solveAttackFrame(f, slip, 0);
  }

  // Forward or backward roll
  const forward = f.evade === 'rollForward';
  const tucked = baseFrame(
    { x: 0, y: -42 },
    forward ? 28 : -24,
    { x: 18, y: -10 },
    { x: -16, y: -12 },
    { x: 20, y: 12 },
    { x: -14, y: 12 }
  );
  tucked.squash = 0.82;
  tucked.spineBend = 18;
  const g = solveAttackFrame(f, tucked, 0);
  const pivot = { ...g.hip };
  const rot = (forward ? 1 : -1) * f.face * Math.PI * 2 * smoothstep(0, 1, progress);
  for (const k of [
    'hip',
    'waist',
    'chest',
    'neck',
    'head',
    'sa',
    'sb',
    'ea',
    'eb',
    'handA',
    'handB',
    'ka',
    'kb',
    'footA',
    'footB',
  ] as const) {
    const rel = { x: g[k].x - pivot.x, y: g[k].y - pivot.y };
    const r = rotV(rel, rot);
    g[k] = {
      x: pivot.x + r.x,
      y: Math.min(FLOOR_Y - 4, pivot.y + r.y),
    };
  }
  g.headTilt += rot * f.face;
  return g;
}

function landingPose(f: Fighter): Pose {
  const weight = clamp(f.land / 0.2, 0, 1);
  const crouch = baseFrame(
    { x: 0, y: -55 },
    24,
    { x: 40, y: -5 },
    { x: -40, y: -5 },
    { x: 22, y: -10 },
    { x: -19, y: 9 }
  );
  crouch.legSideA = -1;
  crouch.legSideB = -1;
  crouch.squash = 0.86;
  crouch.spineBend = 16;
  return solveAttackFrame(f, mixFrames(styleReadyFrame(f.style), crouch, smoothstep(0, 1, weight)), 0);
}

function airbornePose(f: Fighter): Pose {
  let data = baseFrame(
    { x: 0, y: -87 },
    -5,
    { x: 30, y: -39 },
    { x: -28, y: -28 },
    { x: 29, y: -20 },
    { x: 6, y: -4 },
    0.3,
    0.5
  );
  data.spineBend = f.vy > 0 ? 10 : -8;
  if (
    ['launch', 'fall', 'ko', 'head', 'twist', 'body', 'stagger'].includes(f.reaction) &&
    f.stun > 0
  ) {
    const t = smoothstep(0, 0.14, f.reactionT);
    const fallMix =
      f.vy < -120 && (f.knockdown || f.reaction === 'fall' || f.reaction === 'ko')
        ? smoothstep(-120, -440, f.vy)
        : 0;
    const launchStretch = baseFrame(
      { x: -2, y: -86 },
      -34,
      { x: 22, y: 14 },
      { x: -8, y: 16 },
      { x: 26, y: -28 },
      { x: -24, y: 10 },
      0.16,
      0.24
    );
    launchStretch.spineBend = -10;
    launchStretch.squash = 1.08;
    launchStretch.headTilt = -0.28;

    const backFall = baseFrame(
      { x: -2, y: -64 },
      -68,
      { x: 58, y: -6 },
      { x: 42, y: -8 },
      { x: -28, y: -10 },
      { x: 18, y: -22 },
      0.2,
      0.25
    );
    backFall.spineBend = -6;
    backFall.squash = 1.05;
    backFall.headTilt = -0.34;

    const recoil = mixFrames(launchStretch, backFall, fallMix);
    data = mixFrames(data, recoil, t);
  }
  const g = solveAttackFrame(f, data, 0);
  if (f.evade === 'backflip') {
    const pivot = { ...g.hip };
    const progress = smoothstep(0, 0.65, f.evadeT);
    const rot = -f.face * Math.PI * 2 * progress;
    for (const k of [
      'hip',
      'waist',
      'chest',
      'neck',
      'head',
      'sa',
      'sb',
      'ea',
      'eb',
      'handA',
      'handB',
      'ka',
      'kb',
      'footA',
      'footB',
    ] as const) {
      const rel = { x: g[k].x - pivot.x, y: g[k].y - pivot.y };
      const r = rotV(rel, rot);
      g[k] = { x: pivot.x + r.x, y: pivot.y + r.y };
    }
    g.headTilt += rot * f.face;
  }
  return g;
}

function thrownPose(f: Fighter): Pose {
  const dir = f.throwDir || -f.face || 1;
  const t = clamp(f.throwProgress, 0, 1);
  const arcT = smoothstep(0.24, 0.74, t);
  const rot = -dir * arcT * (Math.PI * 0.5);
  const bow = Math.sin(arcT * Math.PI);

  const hip: Vec2 = { x: f.x, y: FLOOR_Y - f.y + lerp(-78, -7, arcT) };
  const waist: Vec2 = { x: hip.x - dir * bow * 15, y: hip.y - lerp(26, 24, arcT) };
  const chest: Vec2 = { x: hip.x - dir * bow * 22, y: hip.y - lerp(52, 48, arcT) };
  const neck: Vec2 = { x: chest.x + dir * bow * 4, y: chest.y - lerp(9, 12, arcT) };
  const head: Vec2 = {
    x: chest.x + dir * (bow * 10 + arcT * 4),
    y: chest.y - lerp(24, 28, arcT),
  };

  const sa: Vec2 = { x: chest.x - dir * 4, y: chest.y + 2 * (1 - arcT) };
  const ea: Vec2 = {
    x: sa.x - dir * lerp(36, -24, arcT * arcT),
    y: sa.y + lerp(4, -22, arcT),
  };
  const handA: Vec2 = {
    x: sa.x - dir * lerp(72, -50, arcT * arcT),
    y: sa.y + lerp(8, -2, arcT),
  };

  const sb: Vec2 = { x: chest.x + dir * 4, y: chest.y + 2 };
  const eb: Vec2 = {
    x: sb.x + dir * lerp(24, 4, arcT),
    y: sb.y - lerp(14, 16, arcT),
  };
  const handB: Vec2 = {
    x: sb.x + dir * lerp(38, 6, arcT),
    y: sb.y - lerp(36, 36, arcT),
  };

  const ka: Vec2 = {
    x: hip.x + dir * (bow * 6 - (1 - arcT) * 8),
    y: hip.y + 38,
  };
  const footA: Vec2 = {
    x: hip.x + dir * (bow * 20 - (1 - arcT) * 16),
    y: hip.y + lerp(70, 75, arcT),
  };
  const kb: Vec2 = {
    x: hip.x + dir * (bow * 12 + (1 - arcT) * 12),
    y: hip.y + 36,
  };
  const footB: Vec2 = {
    x: hip.x + dir * (bow * 26 + (1 - arcT) * 20),
    y: hip.y + lerp(68, 72, arcT),
  };

  const spin = (pt: Vec2): Vec2 => {
    const r = rotV({ x: pt.x - hip.x, y: pt.y - hip.y }, rot);
    return { x: hip.x + r.x, y: hip.y + r.y };
  };

  return {
    hip,
    waist: spin(waist),
    chest: spin(chest),
    neck: spin(neck),
    head: spin(head),
    sa: spin(sa),
    sb: spin(sb),
    ea: spin(ea),
    eb: spin(eb),
    handA: spin(handA),
    handB: spin(handB),
    ka: spin(ka),
    kb: spin(kb),
    footA: spin(footA),
    footB: spin(footB),
    toeA: lerp(-0.15, 0, arcT),
    toeB: lerp(-0.22, 0, arcT),
    extension: 0,
    headTilt: lerp(-0.18, -0.3, arcT),
    squash: 1.04,
    spineBend: -12 * bow,
  };
}

function rawTargetPose(f: Fighter, phase: number): Pose {
  if (f.throwCapturedByUid >= 0) {
    return thrownPose(f);
  }
  if (
    f.y <= 0 &&
    (f.attack < 0 || f.stun > 0) &&
    ['head', 'body', 'twist', 'stagger'].includes(f.reaction)
  ) {
    return recoilPose(f, phase);
  }
  if (f.attack >= 0 && f.stun <= 0) {
    if (f.v1MoveId) {
      const vm = V1_MOVES[f.v1MoveId];
      if (vm) {
        const startupF = getMoveStartupFrames(vm, f.v1AirStarted);
        const totalF = Math.max(4, getMoveTotalFrames(vm, f.v1AirStarted));
        const elapsedF = f.attackT * 60;
        if (vm.hits.length > 1) {
          // Determine active hit sub-window so each hit in a multi-hit chain animates crisply
          const boundaries: number[] = [0];
          for (let i = 0; i < vm.hits.length - 1; i++) {
            const g0 = vm.hits[i];
            const g1 = vm.hits[i + 1];
            const b =
              g0.event === 'grappleCapture'
                ? startupF + g0.toF + 0.5
                : startupF + (g0.toF + g1.fromF) * 0.5 + 0.5;
            boundaries.push(b);
          }
          boundaries.push(totalF);
          let idx = vm.hits.length - 1;
          for (let i = 0; i < vm.hits.length; i++) {
            if (elapsedF < boundaries[i + 1]) {
              idx = i;
              break;
            }
          }
          const startF = boundaries[idx];
          const endF = Math.max(startF + 2, boundaries[idx + 1]);
          let overrideT = clamp((elapsedF - startF) / (endF - startF), 0, 1);
          if (f.attack === 59 && vm.hits[idx].event === 'grappleSlam') {
            const slamF = startupF + vm.hits[idx].fromF;
            if (elapsedF <= slamF) {
              overrideT = clamp(0.22 + ((elapsedF - startF) / Math.max(1, slamF - startF)) * 0.52, 0.22, 0.74);
            } else {
              overrideT = clamp(0.74 + ((elapsedF - slamF) / Math.max(1, endF - slamF)) * 0.26, 0.74, 1);
            }
          }
          return attackPose(f, (endF - startF) / 60, overrideT);
        }
        return attackPose(f, totalF / 60);
      }
    }
    const dur = MOVES[f.attack]?.duration ?? 0.25;
    return attackPose(f, dur);
  }
  if ((f.reaction === 'fall' || f.reaction === 'ko') && f.y <= 0) {
    return groundPose(f, solveAttackFrame(f, styleReadyFrame(f.style), 0));
  }
  if (f.y > 0) {
    return airbornePose(f);
  }
  if (f.land > 0) {
    return landingPose(f);
  }
  if (f.evade !== '' && f.evade !== 'backflip') {
    return evadePose(f);
  }
  if (f.dash > 0) {
    return dashPose(f);
  }
  if (f.crouching) {
    return crouchPose(f, phase);
  }
  return locomotionPose(f, phase);
}

export function targetPose(f: Fighter, phase: number): Pose {
  const g = rawTargetPose(f, phase);
  const hScale = f.stats?.heightScale ?? 1;
  if (Math.abs(hScale - 1) > 0.001) {
    const ox = f.x;
    const oy = FLOOR_Y - f.y;
    for (const k of [
      'hip',
      'waist',
      'chest',
      'neck',
      'head',
      'sa',
      'sb',
      'ea',
      'eb',
      'handA',
      'handB',
      'ka',
      'kb',
      'footA',
      'footB',
    ] as const) {
      g[k] = {
        x: ox + (g[k].x - ox) * hScale,
        y: oy + (g[k].y - oy) * hScale,
      };
    }
    const footScale = f.style === 0 ? 1.24 : f.style === 1 ? 1.1 : f.style === 2 ? 1.06 : 0.92;
    g.footA.y = Math.min(g.footA.y, FLOOR_Y - footDrop(g.toeA) * footScale);
    g.footB.y = Math.min(g.footB.y, FLOOR_Y - footDrop(g.toeB) * footScale);
  }
  return g;
}

function enforceLegLengths(g: Pose, f: Fighter): void {
  if (f.throwCapturedByUid >= 0) return;
  if ((f.reaction === 'fall' || f.reaction === 'ko') && f.y <= 0) return;
  const hScale = f.stats?.heightScale ?? 1;
  const legLen = 53 * hScale;
  const footScale = f.style === 0 ? 1.24 : f.style === 1 ? 1.1 : f.style === 2 ? 1.06 : 0.92;

  for (const [kk, fk, tk] of [
    ['ka', 'footA', 'toeA'],
    ['kb', 'footB', 'toeB'],
  ] as const) {
    const footClampedY = Math.min(g[fk].y, FLOOR_Y - footDrop(g[tk]) * footScale);
    const footTarget: Vec2 = { x: g[fk].x, y: footClampedY };
    const dThigh = Math.hypot(g[kk].x - g.hip.x, g[kk].y - g.hip.y);
    const dShin = Math.hypot(footTarget.x - g[kk].x, footTarget.y - g[kk].y);
    const dSpan = Math.hypot(footTarget.x - g.hip.x, footTarget.y - g.hip.y);
    const outOfBounds =
      dThigh > legLen * 1.03 ||
      dShin > legLen * 1.03 ||
      dSpan > legLen * 1.995 ||
      (f.attack < 0 && (dThigh < legLen * 0.9 || dShin < legLen * 0.9));
    if (!outOfBounds) {
      g[fk].y = footClampedY;
      continue;
    }
    const cross =
      (g[kk].x - g.hip.x) * (footTarget.y - g.hip.y) -
      (g[kk].y - g.hip.y) * (footTarget.x - g.hip.x);
    // Keep natural forward knee bend (-f.face) during non-attack transitions so knees never invert mid-lerp
    const allowSweepSide = (f.attack === 8 || f.attack === 72 || f.attack === 74) && kk === 'kb';
    const bendSide =
      f.attack < 0 || !allowSweepSide
        ? -f.face
        : Math.abs(cross) > 4
        ? cross < 0
          ? 1
          : -1
        : -f.face;
    const [kFixed, fFixed] = solveLimbIK(g.hip, footTarget, legLen, bendSide);
    g[kk] = kFixed;
    g[fk] = {
      x: fFixed.x,
      y: Math.min(fFixed.y, FLOOR_Y - footDrop(g[tk]) * footScale),
    };
  }
}

export function resolvePose(f: Fighter, phase: number): Pose {
  const g = targetPose(f, phase);
  if (!f.poseFrom || f.transitionElapsed >= f.transitionDuration) {
    enforceLegLengths(g, f);
    return g;
  }
  const weight = smoothstep(0, f.transitionDuration, f.transitionElapsed);
  const origin: Vec2 = { x: f.x, y: FLOOR_Y - f.y };
  const vecKeys = [
    'hip',
    'waist',
    'chest',
    'neck',
    'head',
    'sa',
    'sb',
    'ea',
    'eb',
    'handA',
    'handB',
    'ka',
    'kb',
    'footA',
    'footB',
  ] as const;

  for (const k of vecKeys) {
    const prev = f.poseFrom[k];
    if (prev) {
      g[k] = lerpV({ x: prev.x + origin.x, y: prev.y + origin.y }, g[k], weight);
    }
  }
  if (typeof f.poseFrom.toeA === 'number') g.toeA = lerpAngle(f.poseFrom.toeA, g.toeA, weight);
  if (typeof f.poseFrom.toeB === 'number') g.toeB = lerpAngle(f.poseFrom.toeB, g.toeB, weight);
  if (typeof f.poseFrom.headTilt === 'number') {
    g.headTilt = lerp(f.poseFrom.headTilt, g.headTilt, weight);
  }
  enforceLegLengths(g, f);
  return g;
}

export function captureTransitionFrom(f: Fighter, pose: Pose, duration: number): void {
  const origin: Vec2 = { x: f.x, y: FLOOR_Y - f.y };
  const rel: Partial<Pose> = {
    toeA: pose.toeA,
    toeB: pose.toeB,
    headTilt: pose.headTilt,
  };
  for (const k of [
    'hip',
    'waist',
    'chest',
    'neck',
    'head',
    'sa',
    'sb',
    'ea',
    'eb',
    'handA',
    'handB',
    'ka',
    'kb',
    'footA',
    'footB',
  ] as const) {
    rel[k] = { x: pose[k].x - origin.x, y: pose[k].y - origin.y };
  }
  f.poseFrom = rel;
  f.transitionElapsed = 0;
  f.transitionDuration = duration;
}
