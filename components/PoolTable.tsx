'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { TableState, AnyBall, Position } from '@/types';

const PoolTableCanvas = dynamic(() => import('./PoolTableCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full aspect-[2/1] bg-pool-felt/50 rounded animate-pulse" />
  ),
});

interface PoolTableProps {
  state: TableState;
  onBallMove: (ball: AnyBall, pos: Position) => void;
  onFeltClick: (pos: Position) => void;
  onBallClick: (ball: AnyBall) => void;
  onGhostCueMove: (ball: number, pos: Position) => void;
  onPocketClick: (pocketIndex: number) => void;
}

export default function PoolTable({
  state,
  onBallMove,
  onFeltClick,
  onBallClick,
  onGhostCueMove,
  onPocketClick,
}: PoolTableProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 });

  const updateDimensions = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const maxW = rect.width;
    const maxH = rect.height;
    // Strict 2:1 ratio
    let w = maxW;
    let h = w / 2;
    if (h > maxH) {
      h = maxH;
      w = h * 2;
    }
    setDimensions({ width: Math.floor(w), height: Math.floor(h) });
  }, []);

  useEffect(() => {
    updateDimensions();
    const observer = new ResizeObserver(updateDimensions);
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [updateDimensions]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center"
    >
      <PoolTableCanvas
        width={dimensions.width}
        height={dimensions.height}
        state={state}
        onBallMove={onBallMove}
        onFeltClick={onFeltClick}
        onBallClick={onBallClick}
        onGhostCueMove={onGhostCueMove}
        onPocketClick={onPocketClick}
      />
    </div>
  );
}
