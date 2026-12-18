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
    const hFront = addV(g.hip, scaleV(fHip, 11.4 + expand));
    const wFront = addV(g.waist, scaleV(fWaist, 5.8 + expand));
    const underBust = addV(lerpV(g.waist, g.chest, 0.32), scaleV(fWaist, 10.2 + expand));
    const bustApex = addV(lerpV(g.waist, g.chest, 0.66), scaleV(fChest, 23.5 + expand));
    const upperChest = addV(g.chest, scaleV(fChest, 12.6 + expand));
    const neckFront = addV(g.neck, scaleV(fChest, 6.0 + expand));

    const neckBack = addV(g.neck, scaleV(bChest, 6.0 + expand));
    const chestBack = addV(g.chest, scaleV(bChest, 10.2 + expand));
    const waistBack = addV(g.waist, scaleV(bWaist, 5.4 + expand));
    const gluteCtrl = addV(lerpV(g.waist, g.hip, 0.50), scaleV(bHip, 15.5 + expand));
    const gluteApex = addV(lerpV(g.waist, g.hip, 0.86), scaleV(bHip, 23.8 + expand));
    const hipLowBack = addV(addV(g.hip, scaleV(downDir, 8.6 + expand)), scaleV(bHip, 16.4 + expand));
    const hipBottom = addV(g.hip, scaleV(downDir, 12.2 + expand));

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

  // Male torso profiles: 0 = Mountain (massive muscular), 2 = Tiger (athletic V), 3 = Shadow (lean)
  const rHip = (styleId === 0 ? 13.6 : styleId === 3 ? 8.6 : 10.4) + expand;
  const rWaist = (styleId === 0 ? 11.6 : styleId === 3 ? 6.8 : 8.6) + expand;
  const rChest = (styleId === 0 ? 19.4 : styleId === 3 ? 11.4 : 14.8) + expand;
  const rNeck = (styleId === 0 ? 8.2 : styleId === 3 ? 5.2 : 6.6) + expand;
  const pecBump = (styleId === 0 ? 1.4 : styleId === 2 ? 0.6 : 0) + expand * 0.1;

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

function traceTaperedBonePolygon(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  rA: number,
  rB: number
): void {
  const dir = normV(subV(b, a));
  if (Math.hypot(b.x - a.x, b.y - a.y) < 0.5) return;
  const n = { x: -dir.y, y: dir.x };
  const angle = Math.atan2(dir.y, dir.x);
  ctx.beginPath();
  ctx.moveTo(a.x + n.x * rA, a.y + n.y * rA);
  ctx.lineTo(b.x + n.x * rB, b.y + n.y * rB);
  ctx.arc(b.x, b.y, rB, angle + Math.PI * 0.5, angle - Math.PI * 0.5, true);
  ctx.lineTo(a.x - n.x * rA, a.y - n.y * rA);
  ctx.arc(a.x, a.y, rA, angle - Math.PI * 0.5, angle + Math.PI * 0.5, true);
  ctx.closePath();
}

function drawTigerLegStripes(
  ctx: CanvasRenderingContext2D,
  hip: Vec2,
  knee: Vec2,
  foot: Vec2,
  radii: readonly [number, number, number],
  stripeColor: string
): void {
  ctx.save();
  traceTaperedBonePolygon(ctx, hip, knee, radii[0], radii[1]);
  ctx.clip();
  ctx.strokeStyle = stripeColor;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  const dir1 = normV(subV(knee, hip));
  const n1 = { x: -dir1.y, y: dir1.x };
  for (const t of [0.22, 0.48, 0.74]) {
    const p = lerpV(hip, knee, t);
    const tilt = t === 0.48 ? -3 : 3;
    ctx.beginPath();
    ctx.moveTo(p.x - n1.x * 16, p.y - n1.y * 16 - tilt);
    ctx.quadraticCurveTo(p.x, p.y + 3, p.x + n1.x * 16, p.y + n1.y * 16 + tilt);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  traceTaperedBonePolygon(ctx, knee, foot, radii[1], radii[2]);
  ctx.clip();
  ctx.strokeStyle = stripeColor;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const dir2 = normV(subV(foot, knee));
  const n2 = { x: -dir2.y, y: dir2.x };
  for (const t of [0.26, 0.56]) {
    const p = lerpV(knee, foot, t);
    ctx.beginPath();
    ctx.moveTo(p.x - n2.x * 13, p.y - n2.y * 13 + 2);
    ctx.quadraticCurveTo(p.x, p.y - 2, p.x + n2.x * 13, p.y + n2.y * 13 - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTigerTorsoStripes(
  ctx: CanvasRenderingContext2D,
  g: Pose,
  gender: 'male' | 'female',
  direction: number,
  styleId: number,
  stripeColor: string
): void {
  ctx.save();
  traceFluidTorso(ctx, g, gender, direction, styleId, 0);
  ctx.clip();
  ctx.strokeStyle = stripeColor;
  ctx.lineCap = 'round';

  const spine = normV(subV(g.neck, g.hip));
  const n = { x: -spine.y * direction, y: spine.x * direction };
  const bands: Array<[Vec2, number, number]> = [
    [lerpV(g.waist, g.chest, 0.72), 4.0, 22],
    [lerpV(g.waist, g.chest, 0.34), 3.6, 20],
    [lerpV(g.hip, g.waist, 0.75), 3.4, 18],
    [lerpV(g.hip, g.waist, 0.28), 3.4, 18],
  ];
  for (let i = 0; i < bands.length; i++) {
    const [pt, lw, span] = bands[i];
    const dirSide = i % 2 === 0 ? 1 : -1;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(pt.x - n.x * span, pt.y - n.y * span - 4 * dirSide);
    ctx.quadraticCurveTo(pt.x + spine.x * 3, pt.y + spine.y * 3, pt.x + n.x * span, pt.y + n.y * span + 5 * dirSide);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw style-tailored tunic/hakama/coat robe garment panels between waist and two Verlet hem chains.
 */
function drawFloatyTunicFabric(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  g: Pose,
  color: string,
  trimColor: string,
  alpha: number,
  styleId = 0
): void {
  if (f.hemLeft.length < 3 || f.hemRight.length < 3) return;
  ctx.save();
  ctx.globalAlpha = 0.94 * alpha;
  ctx.fillStyle = color;

  const waist = lerpV(g.hip, g.waist, 0.45);
  const hl = f.hemLeft;
  const hr = f.hemRight;
  const tipL = hl[hl.length - 1];
  const tipR = hr[hr.length - 1];
  const midTip = {
    x: (tipL.x + tipR.x) * 0.5,
    y: Math.max(tipL.y, tipR.y) + (styleId === 3 ? 13 : styleId === 0 ? 6 : 7),
  };
  const waistSpread = styleId === 0 ? 16 : styleId === 2 ? 13 : 11;

  ctx.beginPath();
  ctx.moveTo(waist.x - waistSpread, waist.y);
  for (let i = 1; i < hl.length; i++) {
    const mid = lerpV(hl[i - 1], hl[i], 0.5);
    ctx.quadraticCurveTo(hl[i - 1].x, hl[i - 1].y, mid.x, mid.y);
  }
  ctx.lineTo(tipL.x, tipL.y);
  if (styleId === 2) {
    // Tiger: fierce jagged wolf-tooth martial garment hem
    const q1 = lerpV(tipL, tipR, 0.25);
    const q2 = lerpV(tipL, tipR, 0.5);
    const q3 = lerpV(tipL, tipR, 0.75);
    ctx.lineTo(q1.x, q1.y + 9);
    ctx.lineTo(q2.x, q2.y - 5);
    ctx.lineTo(q3.x, q3.y + 10);
    ctx.lineTo(tipR.x, tipR.y);
  } else if (styleId === 3) {
    // Shadow: split pointed shinobi garment tail-coat
    ctx.lineTo(lerp(tipL.x, tipR.x, 0.36), midTip.y + 5);
    ctx.lineTo(midTip.x, Math.min(tipL.y, tipR.y) - 11);
    ctx.lineTo(lerp(tipL.x, tipR.x, 0.64), midTip.y + 5);
    ctx.lineTo(tipR.x, tipR.y);
  } else {
    ctx.quadraticCurveTo(midTip.x, midTip.y, tipR.x, tipR.y);
  }
  for (let i = hr.length - 1; i >= 1; i--) {
    const mid = lerpV(hr[i], hr[i - 1], 0.5);
    ctx.quadraticCurveTo(hr[i].x, hr[i].y, mid.x, mid.y);
  }
  ctx.lineTo(waist.x + waistSpread, waist.y);
  ctx.closePath();
  ctx.fill();

  // Tiger pattern fabric stripes across garment skirt
  if (styleId === 2) {
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#1f120b';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = 1; i < hl.length - 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(hl[i].x - 10, hl[i].y - 3);
      ctx.quadraticCurveTo((hl[i].x + hr[i].x) * 0.5, (hl[i].y + hr[i].y) * 0.5 + 4, hr[i].x + 10, hr[i].y + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Style garment hem trim line + center pleat fold
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = styleId === 0 ? 2.6 : 1.9;
  ctx.globalAlpha = 0.78 * alpha;
  ctx.beginPath();
  ctx.moveTo(tipL.x, tipL.y);
  if (styleId === 2) {
    const q1 = lerpV(tipL, tipR, 0.25);
    const q2 = lerpV(tipL, tipR, 0.5);
    const q3 = lerpV(tipL, tipR, 0.75);
    ctx.lineTo(q1.x, q1.y + 9);
    ctx.lineTo(q2.x, q2.y - 5);
    ctx.lineTo(q3.x, q3.y + 10);
    ctx.lineTo(tipR.x, tipR.y);
  } else if (styleId === 3) {
    ctx.lineTo(lerp(tipL.x, tipR.x, 0.36), midTip.y + 5);
    ctx.lineTo(midTip.x, Math.min(tipL.y, tipR.y) - 11);
    ctx.lineTo(lerp(tipL.x, tipR.x, 0.64), midTip.y + 5);
    ctx.lineTo(tipR.x, tipR.y);
  } else {
    ctx.quadraticCurveTo(midTip.x, midTip.y, tipR.x, tipR.y);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw Crane's Chinese long split red cheongsam panels (front & rear separated by high side slit).
 */
function drawSplitGarnetPanels(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  g: Pose,
  garnetColor: string,
  trimColor: string,
  direction: number,
  alpha: number
): void {
  const panels: Array<{ nodes: SashNode[]; col: string; baseW: number; tipW: number }> = [
    { nodes: f.hemRight, col: shiftHexColor(garnetColor, -0.22), baseW: 6.4, tipW: 12.8 },
    { nodes: f.hemLeft, col: garnetColor, baseW: 7.2, tipW: 13.8 },
  ];

  for (const p of panels) {
    if (p.nodes.length < 3) continue;
    ctx.save();
    ctx.globalAlpha = 0.96 * alpha;
    ctx.fillStyle = p.col;

    const frontPts: Vec2[] = [];
    const backPts: Vec2[] = [];
    for (let i = 0; i < p.nodes.length; i++) {
      const curr = p.nodes[i];
      const next = p.nodes[Math.min(p.nodes.length - 1, i + 1)];
      const prev = p.nodes[Math.max(0, i - 1)];
      const dir = normV({ x: next.x - prev.x, y: next.y - prev.y });
      const n = { x: -dir.y, y: dir.x };
      const t = i / (p.nodes.length - 1);
      const w = lerp(p.baseW, p.tipW, t);
      frontPts.push({ x: curr.x + n.x * w, y: curr.y + n.y * w });
      backPts.push({ x: curr.x - n.x * w, y: curr.y - n.y * w });
    }

    ctx.beginPath();
    ctx.moveTo(frontPts[0].x, frontPts[0].y);
    for (let i = 1; i < frontPts.length; i++) {
      const m = lerpV(frontPts[i - 1], frontPts[i], 0.5);
      ctx.quadraticCurveTo(frontPts[i - 1].x, frontPts[i - 1].y, m.x, m.y);
    }
    const tip = p.nodes[p.nodes.length - 1];
    ctx.lineTo(tip.x + direction * 2, tip.y);
    for (let i = backPts.length - 1; i >= 1; i--) {
      const m = lerpV(backPts[i], backPts[i - 1], 0.5);
      ctx.quadraticCurveTo(backPts[i].x, backPts[i].y, m.x, m.y);
    }
    ctx.lineTo(backPts[0].x, backPts[0].y);
    ctx.closePath();
    ctx.fill();

    // Gold cheongsam slit & bottom hem piping
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.72 * alpha;
    ctx.beginPath();
    ctx.moveTo(frontPts[0].x, frontPts[0].y);
    for (let i = 1; i < frontPts.length; i++) {
      const m = lerpV(frontPts[i - 1], frontPts[i], 0.5);
      ctx.quadraticCurveTo(frontPts[i - 1].x, frontPts[i - 1].y, m.x, m.y);
    }
    ctx.lineTo(tip.x + direction * 2, tip.y);
    ctx.lineTo(backPts[backPts.length - 1].x, backPts[backPts.length - 1].y);
    ctx.stroke();
    ctx.restore();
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
 * Render the fluid 1-figure Wuxia martial artist with crisp articulated limbs,
 * curved torso spine, style-distinct muscularity / feminine silhouette, floaty fabric, and flowing sashes.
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
  nakedOverride?: boolean
): void {
  const styleId = styleOverride ?? (f ? f.style : gender === 'female' ? 1 : 2);
  const headbandColor = headbandOverride ?? (f ? f.headbandColor : sashColor);
  const backColor = shiftHexColor(baseColor, -0.24);
  const isGhost = alpha < 0.9;
  const isFem = gender === 'female' || styleId === 1;
  const isNaked = Boolean(nakedOverride ?? f?.naked);

  // Per-style limb & head scale factors for unmistakable silhouettes
  const limbScale =
    styleId === 0 ? 1.38 : styleId === 1 ? 1.15 : styleId === 2 ? 1.12 : 0.83;
  const headR = styleId === 0 ? 19.2 : styleId === 1 ? 17.8 : styleId === 2 ? 17.6 : 15.8;
  const footScale = styleId === 0 ? 1.24 : styleId === 1 ? 1.1 : styleId === 2 ? 1.06 : 0.92;

  const legBackR = [7.4 * limbScale, 5.7 * limbScale, 4.4 * limbScale] as const;
  const legFrontR = [8.0 * limbScale, 6.1 * limbScale, 4.8 * limbScale] as const;
  const armBackR = [6.0 * limbScale, 4.8 * limbScale, 4.2 * limbScale] as const;
  const armFrontR = [6.6 * limbScale, 5.2 * limbScale, 4.5 * limbScale] as const;
  const fistBackR = 5.4 * limbScale;
  const fistFrontR = 6.2 * limbScale;

  ctx.save();
  const outAlpha = ctx.globalAlpha * alpha;
  ctx.globalAlpha = outAlpha;

  const isFlash = f ? f.flash > 0 && !isGhost : false;
  // Sleeveless skin/ink contrast for Crane (1), Mountain (0, sleeveless brawler), and Tiger (2, sleeveless gi)
  const limbColor = isNaked
    ? baseColor
    : isFem
    ? '#1e242c'
    : styleId === 0
    ? '#262b33'
    : styleId === 2
    ? '#2b1e1d'
    : baseColor;
  const limbBackColor = isNaked
    ? backColor
    : isFem
    ? '#141920'
    : styleId === 0
    ? '#1b1f26'
    : styleId === 2
    ? '#1f1514'
    : backColor;
  const armFrontColor = styleId === 3 && !isNaked ? baseColor : limbColor;
  const armBackColor = styleId === 3 && !isNaked ? backColor : limbBackColor;
  const legFrontColor = styleId === 1 && !isNaked ? limbColor : baseColor;
  const legBackColor = styleId === 1 && !isNaked ? limbBackColor : backColor;

  // 1. Flowing Double-Tail Waist Sash, Headband / Ponytail (behind figure)
  if (f && !isGhost) {
    if (!isNaked) {
      const sashBaseW = styleId === 0 ? 6.4 : styleId === 1 ? 4.8 : styleId === 3 ? 4.6 : 5.2;
      drawClothRibbon(ctx, f.waistSash, sashColor, sashBaseW, 1.5, 0.96 * outAlpha);
      drawClothRibbon(ctx, f.waistSashB, shiftHexColor(sashColor, -0.18), sashBaseW * 0.85, 1.1, 0.9 * outAlpha);
    }
    if (isFem) {
      drawClothRibbon(ctx, f.ponytail, limbColor, 5.4, 1.5, 0.98 * outAlpha);
    }
    if (!isNaked) {
      const hbWidth = styleId === 0 ? 4.0 : styleId === 3 ? 3.4 : 3.2;
      drawClothRibbon(ctx, f.headband, headbandColor, hbWidth, 0.8, 0.94 * outAlpha);
    }
  }

  // 2. Subtle rim-light edge for separation against painted arenas
  if (!isGhost) {
    ctx.globalAlpha = 0.38 * outAlpha;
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

  // 3. Back limbs (depth-shaded, crisp articulated angles)
  drawArticulatedLimb(ctx, g.hip, g.kb, g.footB, legBackR[0], legBackR[1], legBackR[2], legBackColor);
  if (styleId === 2 && !isGhost && !isNaked) {
    drawTigerLegStripes(ctx, g.hip, g.kb, g.footB, legBackR, '#1a0e08');
  }
  drawFluidFoot(ctx, g.footB, g.toeB, direction, legBackColor, footScale);

  drawArticulatedLimb(ctx, g.sb, g.eb, g.handB, armBackR[0], armBackR[1], armBackR[2], armBackColor);
  if (styleId === 0 && !isGhost) {
    // Mountain broad bare shoulder deltoid cap & iron forearm wrap
    ctx.fillStyle = armBackColor;
    ctx.beginPath();
    ctx.arc(g.sb.x, g.sb.y, 10.6, 0, Math.PI * 2);
    ctx.fill();
    if (!isNaked) {
      drawBoneSegment(ctx, lerpV(g.eb, g.handB, 0.42), lerpV(g.eb, g.handB, 0.9), armBackR[1] + 0.7, armBackR[2] + 0.9, shiftHexColor(headbandColor, -0.25));
    }
  } else if (styleId === 2 && !isGhost && !isNaked) {
    // Tiger jagged crimson arm-guard wrap
    drawBoneSegment(ctx, lerpV(g.eb, g.handB, 0.48), lerpV(g.eb, g.handB, 0.88), armBackR[1] + 0.6, armBackR[2] + 0.7, shiftHexColor(sashColor, -0.22));
  } else if (styleId === 3 && !isGhost && !isNaked) {
    // Shadow shinobi teal forearm guard
    drawBoneSegment(ctx, lerpV(g.eb, g.handB, 0.42), lerpV(g.eb, g.handB, 0.88), armBackR[1] + 0.5, armBackR[2] + 0.5, shiftHexColor(sashColor, -0.3));
  }
  ctx.fillStyle = armBackColor;
  ctx.beginPath();
  ctx.arc(g.handB.x, g.handB.y, fistBackR, 0, Math.PI * 2);
  ctx.fill();

  // 4. Floaty Wuxia robe/tunic/coat hem fabric tailored to each fighter's personality
  if (f && !isGhost && !isNaked) {
    const trim = sashColor;
    if (isFem) {
      drawSplitGarnetPanels(ctx, f, g, baseColor, trim, direction, outAlpha);
    } else {
      drawFloatyTunicFabric(ctx, f, g, shiftHexColor(baseColor, -0.08), trim, outAlpha, styleId);
    }
  }

  // 5. Unified curved spine torso + style-specific chest garment + head
  ctx.fillStyle = baseColor;
  traceFluidTorso(ctx, g, gender, direction, styleId, 0);
  ctx.fill();
  if (styleId === 2 && !isGhost && !isNaked) {
    drawTigerTorsoStripes(ctx, g, gender, direction, styleId, '#1f120b');
  }

  if (!isGhost && !isNaked) {
    const neckDir = normV(subV(g.head, g.chest));
    const neckN = { x: -neckDir.y * direction, y: neckDir.x * direction };

    if (styleId === 0) {
      // Mountain: Heavy iron-monk sleeveless vest lapel + diagonal bronze-gold armor strap across chest
      ctx.strokeStyle = sashColor;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.sa.x + neckN.x * 3, g.sa.y - 4);
      ctx.lineTo(g.waist.x - neckN.x * 10, g.waist.y + 4);
      ctx.stroke();

      // Gold collar rim on sleeveless tunic
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(g.neck.x + neckN.x * 7, g.neck.y + 2);
      ctx.lineTo(g.chest.x + neckN.x * 12, g.chest.y + 9);
      ctx.stroke();
    } else if (isFem) {
      // Crane: Gold cheongsam neckline & high Mandarin collar for sleeveless garnet dress
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.moveTo(g.neck.x + neckN.x * 6.4, g.neck.y + neckN.y * 6.4 - 3.8);
      ctx.lineTo(g.neck.x - neckN.x * 6.4, g.neck.y - neckN.y * 6.4 - 3.8);
      ctx.lineTo(g.chest.x - neckN.x * 9.2, g.chest.y - neckN.y * 9.2 + 1);
      ctx.lineTo(g.chest.x + neckN.x * 9.2, g.chest.y + neckN.y * 9.2 + 1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = sashColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(g.neck.x + neckN.x * 6.4, g.neck.y + neckN.y * 6.4 - 3.8);
      ctx.lineTo(g.neck.x - neckN.x * 6.4, g.neck.y - neckN.y * 6.4 - 3.8);
      ctx.stroke();

      // Diagonal Chinese frog-button closure piping on bodice
      ctx.beginPath();
      ctx.moveTo(g.neck.x + neckN.x * 4.4, g.neck.y + neckN.y * 4.4);
      ctx.quadraticCurveTo(g.chest.x + neckN.x * 7.5, g.chest.y + 4, g.waist.x + neckN.x * 4.4, g.waist.y);
      ctx.stroke();
    } else if (styleId === 2) {
      // Tiger: Open V-neck martial gi collar in fiery orange + twin tiger-claw diagonal marks
      ctx.strokeStyle = sashColor;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.neck.x + neckN.x * 6, g.neck.y + 1);
      ctx.lineTo(g.chest.x + neckN.x * 9, g.chest.y + 11);
      ctx.lineTo(g.waist.x + neckN.x * 5, g.waist.y + 2);
      ctx.stroke();

      ctx.strokeStyle = headbandColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(g.chest.x - neckN.x * 6, g.chest.y - 3);
      ctx.lineTo(g.waist.x + neckN.x * 6, g.waist.y - 5);
      ctx.moveTo(g.chest.x - neckN.x * 8, g.chest.y + 3);
      ctx.lineTo(g.waist.x + neckN.x * 4, g.waist.y + 1);
      ctx.stroke();
    } else if (styleId === 3) {
      // Shadow: High-collared pointed shinobi scarf + crisscross teal kunai harness straps
      ctx.fillStyle = headbandColor;
      ctx.beginPath();
      ctx.moveTo(g.neck.x + neckN.x * 7.5, g.neck.y + neckN.y * 7.5 - 3);
      ctx.lineTo(g.neck.x - neckN.x * 12, g.neck.y - neckN.y * 12 - 5);
      ctx.lineTo(g.chest.x - neckN.x * 9, g.chest.y - neckN.y * 9 + 4);
      ctx.lineTo(g.chest.x + neckN.x * 7, g.chest.y + neckN.y * 7 + 2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = sashColor;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(g.sa.x + neckN.x * 3, g.sa.y - 2);
      ctx.lineTo(g.waist.x - neckN.x * 7, g.waist.y + 2);
      ctx.moveTo(g.sb.x - neckN.x * 3, g.sb.y - 2);
      ctx.lineTo(g.waist.x + neckN.x * 7, g.waist.y + 2);
      ctx.stroke();
    }
  }

  ctx.fillStyle = limbColor;
  ctx.beginPath();
  ctx.arc(g.head.x, g.head.y, headR, 0, Math.PI * 2);
  ctx.fill();

  // Shadow's lower-face stealth shinobi mask cowl
  if (styleId === 3 && !isGhost && !isNaked) {
    const headAngle = g.headTilt * direction;
    const maskFwd = rotV({ x: direction, y: 0 }, headAngle);
    const maskDown = rotV({ x: 0, y: 1 }, headAngle);
    ctx.fillStyle = '#241b12';
    ctx.beginPath();
    ctx.arc(g.head.x, g.head.y, headR + 0.4, 0, Math.PI);
    ctx.lineTo(g.head.x - maskFwd.x * headR, g.head.y + maskDown.y * 1.5);
    ctx.closePath();
    ctx.fill();
  }

  // 6. Front leg & front arm
  drawArticulatedLimb(ctx, g.hip, g.ka, g.footA, legFrontR[0], legFrontR[1], legFrontR[2], legFrontColor);
  if (styleId === 2 && !isGhost && !isNaked) {
    drawTigerLegStripes(ctx, g.hip, g.ka, g.footA, legFrontR, '#1f120b');
  }
  drawFluidFoot(ctx, g.footA, g.toeA, direction, legFrontColor, footScale);

  drawArticulatedLimb(ctx, g.sa, g.ea, g.handA, armFrontR[0], armFrontR[1], armFrontR[2], armFrontColor);
  if (styleId === 0 && !isGhost) {
    // Mountain broad bare shoulder deltoid cap & iron forearm wrap
    ctx.fillStyle = armFrontColor;
    ctx.beginPath();
    ctx.arc(g.sa.x, g.sa.y, 11.4, 0, Math.PI * 2);
    ctx.fill();
    if (!isNaked) {
      drawBoneSegment(ctx, lerpV(g.ea, g.handA, 0.42), lerpV(g.ea, g.handA, 0.9), armFrontR[1] + 0.8, armFrontR[2] + 1.0, headbandColor);
    }
  } else if (styleId === 2 && !isGhost && !isNaked) {
    // Tiger fierce forearm guard & shin wrap
    drawBoneSegment(ctx, lerpV(g.ea, g.handA, 0.48), lerpV(g.ea, g.handA, 0.88), armFrontR[1] + 0.7, armFrontR[2] + 0.8, sashColor);
    drawBoneSegment(ctx, lerpV(g.ka, g.footA, 0.48), lerpV(g.ka, g.footA, 0.88), legFrontR[1] + 0.6, legFrontR[2] + 0.7, headbandColor);
  } else if (styleId === 3 && !isGhost && !isNaked) {
    // Shadow sleek teal shinobi wrist & ankle wraps
    drawBoneSegment(ctx, lerpV(g.ea, g.handA, 0.42), lerpV(g.ea, g.handA, 0.88), armFrontR[1] + 0.5, armFrontR[2] + 0.6, sashColor);
    drawBoneSegment(ctx, lerpV(g.ka, g.footA, 0.52), lerpV(g.ka, g.footA, 0.88), legFrontR[1] + 0.4, legFrontR[2] + 0.5, sashColor);
  }
  ctx.fillStyle = armFrontColor;
  ctx.beginPath();
  ctx.arc(g.handA.x, g.handA.y, fistFrontR, 0, Math.PI * 2);
  ctx.fill();

  // 7. Prominent Waist Sash Belt & Knot, female hair-tie, headband wrap & sharp martial eye slash
  if (!isGhost) {
    const headAngle = g.headTilt * direction;
    if (!isNaked) {
      ctx.strokeStyle = sashColor;
      ctx.lineWidth = styleId === 0 ? 6.6 : styleId === 1 ? 4.8 : 5.2;
      ctx.lineCap = 'round';
      const beltDir = normV(subV(g.chest, g.hip));
      const beltN = { x: -beltDir.y, y: beltDir.x };
      const beltCenter = lerpV(g.hip, g.waist, 0.45);
      const beltHalfW = styleId === 0 ? 13.4 : isFem ? 9.6 : styleId === 3 ? 8.6 : 10.6;
      ctx.beginPath();
      ctx.moveTo(beltCenter.x - beltN.x * beltHalfW, beltCenter.y - beltN.y * beltHalfW);
      ctx.lineTo(beltCenter.x + beltN.x * beltHalfW, beltCenter.y + beltN.y * beltHalfW);
      ctx.stroke();

      // Sash hip knot tie
      const knotPos = addV(beltCenter, scaleV(beltN, -direction * (beltHalfW * 0.45)));
      ctx.fillStyle = sashColor;
      ctx.beginPath();
      ctx.arc(knotPos.x, knotPos.y, styleId === 0 ? 4.6 : 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Front waist sash ribbons visible over garment for all clothed fighters
      if (f) {
        const sashBaseW = styleId === 0 ? 5.6 : styleId === 1 ? 4.2 : styleId === 3 ? 4.4 : 4.8;
        drawClothRibbon(ctx, f.waistSash, sashColor, sashBaseW, 1.4, 0.94 * outAlpha);
      }

      // Headband wrap (distinct headbandColor)
      const hbN = rotV({ x: 1, y: 0 }, headAngle);
      const hbUp = rotV({ x: 0, y: -1 }, headAngle);
      const hbCenter = addV(g.head, scaleV(hbUp, isFem ? 5.6 : styleId === 0 ? 6.8 : 6.0));
      const hbHalfSpan = headR * 0.9;
      ctx.strokeStyle = headbandColor;
      ctx.lineWidth = styleId === 0 ? 4.4 : 3.6;
      ctx.beginPath();
      ctx.moveTo(hbCenter.x - hbN.x * hbHalfSpan, hbCenter.y - hbN.y * hbHalfSpan);
      ctx.lineTo(hbCenter.x + hbN.x * hbHalfSpan, hbCenter.y + hbN.y * hbHalfSpan);
      ctx.stroke();

      if (isFem) {
        const tiePos = addV(g.head, rotV({ x: -direction * 14, y: -4 }, headAngle));
        ctx.fillStyle = headbandColor;
        ctx.beginPath();
        ctx.arc(tiePos.x, tiePos.y, 4.4, 0, Math.PI * 2);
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

    // Soft translucent yellow hit highlight (retains outfit & stripes underneath)
    if (isFlash && f) {
      const flashColor = '#f4d88c';
      ctx.globalAlpha = clamp(f.flash / 0.07, 0, 1) * 0.28 * outAlpha;
      drawArticulatedLimb(ctx, g.hip, g.kb, g.footB, legBackR[0], legBackR[1], legBackR[2], flashColor);
      drawFluidFoot(ctx, g.footB, g.toeB, direction, flashColor, footScale);
      drawArticulatedLimb(ctx, g.sb, g.eb, g.handB, armBackR[0], armBackR[1], armBackR[2], flashColor);
      ctx.fillStyle = flashColor;
      ctx.beginPath();
      ctx.arc(g.handB.x, g.handB.y, fistBackR, 0, Math.PI * 2);
      ctx.fill();
      traceFluidTorso(ctx, g, gender, direction, styleId, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(g.head.x, g.head.y, headR, 0, Math.PI * 2);
      ctx.fill();
      drawArticulatedLimb(ctx, g.hip, g.ka, g.footA, legFrontR[0], legFrontR[1], legFrontR[2], flashColor);
      drawFluidFoot(ctx, g.footA, g.toeA, direction, flashColor, footScale);
      drawArticulatedLimb(ctx, g.sa, g.ea, g.handA, armFrontR[0], armFrontR[1], armFrontR[2], flashColor);
      ctx.fillStyle = flashColor;
      ctx.beginPath();
      ctx.arc(g.handA.x, g.handA.y, fistFrontR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
