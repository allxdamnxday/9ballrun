'use client';

import { Stage, Layer, Rect, Circle, Group, Text, Shape, Line } from 'react-konva';
import { KonvaEventObject } from 'konva/lib/Node';
import { TableState, AnyBall, Position, BallNumber, ShotPlan } from '@/types';
import { getBallColor } from '@/lib/ballColors';
import {
  RAIL_WIDTH,
  POCKET_RADIUS,
  BALL_RADIUS,
  POCKET_POSITIONS,
  DIAMOND_POSITIONS,
} from '@/lib/tableGeometry';
import { getImpactPoint, getCueBallDeflection, extendToRail, getCueBallPath, getCutAngle, getCaromAngle, getThrowAngle } from '@/lib/shotGeometry';
import { relativeToPixel, pixelToRelative, clampToTable } from '@/lib/utils';

interface PoolTableCanvasProps {
  width: number;
  height: number;
  state: TableState;
  onBallMove: (ball: AnyBall, pos: Position) => void;
  onFeltClick: (pos: Position) => void;
  onBallClick: (ball: AnyBall) => void;
  onGhostCueMove: (ball: number, pos: Position) => void;
  onPocketClick: (pocketIndex: number) => void;
}

export default function PoolTableCanvas({
  width,
  height,
  state,
  onBallMove,
  onFeltClick,
  onBallClick,
  onGhostCueMove,
  onPocketClick,
}: PoolTableCanvasProps) {
  const railPx = RAIL_WIDTH * width;
  const feltW = width - railPx * 2;
  const feltH = height - railPx * 2;
  const ballR = BALL_RADIUS * width;

  const toPixel = (pos: Position) => relativeToPixel(pos, width, height, railPx);
  const toRelative = (px: { x: number; y: number }) =>
    pixelToRelative(px, width, height, railPx);

  const isPlanning = state.mode === 'order' && state.orderSubMode === 'planning';
  const activeIdx = state.activeShotIndex;

  // Grid lines
  const gridLines: { points: number[] }[] = [];
  if (state.snapToGrid) {
    const gridSize = 0.05;
    for (let x = 0; x <= 1; x += gridSize) {
      const p1 = toPixel({ x, y: 0 });
      const p2 = toPixel({ x, y: 1 });
      gridLines.push({ points: [p1.x, p1.y, p2.x, p2.y] });
    }
    for (let y = 0; y <= 1; y += gridSize) {
      const p1 = toPixel({ x: 0, y });
      const p2 = toPixel({ x: 1, y });
      gridLines.push({ points: [p1.x, p1.y, p2.x, p2.y] });
    }
  }

  // Arrow helpers
  function getArrowPath(from: Position, to: Position) {
    const p1 = toPixel(from);
    const p2 = toPixel(to);
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) return null;
    const nx = -dy / len;
    const ny = dx / len;
    const offset = len * 0.15;
    const cx = mx + nx * offset;
    const cy = my + ny * offset;
    return { p1, p2, cx, cy };
  }

  // Build arrow pairs for run-out sequence
  const arrowPairs: { from: Position; to: Position; shotIndex: number }[] = [];
  if (state.runOrder.length > 0 && state.mode === 'order') {
    const cuePos = state.balls[0];
    const firstTarget = state.balls[state.runOrder[0]];
    if (cuePos && firstTarget) {
      arrowPairs.push({ from: cuePos, to: firstTarget, shotIndex: 0 });
    }
    for (let i = 0; i < state.runOrder.length - 1; i++) {
      const fromBall = state.runOrder[i];
      const toBall = state.runOrder[i + 1];
      const ghostPos = state.ghostCuePositions[fromBall];
      const fromPos = ghostPos || state.balls[fromBall];
      const toPos = state.balls[toBall];
      if (fromPos && toPos) {
        arrowPairs.push({ from: fromPos, to: toPos, shotIndex: i + 1 });
      }
    }
  }

  // Get cue ball position for a specific shot
  function getCueBallPosForShot(shotIndex: number): Position | undefined {
    if (shotIndex === 0) return state.balls[0];
    const prevBall = state.runOrder[shotIndex - 1];
    return state.ghostCuePositions[prevBall] || state.balls[prevBall];
  }

  function handleFeltClick(e: KonvaEventObject<MouseEvent>) {
    const stage = e.target.getStage();
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    const rel = clampToTable(toRelative(pos));
    onFeltClick(rel);
  }

  function handleDragEnd(ball: AnyBall, e: KonvaEventObject<DragEvent>) {
    const pos = { x: e.target.x(), y: e.target.y() };
    const rel = clampToTable(toRelative(pos));
    onBallMove(ball, state.snapToGrid ? snapPos(rel) : rel);
  }

  function snapPos(pos: Position): Position {
    const gridSize = 0.05;
    return {
      x: Math.round(pos.x / gridSize) * gridSize,
      y: Math.round(pos.y / gridSize) * gridSize,
    };
  }

  function dragBound(pos: { x: number; y: number }) {
    return {
      x: Math.max(railPx + ballR, Math.min(width - railPx - ballR, pos.x)),
      y: Math.max(railPx + ballR, Math.min(height - railPx - ballR, pos.y)),
    };
  }

  // Active shot data for planning mode
  const activePlan: ShotPlan | null = isPlanning && activeIdx !== null ? state.shotPlans[activeIdx] : null;
  const activeTargetPos = activePlan ? state.balls[activePlan.targetBall] : undefined;
  const activePocketPos = activePlan?.targetPocket !== null && activePlan?.targetPocket !== undefined
    ? POCKET_POSITIONS[activePlan.targetPocket]
    : undefined;
  const activeCueBallPos = isPlanning && activeIdx !== null ? getCueBallPosForShot(activeIdx) : undefined;

  return (
    <Stage width={width} height={height}>
      {/* Background */}
      <Layer>
        <Rect x={0} y={0} width={width} height={height} fill="#0d1110" />
      </Layer>

      {/* Rails */}
      <Layer>
        <Rect
          x={0}
          y={0}
          width={width}
          height={height}
          fillLinearGradientStartPoint={{ x: 0, y: 0 }}
          fillLinearGradientEndPoint={{ x: width, y: height }}
          fillLinearGradientColorStops={[0, '#4a2812', 0.5, '#3d2010', 1, '#2e1808']}
          cornerRadius={8}
        />
      </Layer>

      {/* Felt */}
      <Layer>
        <Rect
          x={railPx}
          y={railPx}
          width={feltW}
          height={feltH}
          fillRadialGradientStartPoint={{ x: feltW / 2, y: feltH / 2 }}
          fillRadialGradientEndPoint={{ x: feltW / 2, y: feltH / 2 }}
          fillRadialGradientStartRadius={0}
          fillRadialGradientEndRadius={feltW * 0.7}
          fillRadialGradientColorStops={[0, '#1f6b33', 0.6, '#1a5c2a', 1, '#145220']}
        />
      </Layer>

      {/* Diamonds */}
      <Layer>
        {DIAMOND_POSITIONS.map((d, i) => {
          const px = toPixel(d);
          let dx = 0, dy = 0;
          if (d.y === 0) dy = -railPx * 0.5;
          else if (d.y === 1) dy = railPx * 0.5;
          if (d.x === 0) dx = -railPx * 0.5;
          else if (d.x === 1) dx = railPx * 0.5;
          return (
            <Circle
              key={`diamond-${i}`}
              x={px.x + dx}
              y={px.y + dy}
              radius={3}
              fill="#c4a66a"
              opacity={0.7}
            />
          );
        })}
      </Layer>

      {/* Pockets */}
      <Layer>
        {POCKET_POSITIONS.map((p, i) => {
          const px = toPixel(p);
          const pocketR = POCKET_RADIUS * width;
          const isAssigned = isPlanning && activePlan?.targetPocket === i;
          const isPlanningMode = isPlanning;
          return (
            <Group
              key={`pocket-${i}`}
              onClick={isPlanningMode ? () => onPocketClick(i) : undefined}
              onTap={isPlanningMode ? () => onPocketClick(i) : undefined}
            >
              <Circle
                x={px.x}
                y={px.y}
                radius={pocketR}
                fill="#0a0a0a"
              />
              <Circle
                x={px.x}
                y={px.y}
                radius={pocketR * 0.85}
                fillRadialGradientStartPoint={{ x: 0, y: 0 }}
                fillRadialGradientEndPoint={{ x: 0, y: 0 }}
                fillRadialGradientStartRadius={0}
                fillRadialGradientEndRadius={pocketR * 0.85}
                fillRadialGradientColorStops={[0, '#1a1a1a', 1, '#000000']}
              />
              {/* Assigned pocket highlight */}
              {isAssigned && (
                <Circle
                  x={px.x}
                  y={px.y}
                  radius={pocketR + 4}
                  stroke="#d4a844"
                  strokeWidth={3}
                  opacity={0.9}
                />
              )}
              {/* Clickable hint in planning mode */}
              {isPlanningMode && !isAssigned && (
                <Circle
                  x={px.x}
                  y={px.y}
                  radius={pocketR + 2}
                  stroke="rgba(126, 207, 130, 0.25)"
                  strokeWidth={1.5}
                />
              )}
            </Group>
          );
        })}
      </Layer>

      {/* Grid (conditional) */}
      {state.snapToGrid && (
        <Layer>
          {gridLines.map((line, i) => (
            <Line
              key={`grid-${i}`}
              points={line.points}
              stroke="rgba(126, 207, 130, 0.08)"
              strokeWidth={1}
            />
          ))}
        </Layer>
      )}

      {/* Arrows (run-out sequence) */}
      {state.mode === 'order' && arrowPairs.length > 0 && (
        <Layer>
          {arrowPairs.map((pair, i) => {
            const path = getArrowPath(pair.from, pair.to);
            if (!path) return null;
            const { p1, p2, cx, cy } = path;
            const angle = Math.atan2(p2.y - cy, p2.x - cx);
            const arrowSize = 10;
            // Dim non-active arrows when planning
            const isActiveArrow = isPlanning && pair.shotIndex === activeIdx;
            const arrowOpacity = isPlanning
              ? (isActiveArrow ? 0.9 : 0.15)
              : 0.85;
            return (
              <Group key={`arrow-${i}`}>
                <Shape
                  sceneFunc={(ctx, shape) => {
                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    ctx.quadraticCurveTo(cx, cy, p2.x, p2.y);
                    ctx.setAttr('lineDash', [8, 6]);
                    ctx.strokeShape(shape);
                  }}
                  stroke="#7ecf82"
                  strokeWidth={2.5}
                  opacity={arrowOpacity}
                />
                <Shape
                  sceneFunc={(ctx, shape) => {
                    ctx.beginPath();
                    ctx.translate(p2.x, p2.y);
                    ctx.rotate(angle);
                    ctx.moveTo(0, 0);
                    ctx.lineTo(-arrowSize, -arrowSize / 2);
                    ctx.lineTo(-arrowSize, arrowSize / 2);
                    ctx.closePath();
                    ctx.fillShape(shape);
                  }}
                  fill="#7ecf82"
                  opacity={arrowOpacity}
                />
              </Group>
            );
          })}
        </Layer>
      )}

      {/* Active shot visualization — real pool physics (planning mode only) */}
      {isPlanning && activeCueBallPos && activeTargetPos && activePocketPos && (() => {
        const impactPoint = getImpactPoint(activeCueBallPos, activeTargetPos, activePocketPos);
        const deflectionDir = getCueBallDeflection(activeCueBallPos, impactPoint, activeTargetPos, activePocketPos);
        const shotType = activePlan?.shotType || 'stun';
        const power = activePlan?.power || 'medium';
        const cutAngle = getCutAngle(activeCueBallPos, activeTargetPos, activePocketPos);
        const effectiveShotType = (shotType === 'draw' && cutAngle > 50) ? 'stun' : shotType;
        const cuePath = getCueBallPath(activeCueBallPos, impactPoint, deflectionDir, effectiveShotType, power, cutAngle);
        const tangentRailPoint = extendToRail(impactPoint, deflectionDir);

        // Throw: object ball deflects slightly due to friction
        const throwAngleDeg = getThrowAngle(cutAngle, power);
        const throwRad = throwAngleDeg * (Math.PI / 180);

        // Carom angle for reference line
        const caromAngleDeg = getCaromAngle(cutAngle);

        const impactPx = toPixel(impactPoint);
        const cuePx = toPixel(activeCueBallPos);
        const targetPx = toPixel(activeTargetPos);
        const tangentPx = toPixel(tangentRailPoint);

        // Object ball path with throw applied
        const ob_dx = (activePocketPos.x - activeTargetPos.x) * 2;
        const ob_dy = activePocketPos.y - activeTargetPos.y;
        const obLen = Math.hypot(ob_dx, ob_dy);
        const throwdOB_dx = obLen > 0 ? (ob_dx * Math.cos(throwRad) - ob_dy * Math.sin(throwRad)) : ob_dx;
        const throwdOB_dy = obLen > 0 ? (ob_dx * Math.sin(throwRad) + ob_dy * Math.cos(throwRad)) : ob_dy;
        const throwPocketPos = {
          x: activeTargetPos.x + throwdOB_dx / 2 * (obLen > 0 ? 1 : 1),
          y: activeTargetPos.y + throwdOB_dy,
        };
        const pocketPx = toPixel(throwPocketPos);

        // Cue ball path colors by shot type
        const pathColor = shotType === 'follow' ? '#e87020' : shotType === 'draw' ? '#b060e0' : '#67d4e0';

        // Aim line extension (backward through cue ball)
        const aimDx = cuePx.x - impactPx.x;
        const aimDy = cuePx.y - impactPx.y;
        const aimLen = Math.hypot(aimDx, aimDy);
        const aimExtX = aimLen > 0 ? cuePx.x + (aimDx / aimLen) * 80 : cuePx.x;
        const aimExtY = aimLen > 0 ? cuePx.y + (aimDy / aimLen) * 80 : cuePx.y;

        return (
          <Layer>
            {/* 1. Aim line extension (backward through cue ball) */}
            <Line
              points={[cuePx.x, cuePx.y, aimExtX, aimExtY]}
              stroke="#7ecf82"
              strokeWidth={1}
              dash={[4, 6]}
              opacity={0.25}
            />

            {/* 2. Shot line: cue ball → impact point (solid green) */}
            <Line
              points={[cuePx.x, cuePx.y, impactPx.x, impactPx.y]}
              stroke="#7ecf82"
              strokeWidth={2}
              opacity={0.8}
            />

            {/* 3. Ghost ball circle at impact point */}
            <Circle
              x={impactPx.x}
              y={impactPx.y}
              radius={ballR}
              stroke="rgba(126, 207, 130, 0.5)"
              strokeWidth={1.5}
              dash={[4, 3]}
            />

            {/* 4. Object ball path: target → pocket (solid gold) */}
            <Line
              points={[targetPx.x, targetPx.y, pocketPx.x, pocketPx.y]}
              stroke="#d4a844"
              strokeWidth={2}
              opacity={0.7}
            />

            {/* 5. Impact point dot */}
            <Circle
              x={impactPx.x}
              y={impactPx.y}
              radius={4}
              fill="#d4a844"
              opacity={0.9}
            />

            {/* 6. Tangent/deflection reference line (full stun path to rail) */}
            <Line
              points={[impactPx.x, impactPx.y, tangentPx.x, tangentPx.y]}
              stroke="#67d4e0"
              strokeWidth={1}
              dash={[6, 4]}
              opacity={0.35}
            />

            {/* 6b. Carom angle reference (~30° rule for rolling CB) */}
            {caromAngleDeg > 0 && cutAngle > 5 && cutAngle < 80 && (() => {
              const caromRad = caromAngleDeg * (Math.PI / 180);
              // Approach direction in pixel space
              const apDx = impactPx.x - cuePx.x;
              const apDy = impactPx.y - cuePx.y;
              const apLen = Math.hypot(apDx, apDy);
              if (apLen === 0) return null;
              // Which side is the deflection on?
              const cross = (apDx / apLen) * (tangentPx.y - impactPx.y) - (apDy / apLen) * (tangentPx.x - impactPx.x);
              const sign = cross >= 0 ? 1 : -1;
              const cosA = Math.cos(sign * caromRad);
              const sinA = Math.sin(sign * caromRad);
              const cDx = (apDx / apLen) * cosA - (apDy / apLen) * sinA;
              const cDy = (apDx / apLen) * sinA + (apDy / apLen) * cosA;
              const caromEndX = impactPx.x + cDx * 120;
              const caromEndY = impactPx.y + cDy * 120;
              return (
                <Line
                  points={[impactPx.x, impactPx.y, caromEndX, caromEndY]}
                  stroke="#9ca3af"
                  strokeWidth={1}
                  dash={[3, 5]}
                  opacity={0.3}
                />
              );
            })()}

            {/* 7. Cue ball path after contact */}
            {cuePath.length === 3 ? (
              // Bezier curve (follow shot)
              <Shape
                sceneFunc={(ctx, shape) => {
                  const pts = cuePath.map(p => toPixel(p));
                  ctx.beginPath();
                  ctx.moveTo(pts[0].x, pts[0].y);
                  ctx.quadraticCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
                  ctx.strokeShape(shape);
                }}
                stroke={pathColor}
                strokeWidth={2.5}
                opacity={0.8}
              />
            ) : cuePath.length === 2 ? (
              // Straight line (stun or draw)
              <Line
                points={[
                  toPixel(cuePath[0]).x, toPixel(cuePath[0]).y,
                  toPixel(cuePath[1]).x, toPixel(cuePath[1]).y,
                ]}
                stroke={pathColor}
                strokeWidth={2.5}
                opacity={0.8}
              />
            ) : null}

            {/* 8. Leave position marker (endpoint of cue ball path) */}
            {cuePath.length >= 2 && (() => {
              const leavePos = toPixel(cuePath[cuePath.length - 1]);
              return (
                <Circle
                  x={leavePos.x}
                  y={leavePos.y}
                  radius={5}
                  fill={pathColor}
                  opacity={0.6}
                />
              );
            })()}

            {/* 9. Next shot preview */}
            {activeIdx !== null && activeIdx < state.runOrder.length - 1 && (() => {
              const currentBall = state.runOrder[activeIdx];
              const ghostLeave = state.ghostCuePositions[currentBall];
              const nextBall = state.runOrder[activeIdx + 1];
              const nextPos = state.balls[nextBall];
              if (!ghostLeave || !nextPos) return null;
              const from = toPixel(ghostLeave);
              const to = toPixel(nextPos);
              return (
                <Line
                  points={[from.x, from.y, to.x, to.y]}
                  stroke="#7ecf82"
                  strokeWidth={1.5}
                  dash={[6, 4]}
                  opacity={0.25}
                />
              );
            })()}
          </Layer>
        );
      })()}

      {/* Ghost cue positions */}
      {state.mode === 'order' && (
        <Layer>
          {Object.entries(state.ghostCuePositions).map(([ballStr, pos]) => {
            if (!pos) return null;
            const ballNum = Number(ballStr);
            const px = toPixel(pos);
            // Find the shot index this ghost belongs to
            const ghostShotIdx = state.runOrder.indexOf(ballNum as BallNumber);
            const isActiveGhost = isPlanning && ghostShotIdx === activeIdx;
            return (
              <Circle
                key={`ghost-${ballNum}`}
                x={px.x}
                y={px.y}
                radius={ballR}
                fill={isActiveGhost ? 'rgba(126,207,130,0.2)' : 'rgba(255,255,255,0.1)'}
                stroke={isActiveGhost ? '#7ecf82' : 'rgba(255,255,255,0.2)'}
                strokeWidth={isActiveGhost ? 2 : 1}
                dash={isActiveGhost ? undefined : [4, 4]}
                draggable
                dragBoundFunc={dragBound}
                onDragEnd={(e) => {
                  const p = { x: e.target.x(), y: e.target.y() };
                  onGhostCueMove(ballNum, clampToTable(toRelative(p)));
                }}
                opacity={isPlanning && !isActiveGhost ? 0.3 : 1}
              />
            );
          })}
        </Layer>
      )}

      {/* Interaction rect for felt clicks */}
      {state.mode === 'place' && (
        <Layer>
          <Rect
            x={railPx}
            y={railPx}
            width={feltW}
            height={feltH}
            fill="transparent"
            onClick={handleFeltClick}
            onTap={handleFeltClick}
          />
        </Layer>
      )}

      {/* Balls */}
      <Layer>
        {(Object.entries(state.balls) as [string, Position][]).map(
          ([ballStr, pos]) => {
            const ball = Number(ballStr) as AnyBall;
            const color = getBallColor(ball);
            const px = toPixel(pos);
            const isSelected = state.selectedBall === ball;
            const seqIdx = state.runOrder.indexOf(ball as BallNumber);

            // In planning mode, highlight the active shot's target ball
            const isActiveTarget = isPlanning && activePlan?.targetBall === ball;
            // Dim non-involved balls in planning mode
            const ballOpacity = isPlanning && !isActiveTarget && ball !== 0 && seqIdx < 0
              ? 0.4
              : 1;

            return (
              <Group
                key={`ball-${ball}`}
                x={px.x}
                y={px.y}
                draggable={state.mode === 'place'}
                dragBoundFunc={dragBound}
                onDragEnd={(e) => handleDragEnd(ball, e)}
                onClick={() => onBallClick(ball)}
                onTap={() => onBallClick(ball)}
                opacity={ballOpacity}
              >
                {/* Shadow */}
                <Circle x={2} y={3} radius={ballR} fill="rgba(0,0,0,0.3)" />
                {/* Base circle */}
                <Circle radius={ballR} fill={color.fill} />
                {/* Stripe for ball 9 */}
                {color.isStriped && (
                  <Shape
                    sceneFunc={(ctx, shape) => {
                      ctx.beginPath();
                      ctx.save();
                      ctx.arc(0, 0, ballR, 0, Math.PI * 2);
                      ctx.clip();
                      ctx.fillStyle = '#f5f5f0';
                      ctx.fillRect(-ballR, -ballR * 0.35, ballR * 2, ballR * 0.7);
                      ctx.restore();
                      ctx.fillShape(shape);
                    }}
                    fill="transparent"
                  />
                )}
                {/* Number circle */}
                <Circle
                  radius={ballR * 0.45}
                  fill={ball === 0 ? 'transparent' : '#f5f5f0'}
                />
                {/* Ball number */}
                {ball !== 0 && (
                  <Text
                    text={String(ball)}
                    fontSize={ballR * 0.75}
                    fontStyle="bold"
                    fill="#1a1a1a"
                    align="center"
                    verticalAlign="middle"
                    width={ballR * 1}
                    height={ballR * 0.9}
                    offsetX={ballR * 0.5}
                    offsetY={ballR * 0.45}
                  />
                )}
                {/* Specular highlight */}
                <Circle
                  x={-ballR * 0.25}
                  y={-ballR * 0.25}
                  radius={ballR * 0.35}
                  fillRadialGradientStartPoint={{ x: 0, y: 0 }}
                  fillRadialGradientEndPoint={{ x: 0, y: 0 }}
                  fillRadialGradientStartRadius={0}
                  fillRadialGradientEndRadius={ballR * 0.35}
                  fillRadialGradientColorStops={[0, 'rgba(255,255,255,0.6)', 1, 'rgba(255,255,255,0)']}
                />
                {/* Selection ring */}
                {isSelected && (
                  <Circle radius={ballR + 3} stroke="#7ecf82" strokeWidth={2} />
                )}
                {/* Active target ring (gold) */}
                {isActiveTarget && (
                  <Circle radius={ballR + 3} stroke="#d4a844" strokeWidth={2.5} />
                )}
                {/* Sequence badge */}
                {seqIdx >= 0 && state.mode === 'order' && (
                  <Group x={ballR * 0.7} y={-ballR * 0.7}>
                    <Circle radius={ballR * 0.4} fill="#7ecf82" />
                    <Text
                      text={String(seqIdx + 1)}
                      fontSize={ballR * 0.5}
                      fontStyle="bold"
                      fill="#0d1110"
                      align="center"
                      verticalAlign="middle"
                      width={ballR * 0.8}
                      height={ballR * 0.6}
                      offsetX={ballR * 0.4}
                      offsetY={ballR * 0.3}
                    />
                  </Group>
                )}
              </Group>
            );
          }
        )}
      </Layer>
    </Stage>
  );
}
