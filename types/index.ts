export type BallNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type CueBall = 0;
export type AnyBall = BallNumber | CueBall;

export interface Position {
  x: number; // 0-1 relative coords
  y: number; // 0-1 relative coords
}

export type PocketIndex = 0 | 1 | 2 | 3 | 4 | 5;
export type ShotType = 'stun' | 'follow' | 'draw';
export type PowerLevel = 'soft' | 'medium' | 'hard';

export interface ShotPlan {
  targetBall: BallNumber;
  targetPocket: PocketIndex | null;
  shotType: ShotType;
  power: PowerLevel;
}

export interface TableState {
  balls: Partial<Record<AnyBall, Position>>;
  runOrder: BallNumber[];
  ghostCuePositions: Partial<Record<BallNumber, Position>>;
  mode: 'place' | 'order' | 'photo';
  selectedBall: AnyBall | null;
  snapToGrid: boolean;
  shotPlans: ShotPlan[];
  activeShotIndex: number | null;
  orderSubMode: 'sequencing' | 'planning';
}

export interface BallColor {
  fill: string;
  isStriped: boolean;
  label: string;
}
