import { FLOOR_Y, MOVES, WEAPON_SPECS } from './constants';
import { clamp, lerp } from './rig';
import { DroppedWeapon, Fighter, MoveSpec, Pose, Vec2, WeaponId, WeaponSpec } from './types';

export interface WeaponSegment {
  grip: Vec2;
  base: Vec2;
  tip: Vec2;
  angle: number;
  spec: WeaponSpec;
  isOffhand: boolean;
}

const THRUST_MOVES = new Set([0, 1, 10, 30, 32, 33, 34, 35, 40, 41, 47]);
const UPPER_SLASH_MOVES = new Set([6, 42]);

export function computeWeaponSegments(f: Fighter, g: Pose): WeaponSegment[] {
  if (!f.weapon) return [];
  const spec = WEAPON_SPECS[f.weapon];
  if (!spec) return [];

  const scale = clamp((f.stats?.heightScale ?? 1) * 0.96, 0.88, 1.15);
  const segs: WeaponSegment[] = [];

  const makeSeg = (isOffhand: boolean): WeaponSegment => {
    const elbow = isOffhand ? g.eb : g.ea;
    const hand = isOffhand ? g.handB : g.handA;
    const forearmAngle = Math.atan2(hand.y - elbow.y, hand.x - elbow.x);
    let angle = forearmAngle;

    const isAttackingThisHand =
      f.attack >= 0 &&
      MOVES[f.attack]?.limb === 'hand' &&
      Boolean(MOVES[f.attack]?.rear) === isOffhand;

    if ((f.reaction === 'fall' || f.reaction === 'ko') && f.y <= 3) {
      angle = f.face > 0 ? 0.06 : Math.PI - 0.06;
    } else if (isAttackingThisHand) {
      const move = MOVES[f.attack];
      const prog = clamp(f.attackT / Math.max(0.08, move.duration), 0, 1);
      if (THRUST_MOVES.has(f.attack)) {
        angle = forearmAngle + 0.06 * f.face;
      } else if (UPPER_SLASH_MOVES.has(f.attack)) {
        angle = forearmAngle - 0.58 * f.face;
      } else {
        // Dynamic slash sweep across the strike arc
        const swingOffset = lerp(-1.15, 0.38, prog);
        angle = forearmAngle + swingOffset * f.face;
      }
    } else {
      // Iconic Wuxia guard / ready carry angles
      if (spec.id === 'guandao') {
        angle = f.face > 0 ? -1.08 : -Math.PI + 1.08;
      } else if (spec.id === 'jian') {
        angle = forearmAngle - 0.62 * f.face;
      } else if (spec.id === 'dao') {
        angle = forearmAngle - 0.72 * f.face;
      } else if (spec.id === 'kunai') {
        angle = isOffhand ? forearmAngle + Math.PI - 0.32 * f.face : forearmAngle + 0.18 * f.face;
      }
    }

    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const len = spec.length * scale * (isOffhand ? 0.92 : 1.0);
    const back = spec.backLength * scale * (isOffhand ? 0.92 : 1.0);

    return {
      grip: hand,
      base: { x: hand.x - dx * back, y: hand.y - dy * back },
      tip: { x: hand.x + dx * len, y: hand.y + dy * len },
      angle,
      spec,
      isOffhand,
    };
  };

  segs.push(makeSeg(false));
  if (spec.dual) {
    segs.push(makeSeg(true));
  }
  return segs;
}

export function getActiveAttackWeaponSegment(
  f: Fighter,
  g: Pose,
  move: MoveSpec
): WeaponSegment | null {
  if (!f.weapon || move.limb !== 'hand' || f.attack === 59) return null;
  const segs = computeWeaponSegments(f, g);
  if (segs.length === 0) return null;
  if (move.rear && segs.length > 1) return segs[1];
  return segs[0];
}

export function drawWeaponShape(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  grip: Vec2,
  angle: number,
  scale: number,
  accentColor: string,
  face: number,
  alpha = 1,
  phase = 0
): void {
  const s = scale;
  const flipY = face < 0 ? -1 : 1;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(grip.x, grip.y);
  ctx.rotate(angle);
  ctx.scale(s, s * flipY);

  if (weaponId === 'guandao') {
    // Heavy dark iron-wood pole shaft
    ctx.strokeStyle = '#181b20';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(50, 0);
    ctx.stroke();

    // Specular shaft rim & Mountain blue grip bands
    ctx.strokeStyle = '#475261';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-38, -1.3);
    ctx.lineTo(48, -1.3);
    ctx.stroke();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 5.2;
    for (const gx of [-14, 16, 44]) {
      ctx.beginPath();
      ctx.moveTo(gx - 3, 0);
      ctx.lineTo(gx + 3, 0);
      ctx.stroke();
    }

    // Flowing blue collar tassel
    const sway = Math.sin(phase * 6) * 2.5;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(45, 2);
    ctx.quadraticCurveTo(40, 10 + sway, 32, 15 + sway);
    ctx.stroke();

    // Bronze-gold dragon collar bolster
    ctx.fillStyle = '#c89e4c';
    ctx.fillRect(46, -4.5, 6, 9);

    // Sweeping crescent Guandao blade with dorsal hook spike
    ctx.fillStyle = '#202630';
    ctx.beginPath();
    ctx.moveTo(51, -3);
    ctx.lineTo(66, -4.5);
    ctx.lineTo(62, -9.5); // dorsal hook spike
    ctx.lineTo(71, -4.5);
    ctx.quadraticCurveTo(80, -1, 79, 8.5);
    ctx.quadraticCurveTo(68, 12.5, 51, 5);
    ctx.closePath();
    ctx.fill();

    // Razor silver crescent cutting bevel
    ctx.strokeStyle = '#e7eff8';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(52, 5.2);
    ctx.quadraticCurveTo(68, 11.8, 78.6, 8.0);
    ctx.stroke();
  } else if (weaponId === 'jian') {
    // Crimson pommel & flowing white/red tassel
    const sway = Math.sin(phase * 7) * 2.8;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.quadraticCurveTo(-23, 5 + sway, -30, 8 + sway);
    ctx.stroke();

    ctx.fillStyle = '#d7b46a';
    ctx.beginPath();
    ctx.arc(-16, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // White & red cord-wrapped hilt
    ctx.strokeStyle = '#f2ede2';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.6;
    for (const tx of [-11, -7, -3]) {
      ctx.beginPath();
      ctx.moveTo(tx, -2);
      ctx.lineTo(tx + 1.5, 2);
      ctx.stroke();
    }

    // Twin-wing bronze-gold diamond guard
    ctx.fillStyle = '#d6ad5a';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-2.5, 0);
    ctx.closePath();
    ctx.fill();

    // Slender straight double-edged steel Jian blade
    ctx.fillStyle = '#c4cfdc';
    ctx.beginPath();
    ctx.moveTo(4, -3.2);
    ctx.lineTo(54, -2.0);
    ctx.lineTo(64, 0);
    ctx.lineTo(54, 2.0);
    ctx.lineTo(4, 3.2);
    ctx.closePath();
    ctx.fill();

    // Dark fuller spine + bright edge
    ctx.strokeStyle = '#4f5b6b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(55, 0);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(5, 2.8);
    ctx.lineTo(63, 0.2);
    ctx.stroke();
  } else if (weaponId === 'dao') {
    // Ring pommel + Amber cloth tie
    ctx.strokeStyle = '#d4a44e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(-15, 0, 3.4, 0, Math.PI * 2);
    ctx.stroke();

    const sway = Math.sin(phase * 6.5) * 2.5;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-17, 2);
    ctx.quadraticCurveTo(-24, 8 + sway, -30, 12 + sway);
    ctx.stroke();

    // Amber wrapped handle + guard disc
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(2, 0);
    ctx.stroke();

    ctx.fillStyle = '#c89b44';
    ctx.fillRect(1, -6.5, 4, 13);

    // Curved broad saber blade with notched spine
    ctx.fillStyle = '#252c36';
    ctx.beginPath();
    ctx.moveTo(5, -3.5);
    ctx.lineTo(43, -4.5);
    ctx.lineTo(46, -7.2);
    ctx.lineTo(58, -1.5);
    ctx.quadraticCurveTo(50, 9.2, 5, 5.2);
    ctx.closePath();
    ctx.fill();

    // Gleaming curved saber edge
    ctx.strokeStyle = '#f2f6fb';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(6, 5.0);
    ctx.quadraticCurveTo(49, 8.8, 57.5, -1.2);
    ctx.stroke();
  } else {
    // Kunai / Shinobi Short-Blade: ring pommel + jade hilt + razor diamond blade
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(-12, 0, 2.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-9.5, 0);
    ctx.lineTo(2, 0);
    ctx.stroke();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, -1.8);
    ctx.lineTo(-1, 1.8);
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.fillRect(1, -4.5, 3, 9);

    ctx.fillStyle = '#cfd9e4';
    ctx.beginPath();
    ctx.moveTo(4, -3.6);
    ctx.lineTo(36, 0);
    ctx.lineTo(4, 3.6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(5, 3.1);
    ctx.lineTo(35, 0);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawFighterWeapons(
  ctx: CanvasRenderingContext2D,
  f: Fighter | null,
  g: Pose,
  alpha: number,
  layer: 'back' | 'front',
  phase = 0,
  weaponOverride?: WeaponId | null
): void {
  const activeWeapon = weaponOverride !== undefined ? weaponOverride : f?.weapon;
  if (!f || !activeWeapon) return;
  const spec = WEAPON_SPECS[activeWeapon];
  if (!spec) return;

  const segs = computeWeaponSegments(f, g);
  const scale = clamp((f.stats?.heightScale ?? 1) * 0.96, 0.88, 1.15);
  const isSurvivalBlack =
    f.color === '#0b0b0d' && f.headbandColor === '#0b0b0d';
  const accent = isSurvivalBlack ? '#788292' : spec.accentColor;

  for (const seg of segs) {
    if (layer === 'back' && !seg.isOffhand) continue;
    if (layer === 'front' && seg.isOffhand) continue;
    drawWeaponShape(ctx, activeWeapon, seg.grip, seg.angle, scale, accent, f.face, alpha, phase);
  }
}

export function drawDroppedWeapons(
  ctx: CanvasRenderingContext2D,
  drops: DroppedWeapon[],
  phase: number
): void {
  for (const d of drops) {
    const spec = WEAPON_SPECS[d.weaponId];
    if (!spec) continue;
    const wy = FLOOR_Y - d.y;

    // Ground shadow beneath dropped weapon
    const nearGround = clamp(1 - d.y / 140, 0.15, 1);
    ctx.save();
    ctx.fillStyle = `rgba(14, 12, 10, ${0.34 * nearGround})`;
    ctx.beginPath();
    ctx.ellipse(d.x, FLOOR_Y + 1, 24 * nearGround, 5 * nearGround, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft pickup shimmer beacon once ready for pickup
    if (d.pickupCd <= 0 && d.y < 14) {
      const pulse = 0.45 + 0.4 * Math.sin(phase * 5.2 + d.shimmerT);
      const grad = ctx.createRadialGradient(d.x, wy - 4, 2, d.x, wy - 4, 34);
      grad.addColorStop(0, `${spec.slashColor}66`);
      grad.addColorStop(1, `${spec.slashColor}00`);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(d.x, wy - 4, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    drawWeaponShape(ctx, d.weaponId, { x: d.x, y: wy }, d.angle, 0.96, spec.accentColor, 1, 1, phase);
  }
}
