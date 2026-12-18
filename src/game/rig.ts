import { FLOOR_Y } from './constants';
import { Fighter, Pose, SashNode, Vec2 } from './types';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}

export function easeOutQuint(t: number): number {
  const u = clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 5);
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function addV(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function subV(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scaleV(a: Vec2, s: number): Vec2 {
  return { x: a.x * s, y: a.y * s };
}

export function lerpV(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

export function normV(a: Vec2): Vec2 {
  const d = Math.hypot(a.x, a.y);
  return d > 1e-6 ? { x: a.x / d, y: a.y / d } : { x: 0, y: 0 };
}

export function rotV(v: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

export function footDrop(angle: number): number {
  return 5.0 + Math.max(-2 * Math.sin(angle), 8 * Math.sin(angle));
}

export function footSoleMaxY(position: Vec2, angle: number): number {
  let maxY = -Infinity;
  for (let i = 0; i <= 16; i++) {
    const a = (Math.PI * 2 * i) / 16;
    const rx = Math.cos(a) * 5 + (Math.cos(a) >= 0 ? 8 : -2);
    const ry = Math.sin(a) * 5;
    const r = rotV({ x: rx, y: ry }, angle);
    const py = position.y + r.y;
    if (py > maxY) maxY = py;
  }
  return maxY;
}

/**
 * Analytical 2-bone IK solver with constant bone lengths and bend polarity.
 */
export function solveLimbIK(a: Vec2, b: Vec2, length: number, side: number): [Vec2, Vec2] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rawDist = Math.hypot(dx, dy);
  const distance = clamp(rawDist, 0.001, length * 2 - 0.001);
  const ax = rawDist > 1e-6 ? dx / rawDist : 0;
  const ay = rawDist > 1e-6 ? dy / rawDist : 1;
  const h = Math.sqrt(Math.max(0, length * length - distance * distance * 0.25));
  return [
    {
      x: a.x + ax * distance * 0.5 - ay * h * side,
      y: a.y + ay * distance * 0.5 + ax * h * side,
    },
    {
      x: a.x + ax * distance,
      y: a.y + ay * distance,
    },
  ];
}

export function createSashChain(x: number, y: number, count: number): SashNode[] {
  const nodes: SashNode[] = [];
  for (let i = 0; i < count; i++) {
    nodes.push({ x: x - i * 7, y: y + i * 2.5, ox: x - i * 7, oy: y + i * 2.5 });
  }
  return nodes;
}

export function createDrapeChain(x: number, y: number, count: number, segLen = 7): SashNode[] {
  const nodes: SashNode[] = [];
  for (let i = 0; i < count; i++) {
    nodes.push({ x, y: y + i * segLen, ox: x, oy: y + i * segLen });
  }
  return nodes;
}

export function stepSashChain(
  nodes: SashNode[],
  anchor: Vec2,
  windX: number,
  gravity: number,
  segLen: number,
  dt: number
): void {
  if (nodes.length === 0) return;
  nodes[0].x = anchor.x;
  nodes[0].y = anchor.y;
  nodes[0].ox = anchor.x;
  nodes[0].oy = anchor.y;

  const damping = Math.pow(0.91, dt * 60);
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const vx = (n.x - n.ox) * damping;
    const vy = (n.y - n.oy) * damping;
    n.ox = n.x;
    n.oy = n.y;
    n.x += vx + windX * dt * dt * 60;
    n.y += vy + gravity * dt * dt * 60;
  }

  for (let iter = 0; iter < 4; iter++) {
    nodes[0].x = anchor.x;
    nodes[0].y = anchor.y;
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const diff = (d - segLen) / d;
      if (i === 1) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.3;
        a.y += dy * diff * 0.3;
        b.x -= dx * diff * 0.7;
        b.y -= dy * diff * 0.7;
      }
      if (b.y > FLOOR_Y - 2) {
        b.y = FLOOR_Y - 2;
      }
    }
  }
}

/**
 * Controlled cloth drape physics for waist-down garments:
 * hangs naturally downward with subtle fluid inertia rather than flapping wildly like a ribbon.
 */
export function stepGarmentDrape(
  nodes: SashNode[],
  anchor: Vec2,
  guideTip: Vec2,
  windX: number,
  gravity: number,
  segLen: number,
  dt: number
): void {
  if (nodes.length === 0) return;
  nodes[0].x = anchor.x;
  nodes[0].y = anchor.y;
  nodes[0].ox = anchor.x;
  nodes[0].oy = anchor.y;

  const damping = Math.pow(0.76, dt * 60);
  const guidePull = Math.min(0.28, dt * 7.5);
  const nMax = Math.max(1, nodes.length - 1);

  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const t = i / nMax;
    const vx = clamp((n.x - n.ox) * damping, -12, 12);
    const vy = clamp((n.y - n.oy) * damping, -10, 14);
    n.ox = n.x;
    n.oy = n.y;
    n.x += vx + windX * dt * dt * 28;
    n.y += vy + gravity * dt * dt * 60;

    // Gentle drape pull toward the natural downward hang / thigh guide
    const targetX = lerp(anchor.x, guideTip.x, t);
    const targetY = lerp(anchor.y, guideTip.y, t);
    n.x = lerp(n.x, targetX, guidePull * (0.55 + 0.45 * (1 - t)));
    n.y = lerp(n.y, targetY, guidePull * 0.28);
  }

  for (let iter = 0; iter < 5; iter++) {
    nodes[0].x = anchor.x;
    nodes[0].y = anchor.y;
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const diff = (d - segLen) / d;
      if (i === 1) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.25;
        a.y += dy * diff * 0.25;
        b.x -= dx * diff * 0.75;
        b.y -= dy * diff * 0.75;
      }
      if (b.y > FLOOR_Y - 3) {
        b.y = FLOOR_Y - 3;
      }
    }
  }
}

/**
 * Draw crisp straight-segmented tapered bone (`a -> b`) with rounded caps
 * so limbs maintain clean Pivot/Hyun's Dojo knee & elbow angles without curving like rubber.
 */
function drawBoneSegment(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  rA: number,
  rB: number,
  color: string
): void {
  const dir = normV(subV(b, a));
  if (Math.hypot(b.x - a.x, b.y - a.y) < 0.5) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(a.x, a.y, rA, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const n = { x: -dir.y, y: dir.x };
  const angle = Math.atan2(dir.y, dir.x);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(a.x + n.x * rA, a.y + n.y * rA);
  ctx.lineTo(b.x + n.x * rB, b.y + n.y * rB);
  ctx.arc(b.x, b.y, rB, angle + Math.PI * 0.5, angle - Math.PI * 0.5, true);
  ctx.lineTo(a.x - n.x * rA, a.y - n.y * rA);
  ctx.arc(a.x, a.y, rA, angle - Math.PI * 0.5, angle + Math.PI * 0.5, true);
  ctx.closePath();
  ctx.fill();
}

function drawArticulatedLimb(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  joint: Vec2,
  b: Vec2,
  rStart: number,
  rJoint: number,
  rEnd: number,
  color: string
): void {
  drawBoneSegment(ctx, a, joint, rStart, rJoint, color);
  drawBoneSegment(ctx, joint, b, rJoint, rEnd, color);
}

/**
 * Draw unified curved spine torso (hip -> waist -> chest -> neck).
 * Supports distinct style silhouettes: Mountain muscular bulk, Crane natural feminine bust & glutes,
 * Tiger athletic V-taper, and Shadow lean frame.
 */
function traceFluidTorso(
  ctx: CanvasRenderingContext2D,
  g: Pose,
  gender: 'male' | 'female',
  direction: number,
  styleId: number,
  expand = 0
): void {
  const spine1 = normV(subV(g.waist, g.hip));
  const spine2 = normV(subV(g.chest, g.waist));
  const spine3 = normV(subV(g.neck, g.chest));
  const nHip = { x: -spine1.y, y: spine1.x };
  const nWaist = { x: -spine2.y, y: spine2.x };
  const nChest = { x: -spine3.y, y: spine3.x };

  const fHip = scaleV(nHip, direction);
  const bHip = scaleV(nHip, -direction);
  const fWaist = scaleV(nWaist, direction);
  const bWaist = scaleV(nWaist, -direction);
  const fChest = scaleV(nChest, direction);
  const bChest = scaleV(nChest, -direction);
  const downDir = scaleV(spine1, -1);

  const isFem = gender === 'female' || styleId === 1;
  if (isFem) {
    const hFront = addV(g.hip, scaleV(fHip, 11.8 + expand));
    const wFront = addV(g.waist, scaleV(fWaist, 4.8 + expand));
    const underBust = addV(lerpV(g.waist, g.chest, 0.30), scaleV(fWaist, 11.4 + expand));
    const bustApex = addV(lerpV(g.waist, g.chest, 0.64), scaleV(fChest, 27.8 + expand));
    const upperChest = addV(g.chest, scaleV(fChest, 12.2 + expand));
    const neckFront = addV(g.neck, scaleV(fChest, 5.8 + expand));

    const neckBack = addV(g.neck, scaleV(bChest, 5.8 + expand));
    const chestBack = addV(g.chest, scaleV(bChest, 10.0 + expand));
    const waistBack = addV(g.waist, scaleV(bWaist, 4.6 + expand));
    const gluteCtrl = addV(lerpV(g.waist, g.hip, 0.48), scaleV(bHip, 18.6 + expand));
    const gluteApex = addV(lerpV(g.waist, g.hip, 0.84), scaleV(bHip, 28.4 + expand));
    const hipLowBack = addV(addV(g.hip, scaleV(downDir, 9.2 + expand)), scaleV(bHip, 19.0 + expand));
    const hipBottom = addV(g.hip, scaleV(downDir, 12.6 + expand));

    ctx.beginPath();
    ctx.moveTo(hFront.x, hFront.y);
    ctx.quadraticCurveTo(wFront.x, wFront.y, underBust.x, underBust.y);
    ctx.quadraticCurveTo(bustApex.x, bustApex.y, upperChest.x, upperChest.y);
    ctx.lineTo(neckFront.x, neckFront.y);
    ctx.lineTo(neckBack.x, neckBack.y);
    ctx.quadraticCurveTo(chestBack.x, chestBack.y, waistBack.x, waistBack.y);
    ctx.quadraticCurveTo(gluteCtrl.x, gluteCtrl.y, gluteApex.x, gluteApex.y);
    ctx.quadraticCurveTo(hipLowBack.x, hipLowBack.y, hipBottom.x, hipBottom.y);
    ctx.quadraticCurveTo(addV(hFront, scaleV(downDir, 6 + expand)).x, addV(hFront, scaleV(downDir, 6 + expand)).y, hFront.x, hFront.y);
    ctx.closePath();
    return;
  }

  // Male torso profiles: 0 = Mountain (extra thick), 2 = Tiger (lean & tall), 3 = Shadow (normal athletic)
  const rHip = (styleId === 0 ? 16.4 : styleId === 3 ? 10.6 : 8.8) + expand;
  const rWaist = (styleId === 0 ? 14.2 : styleId === 3 ? 8.6 : 6.9) + expand;
  const rChest = (styleId === 0 ? 22.8 : styleId === 3 ? 14.8 : 12.6) + expand;
  const rNeck = (styleId === 0 ? 9.2 : styleId === 3 ? 6.6 : 5.8) + expand;
  const pecBump = (styleId === 0 ? 2.0 : styleId === 2 ? 0.4 : 0.6) + expand * 0.1;

  const hFront = addV(g.hip, scaleV(fHip, rHip));
  const hBack = addV(g.hip, scaleV(bHip, rHip * 0.98));
  const wFront = addV(g.waist, scaleV(fWaist, rWaist));
  const wBack = addV(g.waist, scaleV(bWaist, rWaist * 0.95));
  const cFront = addV(g.chest, scaleV(fChest, rChest + pecBump));
  const cBack = addV(g.chest, scaleV(bChest, rChest * 0.95));
  const nFront = addV(g.neck, scaleV(fChest, rNeck));
  const nBack = addV(g.neck, scaleV(bChest, rNeck));
  const hBottom = addV(g.hip, scaleV(downDir, rHip * 0.92));

  ctx.beginPath();
  ctx.moveTo(hFront.x, hFront.y);
  ctx.quadraticCurveTo(wFront.x, wFront.y, cFront.x, cFront.y);
  ctx.lineTo(nFront.x, nFront.y);
  ctx.lineTo(nBack.x, nBack.y);
  ctx.lineTo(cBack.x, cBack.y);
  ctx.quadraticCurveTo(wBack.x, wBack.y, hBack.x, hBack.y);
  ctx.quadraticCurveTo(hBottom.x, hBottom.y, hFront.x, hFront.y);
  ctx.closePath();
}

function drawFluidFoot(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  angle: number,
  direction: number,
  color: string,
  footScale = 1,
  expand = 0
): void {
  const fwd = { x: Math.cos(angle) * direction, y: Math.sin(angle) };
  const up = { x: -fwd.y * direction, y: fwd.x * direction };
  const heel = subV(pos, scaleV(fwd, 3 * footScale));
  const toe = addV(pos, scaleV(fwd, 11.5 * footScale));
  const arch = lerpV(heel, toe, 0.5);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(heel.x + up.x * (4.4 * footScale + expand), heel.y + up.y * (4.4 * footScale + expand));
  ctx.quadraticCurveTo(
    arch.x + up.x * (4.8 * footScale + expand),
    arch.y + up.y * (4.8 * footScale + expand),
    toe.x + up.x * (3.2 * footScale + expand),
    toe.y + up.y * (3.2 * footScale + expand)
  );
  ctx.arc(toe.x, toe.y, 3.2 * footScale + expand, 0, Math.PI * 2);
  ctx.lineTo(toe.x - up.x * (2.6 * footScale + expand), toe.y - up.y * (2.6 * footScale + expand));
  ctx.quadraticCurveTo(
    arch.x - up.x * (3.6 * footScale + expand),
    arch.y - up.y * (3.6 * footScale + expand),
    heel.x - up.x * (4.2 * footScale + expand),
    heel.y - up.y * (4.2 * footScale + expand)
  );
  ctx.closePath();
  ctx.fill();
}

function drawClothRibbon(
  ctx: CanvasRenderingContext2D,
  nodes: SashNode[],
  color: string,
  baseWidth: number,
  tipWidth: number,
  alpha: number
): void {
  if (nodes.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;

  const leftPts: Vec2[] = [];
  const rightPts: Vec2[] = [];

  for (let i = 0; i < nodes.length; i++) {
    const curr = nodes[i];
    const next = nodes[Math.min(nodes.length - 1, i + 1)];
    const prev = nodes[Math.max(0, i - 1)];
    const dir = normV({ x: next.x - prev.x, y: next.y - prev.y });
    const n = { x: -dir.y, y: dir.x };
    const t = i / (nodes.length - 1);
    const w = lerp(baseWidth, tipWidth, t);
    leftPts.push({ x: curr.x + n.x * w, y: curr.y + n.y * w });
    rightPts.push({ x: curr.x - n.x * w, y: curr.y - n.y * w });
  }

  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) {
    const mid = lerpV(leftPts[i - 1], leftPts[i], 0.5);
    ctx.quadraticCurveTo(leftPts[i - 1].x, leftPts[i - 1].y, mid.x, mid.y);
  }
  const tip = nodes[nodes.length - 1];
  ctx.lineTo(tip.x, tip.y);
  for (let i = rightPts.length - 1; i >= 1; i--) {
    const mid = lerpV(rightPts[i], rightPts[i - 1], 0.5);
    ctx.quadraticCurveTo(rightPts[i].x, rightPts[i].y, mid.x, mid.y);
  }
  ctx.lineTo(rightPts[0].x, rightPts[0].y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draw style-distinct forearm & hand guard on either arm (`elbow -> hand`).
 * Each fighter uses a different guard type, length, and trim detail.
 */
function drawStyleArmGuard(
  ctx: CanvasRenderingContext2D,
  elbow: Vec2,
  hand: Vec2,
  rElbow: number,
  rWrist: number,
  styleId: number,
  baseColor: string,
  direction: number,
  isBack: boolean
): void {
  const col = isBack
    ? styleId === 3
      ? '#2b3340'
      : shiftHexColor(baseColor, -0.22)
    : styleId === 3
    ? '#3a4556'
    : baseColor;
  const trim = isBack
    ? styleId === 1
      ? '#d8d8dc'
      : styleId === 3
      ? '#6b7a8c'
      : shiftHexColor(baseColor, 0.16)
    : styleId === 1
    ? '#ffffff'
    : styleId === 3
    ? '#8ea0b5'
    : shiftHexColor(baseColor, 0.36);

  const dir = normV(subV(hand, elbow));
  const perp = { x: -dir.y * direction, y: dir.x * direction };

  if (styleId === 0) {
    // Mountain: Long heavy blue armored forearm gauntlet + dual dark strap bands
    const pStart = lerpV(elbow, hand, 0.24);
    const pEnd = lerpV(elbow, hand, 0.94);
    drawBoneSegment(ctx, pStart, pEnd, rElbow + 1.8, rWrist + 1.9, col);

    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const r0 = addV(pStart, scaleV(perp, rElbow + 1.2));
    const r1 = addV(pEnd, scaleV(perp, rWrist + 1.4));
    ctx.moveTo(r0.x, r0.y);
    ctx.lineTo(r1.x, r1.y);
    ctx.stroke();

    ctx.strokeStyle = '#0d1b2e';
    ctx.lineWidth = 1.9;
    for (const t of [0.38, 0.74]) {
      const c = lerpV(elbow, hand, t);
      const w = lerp(rElbow, rWrist, t) + 1.7;
      ctx.beginPath();
      ctx.moveTo(c.x - perp.x * w, c.y - perp.y * w);
      ctx.lineTo(c.x + perp.x * w, c.y + perp.y * w);
      ctx.stroke();
    }
  } else if (styleId === 1) {
    // Crane: Sleek shorter crimson silk wrist-forearm wraps with crisp white criss-cross lacing
    const pStart = lerpV(elbow, hand, 0.5);
    const pEnd = lerpV(elbow, hand, 0.95);
    drawBoneSegment(ctx, pStart, pEnd, rElbow + 0.7, rWrist + 0.9, col);

    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (const t of [0.51, 0.91]) {
      const c = lerpV(elbow, hand, t);
      const w = lerp(rElbow, rWrist, t) + 0.9;
      ctx.beginPath();
      ctx.moveTo(c.x - perp.x * w, c.y - perp.y * w);
      ctx.lineTo(c.x + perp.x * w, c.y + perp.y * w);
      ctx.stroke();
    }

    const pA = lerpV(elbow, hand, 0.57);
    const pB = lerpV(elbow, hand, 0.72);
    const pC = lerpV(elbow, hand, 0.87);
    const wA = lerp(rElbow, rWrist, 0.57) + 0.7;
    const wB = lerp(rElbow, rWrist, 0.72) + 0.7;
    const wC = lerp(rElbow, rWrist, 0.87) + 0.7;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(pA.x + perp.x * wA, pA.y + perp.y * wA);
    ctx.lineTo(pB.x - perp.x * wB, pB.y - perp.y * wB);
    ctx.moveTo(pA.x - perp.x * wA, pA.y - perp.y * wA);
    ctx.lineTo(pB.x + perp.x * wB, pB.y + perp.y * wB);
    ctx.moveTo(pB.x + perp.x * wB, pB.y + perp.y * wB);
    ctx.lineTo(pC.x - perp.x * wC, pC.y - perp.y * wC);
    ctx.moveTo(pB.x - perp.x * wB, pB.y - perp.y * wB);
    ctx.lineTo(pC.x + perp.x * wC, pC.y + perp.y * wC);
    ctx.stroke();
  } else if (styleId === 2) {
    // Tiger: Medium-length ribbed amber bracer with bold dark tiger-stripe wrap rings
    const pStart = lerpV(elbow, hand, 0.36);
    const pEnd = lerpV(elbow, hand, 0.9);
    drawBoneSegment(ctx, pStart, pEnd, rElbow + 1.1, rWrist + 1.0, col);

    ctx.strokeStyle = '#18110b';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    for (const t of [0.46, 0.62, 0.78]) {
      const c = lerpV(elbow, hand, t);
      const w = lerp(rElbow, rWrist, t) + 1.0;
      ctx.beginPath();
      ctx.moveTo(c.x - perp.x * w, c.y - perp.y * w);
      ctx.lineTo(c.x + perp.x * w + dir.x * 2.2, c.y + perp.y * w + dir.y * 2.2);
      ctx.stroke();
    }
    const cuff = lerpV(elbow, hand, 0.89);
    const cw = rWrist + 1.2;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cuff.x - perp.x * cw, cuff.y - perp.y * cw);
    ctx.lineTo(cuff.x + perp.x * cw, cuff.y + perp.y * cw);
    ctx.stroke();
  } else {
    // Shadow: Full-length sleek dark-slate shinobi forearm sleeve with silver edge piping
    const pStart = lerpV(elbow, hand, 0.18);
    const pEnd = lerpV(elbow, hand, 0.95);
    drawBoneSegment(ctx, pStart, pEnd, rElbow + 1.0, rWrist + 1.0, col);

    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const s0 = addV(pStart, scaleV(perp, rElbow + 0.6));
    const s1 = addV(pEnd, scaleV(perp, rWrist + 0.6));
    ctx.moveTo(s0.x, s0.y);
    ctx.lineTo(s1.x, s1.y);
    ctx.stroke();

    const cuff = lerpV(elbow, hand, 0.9);
    const cw = rWrist + 1.1;
    ctx.beginPath();
    ctx.moveTo(cuff.x - perp.x * cw, cuff.y - perp.y * cw);
    ctx.lineTo(cuff.x + perp.x * cw, cuff.y + perp.y * cw);
    ctx.stroke();
  }
}

/**
 * Draw style-distinct shin & ankle leg guard on either leg (`knee -> foot`).
 * Distinct per-fighter length, silhouette, and wrap/armor pattern.
 */
function drawStyleLegGuard(
  ctx: CanvasRenderingContext2D,
  knee: Vec2,
  foot: Vec2,
  rKnee: number,
  rAnkle: number,
  styleId: number,
  baseColor: string,
  direction: number,
  isBack: boolean
): void {
  const col = isBack
    ? styleId === 3
      ? '#2b3340'
      : shiftHexColor(baseColor, -0.22)
    : styleId === 3
    ? '#3a4556'
    : baseColor;
  const trim = isBack
    ? styleId === 1
      ? '#d8d8dc'
      : styleId === 3
      ? '#6b7a8c'
      : shiftHexColor(baseColor, 0.16)
    : styleId === 1
    ? '#ffffff'
    : styleId === 3
    ? '#8ea0b5'
    : shiftHexColor(baseColor, 0.36);

  const dir = normV(subV(foot, knee));
  const perp = { x: -dir.y * direction, y: dir.x * direction };

  if (styleId === 0) {
    // Mountain: Long heavy armored blue shin plates with raised front guard & dual buckle straps
    const pStart = lerpV(knee, foot, 0.24);
    const pEnd = lerpV(knee, foot, 0.88);
    drawBoneSegment(ctx, pStart, pEnd, rKnee + 1.9, rAnkle + 1.8, col);

    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const g0 = addV(pStart, scaleV(perp, rKnee + 1.4));
    const g1 = addV(pEnd, scaleV(perp, rAnkle + 1.4));
    ctx.moveTo(g0.x, g0.y);
    ctx.lineTo(g1.x, g1.y);
    ctx.stroke();

    ctx.strokeStyle = '#0d1b2e';
    ctx.lineWidth = 2.1;
    for (const t of [0.36, 0.74]) {
      const c = lerpV(knee, foot, t);
      const w = lerp(rKnee, rAnkle, t) + 1.8;
      ctx.beginPath();
      ctx.moveTo(c.x - perp.x * w, c.y - perp.y * w);
      ctx.lineTo(c.x + perp.x * w, c.y + perp.y * w);
      ctx.stroke();
    }
  } else if (styleId === 1) {
    // Crane: Slender ankle-to-mid-shin crimson ribbon bindings with crisp white helical cross-wraps
    const pStart = lerpV(knee, foot, 0.46);
    const pEnd = lerpV(knee, foot, 0.92);
    drawBoneSegment(ctx, pStart, pEnd, rKnee * 0.88 + 0.8, rAnkle + 0.9, col);

    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (const t of [0.47, 0.9]) {
      const c = lerpV(knee, foot, t);
      const w = lerp(rKnee * 0.88, rAnkle, t) + 1.0;
      ctx.beginPath();
      ctx.moveTo(c.x - perp.x * w, c.y - perp.y * w);
      ctx.lineTo(c.x + perp.x * w, c.y + perp.y * w);
      ctx.stroke();
    }

    const pA = lerpV(knee, foot, 0.54);
    const pB = lerpV(knee, foot, 0.69);
    const pC = lerpV(knee, foot, 0.84);
    const wA = lerp(rKnee * 0.88, rAnkle, 0.54) + 0.8;
    const wB = lerp(rKnee * 0.88, rAnkle, 0.69) + 0.8;
    const wC = lerp(rKnee * 0.88, rAnkle, 0.84) + 0.8;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pA.x + perp.x * wA, pA.y + perp.y * wA);
    ctx.lineTo(pB.x - perp.x * wB, pB.y - perp.y * wB);
    ctx.moveTo(pA.x - perp.x * wA, pA.y - perp.y * wA);
    ctx.lineTo(pB.x + perp.x * wB, pB.y + perp.y * wB);
    ctx.moveTo(pB.x + perp.x * wB, pB.y + perp.y * wB);
    ctx.lineTo(pC.x - perp.x * wC, pC.y - perp.y * wC);
    ctx.moveTo(pB.x - perp.x * wB, pB.y - perp.y * wB);
    ctx.lineTo(pC.x + perp.x * wC, pC.y + perp.y * wC);
    ctx.stroke();
  } else if (styleId === 2) {
    // Tiger: Medium-high amber shin wraps with angled dark chevron bindings
    const pStart = lerpV(knee, foot, 0.34);
    const pEnd = lerpV(knee, foot, 0.86);
    drawBoneSegment(ctx, pStart, pEnd, rKnee * 0.92 + 1.0, rAnkle + 0.9, col);

    ctx.strokeStyle = '#18110b';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (const t of [0.44, 0.6, 0.76]) {
      const c = lerpV(knee, foot, t);
      const w = lerp(rKnee * 0.92, rAnkle, t) + 1.0;
      ctx.beginPath();
      ctx.moveTo(c.x - perp.x * w, c.y - perp.y * w);
      ctx.lineTo(c.x + dir.x * 3.0, c.y + dir.y * 3.0);
      ctx.lineTo(c.x + perp.x * w, c.y + perp.y * w);
      ctx.stroke();
    }
  } else {
    // Shadow: Full-shin dark-slate greaves with sleek silver-slate vertical piping & ankle lock
    const pStart = lerpV(knee, foot, 0.2);
    const pEnd = lerpV(knee, foot, 0.94);
    drawBoneSegment(ctx, pStart, pEnd, rKnee + 0.9, rAnkle + 0.9, col);

    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const s0 = addV(pStart, scaleV(perp, rKnee + 0.6));
    const s1 = addV(pEnd, scaleV(perp, rAnkle + 0.6));
    ctx.moveTo(s0.x, s0.y);
    ctx.lineTo(s1.x, s1.y);
    ctx.stroke();

    for (const t of [0.24, 0.88]) {
      const c = lerpV(knee, foot, t);
      const w = lerp(rKnee, rAnkle, t) + 1.0;
      ctx.beginPath();
      ctx.moveTo(c.x - perp.x * w, c.y - perp.y * w);
      ctx.lineTo(c.x + perp.x * w, c.y + perp.y * w);
      ctx.stroke();
    }
  }
}

function shiftHexColor(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const mix = (c: number) =>
    factor >= 0
      ? Math.round(clamp(c + (255 - c) * factor, 0, 255))
      : Math.round(clamp(c * (1 + factor), 0, 255));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/**
 * Smooth realistic fighting qi aura: layered translucent mist + rising wisps hugging the silhouette.
 */
export function drawFightingAura(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  g: Pose,
  phase: number,
  intensity: number
): void {
  if (intensity <= 0.02) return;
  ctx.save();

  const center = lerpV(g.hip, g.chest, 0.5);
  const radius = 58 + intensity * 26;
  const grad = ctx.createRadialGradient(center.x, center.y, 10, center.x, center.y, radius);
  grad.addColorStop(0, f.auraColor);
  grad.addColorStop(0.5, `${f.auraColor}55`);
  grad.addColorStop(1, `${f.auraColor}00`);

  ctx.globalAlpha = 0.24 * intensity;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(center.x, center.y - 6, radius * 0.72, radius * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing ascending qi wisps around waist, shoulders, and head
  ctx.fillStyle = f.auraColor;
  const anchors = [g.hip, g.waist, g.chest, g.head, g.sa, g.sb];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const t = (phase * 2.4 + i * 0.42) % 1;
    const sway = Math.sin(phase * 6.5 + i * 1.9) * (9 + intensity * 7);
    const rise = t * (34 + intensity * 26);
    const w = (1 - t) * (6 + intensity * 5);
    const alpha = Math.sin(t * Math.PI) * 0.34 * intensity;
    if (alpha <= 0.01) continue;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(a.x - w, a.y);
    ctx.quadraticCurveTo(a.x + sway * 0.6, a.y - rise * 0.55, a.x + sway, a.y - rise);
    ctx.quadraticCurveTo(a.x + sway * 0.4 + w * 0.7, a.y - rise * 0.45, a.x + w, a.y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Render the fluid 1-figure Wuxia martial artist:
 * - Main body (head, torso, arms, legs, hands, feet) is ALWAYS 100% solid black silhouette.
 * - Enemies render as pure black silhouettes while preserving male/female anatomy.
 * - MP wears flowing long split colored garments & strict single-color attachments.
 */
export function drawFluidFighter(
  ctx: CanvasRenderingContext2D,
  f: Fighter | null,
  g: Pose,
  baseColor: string,
  rimColor: string,
  sashColor: string,
  direction: number,
  gender: 'male' | 'female' = 'male',
  alpha = 1.0,
  styleOverride?: number,
  headbandOverride?: string,
  nakedOverride?: boolean,
  phase = 0
): void {
  const styleId = styleOverride ?? (f ? f.style : gender === 'female' ? 1 : 2);
  const attachColor = headbandOverride ?? (f ? f.headbandColor : sashColor);
  const isGhost = alpha < 0.9;
  const isFem = gender === 'female' || styleId === 1;
  const isNaked = Boolean(nakedOverride ?? f?.naked);

  // Per-style limb & head scale factors for unmistakable silhouettes
  const limbScale =
    styleId === 0 ? 1.46 : styleId === 1 ? 1.15 : styleId === 2 ? 0.94 : 1.06;
  const headR = styleId === 0 ? 19.6 : styleId === 1 ? 17.6 : styleId === 2 ? 17.0 : 17.6;
  const footScale = styleId === 0 ? 1.28 : styleId === 1 ? 1.08 : styleId === 2 ? 1.0 : 1.06;

  const legBackR = [7.4 * limbScale, 5.7 * limbScale, 4.4 * limbScale] as const;
  const legFrontR = [8.0 * limbScale, 6.1 * limbScale, 4.8 * limbScale] as const;
  const armBackR = [6.0 * limbScale, 4.8 * limbScale, 4.2 * limbScale] as const;
  const armFrontR = [6.6 * limbScale, 5.2 * limbScale, 4.5 * limbScale] as const;
  const fistBackR = 5.4 * limbScale;
  const fistFrontR = 6.2 * limbScale;

  ctx.save();
  const outAlpha = ctx.globalAlpha * alpha;
  ctx.globalAlpha = outAlpha;

  // Main body is ALWAYS 100% solid black silhouette (#0b0b0d), back limbs slightly deeper (#060608)
  const bodyBlack = isGhost ? baseColor : '#0b0b0d';
  const bodyBackBlack = isGhost ? shiftHexColor(baseColor, -0.24) : '#060608';

  // 1. Headband & Crane ponytail (behind figure)
  if (f && !isGhost) {
    if (isFem) {
      drawClothRibbon(ctx, f.ponytail, rimColor, 7.2, 1.3, 0.34 * outAlpha);
      drawClothRibbon(ctx, f.ponytail, bodyBlack, 6.2, 1.1, 0.99 * outAlpha);
    }
    if (!isNaked) {
      const hbWidth = styleId === 0 ? 4.2 : styleId === 3 ? 3.6 : 3.3;
      drawClothRibbon(ctx, f.headband, attachColor, hbWidth, 0.8, 0.95 * outAlpha);
    }
  }

  // 2. Subtle rim-light edge for separation against painted arenas
  if (!isGhost) {
    ctx.globalAlpha = isNaked ? 0.26 * outAlpha : 0.36 * outAlpha;
    drawArticulatedLimb(ctx, g.hip, g.kb, g.footB, legBackR[0] + 0.8, legBackR[1] + 0.7, legBackR[2] + 0.7, rimColor);
    drawArticulatedLimb(ctx, g.sb, g.eb, g.handB, armBackR[0] + 0.8, armBackR[1] + 0.6, armBackR[2] + 0.6, rimColor);
    ctx.fillStyle = rimColor;
    traceFluidTorso(ctx, g, gender, direction, styleId, 1.7);
    ctx.fill();
    drawArticulatedLimb(ctx, g.hip, g.ka, g.footA, legFrontR[0] + 0.8, legFrontR[1] + 0.7, legFrontR[2] + 0.7, rimColor);
    drawArticulatedLimb(ctx, g.sa, g.ea, g.handA, armFrontR[0] + 0.8, armFrontR[1] + 0.6, armFrontR[2] + 0.6, rimColor);
    ctx.beginPath();
    ctx.arc(g.head.x, g.head.y, headR + 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = outAlpha;
  }

  // 3. Back limbs (solid black silhouette + style-distinct leg & arm guards)
  drawArticulatedLimb(ctx, g.hip, g.kb, g.footB, legBackR[0], legBackR[1], legBackR[2], bodyBackBlack);
  if (!isGhost && !isNaked) {
    drawStyleLegGuard(ctx, g.kb, g.footB, legBackR[1], legBackR[2], styleId, attachColor, direction, true);
  }
  drawFluidFoot(ctx, g.footB, g.toeB, direction, bodyBackBlack, footScale);

  drawArticulatedLimb(ctx, g.sb, g.eb, g.handB, armBackR[0], armBackR[1], armBackR[2], bodyBackBlack);
  if (styleId === 0 && !isGhost) {
    ctx.fillStyle = bodyBackBlack;
    ctx.beginPath();
    ctx.arc(g.sb.x, g.sb.y, 12.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!isGhost && !isNaked) {
    drawStyleArmGuard(ctx, g.eb, g.handB, armBackR[1], armBackR[2], styleId, attachColor, direction, true);
  }
  ctx.fillStyle = bodyBackBlack;
  ctx.beginPath();
  ctx.arc(g.handB.x, g.handB.y, fistBackR, 0, Math.PI * 2);
  ctx.fill();

  // 4. Unified curved spine torso & head (clean silhouette — no torso/waist outfits)
  ctx.fillStyle = bodyBlack;
  traceFluidTorso(ctx, g, gender, direction, styleId, 0);
  ctx.fill();

  ctx.fillStyle = bodyBlack;
  ctx.beginPath();
  ctx.arc(g.head.x, g.head.y, headR, 0, Math.PI * 2);
  ctx.fill();

  // 5. Front leg & front arm (solid black silhouette + style-distinct leg & arm guards)
  drawArticulatedLimb(ctx, g.hip, g.ka, g.footA, legFrontR[0], legFrontR[1], legFrontR[2], bodyBlack);
  if (!isGhost && !isNaked) {
    drawStyleLegGuard(ctx, g.ka, g.footA, legFrontR[1], legFrontR[2], styleId, attachColor, direction, false);
  }
  drawFluidFoot(ctx, g.footA, g.toeA, direction, bodyBlack, footScale);

  drawArticulatedLimb(ctx, g.sa, g.ea, g.handA, armFrontR[0], armFrontR[1], armFrontR[2], bodyBlack);
  if (styleId === 0 && !isGhost) {
    ctx.fillStyle = bodyBlack;
    ctx.beginPath();
    ctx.arc(g.sa.x, g.sa.y, 13.0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!isGhost && !isNaked) {
    drawStyleArmGuard(ctx, g.ea, g.handA, armFrontR[1], armFrontR[2], styleId, attachColor, direction, false);
  }
  ctx.fillStyle = bodyBlack;
  ctx.beginPath();
  ctx.arc(g.handA.x, g.handA.y, fistFrontR, 0, Math.PI * 2);
  ctx.fill();

  // 6. Headband wrap, Crane ponytail hair-tie & sharp eye slash
  if (!isGhost) {
    const headAngle = g.headTilt * direction;
    if (!isNaked) {
      const hbN = rotV({ x: 1, y: 0 }, headAngle);
      const hbUp = rotV({ x: 0, y: -1 }, headAngle);
      const hbCenter = addV(g.head, scaleV(hbUp, isFem ? 5.6 : styleId === 0 ? 6.8 : 6.0));
      const hbHalfSpan = headR * 0.9;
      ctx.strokeStyle = attachColor;
      ctx.lineWidth = styleId === 0 ? 4.4 : 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hbCenter.x - hbN.x * hbHalfSpan, hbCenter.y - hbN.y * hbHalfSpan);
      ctx.lineTo(hbCenter.x + hbN.x * hbHalfSpan, hbCenter.y + hbN.y * hbHalfSpan);
      ctx.stroke();

      if (isFem) {
        const tiePos = addV(g.head, rotV({ x: -direction * 14, y: -4 }, headAngle));
        ctx.fillStyle = styleId === 1 ? '#ffffff' : attachColor;
        ctx.beginPath();
        ctx.arc(tiePos.x, tiePos.y, 4.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sharp Wuxia Eye Slash
    const eyeScale = headR / 17.4;
    const eyeBase = addV(g.head, rotV({ x: direction * 7.0 * eyeScale, y: -0.5 }, headAngle));
    const p1 = addV(eyeBase, rotV({ x: -direction * 4.2 * eyeScale, y: isFem ? -5.0 : -4.4 }, headAngle));
    const p2 = addV(eyeBase, rotV({ x: direction * 7.4 * eyeScale, y: 1.8 }, headAngle));
    const p3 = addV(eyeBase, rotV({ x: direction * 1.4 * eyeScale, y: 4.1 }, headAngle));
    const p4 = addV(eyeBase, rotV({ x: -direction * 3.0 * eyeScale, y: 1.4 }, headAngle));
    ctx.fillStyle = '#fbf4e2';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
