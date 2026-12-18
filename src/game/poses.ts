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
  ha: Vec2 = { x: 29, y: -18 },
  hb: Vec2 = { x: 17, y: -16 },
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
  let leanDeg = data.lean;
  const spec = MOVES[f.attack];
  const hScale = f.stats?.heightScale ?? 1;
  const maxReachX = f.contactClampDist !== null ? f.contactClampDist / hScale : null;

  // In melee range, keep the torso back enough so straight punches extend cleanly onto the opponent's face instead of collapsing into an elbow
  if (maxReachX !== null && spec && !spec.isBackAttack && spec.limb === 'hand' && !spec.isElbow) {
    const estAngle = (leanDeg * Math.PI) / 180;
    const estChestX = hip.x + Math.sin(estAngle) * 56;
    const shoulderOffset = data.rear ? -4 - data.turn : 4 + data.turn;
    const estShoulderX = estChestX + shoulderOffset;
    const desiredRoom = data.straight ? 70 : 48;
    if (maxReachX < estShoulderX + desiredRoom) {
      const pull = clamp(estShoulderX + desiredRoom - maxReachX, 0, data.straight ? 40 : 22);
      hip.x -= pull * 0.72;
      leanDeg = Math.max(-14, leanDeg - pull * 0.34);
    }
  }

  const angle = (leanDeg * Math.PI) / 180;
  const { waist, chest, neck, head } = buildSpine(
    hip,
    angle,
    data.spineBend,
    data.squash,
    data.headTilt
  );

  // Rotate the striking shoulder forward when throwing rear-hand punches
  const twist = spec?.limb === 'hand' && data.rear ? -data.turn : data.turn;
  const sa: Vec2 = { x: chest.x + 4 + twist, y: chest.y };
  const sb: Vec2 = { x: chest.x - 4 - twist, y: chest.y + 3 };
  let ha: Vec2 = { x: chest.x + data.handA.x, y: chest.y + data.handA.y };
  let hb: Vec2 = { x: chest.x + data.handB.x, y: chest.y + data.handB.y };
  let fa = constrainFoot(data.footA, data.toeA, f.y);
  let fb = constrainFoot(data.footB, data.toeB, f.y);

  // Contact-plane reach clamping so punches/kicks connect cleanly ON the target instead of sticking past them
  if (maxReachX !== null && spec && !spec.isBackAttack) {
    if (spec.limb === 'hand') {
      if (spec.isElbow) {
        ha.x = Math.min(ha.x, Math.max(sa.x + 8, maxReachX + 10));
        hb.x = Math.min(hb.x, maxReachX);
      } else if (data.rear) {
        hb.x = Math.min(hb.x, Math.max(sb.x + 34, maxReachX));
        ha.x = Math.min(ha.x, maxReachX - 6);
      } else {
        ha.x = Math.min(ha.x, Math.max(sa.x + 34, maxReachX));
        hb.x = Math.min(hb.x, maxReachX - 6);
      }
    } else if (spec.limb === 'foot') {
      if (data.rear) fb.x = Math.min(fb.x, Math.max(hip.x + 18, maxReachX));
      else fa.x = Math.min(fa.x, Math.max(hip.x + 18, maxReachX));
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

  const armA = solveLimbIK(sa, ha, 39, data.handA.x >= 4 + twist ? 1 : -1);
  const armB = solveLimbIK(sb, hb, 39, data.handB.x >= -4 - twist ? 1 : -1);
  const legA = solveLimbIK(hip, fa, 53, data.legSideA);
  const legB = solveLimbIK(hip, fb, 53, data.legSideB);

  if (data.sweep) {
    const dir1 = normV({ x: -43, y: -31 });
    const dir2 = normV({ x: 11, y: 52 });
    legB[0] = { x: hip.x + dir1.x * 53, y: hip.y + dir1.y * 53 };
    legB[1] = { x: legB[0].x + dir2.x * 53, y: legB[0].y + dir2.y * 53 };
  }
  if (data.tuck) {
    // Tuck the non-kicking trailing leg beneath hip (supports alternating left/right airborne kicks)
    const dir1 = normV({ x: 16, y: 44 });
    const dir2 = normV({ x: -46, y: 12 });
    const tucked = data.rear ? legA : legB;
    tucked[0] = { x: hip.x + dir1.x * 48, y: hip.y + dir1.y * 48 };
    tucked[1] = { x: tucked[0].x + dir2.x * 46, y: tucked[0].y + dir2.y * 46 };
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
    // Punches & Forward Lunges (extends straight/angled arm cleanly to face or body)
    case 0:
    case 1:
    case 7:
    case 10: {
      chamber.hip = { x: -8, y: id !== 10 ? -85 : -78 };
      chamber.lean = -6;
      chamber.spineBend = -8;
      chamber.squash = 0.95;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -42, y: -5 };
      chamber.handA = { x: 10, y: id === 10 ? 4 : id === 7 ? -8 : -19 };
      chamber.handB = { x: 18, y: -22 };

      impact.hip = { x: id === 10 ? 2 : -6, y: id !== 10 ? -84 : -74 };
      impact.lean = id === 10 ? 18 : id === 7 ? 14 : 7;
      impact.spineBend = 8;
      impact.headTilt = 0.08;
      impact.turn = id === 1 ? 10 : 6;
      impact.footA = { x: 38, y: -5 };
      impact.footB = { x: -50, y: -5 };
      impact.handA = { x: 84, y: id === 10 ? 8 : id === 7 ? -6 : -23 };
      impact.handB = { x: 18, y: -22 };
      impact.toeB = 0.2;
      impact.straight = true;

      if (id === 1) {
        chamber.handA = { x: 20, y: -22 };
        chamber.handB = { x: -6, y: -15 };
        impact.hip = { x: -4, y: -84 };
        impact.lean = 9;
        impact.rear = true;
        impact.handB = { x: 84, y: -23 };
        impact.handA = { x: 18, y: -22 };
      }
      if (id === 7) {
        impact.spineBend = 16;
      }
      break;
    }
    case 2: {
      chamber.hip = { x: -6, y: -84 };
      chamber.lean = -10;
      chamber.spineBend = -12;
      chamber.footA = { x: 32, y: -5 };
      chamber.footB = { x: -44, y: -5 };
      chamber.handA = { x: 20, y: -22 };
      chamber.handB = { x: -16, y: -16 };

      impact.hip = { x: 4, y: -82 };
      impact.lean = 18;
      impact.spineBend = 14;
      impact.turn = 10;
      impact.rear = true;
      impact.footA = { x: 39, y: -5 };
      impact.footB = { x: -52, y: -5 };
      impact.handA = { x: 18, y: -22 };
      impact.handB = { x: 68, y: -23 };
      impact.toeB = 0.24;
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
      chamber.hip = { x: -8, y: -54 };
      chamber.lean = 10;
      chamber.spineBend = 8;
      chamber.squash = 0.92;
      chamber.footA = { x: 16, y: -18 };
      chamber.footB = { x: -24, y: -5 };
      chamber.handA = { x: 24, y: -10 };
      chamber.handB = { x: -18, y: 26 };

      impact.hip = { x: -6, y: -36 };
      impact.lean = -28;
      impact.spineBend = 8;
      impact.headTilt = 0.24;
      impact.footA = { x: 92, y: -6 };
      impact.footB = { x: -22, y: -5 };
      impact.handA = { x: 24, y: -8 };
      impact.handB = { x: -24, y: 74 };
      impact.toeA = -0.1;
      impact.toeB = 0;
      impact.legSideA = -1;
      impact.legSideB = -1;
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
    // Back Kick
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
    // 19: High Face Kick Finisher (rear leg snaps cleanly to opponent's head)
    case 19: {
      const c = baseFrame(
        { x: -4, y: -100 },
        -14,
        { x: -10, y: -5 },
        { x: 32, y: -116 },
        { x: 24, y: -18 },
        { x: 12, y: -10 }
      );
      c.spineBend = -10;
      const imp = baseFrame(
        { x: -2, y: -103 },
        -34,
        { x: -11, y: -5 },
        { x: 96, y: -144 },
        { x: 28, y: -22 },
        { x: -24, y: 6 },
        -0.05,
        -0.36
      );
      imp.rear = true;
      imp.turn = 14;
      imp.spineBend = 14;
      return [ready, c, imp];
    }
    // 20: Rising Ascent Kick (body hit on ascent — lead leg snaps forward-up as fighter launches)
    case 20: {
      const r = baseFrame({ x: 0, y: -74 }, 10, { x: 26, y: -22 }, { x: -24, y: -20 });
      const c = baseFrame(
        { x: 0, y: -72 },
        -6,
        { x: 30, y: -76 },
        { x: -22, y: -32 },
        { x: 28, y: -18 },
        { x: -16, y: 10 }
      );
      c.spineBend = -8;
      const imp = baseFrame(
        { x: 4, y: -70 },
        -16,
        { x: 88, y: -96 },
        { x: -20, y: -26 },
        { x: -22, y: 10 },
        { x: 30, y: -22 },
        -0.16,
        0.45
      );
      imp.tuck = true;
      imp.spineBend = 12;
      return [r, c, imp];
    }
    // 21: Air Face Kick L (lead leg snap kick to face in mid-air)
    case 21: {
      const r = baseFrame({ x: 0, y: -68 }, -14, { x: 26, y: -74 }, { x: -20, y: -26 });
      r.tuck = true;
      const c = baseFrame(
        { x: -2, y: -66 },
        -20,
        { x: 36, y: -108 },
        { x: -18, y: -26 },
        { x: 26, y: -22 },
        { x: -20, y: 8 }
      );
      c.tuck = true;
      const imp = baseFrame(
        { x: 2, y: -64 },
        -28,
        { x: 98, y: -136 },
        { x: -20, y: -24 },
        { x: -26, y: 8 },
        { x: 30, y: -20 },
        -0.28,
        0.42
      );
      imp.tuck = true;
      imp.spineBend = 12;
      return [r, c, imp];
    }
    // 22: Air Face Kick R (rear leg alternating snap kick to face in mid-air)
    case 22: {
      const r = baseFrame({ x: 0, y: -68 }, -14, { x: -20, y: -26 }, { x: 26, y: -74 });
      r.rear = true;
      r.tuck = true;
      const c = baseFrame(
        { x: -2, y: -66 },
        -22,
        { x: -18, y: -26 },
        { x: 38, y: -110 },
        { x: 28, y: -22 },
        { x: -22, y: 8 }
      );
      c.rear = true;
      c.tuck = true;
      const imp = baseFrame(
        { x: 2, y: -64 },
        -32,
        { x: -20, y: -24 },
        { x: 100, y: -138 },
        { x: 30, y: -22 },
        { x: -28, y: 8 },
        0.42,
        -0.3
      );
      imp.rear = true;
      imp.tuck = true;
      imp.turn = 14;
      imp.spineBend = 14;
      return [r, c, imp];
    }
    // 23: Air Tempest Kick (3rd rapid face kick finisher before gravity drops)
    case 23: {
      const r = baseFrame({ x: 0, y: -68 }, -18, { x: -20, y: -26 }, { x: 30, y: -88 });
      r.rear = true;
      r.tuck = true;
      const c = baseFrame(
        { x: -2, y: -66 },
        -26,
        { x: -18, y: -26 },
        { x: 42, y: -120 },
        { x: 28, y: -24 },
        { x: -24, y: 10 }
      );
      c.rear = true;
      c.tuck = true;
      const imp = baseFrame(
        { x: 4, y: -63 },
        -40,
        { x: -22, y: -24 },
        { x: 106, y: -144 },
        { x: 32, y: -24 },
        { x: -34, y: 10 },
        0.45,
        -0.38
      );
      imp.rear = true;
      imp.tuck = true;
      imp.turn = 18;
      imp.spineBend = 18;
      return [r, c, imp];
    }
    // 24: Mountain - Shoulder Barge (heavy forward-driving shoulder/forearm ram)
    case 24: {
      const c = baseFrame(
        { x: -12, y: -70 },
        -10,
        { x: 32, y: -5 },
        { x: -46, y: -5 },
        { x: 18, y: -10 },
        { x: -12, y: 14 }
      );
      c.spineBend = -12;
      c.squash = 0.9;
      const imp = baseFrame(
        { x: 16, y: -75 },
        34,
        { x: 42, y: -5 },
        { x: -58, y: -5 },
        { x: 16, y: -6 },
        { x: -14, y: 12 },
        0,
        0.24
      );
      imp.turn = 12;
      imp.spineBend = 16;
      return [ready, c, imp];
    }
    // 25: Mountain - Iron Haymaker (crushing bent rear-arm overhand hook while lead arm guards chin)
    case 25: {
      const c = baseFrame(
        { x: -12, y: -78 },
        -18,
        { x: 34, y: -5 },
        { x: -48, y: -5 },
        { x: 22, y: -21 },
        { x: -26, y: -12 }
      );
      c.spineBend = -16;
      const imp = baseFrame(
        { x: 12, y: -75 },
        28,
        { x: 42, y: -5 },
        { x: -56, y: -5 },
        { x: 22, y: -22 },
        { x: 46, y: -16 },
        0,
        0.25
      );
      imp.rear = true;
      imp.turn = 14;
      imp.spineBend = 18;
      return [ready, c, imp];
    }
    // 26: Crane - Crane Whip (fast high-snapping straight lead jab to face while rear arm guards chin)
    case 26: {
      const c = baseFrame(
        { x: -8, y: -86 },
        -4,
        { x: 28, y: -5 },
        { x: -34, y: -5 },
        { x: 12, y: -21 },
        { x: 18, y: -22 }
      );
      c.spineBend = -6;
      const imp = baseFrame(
        { x: -6, y: -85 },
        7,
        { x: 36, y: -5 },
        { x: -46, y: -5 },
        { x: 84, y: -24 },
        { x: 18, y: -22 },
        0,
        0.16
      );
      imp.straight = true;
      imp.turn = 6;
      imp.spineBend = 8;
      return [ready, c, imp];
    }
    // 27: Crane - Swallow Crescent (graceful sweeping high-arcing crescent kick)
    case 27: {
      const c = baseFrame(
        { x: -4, y: -100 },
        -10,
        { x: 30, y: -110 },
        { x: -12, y: -5 },
        { x: 22, y: -20 },
        { x: -20, y: -12 }
      );
      c.spineBend = -8;
      const imp = baseFrame(
        { x: -2, y: -104 },
        -30,
        { x: 86, y: -148 },
        { x: -12, y: -5 },
        { x: -30, y: -6 },
        { x: 32, y: -22 },
        -0.42,
        -0.08
      );
      imp.spineBend = 14;
      return [ready, c, imp];
    }
    // 28: Tiger - Tiger Claw (full-extension straight lead jab to face while rear hand holds high chin guard)
    case 28: {
      const c = baseFrame(
        { x: -8, y: -80 },
        2,
        { x: 32, y: -5 },
        { x: -44, y: -5 },
        { x: 12, y: -18 },
        { x: 18, y: -22 }
      );
      c.squash = 0.94;
      c.spineBend = -6;
      const imp = baseFrame(
        { x: -5, y: -80 },
        8,
        { x: 38, y: -5 },
        { x: -48, y: -5 },
        { x: 84, y: -22 },
        { x: 18, y: -22 },
        0,
        0.18
      );
      imp.straight = true;
      imp.turn = 7;
      imp.spineBend = 9;
      return [ready, c, imp];
    }
    // 29: Tiger - Fang Hook (ferocious bent rear-arm claw hook to face while lead hand guards chin)
    case 29: {
      const c = baseFrame(
        { x: -6, y: -78 },
        -8,
        { x: 34, y: -5 },
        { x: -44, y: -5 },
        { x: 20, y: -22 },
        { x: -18, y: -14 }
      );
      c.spineBend = -12;
      const imp = baseFrame(
        { x: 4, y: -78 },
        18,
        { x: 40, y: -5 },
        { x: -52, y: -5 },
        { x: 18, y: -22 },
        { x: 68, y: -23 },
        0,
        0.24
      );
      imp.rear = true;
      imp.turn = 10;
      imp.spineBend = 14;
      return [ready, c, imp];
    }
    // 30: Shadow - Mist Thrust (razor-fast straight lead jab to face while rear arm holds high guard)
    case 30: {
      const c = baseFrame(
        { x: -8, y: -82 },
        0,
        { x: 30, y: -5 },
        { x: -40, y: -5 },
        { x: 10, y: -18 },
        { x: 18, y: -22 }
      );
      c.spineBend = -6;
      const imp = baseFrame(
        { x: -5, y: -82 },
        8,
        { x: 38, y: -5 },
        { x: -46, y: -5 },
        { x: 84, y: -22 },
        { x: 18, y: -22 },
        0,
        0.18
      );
      imp.straight = true;
      imp.turn = 6;
      imp.spineBend = 9;
      return [ready, c, imp];
    }
    // 31: Shadow - Eclipse Snap Kick (lightning-quick low-to-high snap kick)
    case 31: {
      const c = baseFrame(
        { x: -2, y: -96 },
        -8,
        { x: 28, y: -92 },
        { x: -10, y: -5 },
        { x: 24, y: -16 },
        { x: -22, y: 10 }
      );
      c.spineBend = -6;
      const imp = baseFrame(
        { x: -2, y: -100 },
        -28,
        { x: 96, y: -124 },
        { x: -10, y: -5 },
        { x: 28, y: -14 },
        { x: -26, y: 10 },
        -0.28,
        -0.05
      );
      imp.spineBend = 12;
      return [ready, c, imp];
    }
    // 32: Dash Belly Punch (swift low forward dash punch straight to opponent's stomach)
    case 32: {
      const c = baseFrame(
        { x: -10, y: -66 },
        14,
        { x: 32, y: -5 },
        { x: -46, y: -5 },
        { x: 4, y: -8 },
        { x: -14, y: 8 }
      );
      c.squash = 0.9;
      c.spineBend = -10;
      const imp = baseFrame(
        { x: 8, y: -68 },
        24,
        { x: 38, y: -5 },
        { x: -54, y: -5 },
        { x: 56, y: 6 },
        { x: 10, y: -14 },
        0,
        0.24
      );
      imp.straight = true;
      imp.turn = 8;
      imp.spineBend = 14;
      return [ready, c, imp];
    }
    // 33: Crushing Rush Punch (heavy rushing rear-arm drive into the doubled-over opponent)
    case 33: {
      const c = baseFrame(
        { x: -8, y: -68 },
        -6,
        { x: 34, y: -5 },
        { x: -46, y: -5 },
        { x: 16, y: -12 },
        { x: -22, y: 4 }
      );
      c.squash = 0.9;
      c.spineBend = -14;
      const imp = baseFrame(
        { x: 8, y: -67 },
        26,
        { x: 38, y: -5 },
        { x: -54, y: -5 },
        { x: 12, y: -16 },
        { x: 58, y: 4 },
        0,
        0.26
      );
      imp.rear = true;
      imp.straight = true;
      imp.turn = 14;
      imp.spineBend = 16;
      return [ready, c, imp];
    }
    // 34: Rapid Punch L (high-speed alternating left body/rib punch while right chambers at ribs)
    case 34: {
      const r = baseFrame(
        { x: 1, y: -74 },
        14,
        { x: 36, y: -5 },
        { x: -48, y: -5 },
        { x: 4, y: -4 },
        { x: 20, y: 0 }
      );
      const c = baseFrame(
        { x: 2, y: -74 },
        14,
        { x: 36, y: -5 },
        { x: -48, y: -5 },
        { x: 8, y: -2 },
        { x: 8, y: -4 }
      );
      c.spineBend = 8;
      const imp = baseFrame(
        { x: 2, y: -73 },
        15,
        { x: 38, y: -5 },
        { x: -50, y: -5 },
        { x: 42, y: 2 },
        { x: 4, y: -6 },
        0,
        0.22
      );
      imp.straight = true;
      imp.turn = 4;
      imp.spineBend = 10;
      return [r, c, imp];
    }
    // 35: Rapid Punch R (high-speed alternating right body/rib punch while left chambers at ribs)
    case 35: {
      const r = baseFrame(
        { x: 1, y: -74 },
        14,
        { x: 36, y: -5 },
        { x: -48, y: -5 },
        { x: 20, y: 0 },
        { x: 4, y: -4 }
      );
      const c = baseFrame(
        { x: 2, y: -74 },
        14,
        { x: 36, y: -5 },
        { x: -48, y: -5 },
        { x: 8, y: -4 },
        { x: 8, y: -2 }
      );
      c.spineBend = 8;
      const imp = baseFrame(
        { x: 2, y: -73 },
        15,
        { x: 38, y: -5 },
        { x: -50, y: -5 },
        { x: 4, y: -6 },
        { x: 42, y: 2 },
        0,
        0.22
      );
      imp.rear = true;
      imp.straight = true;
      imp.turn = 4;
      imp.spineBend = 10;
      return [r, c, imp];
    }
    // 36: Mountain Back Slam (grapple hoist + brutal downward slam onto opponent's back)
    case 36: {
      const r = baseFrame(
        { x: 6, y: -70 },
        24,
        { x: 38, y: -5 },
        { x: -46, y: -5 },
        { x: 54, y: -4 },
        { x: 48, y: 4 }
      );
      const c = baseFrame(
        { x: -4, y: -88 },
        -22,
        { x: 36, y: -5 },
        { x: -48, y: -5 },
        { x: 36, y: -52 },
        { x: 26, y: -46 }
      );
      c.spineBend = -14;
      const imp = baseFrame(
        { x: 14, y: -52 },
        48,
        { x: 46, y: -5 },
        { x: -56, y: -5 },
        { x: 66, y: 36 },
        { x: 54, y: 40 },
        0,
        0.25
      );
      imp.squash = 0.88;
      imp.spineBend = 24;
      return [r, c, imp];
    }
    // 37: Crane - Low Kick (crisp alternating rear low shin kick)
    case 37: {
      const c = baseFrame(
        { x: -2, y: -88 },
        -6,
        { x: 10, y: -5 },
        { x: -20, y: -34 },
        { x: 24, y: -18 },
        { x: -16, y: -8 }
      );
      c.spineBend = -4;
      const imp = baseFrame(
        { x: 4, y: -86 },
        -16,
        { x: 12, y: -5 },
        { x: 86, y: -36 },
        { x: 26, y: -18 },
        { x: -20, y: -4 },
        0,
        0.15
      );
      imp.rear = true;
      imp.turn = 14;
      imp.spineBend = 8;
      return [ready, c, imp];
    }
    // 38: Crane - Knee-to-Face Kick (drives high knee first, then snaps foot straight to opponent's face)
    case 38: {
      const c = baseFrame(
        { x: 2, y: -96 },
        6,
        { x: 22, y: -64 },
        { x: -10, y: -5 },
        { x: 20, y: -18 },
        { x: -16, y: -6 }
      );
      c.spineBend = 4;
      const imp = baseFrame(
        { x: -2, y: -103 },
        -34,
        { x: 96, y: -148 },
        { x: -11, y: -5 },
        { x: -22, y: 6 },
        { x: 28, y: -22 },
        -0.36,
        -0.05
      );
      imp.spineBend = 14;
      return [ready, c, imp];
    }
    // 39: Crane - Face Strike (fast high lead punch aimed straight at face while rear arm guards chin)
    case 39: {
      const c = baseFrame(
        { x: -4, y: -85 },
        -4,
        { x: 28, y: -5 },
        { x: -34, y: -5 },
        { x: 6, y: -22 },
        { x: 18, y: -21 }
      );
      const imp = baseFrame(
        { x: 8, y: -83 },
        16,
        { x: 36, y: -5 },
        { x: -48, y: -5 },
        { x: 74, y: -28 },
        { x: 18, y: -21 },
        0,
        0.18
      );
      imp.straight = true;
      imp.turn = 6;
      imp.spineBend = 10;
      return [ready, c, imp];
    }
    // 40: Crane - Belly Jab (fast rear cross while lead arm bends up to chin guard)
    case 40: {
      const c = baseFrame(
        { x: -6, y: -76 },
        6,
        { x: 30, y: -5 },
        { x: -42, y: -5 },
        { x: 22, y: -21 },
        { x: -12, y: 2 }
      );
      const imp = baseFrame(
        { x: 10, y: -74 },
        26,
        { x: 40, y: -5 },
        { x: -52, y: -5 },
        { x: 22, y: -21 },
        { x: 75, y: 6 },
        0,
        0.22
      );
      imp.rear = true;
      imp.straight = true;
      imp.turn = 12;
      imp.spineBend = 16;
      return [ready, c, imp];
    }
    // 41: Crane - Belly Palm (fast lead strike back into stomach while rear arm holds chin guard)
    case 41: {
      const c = baseFrame(
        { x: -4, y: -74 },
        8,
        { x: 32, y: -5 },
        { x: -44, y: -5 },
        { x: 4, y: 4 },
        { x: 18, y: -21 }
      );
      const imp = baseFrame(
        { x: 12, y: -72 },
        28,
        { x: 40, y: -5 },
        { x: -54, y: -5 },
        { x: 75, y: 8 },
        { x: 18, y: -21 },
        0,
        0.22
      );
      imp.straight = true;
      imp.turn = 6;
      imp.spineBend = 16;
      return [ready, c, imp];
    }
    // 42: Crane - Rising Uppercut (launches receiver skyward and back)
    case 42: {
      const c = baseFrame(
        { x: -6, y: -58 },
        26,
        { x: 34, y: -5 },
        { x: -44, y: -5 },
        { x: 24, y: -14 },
        { x: 14, y: 32 }
      );
      c.squash = 0.87;
      c.spineBend = -14;
      const imp = baseFrame(
        { x: 10, y: -96 },
        -10,
        { x: 36, y: -5 },
        { x: -34, y: -5 },
        { x: -16, y: 2 },
        { x: 64, y: -46 },
        0,
        0.22
      );
      imp.rear = true;
      imp.turn = 14;
      imp.squash = 1.07;
      imp.spineBend = 18;
      imp.headTilt = -0.2;
      return [ready, c, imp];
    }
    // 43: Crane - High Split Axe Kick (180-degree overhead vertical split snapping down onto rival)
    case 43: {
      const c = baseFrame(
        { x: -4, y: -102 },
        -24,
        { x: 24, y: -186 },
        { x: -10, y: -5 },
        { x: -34, y: -18 },
        { x: 30, y: -22 },
        -0.55,
        -0.06
      );
      c.spineBend = -6;
      const imp = baseFrame(
        { x: 2, y: -98 },
        8,
        { x: 92, y: -84 },
        { x: -14, y: -5 },
        { x: -38, y: -14 },
        { x: 32, y: -24 },
        0.36,
        -0.04
      );
      imp.spineBend = 14;
      return [ready, c, imp];
    }
    // 44: Crane - Sky Spring Kick (airborne chest springboard kick pushing upward into vault)
    case 44: {
      const r = baseFrame({ x: 0, y: -76 }, -10, { x: 28, y: -46 }, { x: -24, y: -26 });
      r.tuck = true;
      const c = baseFrame(
        { x: -4, y: -72 },
        -18,
        { x: 34, y: -82 },
        { x: -22, y: -28 },
        { x: -28, y: -18 },
        { x: 28, y: -18 }
      );
      c.tuck = true;
      const imp = baseFrame(
        { x: 2, y: -70 },
        -26,
        { x: 92, y: -84 },
        { x: -20, y: -24 },
        { x: -42, y: -14 },
        { x: 34, y: -24 },
        -0.15,
        0.44
      );
      imp.tuck = true;
      imp.spineBend = 14;
      return [r, c, imp];
    }
    // 45: Crane - Reverse Swallow Kick (high mid-air rear-leg cross-over crescent after vaulting over rival)
    case 45: {
      const r = baseFrame({ x: 0, y: -70 }, -16, { x: -22, y: -24 }, { x: 26, y: -74 });
      r.rear = true;
      r.tuck = true;
      const c = baseFrame(
        { x: -2, y: -68 },
        -24,
        { x: -20, y: -24 },
        { x: 36, y: -108 },
        { x: 28, y: -24 },
        { x: -34, y: -12 }
      );
      c.rear = true;
      c.tuck = true;
      const imp = baseFrame(
        { x: 2, y: -66 },
        -38,
        { x: -22, y: -24 },
        { x: 102, y: -124 },
        { x: 32, y: -26 },
        { x: -44, y: -6 },
        0.44,
        -0.32
      );
      imp.rear = true;
      imp.tuck = true;
      imp.turn = 16;
      imp.spineBend = 16;
      return [r, c, imp];
    }
    // 46: Crane - Falling Crane Heel (diving aerial heel slam crashing rival into the floor)
    case 46: {
      const r = baseFrame({ x: 0, y: -74 }, -8, { x: 24, y: -60 }, { x: -24, y: -38 });
      r.tuck = true;
      const c = baseFrame(
        { x: -2, y: -72 },
        -24,
        { x: 34, y: -158 },
        { x: -30, y: -40 },
        { x: -40, y: -16 },
        { x: 32, y: -22 }
      );
      c.spineBend = -14;
      const imp = baseFrame(
        { x: 10, y: -66 },
        44,
        { x: 76, y: 8 },
        { x: -34, y: -44 },
        { x: -46, y: -18 },
        { x: 26, y: -24 },
        0.72,
        0.32
      );
      imp.tuck = true;
      imp.spineBend = 22;
      return [r, c, imp];
    }
    // 47: Dash Torso Punch (explosive rushing lunge punch with lifted athletic sprint stride)
    case 47: {
      const r = baseFrame(
        { x: -4, y: -80 },
        20,
        { x: 26, y: -10 },
        { x: -32, y: -20 },
        { x: 20, y: -12 },
        { x: -16, y: -6 },
        0,
        0.22
      );
      r.spineBend = 12;
      const c = baseFrame(
        { x: 2, y: -79 },
        26,
        { x: 30, y: -12 },
        { x: -36, y: -22 },
        { x: -18, y: 2 },
        { x: 22, y: -16 },
        0,
        0.24
      );
      c.spineBend = 15;
      const imp = baseFrame(
        { x: 10, y: -77 },
        28,
        { x: 38, y: -5 },
        { x: -40, y: -12 },
        { x: 76, y: 6 },
        { x: 18, y: -20 },
        0,
        0.26
      );
      imp.straight = true;
      imp.spineBend = 18;
      return [r, c, imp];
    }
    // 48: Body Snap Kick L (first body kick)
    case 48: {
      const r = baseFrame(
        { x: -2, y: -96 },
        -4,
        { x: 26, y: -32 },
        { x: -10, y: -5 },
        { x: 26, y: -22 },
        { x: -12, y: -20 }
      );
      const c = baseFrame(
        { x: 0, y: -97 },
        -12,
        { x: 36, y: -68 },
        { x: -10, y: -5 },
        { x: 20, y: -24 },
        { x: -14, y: -18 }
      );
      const imp = baseFrame(
        { x: 0, y: -98 },
        -16,
        { x: 88, y: -82 },
        { x: -10, y: -5 },
        { x: -16, y: 2 },
        { x: 24, y: -20 },
        -0.18,
        0
      );
      return [r, c, imp];
    }
    // 49: Body Snap Kick R (second body kick with rear leg)
    case 49: {
      const r = baseFrame(
        { x: -2, y: -96 },
        -6,
        { x: -10, y: -5 },
        { x: 26, y: -34 },
        { x: 20, y: -20 },
        { x: -14, y: -18 }
      );
      r.rear = true;
      const c = baseFrame(
        { x: 0, y: -97 },
        -14,
        { x: -10, y: -5 },
        { x: 36, y: -70 },
        { x: 18, y: -22 },
        { x: -16, y: -16 }
      );
      c.rear = true;
      const imp = baseFrame(
        { x: 0, y: -98 },
        -18,
        { x: -10, y: -5 },
        { x: 90, y: -84 },
        { x: 20, y: -22 },
        { x: -20, y: 2 },
        0,
        -0.2
      );
      imp.rear = true;
      imp.turn = 14;
      return [r, c, imp];
    }
    // 50: Alternate Crescent Kick (third hit, rising high-mid crescent kick)
    case 50: {
      const r = baseFrame(
        { x: -2, y: -98 },
        -10,
        { x: 28, y: -42 },
        { x: -11, y: -5 },
        { x: 24, y: -20 },
        { x: -14, y: -18 }
      );
      const c = baseFrame(
        { x: 0, y: -100 },
        -18,
        { x: 40, y: -92 },
        { x: -11, y: -5 },
        { x: 22, y: -22 },
        { x: -16, y: -16 }
      );
      const imp = baseFrame(
        { x: 2, y: -101 },
        -24,
        { x: 94, y: -112 },
        { x: -11, y: -5 },
        { x: -20, y: 2 },
        { x: 26, y: -22 },
        -0.28,
        0
      );
      imp.spineBend = -6;
      return [r, c, imp];
    }
    // 51: Spinning Face Kick (fourth hit, 360-spin rear heel kick to face that launches rival)
    case 51: {
      const r = baseFrame(
        { x: -2, y: -98 },
        -14,
        { x: -12, y: -5 },
        { x: 28, y: -50 },
        { x: 18, y: -22 },
        { x: -18, y: -16 }
      );
      r.rear = true;
      const c = baseFrame(
        { x: 0, y: -100 },
        -24,
        { x: -12, y: -5 },
        { x: 36, y: -104 },
        { x: 16, y: -22 },
        { x: -20, y: -14 }
      );
      c.rear = true;
      const imp = baseFrame(
        { x: 4, y: -102 },
        -34,
        { x: -12, y: -5 },
        { x: 100, y: -144 },
        { x: 24, y: -22 },
        { x: -24, y: 4 },
        0,
        -0.35
      );
      imp.rear = true;
      imp.turn = 16;
      imp.spineBend = -10;
      return [r, c, imp];
    }
    // 52: Tiger Rend Slash (savage twin-claw diagonal rip across opponent's torso)
    case 52: {
      const r = baseFrame(
        { x: -6, y: -72 },
        14,
        { x: 32, y: -5 },
        { x: -42, y: -5 },
        { x: -14, y: -22 },
        { x: -18, y: -8 }
      );
      r.spineBend = 8;
      const c = baseFrame(
        { x: 2, y: -74 },
        24,
        { x: 38, y: -5 },
        { x: -48, y: -5 },
        { x: 24, y: -30 },
        { x: 18, y: -12 }
      );
      c.spineBend = 14;
      const imp = baseFrame(
        { x: 12, y: -75 },
        30,
        { x: 42, y: -5 },
        { x: -54, y: -5 },
        { x: 78, y: 8 },
        { x: 68, y: -18 },
        0,
        0.22
      );
      imp.straight = true;
      imp.turn = 14;
      imp.spineBend = 18;
      return [r, c, imp];
    }
    // 53: Crimson Whip Kick (ferocious mid-high snapping tiger kick)
    case 53: {
      const r = baseFrame(
        { x: -2, y: -92 },
        -6,
        { x: 26, y: -36 },
        { x: -12, y: -5 },
        { x: 24, y: -20 },
        { x: -16, y: -16 }
      );
      const c = baseFrame(
        { x: 0, y: -95 },
        -16,
        { x: 38, y: -82 },
        { x: -12, y: -5 },
        { x: 20, y: -24 },
        { x: -18, y: -14 }
      );
      const imp = baseFrame(
        { x: 4, y: -97 },
        -24,
        { x: 96, y: -104 },
        { x: -12, y: -5 },
        { x: -18, y: 4 },
        { x: 24, y: -22 },
        -0.25,
        0
      );
      imp.spineBend = -6;
      return [r, c, imp];
    }
    // 54: Tiger Pounce Fang (leaping overhead twin-fang downward crush)
    case 54: {
      const r = baseFrame(
        { x: -4, y: -70 },
        -10,
        { x: 26, y: -42 },
        { x: -26, y: -32 },
        { x: -16, y: -38 },
        { x: -18, y: -32 }
      );
      r.tuck = true;
      const c = baseFrame(
        { x: 0, y: -68 },
        -18,
        { x: 28, y: -46 },
        { x: -24, y: -36 },
        { x: 18, y: -56 },
        { x: 14, y: -50 }
      );
      c.tuck = true;
      c.spineBend = -12;
      const imp = baseFrame(
        { x: 10, y: -74 },
        34,
        { x: 30, y: -34 },
        { x: -36, y: -36 },
        { x: 74, y: 16 },
        { x: 70, y: 6 },
        0.2,
        0.28
      );
      imp.tuck = true;
      imp.spineBend = 20;
      return [r, c, imp];
    }
    // 55: Crimson Roar Blast (explosive twin-palm chest blast launching opponent away)
    case 55: {
      const r = baseFrame(
        { x: -10, y: -70 },
        10,
        { x: 32, y: -5 },
        { x: -40, y: -5 },
        { x: -14, y: -4 },
        { x: -16, y: -2 }
      );
      r.squash = 0.88;
      const c = baseFrame(
        { x: -4, y: -72 },
        20,
        { x: 36, y: -5 },
        { x: -48, y: -5 },
        { x: 16, y: -8 },
        { x: 12, y: -4 }
      );
      const imp = baseFrame(
        { x: 14, y: -76 },
        32,
        { x: 44, y: -5 },
        { x: -58, y: -5 },
        { x: 86, y: -4 },
        { x: 84, y: -14 },
        0,
        0.26
      );
      imp.straight = true;
      imp.squash = 1.06;
      imp.spineBend = 20;
      return [r, c, imp];
    }
    // 56: Shadow Gale Kick (lightning-fast upward shinobi whip kick)
    case 56: {
      const r = baseFrame(
        { x: -2, y: -92 },
        -6,
        { x: -10, y: -5 },
        { x: 26, y: -34 },
        { x: 22, y: -20 },
        { x: -16, y: -18 }
      );
      r.rear = true;
      const c = baseFrame(
        { x: 0, y: -94 },
        -18,
        { x: -10, y: -5 },
        { x: 36, y: -86 },
        { x: 18, y: -22 },
        { x: -18, y: -14 }
      );
      c.rear = true;
      const imp = baseFrame(
        { x: 4, y: -96 },
        -28,
        { x: -10, y: -5 },
        { x: 94, y: -124 },
        { x: 24, y: -22 },
        { x: -22, y: 4 },
        0,
        -0.32
      );
      imp.rear = true;
      imp.turn = 14;
      imp.spineBend = -8;
      return [r, c, imp];
    }
    // 57: Mist Flash Slash (low aerodynamic shinobi dash-slice passing across rival)
    case 57: {
      const r = baseFrame(
        { x: -10, y: -64 },
        32,
        { x: 34, y: -5 },
        { x: -44, y: -5 },
        { x: -24, y: 6 },
        { x: 18, y: -10 }
      );
      r.squash = 0.86;
      const c = baseFrame(
        { x: 0, y: -62 },
        38,
        { x: 38, y: -5 },
        { x: -52, y: -5 },
        { x: -12, y: 10 },
        { x: 24, y: -14 }
      );
      const imp = baseFrame(
        { x: 16, y: -64 },
        42,
        { x: 44, y: -5 },
        { x: -62, y: -5 },
        { x: 84, y: 4 },
        { x: -34, y: 8 },
        0,
        0.26
      );
      imp.straight = true;
      imp.turn = 16;
      imp.spineBend = 18;
      return [r, c, imp];
    }
    // 58: Phantom Heel Drop (spinning aerial shinobi heel smash crashing rival down)
    case 58: {
      const r = baseFrame(
        { x: 0, y: -76 },
        -12,
        { x: 24, y: -58 },
        { x: -24, y: -36 },
        { x: -22, y: -20 },
        { x: 22, y: -20 }
      );
      r.tuck = true;
      const c = baseFrame(
        { x: -2, y: -72 },
        -26,
        { x: 32, y: -148 },
        { x: -28, y: -38 },
        { x: -36, y: -16 },
        { x: 28, y: -22 }
      );
      c.spineBend = -12;
      const imp = baseFrame(
        { x: 8, y: -68 },
        40,
        { x: 78, y: 10 },
        { x: -32, y: -42 },
        { x: -42, y: -18 },
        { x: 26, y: -24 },
        0.68,
        0.28
      );
      imp.tuck = true;
      imp.spineBend = 22;
      return [r, c, imp];
    }
    // 60: Rear Jab (alternating straight rear-hand jab extending cleanly to opponent's face)
    case 60: {
      const c = baseFrame(
        { x: -8, y: -85 },
        -4,
        { x: 32, y: -5 },
        { x: -42, y: -5 },
        { x: 20, y: -22 },
        { x: 4, y: -18 }
      );
      c.spineBend = -6;
      const imp = baseFrame(
        { x: -5, y: -84 },
        9,
        { x: 38, y: -5 },
        { x: -48, y: -5 },
        { x: 18, y: -22 },
        { x: 84, y: -23 },
        0,
        0.2
      );
      imp.rear = true;
      imp.straight = true;
      imp.turn = 10;
      imp.spineBend = 9;
      return [ready, c, imp];
    }
    // 61: Lead Hook (crisp bent/angled lead hook reaching cleanly to opponent's jaw/face)
    case 61: {
      const c = baseFrame(
        { x: -6, y: -85 },
        -10,
        { x: 32, y: -5 },
        { x: -42, y: -5 },
        { x: -10, y: -16 },
        { x: 18, y: -22 }
      );
      c.spineBend = -10;
      const imp = baseFrame(
        { x: 3, y: -83 },
        16,
        { x: 38, y: -5 },
        { x: -50, y: -5 },
        { x: 68, y: -23 },
        { x: 16, y: -22 },
        0,
        0.22
      );
      imp.turn = 8;
      imp.spineBend = 14;
      return [ready, c, imp];
    }
    // 62: Body Hook (bent/angled lead hook driving squarely into opponent's ribs/body)
    case 62: {
      const c = baseFrame(
        { x: -6, y: -79 },
        -8,
        { x: 32, y: -5 },
        { x: -42, y: -5 },
        { x: -8, y: 4 },
        { x: 18, y: -22 }
      );
      c.spineBend = -8;
      const imp = baseFrame(
        { x: 5, y: -76 },
        20,
        { x: 39, y: -5 },
        { x: -50, y: -5 },
        { x: 66, y: 8 },
        { x: 18, y: -22 },
        0,
        0.22
      );
      imp.turn = 8;
      imp.spineBend = 16;
      return [ready, c, imp];
    }
    // 63: Crane Belly Snap (crisp kick straight into opponent's belly / torso)
    case 63: {
      const c = baseFrame(
        { x: -2, y: -95 },
        -10,
        { x: 34, y: -66 },
        { x: -12, y: -5 },
        { x: 24, y: -22 },
        { x: -14, y: -16 }
      );
      c.spineBend = -6;
      const imp = baseFrame(
        { x: 2, y: -95 },
        -18,
        { x: 88, y: -76 },
        { x: -14, y: -5 },
        { x: -16, y: 4 },
        { x: 24, y: -22 },
        -0.16,
        0
      );
      imp.spineBend = -4;
      return [ready, c, imp];
    }
    // 64: Crane Face Jab L (1st alternating punch to opponent's face)
    case 64: {
      const c = baseFrame(
        { x: -4, y: -88 },
        -4,
        { x: 30, y: -5 },
        { x: -38, y: -5 },
        { x: 10, y: -20 },
        { x: 16, y: -22 }
      );
      const imp = baseFrame(
        { x: 4, y: -87 },
        16,
        { x: 38, y: -5 },
        { x: -48, y: -5 },
        { x: 76, y: -24 },
        { x: 14, y: -22 },
        0,
        0.18
      );
      imp.straight = true;
      imp.turn = 8;
      imp.spineBend = 10;
      return [ready, c, imp];
    }
    // 65: Crane Face Cross R (2nd alternating punch to opponent's face)
    case 65: {
      const c = baseFrame(
        { x: -4, y: -88 },
        -6,
        { x: 32, y: -5 },
        { x: -40, y: -5 },
        { x: 18, y: -22 },
        { x: 4, y: -18 }
      );
      const imp = baseFrame(
        { x: 5, y: -86 },
        18,
        { x: 38, y: -5 },
        { x: -50, y: -5 },
        { x: 14, y: -22 },
        { x: 78, y: -24 },
        0,
        0.2
      );
      imp.rear = true;
      imp.straight = true;
      imp.turn = 11;
      imp.spineBend = 12;
      return [ready, c, imp];
    }
    // 66: Crane Face Whip L (3rd alternating punch snapping to opponent's face)
    case 66: {
      const c = baseFrame(
        { x: -4, y: -88 },
        -5,
        { x: 30, y: -5 },
        { x: -38, y: -5 },
        { x: 8, y: -21 },
        { x: 18, y: -22 }
      );
      const imp = baseFrame(
        { x: 5, y: -87 },
        17,
        { x: 38, y: -5 },
        { x: -50, y: -5 },
        { x: 78, y: -24 },
        { x: 16, y: -22 },
        0,
        0.2
      );
      imp.straight = true;
      imp.turn = 9;
      imp.spineBend = 12;
      return [ready, c, imp];
    }
    // 67: Crane Gut Fold Kick (2nd kick deep into the belly forcing opponent to fold inward)
    case 67: {
      const c = baseFrame(
        { x: -2, y: -96 },
        -8,
        { x: -12, y: -5 },
        { x: 34, y: -68 },
        { x: 22, y: -22 },
        { x: -14, y: -16 }
      );
      c.rear = true;
      const imp = baseFrame(
        { x: 4, y: -96 },
        -20,
        { x: -14, y: -5 },
        { x: 90, y: -78 },
        { x: 26, y: -22 },
        { x: -18, y: 6 },
        0,
        -0.18
      );
      imp.rear = true;
      imp.turn = 12;
      imp.spineBend = -6;
      return [ready, c, imp];
    }
    // 70: Mountain Power Belly Kick (devastating thrust kick into belly blasting opponent linearly backward)
    case 70: {
      const c = baseFrame(
        { x: -10, y: -96 },
        -12,
        { x: 24, y: -74 },
        { x: -16, y: -5 },
        { x: 24, y: -18 },
        { x: -16, y: -10 }
      );
      c.spineBend = -8;
      const imp = baseFrame(
        { x: 6, y: -94 },
        -28,
        { x: 102, y: -80 },
        { x: -24, y: -5 },
        { x: -22, y: 6 },
        { x: 30, y: -20 },
        -0.14,
        -0.06
      );
      imp.spineBend = 10;
      return [ready, c, imp];
    }
    // 71: Mountain Iron Dash Kick (heavy driving dash power kick)
    case 71: {
      const r = baseFrame(
        { x: -6, y: -84 },
        14,
        { x: 24, y: -38 },
        { x: -28, y: -24 },
        { x: 20, y: -16 },
        { x: -16, y: -8 }
      );
      const c = baseFrame(
        { x: 0, y: -84 },
        -10,
        { x: 36, y: -82 },
        { x: -24, y: -22 },
        { x: 20, y: -20 },
        { x: -18, y: -8 }
      );
      c.tuck = true;
      const imp = baseFrame(
        { x: 8, y: -86 },
        -26,
        { x: 100, y: -86 },
        { x: -26, y: -20 },
        { x: -24, y: 4 },
        { x: 30, y: -18 },
        -0.16,
        0.35
      );
      imp.tuck = true;
      imp.spineBend = 12;
      return [r, c, imp];
    }
    // 72: Tiger Double Overhead Belly Punch (both fists raised high then hammering down into opponent's belly)
    case 72: {
      const r = baseFrame(
        { x: -6, y: -82 },
        12,
        { x: 26, y: -10 },
        { x: -32, y: -18 },
        { x: 10, y: -44 },
        { x: 2, y: -40 }
      );
      const c = baseFrame(
        { x: 0, y: -86 },
        -8,
        { x: 32, y: -8 },
        { x: -38, y: -8 },
        { x: 16, y: -62 },
        { x: 8, y: -58 }
      );
      c.spineBend = -12;
      const imp = baseFrame(
        { x: 8, y: -74 },
        28,
        { x: 38, y: -5 },
        { x: -48, y: -5 },
        { x: 74, y: 12 },
        { x: 68, y: 8 },
        0,
        0.22
      );
      imp.straight = true;
      imp.spineBend = 18;
      return [r, c, imp];
    }
    // 73: Shadow Backstrike Punch (devastating rear-side straight punch after flashing past the opponent)
    case 73: {
      const r = baseFrame(
        { x: -6, y: -78 },
        20,
        { x: 28, y: -5 },
        { x: -36, y: -5 },
        { x: -16, y: -10 },
        { x: 20, y: -18 }
      );
      const c = baseFrame(
        { x: -4, y: -80 },
        8,
        { x: 32, y: -5 },
        { x: -40, y: -5 },
        { x: 22, y: -20 },
        { x: -20, y: -12 }
      );
      c.spineBend = -10;
      const imp = baseFrame(
        { x: 4, y: -82 },
        20,
        { x: 40, y: -5 },
        { x: -50, y: -5 },
        { x: 16, y: -20 },
        { x: 84, y: -14 },
        0,
        0.24
      );
      imp.rear = true;
      imp.straight = true;
      imp.turn = 14;
      imp.spineBend = 16;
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
  // Style-distinct upright combat stance height, width, torso lean & signature guard arms
  const stanceHipY = f.style === 0 ? -91 : f.style === 1 ? -94 : f.style === 2 ? -92 : -93;
  const stanceWidth = f.style === 0 ? 34 : f.style === 1 ? 28 : f.style === 2 ? 33 : 30;
  const stanceLean = f.style === 0 ? 0.06 : f.style === 1 ? 0.05 : f.style === 2 ? 0.16 : -0.07;
  const stanceBend = f.style === 0 ? 4 : f.style === 1 ? 4 : f.style === 2 ? 9 : 2;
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
    // Mountain: heavy braced iron guard at chest, rear fist chambered at ribs
    targetHandA = { x: chest.x + 42, y: chest.y - 4 + breathe };
    targetHandB = { x: chest.x + 12, y: chest.y + 18 - breathe };
  } else if (f.style === 1) {
    // Crane: street-fight upright dual-hand guard with both hands raised, lead slightly higher over rear
    targetHandA = { x: chest.x + 34, y: chest.y - 26 + breathe };
    targetHandB = { x: chest.x + 22, y: chest.y - 14 - breathe };
  } else if (f.style === 2) {
    // Tiger: forward coiled twin tiger claws
    targetHandA = { x: chest.x + 54, y: chest.y + 10 + breathe };
    targetHandB = { x: chest.x + 20, y: chest.y - 10 - breathe };
  } else {
    // Shadow: tight high shinobi cross-guard & rear blade hand tucked behind hip
    targetHandA = { x: chest.x + 36, y: chest.y - 14 + breathe };
    targetHandB = { x: chest.x - 28, y: chest.y + 16 - breathe };
  }

  const aa = solveLimbIK(sa, targetHandA, 39, 1);
  const ab = solveLimbIK(sb, targetHandB, 39, f.style === 1 || f.style === 2 ? 1 : -1);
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
      handA = { x: chest.x + f.face * 32 + gPush, y: chest.y - 26 + breathe };
      handB = { x: chest.x + f.face * 20 + gPush * 0.6, y: chest.y - 14 - breathe };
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

/**
 * Expressive hit reaction (matches screenshots 3, 4 & 8:
 * chest kick -> C-curve arch back; gut/back kick -> forward hunch & knee buckle!).
 */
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

/**
 * Snappy 5-phase martial arts strike timing:
 * 0.00 - 0.16: Fast coil anticipation
 * 0.16 - 0.34: Explosive 2-3 frame snap (easeOutQuint)
 * 0.34 - 0.56: Crisp impact extension
 * 0.56 - 0.78: Follow-through recoil
 * 0.78 - 1.00: Elastic guard recovery
 */
function smackdownPose(f: Fighter, duration: number): Pose {
  const t = clamp(f.attackT / Math.max(0.05, duration), 0, 1);
  // Phase 1 (0..0.22): Low braced reach to seize opponent's stretched wrist
  const grab = baseFrame(
    { x: 4, y: -76 },
    26,
    { x: 38, y: -5 },
    { x: -38, y: -5 },
    { x: 66, y: -10 },
    { x: 58, y: -18 },
    0,
    0.1
  );
  grab.spineBend = 14;
  grab.straight = true;

  // Phase 2 (0.22..0.48): Pivot & haul victim high overhead
  const lift = baseFrame(
    { x: 0, y: -86 },
    -12,
    { x: 32, y: -5 },
    { x: -36, y: -5 },
    { x: 6, y: -68 },
    { x: -4, y: -66 },
    0,
    0
  );
  lift.spineBend = -10;

  // Phase 3 (0.48..0.74): Explosive backward arch whipping victim 180 deg onto the floor behind
  const slam = baseFrame(
    { x: -8, y: -72 },
    -38,
    { x: 30, y: -5 },
    { x: -44, y: -5 },
    { x: -68, y: 12 },
    { x: -60, y: 6 },
    0,
    0
  );
  slam.spineBend = -18;
  slam.headTilt = -0.22;

  const rest = baseFrame();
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

function craneKneeClinchPose(f: Fighter, duration: number): Pose {
  const t = clamp(f.attackT / Math.max(0.05, duration), 0, 1);
  // Phase 1 (0..0.34): Reach forward with both hands to clinch the bent opponent's head and load knee
  const grab = baseFrame(
    { x: 4, y: -88 },
    18,
    { x: -16, y: -5 },
    { x: 22, y: -5 },
    { x: 52, y: -6 },
    { x: 48, y: -10 },
    0,
    0.1
  );
  grab.spineBend = 10;

  // Phase 2 (0.34..0.60): Haul opponent's head down straight into her explosive rising knee launch
  const kneeImp = baseFrame(
    { x: 10, y: -84 },
    -4,
    { x: 12, y: -68 },
    { x: -14, y: 8 },
    { x: 18, y: 24 },
    { x: 12, y: 22 },
    0.52,
    0.45
  );
  kneeImp.knee = true;
  kneeImp.spineBend = 14;

  const rest = baseFrame();
  let data: AttackFrameData;
  if (t < 0.24) {
    data = mixFrames(rest, grab, smoothstep(0, 0.2, t));
  } else if (t < 0.44) {
    data = mixFrames(grab, kneeImp, easeOutQuint((t - 0.24) / 0.2));
  } else if (t < 0.72) {
    data = cloneFrame(kneeImp);
  } else {
    data = mixFrames(kneeImp, rest, smoothstep(0.72, 1.0, t));
  }
  const extension = smoothstep(0.24, 0.44, t) * (1 - smoothstep(0.72, 1.0, t));
  const res = solveAttackFrame(f, data, extension);
  if (extension < 0.999) {
    const relaxed = cloneFrame(data);
    relaxed.knee = false;
    const loose = solveAttackFrame(f, relaxed, extension);
    for (const k of ['ka', 'footA'] as const) {
      res[k] = lerpV(loose[k], res[k], extension);
    }
  }
  return res;
}

function craneDownSmackPose(f: Fighter, duration: number): Pose {
  const t = clamp(f.attackT / Math.max(0.05, duration), 0, 1);
  // Slow-motion poised stance behind & above opponent (natural trailing legs, fists cocked high)
  const poise = baseFrame(
    { x: 0, y: -88 },
    14,
    { x: -10, y: 12 },
    { x: -24, y: 8 },
    { x: -8, y: -36 },
    { x: 16, y: -26 },
    0.22,
    0.26
  );
  poise.spineBend = -6;
  poise.headTilt = 0.24;

  // Fast resounding downward smash punch aimed straight into opponent's back/chest
  const smash = baseFrame(
    { x: 4, y: -84 },
    26,
    { x: -18, y: 14 },
    { x: -34, y: 8 },
    { x: 34, y: 42 },
    { x: 26, y: 34 },
    0.28,
    0.34
  );
  smash.straight = true;
  smash.turn = 10;
  smash.spineBend = 16;
  smash.headTilt = 0.3;

  const rest = baseFrame(
    { x: 0, y: -86 },
    4,
    { x: -8, y: 10 },
    { x: -22, y: 8 },
    { x: 24, y: -22 },
    { x: 16, y: -14 },
    0.2,
    0.24
  );

  let data: AttackFrameData;
  if (t < 0.42) {
    data = mixFrames(rest, poise, smoothstep(0, 0.2, t));
  } else if (t < 0.56) {
    data = mixFrames(poise, smash, easeOutQuint((t - 0.42) / 0.14));
  } else if (t < 0.8) {
    data = cloneFrame(smash);
  } else {
    data = mixFrames(smash, rest, smoothstep(0.8, 1.0, t));
  }
  const extension = smoothstep(0.42, 0.56, t) * (1 - smoothstep(0.8, 1.0, t));
  return solveAttackFrame(f, data, extension);
}

function attackPose(f: Fighter, duration: number): Pose {
  if (f.attack === 59) {
    return smackdownPose(f, duration);
  }
  if (f.attack === 68) {
    return craneKneeClinchPose(f, duration);
  }
  if (f.attack === 69) {
    return craneDownSmackPose(f, duration);
  }
  const keys = getAttackFrames(f.attack);
  const t = clamp(f.attackT / Math.max(0.05, duration), 0, 1);

  const isQuickStrike = duration <= 0.24 && f.attack !== 38 && f.attack !== 43;
  const coilEnd = f.attack === 38 || f.attack === 43 ? 0.24 : isQuickStrike ? 0.12 : 0.16;
  const snapEnd = f.attack === 38 || f.attack === 43 ? 0.42 : isQuickStrike ? 0.26 : 0.34;
  const holdEnd = isQuickStrike ? 0.64 : 0.58;
  let data: AttackFrameData;
  if (t < coilEnd) {
    data = mixFrames(keys[0], keys[1], smoothstep(0, coilEnd, t));
  } else if (t < snapEnd) {
    data = mixFrames(keys[1], keys[2], easeOutQuint((t - coilEnd) / (snapEnd - coilEnd)));
  } else if (t < holdEnd) {
    data = cloneFrame(keys[2]);
  } else if (t < 0.8) {
    data = mixFrames(keys[2], keys[1], smoothstep(holdEnd, 0.8, t));
  } else {
    data = mixFrames(keys[1], keys[0], smoothstep(0.8, 1.0, t));
  }

  const extension = smoothstep(coilEnd, snapEnd, t) * (1 - smoothstep(holdEnd, 0.84, t));
  data.rear = keys[2].rear;
  data.straight = keys[2].straight && t >= coilEnd && t <= 0.78;
  data.knee = keys[2].knee;
  data.tuck = keys[2].tuck;
  data.sweep = keys[2].sweep;
  data.backKick = keys[2].backKick;

  const result = solveAttackFrame(f, data, extension);
  if (
    (keys[2].knee || keys[2].tuck || keys[2].sweep) &&
    extension < 0.999
  ) {
    const relaxed = cloneFrame(data);
    relaxed.knee = false;
    relaxed.tuck = false;
    relaxed.sweep = false;
    const loose = solveAttackFrame(f, relaxed, extension);
    for (const k of ['ea', 'eb', 'handA', 'handB', 'ka', 'footA', 'kb', 'footB'] as const) {
      result[k] = lerpV(loose[k], result[k], extension);
    }
  }

  if ((f.attack === 16 || f.attack === 51 || f.attack === 58) && t < 0.3) {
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
    { x: backward ? -6 : 4, y: -82 },
    backward ? -16 : 36,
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
    ['launch', 'fall', 'ko', 'head', 'twist', 'body', 'stagger'].includes(f.reaction) &&
    f.stun > 0
  ) {
    const t = smoothstep(0, 0.14, f.reactionT);
    const fallMix =
      f.vy < -120 && (f.knockdown || f.reaction === 'fall' || f.reaction === 'ko')
        ? smoothstep(-120, -440, f.vy)
        : 0;
    // Stretched backward launch flight (straightened torso & trailing legs flying backward off ground)
    const launchStretch = baseFrame(
      { x: 0, y: -82 },
      -46,
      { x: 64, y: -10 },
      { x: 54, y: -4 },
      { x: 18, y: -28 },
      { x: -18, y: 4 },
      0.22,
      0.28
    );
    launchStretch.spineBend = -4;
    launchStretch.squash = 1.06;
    launchStretch.headTilt = -0.22;

    // Gradual pitch back toward horizontal right before landing onto the back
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

  // Spine arches outward toward the landing side (-dir) through the overhead whip, then flattens completely at arcT = 1
  const hip: Vec2 = { x: f.x, y: FLOOR_Y - f.y + lerp(-78, -7, arcT) };
  const waist: Vec2 = { x: hip.x - dir * bow * 15, y: hip.y - lerp(26, 24, arcT) };
  const chest: Vec2 = { x: hip.x - dir * bow * 22, y: hip.y - lerp(52, 48, arcT) };
  const neck: Vec2 = { x: chest.x + dir * bow * 4, y: chest.y - lerp(9, 12, arcT) };
  const head: Vec2 = {
    x: chest.x + dir * (bow * 10 + arcT * 4),
    y: chest.y - lerp(24, 28, arcT),
  };

  // Stretched arm held toward the thrower's grip during lift, settling beside body on ground impact
  const sa: Vec2 = { x: chest.x - dir * 4, y: chest.y + 2 * (1 - arcT) };
  const ea: Vec2 = {
    x: sa.x - dir * lerp(36, -24, arcT * arcT),
    y: sa.y + lerp(4, -22, arcT),
  };
  const handA: Vec2 = {
    x: sa.x - dir * lerp(72, -50, arcT * arcT),
    y: sa.y + lerp(8, -2, arcT),
  };

  // Free arm whips outward then flattens onto floor behind head
  const sb: Vec2 = { x: chest.x + dir * 4, y: chest.y + 2 };
  const eb: Vec2 = {
    x: sb.x + dir * lerp(24, 4, arcT),
    y: sb.y - lerp(14, 16, arcT),
  };
  const handB: Vec2 = {
    x: sb.x + dir * lerp(38, 6, arcT),
    y: sb.y - lerp(36, 36, arcT),
  };

  // Legs whip and curl slightly along the outward arch, then straighten onto the floor on landing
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
    const bendSide = Math.abs(cross) > 40 ? (cross < 0 ? 1 : -1) : -f.face;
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
