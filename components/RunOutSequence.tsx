'use client';

import { TableState, ShotType, PowerLevel } from '@/types';
import { getBallColor } from '@/lib/ballColors';
import { POCKET_POSITIONS } from '@/lib/tableGeometry';
import { getCutAngle, getShotDifficulty, getCaromAngle, POCKET_NAMES } from '@/lib/shotGeometry';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

interface RunOutSequenceProps {
  state: TableState;
  onUndo: () => void;
  onClear: () => void;
  onStartPlanning: () => void;
  onSetActiveShotIndex: (index: number) => void;
  onAutoAssignPockets: () => void;
  onBackToSequencing: () => void;
  onShotTypeChange: (shotIndex: number, shotType: ShotType) => void;
  onPowerChange: (shotIndex: number, power: PowerLevel) => void;
}

function DifficultyBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, (value / 10) * 100));
  const color = value <= 3 ? '#22c55e' : value <= 6 ? '#eab308' : '#ef4444';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-pool-felt/30 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-[10px] text-pool-muted w-6 text-right">
        {value.toFixed(1)}
      </span>
    </div>
  );
}

export default function RunOutSequence({
  state,
  onUndo,
  onClear,
  onStartPlanning,
  onSetActiveShotIndex,
  onAutoAssignPockets,
  onBackToSequencing,
  onShotTypeChange,
  onPowerChange,
}: RunOutSequenceProps) {
  const { runOrder, orderSubMode, activeShotIndex, shotPlans } = state;

  // --- PLANNING SUB-MODE ---
  if (orderSubMode === 'planning' && activeShotIndex !== null) {
    const plan = shotPlans[activeShotIndex];
    const targetBall = plan?.targetBall;
    const targetColor = targetBall !== undefined ? getBallColor(targetBall) : null;
    const targetPos = targetBall !== undefined ? state.balls[targetBall] : undefined;
    const pocketPos = plan?.targetPocket !== null && plan?.targetPocket !== undefined
      ? POCKET_POSITIONS[plan.targetPocket]
      : undefined;
    const pocketName = plan?.targetPocket !== null && plan?.targetPocket !== undefined
      ? POCKET_NAMES[plan.targetPocket]
      : 'Not assigned';

    // Get cue ball position for this shot
    const cueBallPos = activeShotIndex === 0
      ? state.balls[0]
      : state.ghostCuePositions[runOrder[activeShotIndex - 1]];

    // Calculate shot metrics
    let cutAngle = 0;
    let difficulty = 0;
    if (cueBallPos && targetPos && pocketPos) {
      cutAngle = getCutAngle(cueBallPos, targetPos, pocketPos);
      const dx = (cueBallPos.x - targetPos.x) * 2;
      const dy = cueBallPos.y - targetPos.y;
      const dist = Math.hypot(dx, dy);
      difficulty = getShotDifficulty(cutAngle, dist);
    }

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm text-pool-muted font-mono uppercase tracking-wider">
            Shot Planning
          </h3>
          <button
            onClick={onBackToSequencing}
            className="text-[10px] text-pool-accent hover:underline"
          >
            Back to Sequence
          </button>
        </div>

        {/* Active shot card */}
        <div className="rounded-lg border border-pool-accent/20 bg-pool-felt/10 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-pool-accent">
              Shot {activeShotIndex + 1} of {runOrder.length}
            </span>
          </div>

          {/* Target ball */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-pool-muted w-12">Target</span>
            {targetColor && (
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border border-white/20"
                style={{
                  background: targetColor.isStriped
                    ? `linear-gradient(to bottom, ${targetColor.fill} 30%, #f5f5f0 30%, #f5f5f0 70%, ${targetColor.fill} 70%)`
                    : targetColor.fill,
                }}
              >
                <span className="bg-white/80 rounded-full w-4 h-4 flex items-center justify-center text-[#1a1a1a]">
                  {targetBall}
                </span>
              </div>
            )}
            <span className="text-xs text-pool-text">{targetBall}-ball</span>
          </div>

          {/* Pocket */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-pool-muted w-12">Pocket</span>
            <span className={`text-xs ${plan?.targetPocket !== null ? 'text-[#d4a844]' : 'text-pool-muted italic'}`}>
              {pocketName}
            </span>
          </div>

          {/* Cut angle */}
          {cueBallPos && targetPos && pocketPos && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-pool-muted w-12">Cut</span>
                <span className="text-xs text-pool-text">
                  {cutAngle.toFixed(0)}°
                  {cutAngle < 15 && ' (nearly straight)'}
                  {cutAngle >= 15 && cutAngle < 35 && ' (slight cut)'}
                  {cutAngle >= 35 && cutAngle < 55 && ' (half-ball)'}
                  {cutAngle >= 55 && ' (thin cut)'}
                </span>
              </div>

              {/* Carom angle (30° rule) */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-pool-muted w-12">Carom</span>
                <span className="text-xs text-pool-text">
                  {getCaromAngle(cutAngle).toFixed(0)}° from approach
                </span>
              </div>

              {/* Difficulty */}
              <div className="space-y-0.5">
                <span className="text-[10px] text-pool-muted">Difficulty</span>
                <DifficultyBar value={difficulty} />
              </div>
            </>
          )}

          {/* Shot Type */}
          <div className="space-y-1">
            <span className="text-[10px] text-pool-muted">Shot Type</span>
            <ToggleGroup
              type="single"
              value={plan?.shotType || 'stun'}
              onValueChange={(val) => val && onShotTypeChange(activeShotIndex, val as ShotType)}
              className="flex w-full"
            >
              <ToggleGroupItem value="stun" className="flex-1 text-[10px] data-[state=on]:bg-[#67d4e0] data-[state=on]:text-pool-bg">
                Stun
              </ToggleGroupItem>
              <ToggleGroupItem value="follow" className="flex-1 text-[10px] data-[state=on]:bg-[#e87020] data-[state=on]:text-white">
                Follow
              </ToggleGroupItem>
              <ToggleGroupItem
                value="draw"
                className="flex-1 text-[10px] data-[state=on]:bg-[#b060e0] data-[state=on]:text-white disabled:opacity-30"
                disabled={cutAngle > 50}
              >
                Draw{cutAngle > 50 ? ' (N/A)' : ''}
              </ToggleGroupItem>
            </ToggleGroup>
            {cutAngle > 50 && plan?.shotType === 'draw' && (
              <p className="text-[9px] text-red-400">Cut too thin for draw</p>
            )}
          </div>

          {/* Power */}
          <div className="space-y-1">
            <span className="text-[10px] text-pool-muted">Power</span>
            <ToggleGroup
              type="single"
              value={plan?.power || 'medium'}
              onValueChange={(val) => val && onPowerChange(activeShotIndex, val as PowerLevel)}
              className="flex w-full"
            >
              <ToggleGroupItem value="soft" className="flex-1 text-[10px] data-[state=on]:bg-pool-accent data-[state=on]:text-pool-bg">
                Soft
              </ToggleGroupItem>
              <ToggleGroupItem value="medium" className="flex-1 text-[10px] data-[state=on]:bg-pool-accent data-[state=on]:text-pool-bg">
                Med
              </ToggleGroupItem>
              <ToggleGroupItem value="hard" className="flex-1 text-[10px] data-[state=on]:bg-pool-accent data-[state=on]:text-pool-bg">
                Hard
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {!pocketPos && (
            <p className="text-[10px] text-pool-accent italic">
              Click a pocket on the table to assign it
            </p>
          )}
        </div>

        {/* Navigation */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSetActiveShotIndex(activeShotIndex - 1)}
            disabled={activeShotIndex === 0}
            className="flex-1 text-xs"
          >
            Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSetActiveShotIndex(activeShotIndex + 1)}
            disabled={activeShotIndex >= runOrder.length - 1}
            className="flex-1 text-xs"
          >
            Next
          </Button>
        </div>

        {/* Compact shot list */}
        <div className="space-y-0.5 max-h-32 overflow-y-auto">
          {runOrder.map((ball, idx) => {
            const c = getBallColor(ball);
            const p = shotPlans[idx];
            const isActive = idx === activeShotIndex;
            const pocket = p?.targetPocket !== null && p?.targetPocket !== undefined
              ? POCKET_NAMES[p.targetPocket]
              : '—';
            return (
              <button
                key={`${ball}-${idx}`}
                onClick={() => onSetActiveShotIndex(idx)}
                className={`flex items-center gap-1.5 w-full px-2 py-1 rounded text-left transition-colors ${
                  isActive
                    ? 'bg-pool-accent/20 border border-pool-accent/30'
                    : 'bg-pool-felt/10 hover:bg-pool-felt/20 border border-transparent'
                }`}
              >
                <span className="text-[10px] text-pool-accent font-mono w-3">
                  {idx + 1}
                </span>
                <div
                  className="w-4 h-4 rounded-full border border-white/20 flex-shrink-0"
                  style={{
                    background: c.isStriped
                      ? `linear-gradient(to bottom, ${c.fill} 30%, #f5f5f0 30%, #f5f5f0 70%, ${c.fill} 70%)`
                      : c.fill,
                  }}
                />
                <span className="text-[10px] text-pool-text truncate flex-1">
                  {pocket}
                </span>
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <Button
          variant="outline"
          size="sm"
          onClick={onAutoAssignPockets}
          className="w-full text-xs"
        >
          Auto-Assign Pockets
        </Button>
      </div>
    );
  }

  // --- SEQUENCING SUB-MODE (default) ---
  return (
    <div className="space-y-3">
      <h3 className="text-sm text-pool-muted font-mono uppercase tracking-wider">
        Run-Out Sequence
      </h3>

      {runOrder.length === 0 ? (
        <p className="text-xs text-pool-muted">
          Click balls on the table to set the run-out order
        </p>
      ) : (
        <div className="space-y-1">
          {runOrder.map((ball, idx) => {
            const color = getBallColor(ball);
            return (
              <div
                key={`${ball}-${idx}`}
                className="flex items-center gap-2 px-2 py-1 rounded bg-pool-felt/20"
              >
                <span className="text-pool-accent font-mono text-xs w-4">
                  {idx + 1}.
                </span>
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold border border-white/20"
                  style={{
                    background: color.isStriped
                      ? `linear-gradient(to bottom, ${color.fill} 30%, #f5f5f0 30%, #f5f5f0 70%, ${color.fill} 70%)`
                      : color.fill,
                    color: '#1a1a1a',
                  }}
                >
                  <span className="bg-white/80 rounded-full w-3.5 h-3.5 flex items-center justify-center">
                    {ball}
                  </span>
                </div>
                <span className="text-xs text-pool-text">
                  {ball}-ball
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onUndo}
          disabled={runOrder.length === 0}
          className="flex-1 text-xs"
        >
          Undo Last
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onClear}
          disabled={runOrder.length === 0}
          className="flex-1 text-xs"
        >
          Clear Order
        </Button>
      </div>

      {/* Plan Shots button — visible when sequence has balls and cue ball is placed */}
      {runOrder.length >= 1 && state.balls[0] !== undefined && (
        <Button
          size="sm"
          onClick={onStartPlanning}
          className="w-full text-xs bg-pool-accent text-pool-bg hover:bg-pool-accent/80"
        >
          Plan Shots
        </Button>
      )}
    </div>
  );
}
