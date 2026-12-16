import { FLOOR_Y, MOVES } from './constants';
import {
  clamp,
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
}

function baseFrame(
  hip: Vec2 = { x: 0, y: -85 },
  lean = 6,
  fa: Vec2 = { x: 35, y: -5 },
  fb: Vec2 = { x: -38, y: -5 },
  ha: Vec2 = { x: 33, y: -16 },
  hb: Vec2 = { x: 11, y: -6 },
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

  // Contact-plane reach clamping so punches/kicks connect cleanly ON the target instead of sticking past them
  if (f.contactClampDist !== null && extension > 0.25) {
    const spec = MOVES[f.attack];
    const maxReachX = Math.max(28, f.contactClampDist);
    if (spec && !spec.isBackAttack) {
      if (spec.limb === 'hand') {
        if (data.rear) hb.x = Math.min(hb.x, maxReachX);
        else ha.x = Math.min(ha.x, maxReachX);
      } else if (spec.limb === 'foot') {
        if (data.rear) fb.x = Math.min(fb.x, maxReachX);
        else fa.x = Math.min(fa.x, maxReachX);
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

  const armA = solveLimbIK(sa, ha, 39, data.handA.x >= 4 + data.turn ? 1 : -1);
  const armB = solveLimbIK(sb, hb, 39, data.handB.x >= -4 - data.turn ? 1 : -1);
  const legA = solveLimbIK(hip, fa, 53, data.legSideA);
  const legB = solveLimbIK(hip, fb, 53, data.legSideB);

  if (data.sweep) {
    const dir1 = normV({ x: -43, y: -31 });
    const dir2 = normV({ x: 11, y: 52 });
    legB[0] = { x: hip.x + dir1.x * 53, y: hip.y + dir1.y * 53 };
    legB[1] = { x: legB[0].x + dir2.x * 53, y: legB[0].y + dir2.y * 53 };
  }
  if (data.tuck) {
    // Crisp tucked trailing leg (knee angled forward/down ~75deg, shin folded back — matches screenshot 7)
    const dir1 = normV({ x: 16, y: 44 });
    const dir2 = normV({ x: -46, y: 12 });
    legB[0] = { x: hip.x + dir1.x * 48, y: hip.y + dir1.y * 48 };
    legB[1] = { x: legB[0].x + dir2.x * 46, y: legB[0].y + dir2.y * 46 };
  }
  if (data.knee) {
    const dir1 = normV({ x: 51, y: -14.4 });
    const dir2 = normV({ x: -37, y: 38 });
    legA[0] = { x: hip.x + dir1.x * 53, y: hip.y + dir1.y * 53 };
    legA[1] = { x: legA[0].x + dir2.x * 53, y: legA[0].y + dir2.y * 53 };
  }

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

function getAttackFrames(id: number): [AttackFrameData, AttackFrameData, AttackFrameData] {
  const ready = baseFrame();
  const chamber = cloneFrame(ready);
  const impact = cloneFrame(ready);

  switch (id) {
    // Punches & Forward Lunges (matches screenshots 2 & 8: front knee bent ~110° forward, back support leg straight & braced behind!)
    case 0:
    case 1:
    case 7:
    case 10: {
      chamber.hip = { x: -7, y: id !== 10 ? -84 : -72 };
      chamber.lean = -8;
      chamber.spineBend = -10;
      chamber.squash = 0.94;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: 6, y: -14 };
      chamber.handB = { x: -10, y: 0 };

      impact.hip = { x: 8, y: id !== 10 ? -79 : -62 };
      impact.lean = id !== 10 ? 22 : 30;
      impact.spineBend = 14;
      impact.headTilt = 0.14;
      impact.turn = id === 1 ? 10 : 5;
      impact.footA = { x: 40, y: -5 };
      impact.footB = { x: -56, y: -5 }; // Straight braced rear leg!
      impact.handA = { x: 78, y: id !== 10 ? -15 : 6 };
      impact.handB = { x: 14, y: -17 };
      impact.toeB = 0.22;
      impact.straight = true;

      if (id === 1) {
        impact.rear = true;
        impact.handB = { x: 79, y: -10 };
        impact.handA = { x: 18, y: -23 };
        chamber.handB = { x: -16, y: -8 };
      }
      if (id === 7) {
        impact.lean = 26;
        impact.spineBend = 18;
      }
      break;
    }
    case 2: {
      chamber.hip = { x: -9, y: -84 };
      chamber.lean = -12;
      chamber.spineBend = -14;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -46, y: -5 };
      chamber.handA = { x: -28, y: 4 };
      chamber.handB = { x: 20, y: -23 };

      impact.hip = { x: 8, y: -78 };
      impact.lean = 24;
      impact.spineBend = 16;
      impact.turn = 14;
      impact.footA = { x: 39, y: -5 };
      impact.footB = { x: -55, y: -5 };
      impact.handA = { x: 70, y: -7 };
      impact.handB = { x: 16, y: -23 };
      impact.toeB = 0.25;
      break;
    }
    case 6: {
      chamber.hip = { x: -6, y: -60 };
      chamber.lean = 26;
      chamber.spineBend = -16;
      chamber.squash = 0.87;
      chamber.footA = { x: 34, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: 16, y: 31 };

      impact.hip = { x: 7, y: -96 };
      impact.lean = -8;
      impact.spineBend = 16;
      impact.headTilt = -0.18;
      impact.squash = 1.07;
      impact.footA = { x: 34, y: -5 };
      impact.footB = { x: -34, y: -5 };
      impact.handA = { x: 64, y: -42 };
      impact.handB = { x: 19, y: -16 };
      impact.toeB = 0.22;
      break;
    }
    // Standing Kicks (matches screenshot 3: planted support leg stands straight & firm ~172°!)
    case 3:
    case 4:
    case 5: {
      chamber.hip = { x: -4, y: -99 };
      chamber.lean = -10;
      chamber.spineBend = -6;
      chamber.footA = { x: 34, y: -95 };
      chamber.footB = { x: -10, y: -5 };
      chamber.handA = { x: 25, y: -18 };

      impact.hip = { x: -4, y: -103 };
      impact.lean = id === 3 ? -20 : -30;
      impact.spineBend = 10;
      impact.headTilt = -0.08;
      impact.footA = { x: 96, y: id === 3 ? -96 : id === 4 ? -118 : -104 };
      impact.footB = { x: -11, y: -5 }; // Straight vertical pillar support leg
      impact.handA = { x: -19, y: 4 };
      impact.handB = { x: 29, y: -22 };
      impact.toeA = id === 3 ? -0.08 : -0.25;
      impact.toeB = -0.05;
      if (id === 4) {
        chamber.footA = { x: 28, y: -112 };
        impact.turn = 16;
        impact.rear = true;
        impact.footB = { ...impact.footA };
        impact.footA = { x: -11, y: -5 };
        impact.toeB = -0.25;
        impact.toeA = -0.05;
      }
      break;
    }
    case 8: {
      chamber.hip = { x: -12, y: -54 };
      chamber.lean = -6;
      chamber.squash = 0.85;
      chamber.footA = { x: 16, y: -17 };
      chamber.footB = { x: -40, y: -5 };

      impact.hip = { x: -16, y: -32 };
      impact.lean = -24;
      impact.spineBend = 14;
      impact.footA = { x: 82, y: -5 };
      impact.footB = { x: -25, y: -5 };
      impact.handA = { x: -28, y: 73 };
      impact.handB = { x: 45, y: -5 };
      impact.toeA = 0;
      impact.legSideB = 1;
      break;
    }
    // Flying Kick (matches screenshot 7: tucked lower rear leg beneath hip, straight horizontal kick)
    case 9: {
      const r = baseFrame({ x: 0, y: -76 }, -8, { x: 29, y: -40 }, { x: -27, y: -27 });
      const c = baseFrame(
        { x: -4, y: -64 },
        -18,
        { x: 29, y: -88 },
        { x: -24, y: -32 },
        { x: 30, y: -20 },
        { x: -15, y: 12 }
      );
      c.spineBend = -10;
      const imp = baseFrame(
        { x: 0, y: -62 },
        -26,
        { x: 102, y: -65 },
        { x: -20, y: -22 },
        { x: 34, y: -12 },
        { x: -44, y: 12 },
        -0.08,
        0.45
      );
      imp.tuck = true;
      imp.spineBend = 10;
      return [r, c, imp];
    }
    case 11: {
      const r = baseFrame({ x: 0, y: -82 }, 0, { x: 26, y: -49 }, { x: -24, y: -5 });
      const c = baseFrame({ x: -4, y: -76 }, 10, { x: 27, y: -84 }, { x: -25, y: 8 });
      c.spineBend = -12;
      const imp = baseFrame(
        { x: 12, y: -77 },
        12,
        { x: 6, y: -68 },
        { x: -16, y: 27 },
        { x: -18, y: 2 },
        { x: 30, y: -26 },
        0.55,
        0.6
      );
      imp.knee = true;
      imp.spineBend = 16;
      return [r, c, imp];
    }
    case 12: {
      const c = baseFrame(
        { x: -4, y: -100 },
        -12,
        { x: 29, y: -115 },
        { x: -12, y: -5 },
        { x: 26, y: -22 },
        { x: 14, y: -11 }
      );
      c.spineBend = -10;
      const imp = baseFrame(
        { x: -4, y: -103 },
        -38,
        { x: 64, y: -182 },
        { x: -12, y: -5 },
        { x: -45, y: 17 },
        { x: 31, y: -24 },
        -0.64,
        -0.12
      );
      imp.spineBend = 16;
      return [ready, c, imp];
    }
    case 13: {
      const r = baseFrame({ x: 0, y: -76 }, -8, { x: 25, y: -35 }, { x: -32, y: -30 });
      const c = baseFrame(
        { x: -6, y: -65 },
        -26,
        { x: 38, y: -85 },
        { x: -26, y: -34 },
        { x: 24, y: -20 },
        { x: -30, y: 12 }
      );
      c.spineBend = -14;
      const imp = baseFrame(
        { x: 0, y: -65 },
        -52,
        { x: 103, y: -66 },
        { x: -24, y: -34 },
        { x: 46, y: -15 },
        { x: -55, y: 5 },
        -0.05,
        0.45
      );
      imp.tuck = true;
      imp.spineBend = 16;
      return [r, c, imp];
    }
    case 14: {
      const c = baseFrame(
        { x: -6, y: -84 },
        -16,
        { x: 30, y: -5 },
        { x: -42, y: -5 },
        { x: -8, y: -27 },
        { x: 13, y: -18 }
      );
      c.spineBend = -12;
      const imp = baseFrame(
        { x: 10, y: -79 },
        28,
        { x: 39, y: -5 },
        { x: -52, y: -5 },
        { x: 32, y: -27 },
        { x: 3, y: -15 }
      );
      imp.turn = 14;
      imp.spineBend = 18;
      return [ready, c, imp];
    }
    case 15: {
      const c = baseFrame(
        { x: -10, y: -78 },
        -16,
        { x: 33, y: -5 },
        { x: -44, y: -5 },
        { x: -3, y: 12 },
        { x: -10, y: 16 }
      );
      c.spineBend = -16;
      c.squash = 0.9;
      const imp = baseFrame(
        { x: 12, y: -79 },
        30,
        { x: 42, y: -5 },
        { x: -56, y: -5 },
        { x: 78, y: -12 },
        { x: 66, y: 3 }
      );
      imp.straight = true;
      imp.turn = 5;
      imp.spineBend = 20;
      return [ready, c, imp];
    }
    case 16: {
      const r = baseFrame({ x: 0, y: -77 }, -8, { x: 20, y: -32 }, { x: -28, y: -20 });
      const c = baseFrame(
        { x: 0, y: -68 },
        25,
        { x: 26, y: -105 },
        { x: -25, y: -44 },
        { x: -42, y: -12 },
        { x: 28, y: 8 }
      );
      const imp = baseFrame(
        { x: 4, y: -60 },
        -38,
        { x: 103, y: -85 },
        { x: -24, y: -30 },
        { x: -37, y: 14 },
        { x: 25, y: -28 },
        -0.15,
        0.4
      );
      imp.tuck = true;
      imp.spineBend = 18;
      return [r, c, imp];
    }
    case 17: {
      const r = baseFrame({ x: 0, y: -70 }, -8, { x: 20, y: -47 }, { x: -22, y: -40 });
      const c = baseFrame(
        { x: 0, y: -70 },
        -25,
        { x: 34, y: -168 },
        { x: -36, y: -47 },
        { x: -32, y: 16 },
        { x: 23, y: -28 }
      );
      c.spineBend = -16;
      const imp = baseFrame(
        { x: 8, y: -65 },
        38,
        { x: 62, y: 17 },
        { x: -35, y: -44 },
        { x: -38, y: 4 },
        { x: 25, y: -25 },
        0.75,
        0.3
      );
      imp.tuck = true;
      imp.spineBend = 20;
      return [r, c, imp];
    }
    // NEW Move 18: Back Kick (matches screenshots 4 & 5: planted straight support leg, low forward-pitched torso, rear leg snapping straight backward!)
    case 18: {
      const r = baseFrame({ x: 0, y: -86 }, 14, { x: 16, y: -5 }, { x: -24, y: -5 });
      const c = baseFrame(
        { x: 0, y: -88 },
        34,
        { x: -26, y: -56 },
        { x: 12, y: -5 },
        { x: 24, y: -10 },
        { x: -8, y: 14 }
      );
      c.spineBend = -8;
      c.legSideA = -1;
      const imp = baseFrame(
        { x: 2, y: -86 },
        58,
        { x: -96, y: -82 },
        { x: 16, y: -5 },
        { x: 28, y: 8 },
        { x: -16, y: 22 },
        0.15,
        0
      );
      imp.backKick = true;
      imp.legSideA = -1;
      imp.legSideB = -1;
      imp.spineBend = -6;
      return [r, c, imp];
    }
  }
  return [ready, chamber, impact];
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
    f.evade === ''
  );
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
  const guarded = f.guard || f.retreat > 0 || Math.abs(f.x - other.x) < 195;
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
    m.state = state;
    m.face = f.face;
    m.cycle = 0;
    m.blend = 0;
    const width = state === 'guard' ? 40 : state === 'retreat' ? 28 : state === 'stand' ? 14 : 18;
    m.feet = [
      { x: f.x + f.face * width, y: FLOOR_Y - 5 },
      { x: f.x - f.face * width, y: FLOOR_Y - 5 },
    ];
    m.swing = [false, false];
  }

  m.blend = Math.min(1, m.blend + dt * 8);
  if (!moving) {
    m.angles = [0, 0];
    return;
  }

  const cycleLength = state === 'retreat' ? 72 : backward ? 88 : 128;
  m.cycle += Math.abs(dx) / cycleLength;
  m.direction = Math.sign(f.vx);

  for (let i = 0; i < 2; i++) {
    const offset = i === 0 ? 0.5 : 0.0;
    const phase = (m.cycle + offset) % 1.0;
    const swing = state === 'retreat' ? phase < 0.48 : phase >= 0.6;
    const t = state === 'retreat' ? phase / 0.48 : (phase - 0.6) / 0.4;

    if (swing) {
      if (!m.swing[i]) {
        m.start[i] = { ...m.feet[i] };
        const ahead =
          state === 'retreat'
            ? (i === 0 ? 28 : -28) * f.face
            : m.direction * cycleLength * 0.3;
        const remaining = cycleLength * (state === 'retreat' ? 0.48 : 0.4);
        m.end[i] = { x: f.x + m.direction * remaining + ahead, y: FLOOR_Y - 5 };
      }
      m.swing[i] = true;
      const eased = smoothstep(0, 1, t);
      m.feet[i] = lerpV(m.start[i], m.end[i], eased);
      m.feet[i].y -= Math.sin(Math.PI * t) * (state === 'retreat' ? 11 : backward ? 22 : 28);
      m.angles[i] = (backward ? -0.2 : 0.24) * Math.sin(Math.PI * t);
    } else {
      if (m.swing[i]) {
        m.feet[i] = { ...m.end[i] };
        m.swing[i] = false;
      }
      m.feet[i].y = FLOOR_Y - 5;
      m.angles[i] = 0;
    }
  }
}

function readyPose(f: Fighter, phase: number): Pose {
  const bob = Math.sin(phase * 2.5) * 1.1;
  const breathe = Math.sin(phase * 2.5 - 0.5) * 1.4;
  // Style-distinct combat stance height & width
  const stanceHipY = f.style === 0 ? -74 : f.style === 1 ? -79 : f.style === 2 ? -72 : -76;
  const stanceWidth = f.style === 0 ? 44 : f.style === 1 ? 36 : f.style === 2 ? 42 : 40;
  const recoilShift = f.guardRecoil * -14;

  const hipLocal: Vec2 = { x: recoilShift * 0.4, y: stanceHipY + bob };
  const { waist, chest, neck, head } = buildSpine(
    hipLocal,
    0.11 - f.guardRecoil * 0.25,
    5 + breathe * 0.5,
    1.0,
    0.05
  );
  const sa: Vec2 = { x: chest.x + 10, y: chest.y };
  const sb: Vec2 = { x: chest.x - 10, y: chest.y };
  const aa = solveLimbIK(sa, { x: chest.x + 56, y: chest.y + 4 + breathe }, 39, 1);
  const ab = solveLimbIK(sb, { x: chest.x - 22, y: chest.y - 12 - breathe }, 39, -1);
  const la = solveLimbIK(hipLocal, { x: stanceWidth, y: -5 }, 53, -1);
  const lb = solveLimbIK(hipLocal, { x: -stanceWidth - 6, y: -5 }, 53, -1);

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
    headTilt: 0.05,
    squash: 1,
    spineBend: 5,
  };
}

function locomotionPose(f: Fighter, phase: number): Pose {
  if (f.motion?.state === 'guard') {
    return readyPose(f, phase);
  }
  const m = f.motion ?? createMotion(f);
  const state = m.state;
  const moving = state === 'forward' || state === 'backward' || state === 'retreat';
  const guard = state === 'guard' || state === 'retreat' || f.guard;
  const bob = moving ? Math.sin(m.cycle * Math.PI * 2 * 2) * 2.2 : Math.sin(phase * 2.4) * 0.9;
  let height =
    guard ? 84 : state === 'backward' ? 99 : state === 'stand' ? 105 : state === 'rest' ? 102 : 95;

  for (const foot of m.feet) {
    if (foot.y >= FLOOR_Y - 5.1) {
      const horiz = Math.min(Math.abs(foot.x - f.x), 100);
      height = Math.min(height, Math.sqrt(105.8 * 105.8 - horiz * horiz) + 5);
    }
  }

  const hip: Vec2 = { x: f.x, y: FLOOR_Y - height + bob };
  for (const foot of m.feet) {
    const horiz = Math.min(Math.abs(foot.x - f.x), 105.7);
    hip.y = Math.max(hip.y, foot.y - Math.sqrt(105.8 * 105.8 - horiz * horiz));
  }

  const leanBase =
    state === 'forward'
      ? 7.5
      : state === 'backward'
      ? -3.5
      : state === 'retreat'
      ? -11.0
      : state === 'rest'
      ? Math.sin(phase * 0.9) * 1.5
      : 0;
  const leanRad = ((leanBase + f.springChestLag * 0.45) * Math.PI) / 180;
  const spineBend = moving ? (state === 'forward' ? 8 : -4) : Math.sin(phase * 2.2) * 2 + 2;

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
      : { x: sa.x + f.face * 8, y: sa.y + 71 };
  let handB: Vec2 =
    state === 'stand'
      ? { x: sb.x - f.face * 5, y: sb.y + 75.7 }
      : { x: sb.x - f.face * 8, y: sb.y + 70 };

  if (moving) {
    const swing = Math.sin(m.cycle * Math.PI * 2) * 26;
    handA.x -= swing * f.face;
    handB.x += swing * f.face;
    handA.y -= Math.abs(swing) * 0.28;
    handB.y -= Math.abs(swing) * 0.28;
  }
  if (guard) {
    const breathe = Math.sin(phase * 3.1) * 2;
    const gPush = f.guardRecoil * -14 * f.face;
    handA = { x: chest.x + f.face * 36 + gPush, y: chest.y - 18 + breathe };
    handB = { x: chest.x + f.face * 10 + gPush * 0.6, y: chest.y - 5 - breathe };
  }

  const armA = solveLimbIK(sa, handA, 38, f.face);
  const armB = solveLimbIK(sb, handB, 38, f.face);
  // Both knees always bend forward (-f.face)!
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
    footA: m.feet[0],
    footB: m.feet[1],
    toeA: m.angles[0],
    toeB: m.angles[1],
    extension: 0,
    headTilt: 0.04,
    squash: 1,
    spineBend,
  };
}

/**
 * Expressive hit reaction (matches screenshots 3, 4 & 8:
 * chest kick -> C-curve arch back; gut/back kick -> forward hunch & knee buckle!).
 */
function recoilPose(f: Fighter, phase: number): Pose {
  const g = readyPose(f, phase);
  const t = f.reactionT;
  const amount = smoothstep(0, 0.05, t) * Math.exp(-Math.max(0, t - 0.05) * 5.2);
  const follow = smoothstep(0.02, 0.11, t) * Math.exp(-Math.max(0, t - 0.11) * 4.5);
  const body = f.reaction === 'body';

  g.hip.x += -f.face * (body ? 12 : 6) * follow;
  g.hip.y += (body ? 14 : 6) * follow;
  g.waist.x += f.face * (body ? 12 : -12) * amount;
  g.waist.y += (body ? 10 : 2) * amount;
  g.chest.x += f.face * (body ? 28 : -24) * amount;
  g.chest.y += body ? 16 * amount : 4 * follow;
  g.neck.x += f.face * (body ? 33 : -29) * amount;
  g.neck.y += body ? 17 * amount : 3 * follow;
  g.head.x += f.face * (body ? 39 : -38) * amount;
  g.head.y += body ? 20 * amount : 1;
  g.headTilt = (body ? 0.52 : -0.58) * amount;

  g.sa = { x: g.chest.x + f.face * 4, y: g.chest.y };
  g.sb = { x: g.chest.x - f.face * 4, y: g.chest.y + 3 };
  const ha: Vec2 = {
    x: g.chest.x + f.face * (body ? 16 : 24),
    y: g.chest.y + (body ? 16 : -24),
  };
  const hb: Vec2 = { x: g.chest.x - f.face * 10, y: g.chest.y + (body ? 24 : 2) };
  g.footB.x -= f.face * 14 * follow;

  const armA = solveLimbIK(g.sa, ha, 38, f.face);
  const armB = solveLimbIK(g.sb, hb, 38, f.face);
  g.ea = armA[0];
  g.handA = armA[1];
  g.eb = armB[0];
  g.handB = armB[1];
  g.ka = solveLimbIK(g.hip, g.footA, 53, -f.face)[0];
  g.kb = solveLimbIK(g.hip, g.footB, 53, -f.face)[0];
  return g;
}

/**
 * Downed Pose: Flattens the entire body horizontally onto the floor (one straight line + head),
 * matching the downed fighter in the reference screenshot!
 */
function groundPose(f: Fighter, base: Pose): Pose {
  const t = f.reactionT;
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

  if (f.reaction !== 'ko' && t > 0.78) {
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
    const rise = smoothstep(0.78, 1.12, t);
    for (const k of keys) {
      const pt = { x: f.x + kneel[k].x * f.face, y: FLOOR_Y + kneel[k].y };
      (down[k as keyof Pose] as Vec2) = lerpV(down[k as keyof Pose] as Vec2, pt, rise);
    }
    if (t > 1.12) {
      const up = readyPose(f, 0);
      const standMix = smoothstep(1.12, 1.55, t);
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

/**
 * Snappy 5-phase martial arts strike timing:
 * 0.00 - 0.16: Fast coil anticipation
 * 0.16 - 0.34: Explosive 2-3 frame snap (easeOutQuint)
 * 0.34 - 0.56: Crisp impact extension
 * 0.56 - 0.78: Follow-through recoil
 * 0.78 - 1.00: Elastic guard recovery
 */
function attackPose(f: Fighter, duration: number): Pose {
  const keys = getAttackFrames(f.attack);
  const t = clamp(f.attackT / Math.max(0.05, duration), 0, 1);

  let data: AttackFrameData;
  if (t < 0.16) {
    data = mixFrames(keys[0], keys[1], smoothstep(0, 0.16, t));
  } else if (t < 0.34) {
    data = mixFrames(keys[1], keys[2], easeOutQuint((t - 0.16) / 0.18));
  } else if (t < 0.56) {
    data = cloneFrame(keys[2]);
  } else if (t < 0.78) {
    data = mixFrames(keys[2], keys[1], smoothstep(0.56, 0.78, t));
  } else {
    data = mixFrames(keys[1], keys[0], smoothstep(0.78, 1.0, t));
  }

  const extension = smoothstep(0.16, 0.34, t) * (1 - smoothstep(0.56, 0.82, t));
  data.rear = keys[2].rear;
  data.straight = keys[2].straight;
  data.knee = keys[2].knee;
  data.tuck = keys[2].tuck;
  data.sweep = keys[2].sweep;
  data.backKick = keys[2].backKick;

  const result = solveAttackFrame(f, data, extension);
  if (
    (keys[2].straight || keys[2].knee || keys[2].tuck || keys[2].sweep) &&
    extension < 0.999
  ) {
    const relaxed = cloneFrame(data);
    relaxed.straight = false;
    relaxed.knee = false;
    relaxed.tuck = false;
    relaxed.sweep = false;
    const loose = solveAttackFrame(f, relaxed, extension);
    for (const k of ['ea', 'eb', 'handA', 'handB', 'ka', 'footA', 'kb', 'footB'] as const) {
      result[k] = lerpV(loose[k], result[k], extension);
    }
  }

  if (f.attack === 16 && t < 0.3) {
    const spin = Math.cos(Math.PI * 2 * smoothstep(0, 0.3, t));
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
      result[k].x = f.x + (result[k].x - f.x) * spin;
    }
  }
  return result;
}

function dashPose(f: Fighter): Pose {
  const backward = f.dashDir * f.face < 0;
  const target = baseFrame(
    { x: backward ? -8 : 6, y: -74 },
    backward ? -18 : 48,
    { x: 35, y: -5 },
    { x: -58, y: -14 },
    { x: 33, y: -17 },
    { x: -34, y: 18 }
  );
  target.spineBend = backward ? -14 : 18;
  target.squash = 0.92;
  if (backward) {
    target.handA = { x: 29, y: -21 };
    target.handB = { x: 11, y: -5 };
  }
  const progress = clamp(1 - f.dash / Math.max(0.01, f.dashTotal), 0, 1);
  const weight = smoothstep(0, 0.18, progress) * (1 - smoothstep(0.75, 1, progress));
  return solveAttackFrame(f, mixFrames(baseFrame(), target, weight), 0);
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
  return solveAttackFrame(f, mixFrames(baseFrame(), crouch, smoothstep(0, 1, weight)), 0);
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
    ['launch', 'ko', 'head', 'twist', 'body', 'stagger'].includes(f.reaction) &&
    f.stun > 0
  ) {
    const t = smoothstep(0, 0.12, f.reactionT);
    const recoil = baseFrame(
      { x: -6, y: -68 },
      -46,
      { x: 50, y: -18 },
      { x: -38, y: -12 },
      { x: -45, y: 16 },
      { x: 25, y: -35 },
      0.35,
      -0.35
    );
    recoil.spineBend = -22;
    recoil.headTilt = -0.4;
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

export function targetPose(f: Fighter, phase: number): Pose {
  if (
    f.y <= 0 &&
    (f.attack < 0 || f.stun > 0) &&
    ['head', 'body', 'twist', 'stagger'].includes(f.reaction)
  ) {
    return recoilPose(f, phase);
  }
  if (f.attack >= 0 && f.stun <= 0) {
    return attackPose(f, MOVES[f.attack].duration);
  }
  if ((f.reaction === 'fall' || f.reaction === 'ko') && f.y <= 0) {
    return groundPose(f, solveAttackFrame(f, baseFrame(), 0));
  }
  if (f.y > 0) {
    return airbornePose(f);
  }
  if (f.land > 0) {
    return landingPose(f);
  }
  if (f.dash > 0) {
    return dashPose(f);
  }
  return locomotionPose(f, phase);
}

export function resolvePose(f: Fighter, phase: number): Pose {
  const g = targetPose(f, phase);
  if (!f.poseFrom || f.transitionElapsed >= f.transitionDuration) {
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
  g.footA.y = Math.min(g.footA.y, FLOOR_Y - footDrop(g.toeA));
  g.footB.y = Math.min(g.footB.y, FLOOR_Y - footDrop(g.toeB));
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
