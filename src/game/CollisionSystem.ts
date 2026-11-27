import { TILE_SIZE } from './GameConfig';
import { CellType } from './MazeGenerator';

export function isWallTile(grid: CellType[][], col: number, row: number): boolean {
  if (row < 0 || row >= grid.length || col < 0 || col >= grid[0].length) {
    return true;
  }
  return grid[row][col] !== 0;
}

/**
 * Resolves circle vs tile-AABB wall collisions smoothly with corner sliding.
 */
export function moveWithWallCollision(
  grid: CellType[][],
  x: number,
  y: number,
  vx: number,
  vy: number,
  dt: number,
  radius: number
): { x: number; y: number } {
  let nextX = x + vx * dt;
  let nextY = y + vy * dt;

  // Clamp inside outer perimeter walls so extreme lag spikes can never tunnel out of bounds
  const minBound = TILE_SIZE + radius;
  const maxBoundX = (grid[0].length - 1) * TILE_SIZE - radius;
  const maxBoundY = (grid.length - 1) * TILE_SIZE - radius;
  nextX = Math.max(minBound, Math.min(maxBoundX, nextX));
  nextY = Math.max(minBound, Math.min(maxBoundY, nextY));

  // Iterative resolution passes prevent tunneling or corner snagging
  for (let pass = 0; pass < 2; pass++) {
    const minCol = Math.floor((nextX - radius) / TILE_SIZE) - 1;
    const maxCol = Math.floor((nextX + radius) / TILE_SIZE) + 1;
    const minRow = Math.floor((nextY - radius) / TILE_SIZE) - 1;
    const maxRow = Math.floor((nextY + radius) / TILE_SIZE) + 1;

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (!isWallTile(grid, c, r)) continue;

        const rectLeft = c * TILE_SIZE;
        const rectRight = rectLeft + TILE_SIZE;
        const rectTop = r * TILE_SIZE;
        const rectBottom = rectTop + TILE_SIZE;

        const closestX = Math.max(rectLeft, Math.min(nextX, rectRight));
        const closestY = Math.max(rectTop, Math.min(nextY, rectBottom));

        const dx = nextX - closestX;
        const dy = nextY - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = radius - dist;
            nextX += (dx / dist) * overlap;
            nextY += (dy / dist) * overlap;
          } else {
            // Center inside tile fallback: push toward nearest edge
            const leftPen = nextX - rectLeft;
            const rightPen = rectRight - nextX;
            const topPen = nextY - rectTop;
            const bottomPen = rectBottom - nextY;
            const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
            if (minPen === leftPen) nextX = rectLeft - radius;
            else if (minPen === rightPen) nextX = rectRight + radius;
            else if (minPen === topPen) nextY = rectTop - radius;
            else nextY = rectBottom + radius;
          }
        }
      }
    }
  }

  return { x: nextX, y: nextY };
}

export function circleOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const sum = ar + br;
  return dx * dx + dy * dy <= sum * sum;
}
