'use client';

import { useState, useCallback, useEffect } from 'react';
import { TableState, AnyBall, BallNumber, Position, PocketIndex, ShotPlan, ShotType, PowerLevel } from '@/types';
import { generateRackPositions, snapToGrid, POCKET_POSITIONS } from '@/lib/tableGeometry';
import { autoAssignPockets, getImpactPoint, getCueBallDeflection, getCueBallPath, getCutAngle } from '@/lib/shotGeometry';
import { clampToTable } from '@/lib/utils';
import PoolTable from '@/components/PoolTable';
import Sidebar from '@/components/Sidebar';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';

function getStatusMessage(state: TableState): string {
  if (state.mode === 'place') {
    return 'Select a ball from the tray, then click the felt to place it. Drag to reposition. Press Delete to remove.';
  }
  if (state.mode === 'photo') {
    return 'Upload a photo of your pool table to auto-detect ball positions.';
  }
  // Order mode
  if (state.orderSubMode === 'planning') {
    return 'Click a pocket to assign it to the current shot. Drag the ghost cue ball to adjust your leave position.';
  }
  return 'Click balls on the table to set the run-out sequence.';
}

const PLANNING_DEFAULTS = {
  shotPlans: [] as ShotPlan[],
  activeShotIndex: null as number | null,
  orderSubMode: 'sequencing' as const,
};

function getInitialState(): TableState {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('s');
    if (encoded) {
      try {
        const decoded = JSON.parse(atob(encoded));
        return {
          balls: decoded.balls || {},
          runOrder: decoded.runOrder || [],
          ghostCuePositions: {},
          mode: 'order',
          selectedBall: null,
          snapToGrid: false,
          ...PLANNING_DEFAULTS,
        };
      } catch {
        // Invalid state, use default
      }
    }
  }
  return {
    balls: {},
    runOrder: [],
    ghostCuePositions: {},
    mode: 'place',
    selectedBall: null,
    snapToGrid: false,
    ...PLANNING_DEFAULTS,
  };
}

/**
 * Recalculate all ghost cue positions using real pool physics.
 * Each ghost = endpoint of the cue ball path after contact (based on shot type + power).
 */
function recalcAllGhosts(
  balls: Partial<Record<AnyBall, Position>>,
  runOrder: BallNumber[],
  shotPlans: ShotPlan[]
): Partial<Record<BallNumber, Position>> {
  const ghosts: Partial<Record<BallNumber, Position>> = {};
  for (let i = 0; i < runOrder.length; i++) {
    const plan = shotPlans[i];
    if (!plan || plan.targetPocket === null) continue;
    const pocketPos = POCKET_POSITIONS[plan.targetPocket];
    const targetPos = balls[plan.targetBall];
    if (!targetPos) continue;

    // Cue ball position for this shot: ball 0 for first shot, previous ghost for rest
    const cueBallPos = i === 0 ? balls[0] : ghosts[runOrder[i - 1]];
    if (!cueBallPos) continue;

    const impactPoint = getImpactPoint(cueBallPos, targetPos, pocketPos);
    const deflectionDir = getCueBallDeflection(cueBallPos, impactPoint, targetPos, pocketPos);
    const cutAngle = getCutAngle(cueBallPos, targetPos, pocketPos);
    // Auto-downgrade draw to stun on thin cuts
    const effectiveShotType = (plan.shotType === 'draw' && cutAngle > 50) ? 'stun' : (plan.shotType || 'stun');
    const path = getCueBallPath(
      cueBallPos, impactPoint, deflectionDir,
      effectiveShotType, plan.power || 'medium', cutAngle
    );
    // Leave position = last point in the computed path
    const leave = path[path.length - 1];
    ghosts[runOrder[i]] = clampToTable(leave);
  }
  return ghosts;
}

export default function Home() {
  const [state, setState] = useState<TableState>(getInitialState);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Keyboard handler
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedBall !== null) {
        setState((prev) => {
          const newBalls = { ...prev.balls };
          delete newBalls[prev.selectedBall!];
          return { ...prev, balls: newBalls, selectedBall: null };
        });
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.selectedBall]);

  const handleModeChange = useCallback((mode: 'place' | 'order' | 'photo') => {
    setState((prev) => ({ ...prev, mode, selectedBall: null, ...PLANNING_DEFAULTS }));
  }, []);

  const handleSelectBall = useCallback((ball: AnyBall) => {
    setState((prev) => ({
      ...prev,
      selectedBall: prev.selectedBall === ball ? null : ball,
    }));
  }, []);

  const handleFeltClick = useCallback((pos: Position) => {
    setState((prev) => {
      if (prev.mode === 'place' && prev.selectedBall !== null) {
        const finalPos = prev.snapToGrid ? snapToGrid(pos) : pos;
        return {
          ...prev,
          balls: { ...prev.balls, [prev.selectedBall]: finalPos },
          selectedBall: null,
        };
      }
      return prev;
    });
  }, []);

  const handleBallClick = useCallback((ball: AnyBall) => {
    setState((prev) => {
      if (prev.mode === 'place') {
        return { ...prev, selectedBall: ball };
      }
      if (prev.mode === 'order' && prev.orderSubMode === 'sequencing' && ball !== 0) {
        const ballNum = ball as BallNumber;
        if (prev.runOrder.includes(ballNum)) return prev;
        if (prev.balls[ballNum] === undefined) return prev;
        const newOrder = [...prev.runOrder, ballNum];
        // Simple ghost cue calculation for sequencing phase
        const newGhosts = { ...prev.ghostCuePositions };
        if (newOrder.length >= 2) {
          const prevBall = newOrder[newOrder.length - 2];
          const currBall = ballNum;
          const prevPos = prev.balls[prevBall];
          const currPos = prev.balls[currBall];
          if (prevPos && currPos) {
            const mx = (prevPos.x + currPos.x) / 2;
            const my = (prevPos.y + currPos.y) / 2;
            const dx = currPos.x - prevPos.x;
            const dy = currPos.y - prevPos.y;
            const len = Math.hypot(dx, dy);
            if (len > 0) {
              const nx = -dy / len;
              const ny = dx / len;
              const offset = 0.05;
              newGhosts[prevBall] = {
                x: Math.max(0, Math.min(1, mx + nx * offset)),
                y: Math.max(0, Math.min(1, my + ny * offset)),
              };
            }
          }
        }
        return { ...prev, runOrder: newOrder, ghostCuePositions: newGhosts };
      }
      return prev;
    });
  }, []);

  const handleBallMove = useCallback((ball: AnyBall, pos: Position) => {
    setState((prev) => ({
      ...prev,
      balls: { ...prev.balls, [ball]: pos },
    }));
  }, []);

  const handleGhostCueMove = useCallback((ball: number, pos: Position) => {
    setState((prev) => ({
      ...prev,
      ghostCuePositions: { ...prev.ghostCuePositions, [ball]: pos },
    }));
  }, []);

  const handleRandomRack = useCallback(() => {
    setState((prev) => ({
      ...prev,
      balls: generateRackPositions(),
      runOrder: [],
      ghostCuePositions: {},
      selectedBall: null,
      ...PLANNING_DEFAULTS,
    }));
  }, []);

  const handleClearTable = useCallback(() => {
    setState((prev) => ({
      ...prev,
      balls: {},
      runOrder: [],
      ghostCuePositions: {},
      selectedBall: null,
      ...PLANNING_DEFAULTS,
    }));
  }, []);

  const handleToggleSnap = useCallback(() => {
    setState((prev) => ({ ...prev, snapToGrid: !prev.snapToGrid }));
  }, []);

  const handleUndoOrder = useCallback(() => {
    setState((prev) => {
      const newOrder = prev.runOrder.slice(0, -1);
      const newGhosts = { ...prev.ghostCuePositions };
      if (prev.runOrder.length >= 2) {
        delete newGhosts[prev.runOrder[prev.runOrder.length - 2] as unknown as BallNumber];
      }
      return {
        ...prev,
        runOrder: newOrder,
        ghostCuePositions: newGhosts,
        ...PLANNING_DEFAULTS,
      };
    });
  }, []);

  const handleClearOrder = useCallback(() => {
    setState((prev) => ({
      ...prev,
      runOrder: [],
      ghostCuePositions: {},
      ...PLANNING_DEFAULTS,
    }));
  }, []);

  // --- New planning handlers ---

  const handleStartPlanning = useCallback(() => {
    setState((prev) => {
      const pockets = autoAssignPockets(prev.balls, prev.runOrder);
      const shotPlans: ShotPlan[] = prev.runOrder.map((ball, i) => ({
        targetBall: ball,
        targetPocket: pockets[i],
        shotType: 'stun' as ShotType,
        power: 'medium' as PowerLevel,
      }));
      const ghosts = recalcAllGhosts(prev.balls, prev.runOrder, shotPlans);
      return {
        ...prev,
        orderSubMode: 'planning',
        activeShotIndex: 0,
        shotPlans,
        ghostCuePositions: ghosts,
      };
    });
  }, []);

  const handleSetActiveShotIndex = useCallback((index: number) => {
    setState((prev) => ({
      ...prev,
      activeShotIndex: Math.max(0, Math.min(index, prev.runOrder.length - 1)),
    }));
  }, []);

  const handlePocketClick = useCallback((pocketIndex: number) => {
    setState((prev) => {
      if (prev.orderSubMode !== 'planning' || prev.activeShotIndex === null) return prev;
      const newPlans = [...prev.shotPlans];
      newPlans[prev.activeShotIndex] = {
        ...newPlans[prev.activeShotIndex],
        targetPocket: pocketIndex as PocketIndex,
      };
      const ghosts = recalcAllGhosts(prev.balls, prev.runOrder, newPlans);
      return {
        ...prev,
        shotPlans: newPlans,
        ghostCuePositions: ghosts,
      };
    });
  }, []);

  const handleAutoAssignPockets = useCallback(() => {
    setState((prev) => {
      const pockets = autoAssignPockets(prev.balls, prev.runOrder);
      const newPlans = prev.shotPlans.map((plan, i) => ({
        ...plan,
        targetPocket: pockets[i],
      }));
      const ghosts = recalcAllGhosts(prev.balls, prev.runOrder, newPlans);
      return {
        ...prev,
        shotPlans: newPlans,
        ghostCuePositions: ghosts,
      };
    });
  }, []);

  const handleBackToSequencing = useCallback(() => {
    setState((prev) => ({
      ...prev,
      ...PLANNING_DEFAULTS,
    }));
  }, []);

  const handleShotTypeChange = useCallback((shotIndex: number, shotType: ShotType) => {
    setState((prev) => {
      const newPlans = [...prev.shotPlans];
      newPlans[shotIndex] = { ...newPlans[shotIndex], shotType };
      const ghosts = recalcAllGhosts(prev.balls, prev.runOrder, newPlans);
      return { ...prev, shotPlans: newPlans, ghostCuePositions: ghosts };
    });
  }, []);

  const handlePowerChange = useCallback((shotIndex: number, power: PowerLevel) => {
    setState((prev) => {
      const newPlans = [...prev.shotPlans];
      newPlans[shotIndex] = { ...newPlans[shotIndex], power };
      const ghosts = recalcAllGhosts(prev.balls, prev.runOrder, newPlans);
      return { ...prev, shotPlans: newPlans, ghostCuePositions: ghosts };
    });
  }, []);

  const handleLoadBalls = useCallback((balls: Partial<Record<AnyBall, Position>>) => {
    setState((prev) => ({
      ...prev,
      balls,
      runOrder: [],
      ghostCuePositions: {},
      mode: 'place',
      ...PLANNING_DEFAULTS,
    }));
  }, []);

  const handleShare = useCallback(() => {
    const shareData = {
      balls: state.balls,
      runOrder: state.runOrder,
    };
    const encoded = btoa(JSON.stringify(shareData));
    const url = `${window.location.origin}${window.location.pathname}?s=${encoded}`;
    navigator.clipboard.writeText(url);
    alert('Link copied to clipboard!');
  }, [state.balls, state.runOrder]);

  const sidebarContent = (
    <Sidebar
      state={state}
      onModeChange={handleModeChange}
      onSelectBall={handleSelectBall}
      onRandomRack={handleRandomRack}
      onClearTable={handleClearTable}
      onToggleSnap={handleToggleSnap}
      onUndoOrder={handleUndoOrder}
      onClearOrder={handleClearOrder}
      onLoadBalls={handleLoadBalls}
      onStartPlanning={handleStartPlanning}
      onSetActiveShotIndex={handleSetActiveShotIndex}
      onAutoAssignPockets={handleAutoAssignPockets}
      onBackToSequencing={handleBackToSequencing}
      onShotTypeChange={handleShotTypeChange}
      onPowerChange={handlePowerChange}
    />
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden md:flex w-[280px] flex-shrink-0 border-r border-pool-muted/20 bg-pool-bg">
        {sidebarContent}
      </aside>

      <div className="md:hidden fixed top-3 left-3 z-50">
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="bg-pool-bg/80 backdrop-blur text-pool-accent border-pool-muted/30"
            >
              Menu
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[280px] bg-pool-bg border-pool-muted/20 p-0">
            {sidebarContent}
          </SheetContent>
        </Sheet>
      </div>

      <main className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 p-4 flex items-center justify-center">
          <PoolTable
            state={state}
            onBallMove={handleBallMove}
            onFeltClick={handleFeltClick}
            onBallClick={handleBallClick}
            onGhostCueMove={handleGhostCueMove}
            onPocketClick={handlePocketClick}
          />
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-pool-muted/20 bg-pool-bg/50">
          <p className="text-xs text-pool-muted">
            {getStatusMessage(state)}
          </p>
          {Object.keys(state.balls).length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleShare}
              className="text-xs text-pool-accent hover:text-pool-accent/80"
            >
              Share
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
