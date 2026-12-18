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

/**
 * Draw long flowing split Wuxia garment panels (front & rear separated by high side slit)
 * in a single style color (plus optional white piping trim for The Crane).
 */
function drawSplitGarmentPanels(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  garmentColor: string,
  trimColor: string,
  direction: number,
  alpha: number,
  styleId: number
): void {
  const isMountain = styleId === 0;
  const isTiger = styleId === 2;
  const isShadow = styleId === 3;
  const panels: Array<{ nodes: SashNode[]; col: string; baseW: number; tipW: number }> = [
    {
      nodes: f.hemRight,
      col: shiftHexColor(garmentColor, -0.24),
      baseW: isMountain ? 5.6 : isShadow ? 4.8 : 5.0,
      tipW: isMountain ? 11.2 : isShadow ? 9.4 : 10.2,
    },
    {
      nodes: f.hemLeft,
      col: garmentColor,
      baseW: isMountain ? 6.2 : isShadow ? 5.2 : 5.6,
      tipW: isMountain ? 12.2 : isShadow ? 10.2 : 11.2,
    },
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
    ctx.lineTo(tip.x + direction * (isShadow ? 4 : 2), tip.y + (isShadow ? 5 : 0));
    for (let i = backPts.length - 1; i >= 1; i--) {
      const m = lerpV(backPts[i], backPts[i - 1], 0.5);
      ctx.quadraticCurveTo(backPts[i].x, backPts[i].y, m.x, m.y);
    }
    ctx.lineTo(backPts[0].x, backPts[0].y);
    ctx.closePath();
    ctx.fill();

    // Subtle tonal tiger-weave bands on Tiger garment panels only
    if (isTiger) {
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = shiftHexColor(garmentColor, -0.45);
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (let i = 1; i < p.nodes.length - 1; i += 2) {
        ctx.beginPath();
        ctx.moveTo(frontPts[i].x, frontPts[i].y);
        ctx.quadraticCurveTo(p.nodes[i].x, p.nodes[i].y + 2, backPts[i].x, backPts[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Crisp split seam & hem piping
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = isMountain ? 1.8 : 1.5;
    ctx.globalAlpha = 0.82 * alpha;
    ctx.beginPath();
    ctx.moveTo(frontPts[0].x, frontPts[0].y);
    for (let i = 1; i < frontPts.length; i++) {
      const m = lerpV(frontPts[i - 1], frontPts[i], 0.5);
      ctx.quadraticCurveTo(frontPts[i - 1].x, frontPts[i - 1].y, m.x, m.y);
    }
    ctx.lineTo(tip.x + direction * (isShadow ? 4 : 2), tip.y + (isShadow ? 5 : 0));
    ctx.lineTo(backPts[backPts.length - 1].x, backPts[backPts.length - 1].y);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draw sleeveless long Wuxia garment covering the torso (chest, waist, hips)
 * while leaving the fighter's black neck, shoulders, and arms exposed outside the armholes.
 * - Crane (1): Full Red qipao/cheongsam bodice + white Mandarin collar & frog-button piping.
 * - Mountain (0): Full Blue sleeveless martial tunic with deep V-lapel over black chest.
 * - Tiger (2): Full Amber-Orange sleeveless gi with crossed V-lapel.
 * - Shadow (3): Full Jade-Teal sleeveless shinobi tunic with cowl & cross-straps.
 */
function drawSleevelessTorsoGarment(
  ctx: CanvasRenderingContext2D,
  g: Pose,
  gender: 'male' | 'female',
  direction: number,
  styleId: number,
  garmentColor: string,
  trimColor: string,
  bodyBlack: string
): void {
  const isFem = gender === 'female' || styleId === 1;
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

  if (isFem) {
    // Crane: Classic Red qipao/cheongsam covering bust, waist, and hips + White trim
    const expand = 0.7;
    const collarCenter = lerpV(g.chest, g.neck, 0.74);
    const hFront = addV(g.hip, scaleV(fHip, 11.4 + expand));
    const wFront = addV(g.waist, scaleV(fWaist, 5.8 + expand));
    const underBust = addV(lerpV(g.waist, g.chest, 0.32), scaleV(fWaist, 10.2 + expand));
    const bustApex = addV(lerpV(g.waist, g.chest, 0.66), scaleV(fChest, 23.5 + expand));
    const upperChest = addV(g.chest, scaleV(fChest, 12.6 + expand));
    const collarFront = addV(collarCenter, scaleV(fChest, 7.6 + expand));
    const collarBack = addV(collarCenter, scaleV(bChest, 7.2 + expand));
    const chestBack = addV(g.chest, scaleV(bChest, 10.2 + expand));
    const waistBack = addV(g.waist, scaleV(bWaist, 5.4 + expand));
    const gluteCtrl = addV(lerpV(g.waist, g.hip, 0.5), scaleV(bHip, 15.5 + expand));
    const gluteApex = addV(lerpV(g.waist, g.hip, 0.86), scaleV(bHip, 23.8 + expand));
    const hipLowBack = addV(addV(g.hip, scaleV(downDir, 8.6 + expand)), scaleV(bHip, 16.4 + expand));
    const hipBottom = addV(g.hip, scaleV(downDir, 12.2 + expand));

    ctx.save();
    ctx.fillStyle = garmentColor;
    ctx.beginPath();
    ctx.moveTo(hFront.x, hFront.y);
    ctx.quadraticCurveTo(wFront.x, wFront.y, underBust.x, underBust.y);
    ctx.quadraticCurveTo(bustApex.x, bustApex.y, upperChest.x, upperChest.y);
    ctx.lineTo(collarFront.x, collarFront.y);
    ctx.lineTo(collarBack.x, collarBack.y);
    ctx.quadraticCurveTo(chestBack.x, chestBack.y, waistBack.x, waistBack.y);
    ctx.quadraticCurveTo(gluteCtrl.x, gluteCtrl.y, gluteApex.x, gluteApex.y);
    ctx.quadraticCurveTo(hipLowBack.x, hipLowBack.y, hipBottom.x, hipBottom.y);
    ctx.quadraticCurveTo(
      addV(hFront, scaleV(downDir, 6 + expand)).x,
      addV(hFront, scaleV(downDir, 6 + expand)).y,
      hFront.x,
      hFront.y
    );
    ctx.closePath();
    ctx.fill();

    // Red Mandarin collar band + crisp white piping & frog-button chest trim
    const neckUp = normV(subV(g.neck, g.chest));
    const collarTopFront = addV(collarFront, scaleV(neckUp, 4.2));
    const collarTopBack = addV(collarBack, scaleV(neckUp, 4.2));
    ctx.fillStyle = garmentColor;
    ctx.beginPath();
    ctx.moveTo(collarFront.x, collarFront.y);
    ctx.lineTo(collarTopFront.x, collarTopFront.y);
    ctx.lineTo(collarTopBack.x, collarTopBack.y);
    ctx.lineTo(collarBack.x, collarBack.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(collarTopFront.x, collarTopFront.y);
    ctx.lineTo(collarTopBack.x, collarTopBack.y);
    ctx.stroke();

    // Diagonal qipao lapel piping & delicate white frog knots
    const lapelMid = addV(lerpV(g.chest, g.waist, 0.25), scaleV(fChest, 9.4));
    const lapelSide = addV(lerpV(g.waist, g.chest, 0.35), scaleV(fWaist, 4.2));
    ctx.beginPath();
    ctx.moveTo(collarFront.x, collarFront.y);
    ctx.quadraticCurveTo(lapelMid.x, lapelMid.y, lapelSide.x, lapelSide.y);
    ctx.stroke();

    for (const t of [0.22, 0.54, 0.84]) {
      const k = lerpV(collarFront, lapelSide, t);
      ctx.fillStyle = trimColor;
      ctx.beginPath();
      ctx.arc(k.x + fChest.x * 1.1, k.y, 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Male sleeveless long garments: 0 = Mountain (Blue), 2 = Tiger (Orange), 3 = Shadow (Jade-Teal)
  const expand = styleId === 0 ? 1.1 : 0.75;
  const rHip = (styleId === 0 ? 13.8 : styleId === 3 ? 8.8 : 10.6) + expand;
  const rWaist = (styleId === 0 ? 11.8 : styleId === 3 ? 7.0 : 8.8) + expand;
  const rChest = (styleId === 0 ? 18.8 : styleId === 3 ? 11.4 : 14.6) + expand;
  const rCollar = (styleId === 0 ? 10.4 : styleId === 3 ? 7.4 : 8.8) + expand;
  const pecBump = (styleId === 0 ? 1.3 : styleId === 2 ? 0.6 : 0) + expand * 0.1;

  const collarCenter = lerpV(g.chest, g.neck, styleId === 3 ? 0.82 : 0.62);
  const hFront = addV(g.hip, scaleV(fHip, rHip));
  const hBack = addV(g.hip, scaleV(bHip, rHip * 0.98));
  const wFront = addV(g.waist, scaleV(fWaist, rWaist));
  const wBack = addV(g.waist, scaleV(bWaist, rWaist * 0.95));
  const cFront = addV(g.chest, scaleV(fChest, rChest + pecBump));
  const cBack = addV(g.chest, scaleV(bChest, rChest * 0.95));
  const colFront = addV(collarCenter, scaleV(fChest, rCollar));
  const colBack = addV(collarCenter, scaleV(bChest, rCollar * 0.92));
  const hBottom = addV(g.hip, scaleV(downDir, rHip * 0.92));

  ctx.save();
  ctx.fillStyle = garmentColor;
  ctx.beginPath();
  ctx.moveTo(hFront.x, hFront.y);
  ctx.quadraticCurveTo(wFront.x, wFront.y, cFront.x, cFront.y);
  ctx.lineTo(colFront.x, colFront.y);
  ctx.lineTo(colBack.x, colBack.y);
  ctx.lineTo(cBack.x, cBack.y);
  ctx.quadraticCurveTo(wBack.x, wBack.y, hBack.x, hBack.y);
  ctx.quadraticCurveTo(hBottom.x, hBottom.y, hFront.x, hFront.y);
  ctx.closePath();
  ctx.fill();

  if (styleId === 0 || styleId === 2) {
    // Sleeveless V-neck chest opening revealing solid black upper body + crossed martial lapels
    const vApex = addV(lerpV(g.chest, g.waist, styleId === 0 ? 0.28 : 0.24), scaleV(fChest, 2.5));
    const vTopF = addV(collarCenter, scaleV(fChest, styleId === 0 ? 5.8 : 4.8));
    const vTopB = addV(collarCenter, scaleV(bChest, styleId === 0 ? 1.8 : 1.4));

    ctx.fillStyle = bodyBlack;
    ctx.beginPath();
    ctx.moveTo(vTopF.x, vTopF.y - 1);
    ctx.lineTo(vTopB.x, vTopB.y - 1);
    ctx.lineTo(vApex.x, vApex.y);
    ctx.closePath();
    ctx.fill();

    // Tonal single-color crossed martial lapel bands
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = styleId === 0 ? 2.6 : 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(vTopF.x, vTopF.y);
    ctx.lineTo(vApex.x, vApex.y);
    ctx.lineTo(lerpV(g.waist, g.chest, 0.28).x - fWaist.x * 2.5, lerpV(g.waist, g.chest, 0.28).y);
    ctx.moveTo(vTopB.x, vTopB.y);
    ctx.lineTo(vApex.x, vApex.y);
    ctx.stroke();

    // Subtle shaded back-panel fold for Mountain & Tiger sleeveless vest depth
    ctx.strokeStyle = shiftHexColor(garmentColor, -0.35);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(colBack.x, colBack.y);
    ctx.lineTo(cBack.x, cBack.y);
    ctx.quadraticCurveTo(wBack.x, wBack.y, hBack.x, hBack.y);
    ctx.stroke();
  } else if (styleId === 3) {
    // Shadow: High Jade-Teal sleeveless shinobi cowl & crossed chest straps
    const neckUp = normV(subV(g.neck, g.chest));
    ctx.fillStyle = garmentColor;
    ctx.beginPath();
    ctx.moveTo(colFront.x, colFront.y);
    ctx.lineTo(colFront.x + neckUp.x * 4, colFront.y + neckUp.y * 4);
    ctx.lineTo(colBack.x + neckUp.x * 5, colBack.y + neckUp.y * 5);
    ctx.lineTo(colBack.x, colBack.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(colFront.x, colFront.y);
    ctx.lineTo(wBack.x, wBack.y);
    ctx.moveTo(colBack.x, colBack.y);
    ctx.lineTo(wFront.x, wFront.y);
    ctx.stroke();
  }

  ctx.restore();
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

  // Main body is ALWAYS 100% solid black silhouette (#0b0b0d), back limbs slightly deeper (#060608)
  const bodyBlack = isGhost ? baseColor : '#0b0b0d';
  const bodyBackBlack = isGhost ? shiftHexColor(baseColor, -0.24) : '#060608';
  // Crane allows red mixed ONLY with white; other styles use strict single color + tonal shade
  const garmentTrim = styleId === 1 ? '#ffffff' : shiftHexColor(baseColor, 0.24);

  // 1. Flowing Double-Tail Waist Sash, Headband / Ponytail (behind figure)
  if (f && !isGhost) {
    if (!isNaked) {
      const sashBaseW = styleId === 0 ? 6.4 : styleId === 1 ? 4.8 : styleId === 3 ? 4.6 : 5.2;
      drawClothRibbon(ctx, f.waistSash, attachColor, sashBaseW, 1.5, 0.96 * outAlpha);
      drawClothRibbon(ctx, f.waistSashB, shiftHexColor(attachColor, -0.2), sashBaseW * 0.85, 1.1, 0.92 * outAlpha);
    }
    if (isFem) {
      drawClothRibbon(ctx, f.ponytail, bodyBlack, 5.4, 1.5, 0.98 * outAlpha);
    }
    if (!isNaked) {
      const hbWidth = styleId === 0 ? 4.0 : styleId === 3 ? 3.4 : 3.2;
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

  // 3. Back limbs (100% solid black silhouette)
  drawArticulatedLimb(ctx, g.hip, g.kb, g.footB, legBackR[0], legBackR[1], legBackR[2], bodyBackBlack);
  drawFluidFoot(ctx, g.footB, g.toeB, direction, bodyBackBlack, footScale);

  drawArticulatedLimb(ctx, g.sb, g.eb, g.handB, armBackR[0], armBackR[1], armBackR[2], bodyBackBlack);
  if (styleId === 0 && !isGhost) {
    ctx.fillStyle = bodyBackBlack;
    ctx.beginPath();
    ctx.arc(g.sb.x, g.sb.y, 10.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!isGhost && !isNaked) {
    drawBoneSegment(
      ctx,
      lerpV(g.eb, g.handB, 0.46),
      lerpV(g.eb, g.handB, 0.88),
      armBackR[1] + 0.6,
      armBackR[2] + 0.7,
      shiftHexColor(attachColor, -0.22)
    );
  }
  ctx.fillStyle = bodyBackBlack;
  ctx.beginPath();
  ctx.arc(g.handB.x, g.handB.y, fistBackR, 0, Math.PI * 2);
  ctx.fill();

  // 4. Flowing long colored garments with split (for MP across all styles)
  if (f && !isGhost && !isNaked) {
    drawSplitGarmentPanels(ctx, f, baseColor, garmentTrim, direction, outAlpha, styleId);
  }

  // 5. Unified curved spine torso (100% solid black underneath; sleeveless garment over torso for MP)
  ctx.fillStyle = bodyBlack;
  traceFluidTorso(ctx, g, gender, direction, styleId, 0);
  ctx.fill();

  if (!isGhost && !isNaked) {
    drawSleevelessTorsoGarment(ctx, g, gender, direction, styleId, baseColor, garmentTrim, bodyBlack);
  }

  ctx.fillStyle = bodyBlack;
  ctx.beginPath();
  ctx.arc(g.head.x, g.head.y, headR, 0, Math.PI * 2);
  ctx.fill();

  // 6. Front leg & front arm (100% solid black silhouette + single-color wraps on MP)
  drawArticulatedLimb(ctx, g.hip, g.ka, g.footA, legFrontR[0], legFrontR[1], legFrontR[2], bodyBlack);
  drawFluidFoot(ctx, g.footA, g.toeA, direction, bodyBlack, footScale);

  drawArticulatedLimb(ctx, g.sa, g.ea, g.handA, armFrontR[0], armFrontR[1], armFrontR[2], bodyBlack);
  if (styleId === 0 && !isGhost) {
    ctx.fillStyle = bodyBlack;
    ctx.beginPath();
    ctx.arc(g.sa.x, g.sa.y, 11.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!isGhost && !isNaked) {
    drawBoneSegment(
      ctx,
      lerpV(g.ea, g.handA, 0.44),
      lerpV(g.ea, g.handA, 0.89),
      armFrontR[1] + 0.7,
      armFrontR[2] + 0.8,
      attachColor
    );
    drawBoneSegment(
      ctx,
      lerpV(g.ka, g.footA, 0.52),
      lerpV(g.ka, g.footA, 0.88),
      legFrontR[1] + 0.5,
      legFrontR[2] + 0.6,
      attachColor
    );
  }
  ctx.fillStyle = bodyBlack;
  ctx.beginPath();
  ctx.arc(g.handA.x, g.handA.y, fistFrontR, 0, Math.PI * 2);
  ctx.fill();

  // 7. Prominent Single-Color Waist Sash Belt & Knot, female hair-tie, headband wrap & eye slash
  if (!isGhost) {
    const headAngle = g.headTilt * direction;
    if (!isNaked) {
      ctx.strokeStyle = attachColor;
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
      ctx.fillStyle = attachColor;
      ctx.beginPath();
      ctx.arc(knotPos.x, knotPos.y, styleId === 0 ? 4.6 : 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Front waist sash ribbons visible over garment for MP
      if (f) {
        const sashBaseW = styleId === 0 ? 5.6 : styleId === 1 ? 4.2 : styleId === 3 ? 4.4 : 4.8;
        drawClothRibbon(ctx, f.waistSash, attachColor, sashBaseW, 1.4, 0.94 * outAlpha);
      }

      // Headband wrap in strict single style color
      const hbN = rotV({ x: 1, y: 0 }, headAngle);
      const hbUp = rotV({ x: 0, y: -1 }, headAngle);
      const hbCenter = addV(g.head, scaleV(hbUp, isFem ? 5.6 : styleId === 0 ? 6.8 : 6.0));
      const hbHalfSpan = headR * 0.9;
      ctx.strokeStyle = attachColor;
      ctx.lineWidth = styleId === 0 ? 4.4 : 3.6;
      ctx.beginPath();
      ctx.moveTo(hbCenter.x - hbN.x * hbHalfSpan, hbCenter.y - hbN.y * hbHalfSpan);
      ctx.lineTo(hbCenter.x + hbN.x * hbHalfSpan, hbCenter.y + hbN.y * hbHalfSpan);
      ctx.stroke();

      if (isFem) {
        const tiePos = addV(g.head, rotV({ x: -direction * 14, y: -4 }, headAngle));
        ctx.fillStyle = styleId === 1 ? '#ffffff' : attachColor;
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
  }

  ctx.restore();
}
