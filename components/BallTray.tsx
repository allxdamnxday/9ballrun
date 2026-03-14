'use client';

import { AnyBall, TableState } from '@/types';
import { getBallColor } from '@/lib/ballColors';
import { cn } from '@/lib/utils';

interface BallTrayProps {
  state: TableState;
  onSelectBall: (ball: AnyBall) => void;
}

const ALL_BALLS: AnyBall[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export default function BallTray({ state, onSelectBall }: BallTrayProps) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm text-pool-muted font-mono uppercase tracking-wider">
        Ball Tray
      </h3>
      <div className="flex flex-wrap gap-2">
        {ALL_BALLS.map((ball) => {
          const color = getBallColor(ball);
          const isOnTable = state.balls[ball] !== undefined;
          const isSelected = state.selectedBall === ball;

          return (
            <button
              key={ball}
              onClick={() => onSelectBall(ball)}
              disabled={isOnTable}
              className={cn(
                'relative w-10 h-10 rounded-full border-2 transition-all',
                'flex items-center justify-center text-xs font-bold',
                isOnTable
                  ? 'opacity-30 cursor-not-allowed border-transparent'
                  : isSelected
                  ? 'border-pool-accent shadow-[0_0_8px_rgba(126,207,130,0.5)] scale-110'
                  : 'border-transparent hover:border-pool-accent/50 cursor-pointer hover:scale-105'
              )}
              style={{
                background: ball === 9
                  ? `linear-gradient(to bottom, ${color.fill} 30%, #f5f5f0 30%, #f5f5f0 70%, ${color.fill} 70%)`
                  : color.fill,
              }}
            >
              <span
                className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center text-[10px]',
                  ball === 0
                    ? 'bg-transparent'
                    : 'bg-white/90'
                )}
                style={{ color: '#1a1a1a' }}
              >
                {ball === 0 ? '' : ball}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-pool-muted">
        {state.selectedBall !== null
          ? 'Click on the table to place the ball'
          : 'Select a ball, then click the felt'}
      </p>
    </div>
  );
}
