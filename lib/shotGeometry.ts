import { Position, PocketIndex, BallNumber, ShotType, PowerLevel } from '@/types';
import { POCKET_POSITIONS, BALL_RADIUS } from './tableGeometry';

export const POCKET_NAMES = [
  'Top-Left',
  'Top-Center',
  'Top-Right',
  'Bottom-Left',
  'Bottom-Center',
  'Bottom-Right',
];

// Physical ball radius: BALL_RADIUS (0.015) in relative x-coords.
// On a 2:1 table, physical space scales x by 2.
// Physical ball radius = 0.015 * 2 = 0.03 in physical units.
const PHYS_BALL_R = BALL_RADIUS * 2;

const DEG = Math.PI / 180;

// --- Utility ---

function tableDistance(a: Position, b: Position): number {
  const dx = (a.x - b.x) * 2;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/** Convert physical-space direction to relative-space direction */
function physToRel(dx: number, dy: number): { dx: number; dy: number } {
  return { dx: dx / 2, dy };
}

function clamp01(v: number): number {
  return Math.max(0.01, Math.min(0.99, v));
}

// --- Core functions ---

export function findNearestPocket(ballPos: Position): PocketIndex {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < POCKET_POSITIONS.length; i++) {
    let dist = tableDistance(ballPos, POCKET_POSITIONS[i]);
    if (i === 1 || i === 4) dist *= 1.1;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best as PocketIndex;
}

/**
 * Ghost ball position: where the cue ball center must be at contact
 * for the object ball to travel toward the pocket.
 */
export function getImpactPoint(
  _cueBallPos: Position,
  targetPos: Position,
  pocketPos: Position
): Position {
  const phys_dx = (targetPos.x - pocketPos.x) * 2;
  const phys_dy = targetPos.y - pocketPos.y;
  const len = Math.hypot(phys_dx, phys_dy);
  if (len === 0) return targetPos;
  const ux = phys_dx / len;
  const uy = phys_dy / len;
  const offset = 2 * PHYS_BALL_R;
  return {
    x: targetPos.x + (ux * offset) / 2,
    y: targetPos.y + uy * offset,
  };
}

/**
 * 90° tangent/deflection direction (stun shot).
 * Returns unit vector in PHYSICAL space.
 */
export function getCueBallDeflection(
  cueBallPos: Position,
  impactPoint: Position,
  targetPos: Position,
  pocketPos: Position
): { dx: number; dy: number } {
  const obj_dx = (pocketPos.x - targetPos.x) * 2;
  const obj_dy = pocketPos.y - targetPos.y;
  const objLen = Math.hypot(obj_dx, obj_dy);
  if (objLen === 0) return { dx: 0, dy: 0 };
  const obj_ux = obj_dx / objLen;
  const obj_uy = obj_dy / objLen;

  const perp1 = { dx: -obj_uy, dy: obj_ux };
  const perp2 = { dx: obj_uy, dy: -obj_ux };

  const approach_dx = (impactPoint.x - cueBallPos.x) * 2;
  const approach_dy = impactPoint.y - cueBallPos.y;

  const dot1 = perp1.dx * approach_dx + perp1.dy * approach_dy;
  const dot2 = perp2.dx * approach_dx + perp2.dy * approach_dy;

  return dot1 > dot2 ? perp1 : perp2;
}

/**
 * Extend a line from a starting position along a direction (physical space)
 * until it hits a rail.
 */
export function extendToRail(
  start: Position,
  physDir: { dx: number; dy: number }
): Position {
  const rel = physToRel(physDir.dx, physDir.dy);
  if (rel.dx === 0 && rel.dy === 0) return start;

  let tMin = Infinity;
  if (rel.dx > 0) tMin = Math.min(tMin, (1 - start.x) / rel.dx);
  if (rel.dx < 0) tMin = Math.min(tMin, -start.x / rel.dx);
  if (rel.dy > 0) tMin = Math.min(tMin, (1 - start.y) / rel.dy);
  if (rel.dy < 0) tMin = Math.min(tMin, -start.y / rel.dy);

  if (!isFinite(tMin) || tMin < 0) return start;
  return {
    x: Math.max(0, Math.min(1, start.x + rel.dx * tMin)),
    y: Math.max(0, Math.min(1, start.y + rel.dy * tMin)),
  };
}

/**
 * Dr. Dave's carom angle formula.
 * For a rolling cue ball at cut angle φ (degrees), the deflection from
 * the original shot direction is:
 *   θ = atan(sin(φ)·cos(φ) / (sin²(φ) + 2/5))
 *
 * Returns angle in degrees. ~27°-34° for cuts between 14°-49°.
 */
export function getCaromAngle(cutAngleDeg: number): number {
  const phi = cutAngleDeg * DEG;
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const denom = sinP * sinP + 2 / 5;
  if (denom === 0) return 0;
  return Math.atan((sinP * cosP) / denom) / DEG;
}

/**
 * Throw angle: friction between balls deflects the object ball slightly.
 * Maximum ~1° at ~30° cut angle, diminishes at thin/full cuts and higher speeds.
 */
export function getThrowAngle(cutAngleDeg: number, power: PowerLevel): number {
  const speedFactor = { soft: 1.0, medium: 0.6, hard: 0.3 }[power];
  // sin(2φ) peaks at 45°, which is close to max throw
  return Math.sin(2 * cutAngleDeg * DEG) * 0.8 * speedFactor;
}

/**
 * Compute the cue ball path after contact using real pool physics.
 *
 * Key principle: the cue ball ALWAYS initially exits along the tangent line
 * (90° to object ball path). Then spin causes it to curve:
 * - Stun: stays on tangent
 * - Follow: curves forward off tangent toward ~30° carom angle
 * - Draw: curves backward off tangent (limited by cut angle)
 *
 * Returns Position[]: 2 points = line, 3 points = quadratic bezier.
 */
export function getCueBallPath(
  cueBallPos: Position,
  impactPoint: Position,
  deflectionDir: { dx: number; dy: number },
  shotType: ShotType,
  power: PowerLevel,
  cutAngleDeg: number
): Position[] {
  const powerMult = { soft: 0.35, medium: 0.6, hard: 1.0 }[power];

  // Shot approach direction in physical space
  const approach_dx = (impactPoint.x - cueBallPos.x) * 2;
  const approach_dy = impactPoint.y - cueBallPos.y;
  const approachLen = Math.hypot(approach_dx, approach_dy);
  const app_ux = approachLen > 0 ? approach_dx / approachLen : 0;
  const app_uy = approachLen > 0 ? approach_dy / approachLen : 0;

  if (shotType === 'stun') {
    // Straight line along the 90° tangent. This is physically correct for stun.
    const railPoint = extendToRail(impactPoint, deflectionDir);
    const t = powerMult;
    return [
      impactPoint,
      {
        x: impactPoint.x + (railPoint.x - impactPoint.x) * t,
        y: impactPoint.y + (railPoint.y - impactPoint.y) * t,
      },
    ];
  }

  if (shotType === 'follow') {
    // Follow: cue ball starts along tangent, then topspin grips and curves
    // it forward toward the ~30° carom angle from original direction.
    //
    // The final direction is the carom angle rotated from the approach direction.
    // We compute the carom direction, then bezier from tangent → carom direction.

    const followFactor = Math.max(0.2, 1 - cutAngleDeg / 100);
    const caromAngle = getCaromAngle(cutAngleDeg) * DEG;

    // Determine which side of the approach the deflection is on
    const cross = app_ux * deflectionDir.dy - app_uy * deflectionDir.dx;
    const sign = cross >= 0 ? 1 : -1;

    // Carom direction: rotate approach direction by caromAngle toward the deflection side
    const cosC = Math.cos(sign * caromAngle);
    const sinC = Math.sin(sign * caromAngle);
    const carom_ux = app_ux * cosC - app_uy * sinC;
    const carom_uy = app_ux * sinC + app_uy * cosC;

    // Control point: along tangent (where cue ball initially slides)
    const tangentDist = 0.06 * powerMult * followFactor;
    const controlPoint: Position = {
      x: impactPoint.x + (deflectionDir.dx * tangentDist) / 2,
      y: impactPoint.y + deflectionDir.dy * tangentDist,
    };

    // End point: along the carom direction from impact
    const caromDist = 0.22 * powerMult * followFactor;
    const endPoint: Position = {
      x: clamp01(impactPoint.x + (carom_ux * caromDist) / 2),
      y: clamp01(impactPoint.y + carom_uy * caromDist),
    };

    return [impactPoint, controlPoint, endPoint];
  }

  if (shotType === 'draw') {
    // Draw: cue ball starts along tangent, then backspin grips and curves
    // it backward. Effectiveness depends heavily on cut angle.
    //
    // drawFactor: 1.0 at 0° cut (full draw), fades to 0 at 50° (no draw possible)
    const drawFactor = Math.max(0, 1 - cutAngleDeg / 50);

    if (drawFactor < 0.05) {
      // Too thin for draw — behave like stun
      const railPoint = extendToRail(impactPoint, deflectionDir);
      const t = powerMult;
      return [
        impactPoint,
        {
          x: impactPoint.x + (railPoint.x - impactPoint.x) * t,
          y: impactPoint.y + (railPoint.y - impactPoint.y) * t,
        },
      ];
    }

    // Control point: along tangent (initial slide)
    const tangentDist = 0.06 * powerMult * (1 - drawFactor * 0.5);
    const controlPoint: Position = {
      x: impactPoint.x + (deflectionDir.dx * tangentDist) / 2,
      y: impactPoint.y + deflectionDir.dy * tangentDist,
    };

    // End point: backward along incoming shot line, scaled by drawFactor
    const rev_ux = -app_ux;
    const rev_uy = -app_uy;
    const drawbackDist = 0.25 * powerMult * drawFactor;
    const endPoint: Position = {
      x: clamp01(controlPoint.x + (rev_ux * drawbackDist) / 2),
      y: clamp01(controlPoint.y + rev_uy * drawbackDist),
    };

    return [impactPoint, controlPoint, endPoint];
  }

  return [impactPoint];
}

/**
 * Compute rail bounce: angle of incidence = angle of reflection.
 * Given a position at the rail and an incoming direction, return
 * the reflected direction and the bounced endpoint.
 */
export function computeRailBounce(
  railPos: Position,
  incomingPhysDir: { dx: number; dy: number },
  bounceDist: number
): Position | null {
  // Determine which rail was hit
  const atLeft = railPos.x <= 0.02;
  const atRight = railPos.x >= 0.98;
  const atTop = railPos.y <= 0.02;
  const atBottom = railPos.y >= 0.98;

  let ref_dx = incomingPhysDir.dx;
  let ref_dy = incomingPhysDir.dy;

  if (atLeft || atRight) ref_dx = -ref_dx; // reflect x
  if (atTop || atBottom) ref_dy = -ref_dy; // reflect y

  const len = Math.hypot(ref_dx, ref_dy);
  if (len === 0) return null;
  const ux = ref_dx / len;
  const uy = ref_dy / len;

  return {
    x: clamp01(railPos.x + (ux * bounceDist) / 2),
    y: clamp01(railPos.y + uy * bounceDist),
  };
}

// --- Unchanged utility functions ---

export function getCutAngle(
  cueBallPos: Position,
  targetPos: Position,
  pocketPos: Position
): number {
  const v1x = (cueBallPos.x - targetPos.x) * 2;
  const v1y = cueBallPos.y - targetPos.y;
  const v2x = (pocketPos.x - targetPos.x) * 2;
  const v2y = pocketPos.y - targetPos.y;
  const dot = v1x * v2x + v1y * v2y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 === 0 || mag2 === 0) return 0;
  const cosAngle = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
  const angleBetween = Math.acos(cosAngle) * (180 / Math.PI);
  return Math.max(0, Math.min(90, 180 - angleBetween));
}

export function getShotDifficulty(cutAngle: number, distance: number): number {
  const angleFactor = (cutAngle / 90) * 6;
  const distFactor = (distance / 2.24) * 4;
  return Math.max(0, Math.min(10, angleFactor + distFactor));
}

export function autoAssignPockets(
  balls: Partial<Record<number, Position>>,
  runOrder: BallNumber[]
): PocketIndex[] {
  return runOrder.map((ball) => {
    const pos = balls[ball];
    if (!pos) return 0 as PocketIndex;
    return findNearestPocket(pos);
  });
}
