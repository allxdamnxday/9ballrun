import { AnyBall, BallColor } from '@/types';

const BALL_COLORS: Record<AnyBall, BallColor> = {
  0: { fill: '#f5f5f0', isStriped: false, label: 'CUE' },
  1: { fill: '#f5d642', isStriped: false, label: '1' },
  2: { fill: '#1a4ba0', isStriped: false, label: '2' },
  3: { fill: '#e03030', isStriped: false, label: '3' },
  4: { fill: '#6b2fa0', isStriped: false, label: '4' },
  5: { fill: '#e87020', isStriped: false, label: '5' },
  6: { fill: '#1a8040', isStriped: false, label: '6' },
  7: { fill: '#8b2020', isStriped: false, label: '7' },
  8: { fill: '#1a1a1a', isStriped: false, label: '8' },
  9: { fill: '#f5d642', isStriped: true, label: '9' },
};

export function getBallColor(ball: AnyBall): BallColor {
  return BALL_COLORS[ball];
}

export default BALL_COLORS;
