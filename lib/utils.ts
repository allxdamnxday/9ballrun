import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Position } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Convert 0-1 relative position to pixel coordinates on the canvas.
 * railPx is the pixel width of the rail area.
 */
export function relativeToPixel(
  pos: Position,
  stageW: number,
  stageH: number,
  railPx: number
): { x: number; y: number } {
  const feltW = stageW - railPx * 2;
  const feltH = stageH - railPx * 2;
  return {
    x: railPx + pos.x * feltW,
    y: railPx + pos.y * feltH,
  };
}

/**
 * Convert pixel coordinates to 0-1 relative position.
 */
export function pixelToRelative(
  px: { x: number; y: number },
  stageW: number,
  stageH: number,
  railPx: number
): Position {
  const feltW = stageW - railPx * 2;
  const feltH = stageH - railPx * 2;
  return {
    x: (px.x - railPx) / feltW,
    y: (px.y - railPx) / feltH,
  };
}

/**
 * Clamp position to valid table area [0, 1].
 */
export function clampToTable(pos: Position): Position {
  return {
    x: Math.max(0, Math.min(1, pos.x)),
    y: Math.max(0, Math.min(1, pos.y)),
  };
}
