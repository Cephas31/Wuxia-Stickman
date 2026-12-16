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
 * Supports male athletic taper or sleek female hourglass/tunic taper.
 */
function traceFluidTorso(
  ctx: CanvasRenderingContext2D,
  g: Pose,
  gender: 'male' | 'female',
  expand = 0
): void {
  const spine1 = normV(subV(g.waist, g.hip));
  const spine2 = normV(subV(g.chest, g.waist));
  const spine3 = normV(subV(g.neck, g.chest));
  const nHip = { x: -spine1.y, y: spine1.x };
  const nWaist = { x: -spine2.y, y: spine2.x };
  const nChest = { x: -spine3.y, y: spine3.x };

  const isFem = gender === 'female';
  const rHip = (isFem ? 9.8 : 9.8) + expand;
  const rWaist = (isFem ? 6.6 : 8.2) + expand;
  const rChest = (isFem ? 11.2 : 13.0) + expand;
  const rNeck = (isFem ? 5.2 : 6.0) + expand;

  const hL = addV(g.hip, scaleV(nHip, rHip));
  const hR = addV(g.hip, scaleV(nHip, -rHip));
  const wL = addV(g.waist, scaleV(nWaist, rWaist));
  const wR = addV(g.waist, scaleV(nWaist, -rWaist));
  const cL = addV(g.chest, scaleV(nChest, rChest));
  const cR = addV(g.chest, scaleV(nChest, -rChest));
  const nL = addV(g.neck, scaleV(nChest, rNeck));
  const nR = addV(g.neck, scaleV(nChest, -rNeck));

  const hipAngle = Math.atan2(-spine1.y, -spine1.x);

  ctx.beginPath();
  ctx.moveTo(hL.x, hL.y);
  ctx.quadraticCurveTo(wL.x, wL.y, cL.x, cL.y);
  ctx.lineTo(nL.x, nL.y);
  ctx.lineTo(nR.x, nR.y);
  ctx.lineTo(cR.x, cR.y);
  ctx.quadraticCurveTo(wR.x, wR.y, hR.x, hR.y);
  ctx.arc(g.hip.x, g.hip.y, rHip, hipAngle - Math.PI * 0.5, hipAngle + Math.PI * 0.5, false);
  ctx.closePath();
}

function drawFluidFoot(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  angle: number,
  direction: number,
  color: string,
  expand = 0
): void {
  const fwd = { x: Math.cos(angle) * direction, y: Math.sin(angle) };
  const up = { x: -fwd.y * direction, y: fwd.x * direction };
  const heel = subV(pos, scaleV(fwd, 3));
  const toe = addV(pos, scaleV(fwd, 11.5));
  const arch = lerpV(heel, toe, 0.5);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(heel.x + up.x * (4.4 + expand), heel.y + up.y * (4.4 + expand));
  ctx.quadraticCurveTo(
    arch.x + up.x * (4.8 + expand),
    arch.y + up.y * (4.8 + expand),
    toe.x + up.x * (3.2 + expand),
    toe.y + up.y * (3.2 + expand)
  );
  ctx.arc(toe.x, toe.y, 3.2 + expand, 0, Math.PI * 2);
  ctx.lineTo(toe.x - up.x * (2.6 + expand), toe.y - up.y * (2.6 + expand));
  ctx.quadraticCurveTo(
    arch.x - up.x * (3.6 + expand),
    arch.y - up.y * (3.6 + expand),
    heel.x - up.x * (4.2 + expand),
    heel.y - up.y * (4.2 + expand)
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
 * Draw subtle floaty Wuxia tunic hem panels draped between waist and two Verlet hem chains.
 */
function drawFloatyTunicFabric(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  g: Pose,
  color: string,
  trimColor: string,
  alpha: number
): void {
  if (f.hemLeft.length < 3 || f.hemRight.length < 3) return;
  ctx.save();
  ctx.globalAlpha = 0.88 * alpha;
  ctx.fillStyle = color;

  const waist = lerpV(g.hip, g.waist, 0.4);
  const hl = f.hemLeft;
  const hr = f.hemRight;

  ctx.beginPath();
  ctx.moveTo(waist.x - 9, waist.y);
  for (let i = 1; i < hl.length; i++) {
    const mid = lerpV(hl[i - 1], hl[i], 0.5);
    ctx.quadraticCurveTo(hl[i - 1].x, hl[i - 1].y, mid.x, mid.y);
  }
  const tipL = hl[hl.length - 1];
  const tipR = hr[hr.length - 1];
  ctx.lineTo(tipL.x, tipL.y);
  ctx.quadraticCurveTo(
    (tipL.x + tipR.x) * 0.5,
    Math.max(tipL.y, tipR.y) + 4,
    tipR.x,
    tipR.y
  );
  for (let i = hr.length - 1; i >= 1; i--) {
    const mid = lerpV(hr[i], hr[i - 1], 0.5);
    ctx.quadraticCurveTo(hr[i].x, hr[i].y, mid.x, mid.y);
  }
  ctx.lineTo(waist.x + 9, waist.y);
  ctx.closePath();
  ctx.fill();

  // Subtle fabric hem trim line
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.55 * alpha;
  ctx.beginPath();
  ctx.moveTo(tipL.x, tipL.y);
  ctx.quadraticCurveTo(
    (tipL.x + tipR.x) * 0.5,
    Math.max(tipL.y, tipR.y) + 4,
    tipR.x,
    tipR.y
  );
  ctx.stroke();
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
 * Render the fluid 1-figure Wuxia martial artist with crisp articulated limbs,
 * curved torso spine, female silhouette details, floaty fabric, and flowing waist sashes.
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
  alpha = 1.0
): void {
  const backColor = shiftHexColor(baseColor, -0.24);
  const isGhost = alpha < 0.9;
  const isFem = gender === 'female';

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1. Flowing Double-Tail Waist Sash, Headband / Ponytail (behind figure)
  if (f && !isGhost) {
    drawClothRibbon(ctx, f.waistSash, sashColor, 4.4, 1.2, 0.95 * alpha);
    drawClothRibbon(ctx, f.waistSashB, shiftHexColor(sashColor, -0.18), 3.6, 0.9, 0.88 * alpha);
    if (isFem) {
      drawClothRibbon(ctx, f.ponytail, baseColor, 5.2, 1.5, 0.98 * alpha);
    }
    drawClothRibbon(ctx, f.headband, sashColor, 3.2, 0.8, 0.92 * alpha);
  }

  // 2. Subtle rim-light edge for separation against painted arenas
  if (!isGhost) {
    ctx.globalAlpha = 0.38 * alpha;
    drawArticulatedLimb(ctx, g.hip, g.kb, g.footB, 8.2, 6.4, 5.2, rimColor);
    drawArticulatedLimb(ctx, g.sb, g.eb, g.handB, 6.8, 5.4, 4.8, rimColor);
    ctx.fillStyle = rimColor;
    traceFluidTorso(ctx, g, gender, 1.7);
    ctx.fill();
    drawArticulatedLimb(ctx, g.hip, g.ka, g.footA, 8.8, 6.8, 5.6, rimColor);
    drawArticulatedLimb(ctx, g.sa, g.ea, g.handA, 7.2, 5.8, 5.2, rimColor);
    ctx.beginPath();
    ctx.arc(g.head.x, g.head.y, isFem ? 17.6 : 18.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
  }

  // 3. Back limbs (depth-shaded, crisp articulated angles)
  drawArticulatedLimb(
    ctx,
    g.hip,
    g.kb,
    g.footB,
    isFem ? 6.8 : 7.4,
    isFem ? 5.2 : 5.7,
    isFem ? 4.0 : 4.4,
    backColor
  );
  drawFluidFoot(ctx, g.footB, g.toeB, direction, backColor);

  drawArticulatedLimb(
    ctx,
    g.sb,
    g.eb,
    g.handB,
    isFem ? 5.4 : 6.0,
    isFem ? 4.4 : 4.8,
    isFem ? 3.8 : 4.2,
    backColor
  );
  ctx.fillStyle = backColor;
  ctx.beginPath();
  ctx.arc(g.handB.x, g.handB.y, isFem ? 4.9 : 5.5, 0, Math.PI * 2);
  ctx.fill();

  // 4. Floaty Wuxia robe/tunic hem fabric (subtle movement behind/around hips)
  if (f && !isGhost) {
    drawFloatyTunicFabric(ctx, f, g, shiftHexColor(baseColor, -0.06), sashColor, alpha);
  }

  // 5. Unified curved spine torso + head
  ctx.fillStyle = baseColor;
  traceFluidTorso(ctx, g, gender, 0);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(g.head.x, g.head.y, isFem ? 16.4 : 17.4, 0, Math.PI * 2);
  ctx.fill();

  // 6. Front leg & front arm (crisp straight bone segments + articulated joints)
  drawArticulatedLimb(
    ctx,
    g.hip,
    g.ka,
    g.footA,
    isFem ? 7.3 : 8.0,
    isFem ? 5.6 : 6.1,
    isFem ? 4.4 : 4.8,
    baseColor
  );
  drawFluidFoot(ctx, g.footA, g.toeA, direction, baseColor);

  drawArticulatedLimb(
    ctx,
    g.sa,
    g.ea,
    g.handA,
    isFem ? 5.8 : 6.6,
    isFem ? 4.7 : 5.2,
    isFem ? 4.0 : 4.5,
    baseColor
  );
  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.arc(g.handA.x, g.handA.y, isFem ? 5.5 : 6.3, 0, Math.PI * 2);
  ctx.fill();

  // 7. Waist sash belt knot, female hair-tie, & sharp martial eye slash
  if (!isGhost) {
    ctx.strokeStyle = sashColor;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    const beltDir = normV(subV(g.chest, g.hip));
    const beltN = { x: -beltDir.y, y: beltDir.x };
    const beltCenter = lerpV(g.hip, g.waist, 0.45);
    ctx.beginPath();
    ctx.moveTo(beltCenter.x - beltN.x * 9.5, beltCenter.y - beltN.y * 9.5);
    ctx.lineTo(beltCenter.x + beltN.x * 9.5, beltCenter.y + beltN.y * 9.5);
    ctx.stroke();

    // Headband wrap
    const headAngle = g.headTilt * direction;
    const hbN = rotV({ x: 1, y: 0 }, headAngle);
    const hbUp = rotV({ x: 0, y: -1 }, headAngle);
    const hbCenter = addV(g.head, scaleV(hbUp, isFem ? 5.6 : 6.2));
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(hbCenter.x - hbN.x * 15.5, hbCenter.y - hbN.y * 15.5);
    ctx.lineTo(hbCenter.x + hbN.x * 15.5, hbCenter.y + hbN.y * 15.5);
    ctx.stroke();

    if (isFem) {
      const tiePos = addV(g.head, rotV({ x: -direction * 14, y: -4 }, headAngle));
      ctx.fillStyle = sashColor;
      ctx.beginPath();
      ctx.arc(tiePos.x, tiePos.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sharp Wuxia Eye Slash
    const eyeBase = addV(g.head, rotV({ x: direction * 7.0, y: -0.5 }, headAngle));
    const p1 = addV(eyeBase, rotV({ x: -direction * 4.2, y: isFem ? -5.0 : -4.4 }, headAngle));
    const p2 = addV(eyeBase, rotV({ x: direction * 7.4, y: 1.8 }, headAngle));
    const p3 = addV(eyeBase, rotV({ x: direction * 1.4, y: 4.1 }, headAngle));
    const p4 = addV(eyeBase, rotV({ x: -direction * 3.0, y: 1.4 }, headAngle));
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
