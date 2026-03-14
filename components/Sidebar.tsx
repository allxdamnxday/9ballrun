'use client';

import { TableState, AnyBall, Position, ShotType, PowerLevel } from '@/types';
import ModeToggle from './ModeToggle';
import BallTray from './BallTray';
import RunOutSequence from './RunOutSequence';
import PhotoImport from './PhotoImport';
import CoachingDialog from './CoachingDialog';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';

interface SidebarProps {
  state: TableState;
  onModeChange: (mode: 'place' | 'order' | 'photo') => void;
  onSelectBall: (ball: AnyBall) => void;
  onRandomRack: () => void;
  onClearTable: () => void;
  onToggleSnap: () => void;
  onUndoOrder: () => void;
  onClearOrder: () => void;
  onLoadBalls: (balls: Partial<Record<AnyBall, Position>>) => void;
  onStartPlanning: () => void;
  onSetActiveShotIndex: (index: number) => void;
  onAutoAssignPockets: () => void;
  onBackToSequencing: () => void;
  onShotTypeChange: (shotIndex: number, shotType: ShotType) => void;
  onPowerChange: (shotIndex: number, power: PowerLevel) => void;
}

export default function Sidebar({
  state,
  onModeChange,
  onSelectBall,
  onRandomRack,
  onClearTable,
  onToggleSnap,
  onUndoOrder,
  onClearOrder,
  onLoadBalls,
  onStartPlanning,
  onSetActiveShotIndex,
  onAutoAssignPockets,
  onBackToSequencing,
  onShotTypeChange,
  onPowerChange,
}: SidebarProps) {
  return (
    <div className="flex flex-col h-full p-4 gap-5">
      <h1 className="font-heading text-3xl text-pool-accent tracking-wide">
        9-BALL PLANNER
      </h1>

      <ModeToggle mode={state.mode} onModeChange={onModeChange} />

      <div className="flex-1 overflow-y-auto space-y-4">
        {state.mode === 'place' && (
          <>
            <BallTray state={state} onSelectBall={onSelectBall} />
            <div className="space-y-2">
              <h3 className="text-sm text-pool-muted font-mono uppercase tracking-wider">
                Actions
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRandomRack}
                  className="text-xs"
                >
                  Random Rack
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onClearTable}
                  className="text-xs"
                >
                  Clear Table
                </Button>
              </div>
              <Toggle
                pressed={state.snapToGrid}
                onPressedChange={onToggleSnap}
                className="w-full text-xs data-[state=on]:bg-pool-accent data-[state=on]:text-pool-bg"
              >
                Snap to Grid
              </Toggle>
            </div>
          </>
        )}

        {state.mode === 'order' && (
          <>
            <RunOutSequence
              state={state}
              onUndo={onUndoOrder}
              onClear={onClearOrder}
              onStartPlanning={onStartPlanning}
              onSetActiveShotIndex={onSetActiveShotIndex}
              onAutoAssignPockets={onAutoAssignPockets}
              onBackToSequencing={onBackToSequencing}
              onShotTypeChange={onShotTypeChange}
              onPowerChange={onPowerChange}
            />
            {state.orderSubMode === 'sequencing' && (
              <CoachingDialog state={state} />
            )}
          </>
        )}

        {state.mode === 'photo' && (
          <PhotoImport onLoadBalls={onLoadBalls} />
        )}
      </div>

      <div className="text-xs text-pool-muted border-t border-pool-muted/20 pt-3">
        {Object.keys(state.balls).length} balls on table
      </div>
    </div>
  );
}
