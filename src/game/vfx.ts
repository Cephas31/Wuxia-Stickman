import { ARENAS, FLOOR_Y, VIEWPORT_H, VIEWPORT_W } from './constants';
import { clamp, drawFluidFighter, lerp, lerpV, normV, subV } from './rig';
import {
  BloodParticle,
  DustCloud,
  Fighter,
  GhostTrail,
  GroundCrack,
  HitSpark,
  ImpactRing,
  Particle,
  Pose,
  PowerWave,
  SlashLine,
  SmearArc,
} from './types';

export interface RenderAssets {
  arenas: HTMLImageElement[];
  shadow: HTMLImageElement | null;
  buttons: Record<string, HTMLImageElement>;
}

export function loadRenderAssets(): RenderAssets {
  const assets: RenderAssets = {
    arenas: [],
    shadow: null,
    buttons: {},
  };

  ARENAS.forEach((a, idx) => {
    const img = new Image();
    img.src = a.image;
    assets.arenas[idx] = img;
  });

  const sh = new Image();
  sh.src = '/art/contact_shadow.png';
  assets.shadow = sh;

  for (const key of ['Punch', 'Kick', 'Dash', 'Jump', 'Sweep', 'Super1', 'Super2']) {
    const img = new Image();
    img.src = `/art/${key}.png`;
    assets.buttons[key] = img;
  }

  return assets;
}

/**
 * Draw painted Wuxia arena with parallax sky/architecture, scrolling ground floor,
 * and the warm pearl-grade atmospheric veil.
 */
export function drawArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  assets: RenderAssets,
  arenaChoice: number,
  cameraX: number
): void {
  const art = assets.arenas[arenaChoice];
  if (art && art.complete && art.naturalWidth > 0) {
    const bgShift = clamp(cameraX * 0.12, -80, 220);
    ctx.drawImage(art, -80 - bgShift * 0.5, 0, VIEWPORT_W + 280, VIEWPORT_H);

    const floorY = 486;
    const floorH = VIEWPORT_H - floorY;
    const shift = ((cameraX * 0.48) % 2560 + 2560) % 2560;
    const srcY = Math.floor(art.naturalHeight * 0.67);
    const srcH = art.naturalHeight - srcY;

    for (let i = 0; i < 4; i++) {
      const x = i * VIEWPORT_W - shift;
      if (x + VIEWPORT_W < -20 || x > VIEWPORT_W + 20) continue;
      ctx.save();
      if (i % 2 === 1) {
        ctx.translate(x + VIEWPORT_W, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(art, 0, srcY, art.naturalWidth, srcH, 0, floorY, VIEWPORT_W, floorH);
      } else {
        ctx.drawImage(art, 0, srcY, art.naturalWidth, srcH, x, floorY, VIEWPORT_W, floorH);
      }
      ctx.restore();
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEWPORT_H);
    grad.addColorStop(0, '#dcd7c9');
    grad.addColorStop(0.68, '#ebe4d3');
    grad.addColorStop(1, '#c5bca9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);
  }

  const centerVeil = ctx.createRadialGradient(
    VIEWPORT_W * 0.5,
    VIEWPORT_H * 0.44,
    80,
    VIEWPORT_W * 0.5,
    VIEWPORT_H * 0.46,
    VIEWPORT_W * 0.56
  );
  centerVeil.addColorStop(0, 'rgba(246, 244, 236, 0.54)');
  centerVeil.addColorStop(0.55, 'rgba(246, 244, 236, 0.30)');
  centerVeil.addColorStop(1, 'rgba(22, 24, 27, 0.24)');
  ctx.fillStyle = centerVeil;
  ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);

  const topVignette = ctx.createLinearGradient(0, 0, 0, 128);
  topVignette.addColorStop(0, 'rgba(12, 11, 9, 0.58)');
  topVignette.addColorStop(1, 'rgba(12, 11, 9, 0)');
  ctx.fillStyle = topVignette;
  ctx.fillRect(0, 0, VIEWPORT_W, 128);

  const floorGrad = ctx.createLinearGradient(0, FLOOR_Y - 12, 0, VIEWPORT_H);
  floorGrad.addColorStop(0, 'rgba(42, 36, 28, 0.08)');
  floorGrad.addColorStop(0.15, 'rgba(34, 29, 23, 0.16)');
  floorGrad.addColorStop(1, 'rgba(18, 15, 12, 0.34)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, FLOOR_Y - 12, VIEWPORT_W, VIEWPORT_H - FLOOR_Y + 12);
}

export function drawDriftingLeaves(
  ctx: CanvasRenderingContext2D,
  arenaChoice: number,
  visualTime: number,
  running: boolean
): void {
  if (!running) return;
  const petal = ARENAS[arenaChoice]?.petalColor ?? '#d98f4e';
  ctx.save();
  ctx.fillStyle = petal;
  for (let i = 0; i < 16; i++) {
    const x = ((i * 197 + visualTime * (22 + (i % 4) * 7)) % 1340) - 30;
    const y = 115 + ((i * 53 + visualTime * (9 + (i % 3) * 3)) % 360);
    const py = y + Math.sin(visualTime * 2.1 + i) * 14;
    const a = visualTime * 1.7 + i;
    const dx = Math.cos(a) * 4.5;
    const dy = Math.sin(a) * 4.5;
    ctx.globalAlpha = 0.42 + (i % 3) * 0.12;
    ctx.beginPath();
    ctx.moveTo(x - dx, py - dy);
    ctx.lineTo(x - dy * 0.45, py + dx * 0.45);
    ctx.lineTo(x + dx, py + dy);
    ctx.lineTo(x + dy * 0.45, py - dx * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Dynamic soft ground shadow tracking the fighter's center of mass, planted feet,
 * jumps, lunges, kicks, and flattened horizontal knockdown pose.
 */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  shadowImg: HTMLImageElement | null,
  f: Fighter,
  g: Pose
): void {
  const isFloored = (f.reaction === 'fall' || f.reaction === 'ko') && f.y <= 2;
  const comX = lerp(g.hip.x, g.chest.x, 0.35);
  const minX = isFloored
    ? Math.min(g.head.x, g.hip.x, g.footA.x, g.footB.x) - 10
    : Math.min(g.footA.x, g.footB.x, comX - 24);
  const maxX = isFloored
    ? Math.max(g.head.x, g.hip.x, g.footA.x, g.footB.x) + 10
    : Math.max(g.footA.x, g.footB.x, comX + 24);

  const altitude = Math.max(0, f.y);
  const span = Math.max(64, maxX - minX + 34);
  const center = lerp((minX + maxX) * 0.5, comX, isFloored ? 0.25 : 0.42);
  const width = span * clamp(1 - altitude / 420, 0.56, 1.05);
  const height = isFloored ? 14 : lerp(18, 9, clamp(altitude / 240, 0, 1));
  const opacity = clamp(1 - altitude / 290, 0.16, 1);

  ctx.save();

  // Soft outer ambient shadow pool centered under projected center of mass
  const grad = ctx.createRadialGradient(center, FLOOR_Y + 1, 2, center, FLOOR_Y + 1, width * 0.56);
  grad.addColorStop(0, `rgba(18, 15, 12, ${0.42 * opacity})`);
  grad.addColorStop(0.55, `rgba(22, 18, 14, ${0.22 * opacity})`);
  grad.addColorStop(1, 'rgba(22, 18, 14, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(center, FLOOR_Y + 1, width * 0.56, height * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  if (shadowImg && shadowImg.complete && shadowImg.naturalWidth > 0) {
    ctx.globalAlpha = 0.28 * opacity;
    ctx.drawImage(shadowImg, center - width * 0.48, FLOOR_Y - 7, width * 0.96, height + 6);
  }

  // Tight ground-contact darkening directly beneath planted feet (or torso when floored)
  if (isFloored) {
    ctx.fillStyle = `rgba(16, 13, 10, ${0.38 * opacity})`;
    ctx.beginPath();
    ctx.ellipse(center, FLOOR_Y + 1, span * 0.46, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (const foot of [g.footA, g.footB]) {
      const contact = clamp(1 - (FLOOR_Y - foot.y) / 34, 0, 1);
      if (contact > 0.01) {
        const footGrad = ctx.createRadialGradient(foot.x, FLOOR_Y + 1, 1, foot.x, FLOOR_Y + 1, 22);
        footGrad.addColorStop(0, `rgba(14, 12, 9, ${0.48 * contact})`);
        footGrad.addColorStop(1, 'rgba(14, 12, 9, 0)');
        ctx.fillStyle = footGrad;
        ctx.beginPath();
        ctx.ellipse(foot.x, FLOOR_Y + 1, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

/**
 * Calligraphic tapered ink-smear ribbon along an attack arc.
 */
export function drawSmearArcs(ctx: CanvasRenderingContext2D, arcs: SmearArc[]): void {
  for (const arc of arcs) {
    if (arc.points.length < 2) continue;
    const alpha = clamp(arc.life / arc.maxLife, 0, 1);
    const pts = arc.points;
    const left: Array<{ x: number; y: number }> = [];
    const right: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dir = normV(subV(next, prev));
      const n = { x: -dir.y, y: dir.x };
      const t = i / (pts.length - 1);
      const w = Math.sin(t * Math.PI) * (arc.wide ? 11 : 7) * alpha;
      left.push({ x: pts[i].x + n.x * w, y: pts[i].y + n.y * w });
      right.push({ x: pts[i].x - n.x * w, y: pts[i].y - n.y * w });
    }

    ctx.save();
    ctx.globalAlpha = alpha * 0.72;
    ctx.fillStyle = arc.color;
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i++) {
      const m = lerpV(left[i - 1], left[i], 0.5);
      ctx.quadraticCurveTo(left[i - 1].x, left[i - 1].y, m.x, m.y);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    for (let i = right.length - 1; i >= 1; i--) {
      const m = lerpV(right[i], right[i - 1], 0.5);
      ctx.quadraticCurveTo(right[i].x, right[i].y, m.x, m.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawGroundCracks(ctx: CanvasRenderingContext2D, cracks: GroundCrack[]): void {
  for (const c of cracks) {
    const alpha = clamp(c.life / c.maxLife, 0, 1);
    ctx.save();
    ctx.strokeStyle = `rgba(38, 30, 22, ${alpha * 0.7})`;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const rays = [-1.1, -0.5, 0.2, 0.85, 1.35];
    for (let i = 0; i < rays.length; i++) {
      const len = (22 + (i % 2) * 14) * c.scale;
      const sx = c.x + Math.sin(rays[i]) * len;
      const sy = c.y + Math.abs(Math.cos(rays[i])) * 8 * c.scale;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo((c.x + sx) * 0.5 + (i % 2 === 0 ? 4 : -4), (c.y + sy) * 0.5);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawDustClouds(ctx: CanvasRenderingContext2D, dust: DustCloud[]): void {
  for (const d of dust) {
    const t = clamp(d.life / d.maxLife, 0, 1);
    const alpha = Math.sin(clamp(1 - t, 0, 1) * Math.PI * 0.25 + t * Math.PI * 0.75) * 0.56;
    const grad = ctx.createRadialGradient(d.x, d.y, d.radius * 0.15, d.x, d.y, d.radius);
    grad.addColorStop(0, d.color);
    grad.addColorStop(0.55, `${d.color}88`);
    grad.addColorStop(1, `${d.color}00`);
    ctx.save();
    ctx.globalAlpha = clamp(alpha * t * 1.35, 0, 0.58);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.radius * 1.25, d.radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawSlashLines(ctx: CanvasRenderingContext2D, slashLines: SlashLine[]): void {
  for (const s of slashLines) {
    const t = clamp(s.life / s.maxLife, 0, 1);
    const midX = (s.x1 + s.x2) * 0.5;
    const midY = (s.y1 + s.y2) * 0.5;
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w = 5.5 * t;

    ctx.save();
    ctx.globalAlpha = t * 0.85;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.quadraticCurveTo(midX + nx * w, midY + ny * w, s.x2, s.y2);
    ctx.quadraticCurveTo(midX - nx * w, midY - ny * w, s.x1, s.y1);
    ctx.closePath();
    ctx.fill();

    // Bright core slash filament
    ctx.strokeStyle = '#fffaf0';
    ctx.globalAlpha = t * 0.92;
    ctx.lineWidth = Math.max(1, 2.2 * t);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawHitSparks(ctx: CanvasRenderingContext2D, sparks: HitSpark[]): void {
  for (const sp of sparks) {
    const t = 1 - clamp(sp.life / sp.maxLife, 0, 1);
    const fade = clamp(sp.life / sp.maxLife, 0, 1);
    const isHeavy = sp.kind === 'heavy' || sp.kind === 'guardBreak' || sp.kind === 'parry';
    const scale =
      sp.kind === 'guardBreak'
        ? 1.4
        : sp.kind === 'parry'
        ? 1.32
        : sp.kind === 'heavy'
        ? 1.18
        : sp.kind === 'block'
        ? 0.88
        : 0.82;

    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.angle);

    // 1. Bright core flash during initial 2-3 contact frames
    if (t < 0.45) {
      const coreFade = 1 - t / 0.45;
      const coreR = (isHeavy ? 18 : 11) * scale * (0.7 + t * 0.8);
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, coreR);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, `${sp.color}dd`);
      grad.addColorStop(1, `${sp.color}00`);
      ctx.globalAlpha = coreFade * 0.95;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Crisp tapered starburst rays (arcade SF3 / Last Blade style)
    const rayCount = sp.kind === 'parry' ? 4 : isHeavy ? 8 : 6;
    const baseLen = (16 + t * (isHeavy ? 44 : 26)) * scale;
    ctx.globalAlpha = fade * 0.92;
    ctx.fillStyle = sp.color;
    for (let i = 0; i < rayCount; i++) {
      const a = (i * Math.PI * 2) / rayCount + (i % 2 === 0 ? 0.14 : -0.08);
      const len = baseLen * (i % 2 === 0 ? 1.0 : 0.62);
      const start = (4 + t * 14) * scale;
      const width = (isHeavy ? 3.4 : 2.3) * fade;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const nx = -sin * width;
      const ny = cos * width;
      ctx.beginPath();
      ctx.moveTo(cos * start, sin * start);
      ctx.lineTo(cos * (start + len * 0.35) + nx, sin * (start + len * 0.35) + ny);
      ctx.lineTo(cos * (start + len), sin * (start + len));
      ctx.lineTo(cos * (start + len * 0.35) - nx, sin * (start + len * 0.35) - ny);
      ctx.closePath();
      ctx.fill();
    }

    // 3. White inner core diamond on heavy hits, parries, and guard breaks
    if (isHeavy) {
      const dSize = (sp.kind === 'parry' ? 16 : 12) * scale * (0.4 + t * 0.9);
      ctx.globalAlpha = fade * 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, 2.4 * fade);
      ctx.beginPath();
      ctx.moveTo(0, -dSize);
      ctx.lineTo(dSize * 0.58, 0);
      ctx.lineTo(0, dSize);
      ctx.lineTo(-dSize * 0.58, 0);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function drawVfx(
  ctx: CanvasRenderingContext2D,
  effects: Particle[],
  rings: ImpactRing[],
  waves: PowerWave[],
  blood: BloodParticle[],
  trails: GhostTrail[],
  slashLines: SlashLine[] = [],
  hitSparks: HitSpark[] = []
): void {
  for (const trail of trails) {
    const alpha = clamp((trail.life / trail.maxLife) * 0.26, 0, 0.26);
    drawFluidFighter(
      ctx,
      null,
      trail.pose,
      trail.color,
      trail.color,
      trail.color,
      trail.face,
      trail.gender,
      alpha,
      trail.style,
      trail.headbandColor,
      trail.naked
    );
  }

  for (const w of waves) {
    const t = 1 - w.life / w.maxLife;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.72;
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 28 + t * 115, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const x = w.x + Math.sin(i * 2.4) * 58;
      const y = FLOOR_Y - t * 155 - i * 8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 32);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const r of rings) {
    const t = 1 - r.life / r.maxLife;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.9;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.heavy ? 3.5 : 2.2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 10 + t * (r.heavy ? 46 : 26), 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = r.angle + (i * Math.PI * 2) / 6;
      const d1 = 10 + t * 22;
      const d2 = 18 + t * (r.heavy ? 42 : 28);
      ctx.beginPath();
      ctx.moveTo(r.x + Math.cos(a) * d1, r.y + Math.sin(a) * d1);
      ctx.lineTo(r.x + Math.cos(a) * d2, r.y + Math.sin(a) * d2);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const e of effects) {
    const a = clamp(e.life / e.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Directional crimson blood splash streaks & floor splatter droplets
  for (const b of blood) {
    const a = clamp(b.life / Math.max(0.08, b.maxLife * 0.45), 0, 1) * 0.92;
    ctx.save();
    ctx.globalAlpha = a;
    if (b.splat) {
      ctx.fillStyle = '#7e1818';
      ctx.beginPath();
      ctx.ellipse(b.x, FLOOR_Y - 1, b.radius * 2.2, Math.max(1.2, b.radius * 0.6), 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const dx = b.x - b.px;
      const dy = b.y - b.py;
      const d = Math.hypot(dx, dy);
      if (d > 1.2) {
        const nx = -dy / d;
        const ny = dx / d;
        ctx.fillStyle = '#991f20';
        ctx.beginPath();
        ctx.moveTo(b.px, b.py);
        ctx.lineTo(b.x + nx * b.radius, b.y + ny * b.radius);
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.lineTo(b.x - nx * b.radius, b.y - ny * b.radius);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#991f20';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawSlashLines(ctx, slashLines);
  drawHitSparks(ctx, hitSparks);
}

export function drawFighterOverlays(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  g: Pose,
  phase: number,
  specialFinal: boolean
): void {
  const isV1Ult =
    specialFinal ||
    f.v1MoveId === 'M37' ||
    f.v1MoveId === 'C45' ||
    f.v1MoveId === 'T34' ||
    f.v1MoveId === 'SH36';

  if (f.specialStage >= 0 || isV1Ult) {
    const hue = f.rimColor;
    ctx.save();
    ctx.strokeStyle = hue;
    ctx.globalAlpha = specialFinal || isV1Ult ? 0.9 : 0.65;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(g.hip.x, g.hip.y, 44 + Math.sin(phase * 19) * 5, 0, Math.PI * 2);
    ctx.stroke();
    if (f.specialCharge > 0) {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 + phase * 5;
        ctx.beginPath();
        ctx.moveTo(g.hip.x + Math.cos(a) * 27, g.hip.y + Math.sin(a) * 27);
        ctx.lineTo(g.hip.x + Math.cos(a) * 60, g.hip.y + Math.sin(a) * 60);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (f.focus > 0) {
    ctx.save();
    ctx.strokeStyle = f.rimColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(g.hip.x, g.hip.y, 35 + Math.sin(phase * 9) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (f.braceActive > 0) {
    const angle = f.face > 0 ? 0 : Math.PI;
    ctx.save();
    ctx.strokeStyle = '#e5b970';
    ctx.lineWidth = 4.2;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(g.chest.x, g.chest.y, 42, angle - 1.05, angle + 1.05);
    ctx.stroke();
    ctx.strokeStyle = '#fff1cf';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(g.chest.x, g.chest.y, 36, angle - 0.85, angle + 0.85);
    ctx.stroke();
    ctx.restore();
  }

  if (f.counterActive > 0) {
    const angle = f.face > 0 ? 0 : Math.PI;
    ctx.save();
    ctx.strokeStyle = '#88dec4';
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.arc(g.chest.x, g.chest.y, 38, angle - 1.0, angle + 1.0);
    ctx.stroke();
    ctx.restore();
  }

  if (f.guard) {
    const angle = f.face > 0 ? 0 : Math.PI;
    const critical = f.energy < 18;
    const strained = f.energy < 35;
    ctx.save();
    ctx.strokeStyle = critical ? '#e25444' : strained ? '#e8a848' : '#8ec5b4';
    ctx.lineWidth = critical ? 3.8 + Math.sin(phase * 24) * 0.9 : strained ? 3.4 : 3.2;
    ctx.globalAlpha = critical ? 0.78 + Math.sin(phase * 24) * 0.2 : 1;
    ctx.beginPath();
    ctx.arc(g.chest.x, g.chest.y, 40, angle - 1.18, angle + 1.18);
    ctx.stroke();
    ctx.restore();
  }

  if (f.attack === 13 && f.aerialDrive > 0) {
    ctx.save();
    const tailX = g.hip.x - f.face * 54;
    const tailY = g.hip.y;
    ctx.strokeStyle = f.rimColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let n = 0; n < 3; n++) {
      ctx.globalAlpha = 0.6 - n * 0.14;
      ctx.beginPath();
      ctx.moveTo(tailX - f.face * n * 18, tailY + n * 12);
      ctx.lineTo(tailX - f.face * (62 + n * 26), tailY + n * 12 + 5);
      ctx.stroke();
    }
    ctx.restore();
  }
}
