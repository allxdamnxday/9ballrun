import { Position, BallNumber } from '@/types';

// All values in 0-1 relative coordinates (table is 2:1 aspect ratio)
// x: 0-1 across width, y: 0-1 across height

export const RAIL_WIDTH = 0.04;
export const POCKET_RADIUS = 0.025;
export const BALL_RADIUS = 0.015;

// 6 pockets: 4 corners + 2 side
export const POCKET_POSITIONS: Position[] = [
  { x: 0.0, y: 0.0 },   // top-left
  { x: 0.5, y: 0.0 },   // top-center
  { x: 1.0, y: 0.0 },   // top-right
  { x: 0.0, y: 1.0 },   // bottom-left
  { x: 0.5, y: 1.0 },   // bottom-center
  { x: 1.0, y: 1.0 },   // bottom-right
];

// 18 diamond markers along rails
export const DIAMOND_POSITIONS: Position[] = (() => {
  const diamonds: Position[] = [];
  // Top rail (8 diamonds at 1/8 intervals, skip pockets at 0, 0.5, 1.0)
  for (let i = 1; i <= 7; i++) {
    if (i !== 4) diamonds.push({ x: i / 8, y: 0 });
  }
  // Bottom rail
  for (let i = 1; i <= 7; i++) {
    if (i !== 4) diamonds.push({ x: i / 8, y: 1 });
  }
  // Left rail (4 diamonds at 1/4 intervals, skip pockets at 0, 1.0)
  for (let i = 1; i <= 3; i++) {
    diamonds.push({ x: 0, y: i / 4 });
  }
  // Right rail
  for (let i = 1; i <= 3; i++) {
    diamonds.push({ x: 1, y: i / 4 });
  }
  return diamonds;
})();

// Foot spot: 3/4 of the way along the table
const FOOT_SPOT: Position = { x: 0.75, y: 0.5 };
// Head spot: 1/4 of the way
const HEAD_SPOT: Position = { x: 0.25, y: 0.5 };

// Ball spacing in rack (relative units)
const RACK_DX = BALL_RADIUS * 2.2; // horizontal gap between rows
const RACK_DY = BALL_RADIUS * 1.15; // vertical offset per row

export function generateRackPositions(): Partial<Record<0 | BallNumber, Position>> {
  // 9-ball diamond rack: 1 at apex on foot spot, 9 in center
  // Diamond shape: 1 / 2,3 / 4,9,5 / 6,7 / 8
  const rackSlots: Position[] = [
    // Row 0 (apex): 1 ball
    { x: FOOT_SPOT.x, y: FOOT_SPOT.y },
    // Row 1: 2 balls
    { x: FOOT_SPOT.x + RACK_DX, y: FOOT_SPOT.y - RACK_DY },
    { x: FOOT_SPOT.x + RACK_DX, y: FOOT_SPOT.y + RACK_DY },
    // Row 2: 3 balls (middle is 9-ball)
    { x: FOOT_SPOT.x + RACK_DX * 2, y: FOOT_SPOT.y - RACK_DY * 2 },
    { x: FOOT_SPOT.x + RACK_DX * 2, y: FOOT_SPOT.y },               // 9-ball goes here
    { x: FOOT_SPOT.x + RACK_DX * 2, y: FOOT_SPOT.y + RACK_DY * 2 },
    // Row 3: 2 balls
    { x: FOOT_SPOT.x + RACK_DX * 3, y: FOOT_SPOT.y - RACK_DY },
    { x: FOOT_SPOT.x + RACK_DX * 3, y: FOOT_SPOT.y + RACK_DY },
    // Row 4: 1 ball
    { x: FOOT_SPOT.x + RACK_DX * 4, y: FOOT_SPOT.y },
  ];

  // 1 at apex, 9 in center, others random
  const otherBalls: BallNumber[] = [2, 3, 4, 5, 6, 7, 8];
  // Shuffle others
  for (let i = otherBalls.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [otherBalls[i], otherBalls[j]] = [otherBalls[j], otherBalls[i]];
  }

  // Assign: slot 0=1ball, slot 4=9ball, rest filled by shuffled others
  const ballAssignment: (0 | BallNumber)[] = new Array(9);
  ballAssignment[0] = 1;
  ballAssignment[4] = 9;
  let otherIdx = 0;
  for (let i = 0; i < 9; i++) {
    if (i === 0 || i === 4) continue;
    ballAssignment[i] = otherBalls[otherIdx++];
  }

  const result: Partial<Record<0 | BallNumber, Position>> = {};
  for (let i = 0; i < 9; i++) {
    result[ballAssignment[i] as BallNumber] = rackSlots[i];
  }
  // Cue ball at head spot
  result[0] = { ...HEAD_SPOT };

  return result;
}

export function isInsidePocket(pos: Position): boolean {
  const threshold = POCKET_RADIUS * 1.5;
  return POCKET_POSITIONS.some(
    (p) => Math.hypot(pos.x - p.x, pos.y - p.y) < threshold
  );
}

export function snapToGrid(pos: Position, gridSize: number = 0.05): Position {
  return {
    x: Math.round(pos.x / gridSize) * gridSize,
    y: Math.round(pos.y / gridSize) * gridSize,
  };
}

export function getFootSpot(): Position {
  return { ...FOOT_SPOT };
}

export function getHeadSpot(): Position {
  return { ...HEAD_SPOT };
}
