import { TILE_SIZE } from './GameConfig';
import { CellType, GridPoint } from './MazeGenerator';
import { isWallTile, moveWithWallCollision } from './CollisionSystem';

interface AStarNode {
  col: number;
  row: number;
  g: number;
  f: number;
  parent: AStarNode | null;
}

export function findPathAStar(
  grid: CellType[][],
  start: GridPoint,
  goal: GridPoint
): GridPoint[] {
  if (start.col === goal.col && start.row === goal.row) {
    return [goal];
  }

  const key = (c: number, r: number) => `${c},${r}`;
  const open: AStarNode[] = [
    {
      col: start.col,
      row: start.row,
      g: 0,
      f: Math.abs(goal.col - start.col) + Math.abs(goal.row - start.row),
      parent: null,
    },
  ];
  const bestG = new Map<string, number>([[key(start.col, start.row), 0]]);
  const closed = new Set<string>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const current = open.splice(bestIdx, 1)[0];
    const ck = key(current.col, current.row);

    if (current.col === goal.col && current.row === goal.row) {
      const path: GridPoint[] = [];
      let node: AStarNode | null = current;
      while (node) {
        path.push({ col: node.col, row: node.row });
        node = node.parent;
      }
      path.reverse();
      return path;
    }

    closed.add(ck);

    for (const [dc, dr] of dirs) {
      const nc = current.col + dc;
      const nr = current.row + dr;
      const nk = key(nc, nr);
      if (closed.has(nk) || isWallTile(grid, nc, nr)) continue;

      const tentativeG = current.g + 1;
      const prevG = bestG.get(nk);
      if (prevG === undefined || tentativeG < prevG) {
        bestG.set(nk, tentativeG);
        const h = Math.abs(goal.col - nc) + Math.abs(goal.row - nr);
        open.push({
          col: nc,
          row: nr,
          g: tentativeG,
          f: tentativeG + h,
          parent: current,
        });
      }
    }
  }

  return [];
}

export class DogAI {
  public x: number;
  public y: number;
  public readonly radius = 16;
  public baseSpeed: number;
  public repathMs: number;
  public frozenRemaining = 0;
  public isConfused = false;
  public isSpotted = false;
  public facingX = 1;

  private path: GridPoint[] = [];
  private pathIndex = 0;
  private repathTimer = 0;
  private wanderTarget: GridPoint | null = null;
  private stuckCheckTimer = 0;
  private lastX: number;
  private lastY: number;

  constructor(spawn: GridPoint, baseSpeed: number, repathMs: number) {
    this.x = spawn.col * TILE_SIZE + TILE_SIZE / 2;
    this.y = spawn.row * TILE_SIZE + TILE_SIZE / 2;
    this.lastX = this.x;
    this.lastY = this.y;
    this.baseSpeed = baseSpeed;
    this.repathMs = repathMs;
  }

  public freeze(seconds: number): void {
    this.frozenRemaining = Math.max(this.frozenRemaining, seconds);
  }

  public getGridPos(): GridPoint {
    return {
      col: Math.floor(this.x / TILE_SIZE),
      row: Math.floor(this.y / TILE_SIZE),
    };
  }

  public update(
    dtMs: number,
    grid: CellType[][],
    playerX: number,
    playerY: number,
    playerInvisible: boolean
  ): void {
    const dt = dtMs / 1000;

    if (this.frozenRemaining > 0) {
      this.frozenRemaining = Math.max(0, this.frozenRemaining - dt);
      this.isSpotted = false;
      return;
    }

    this.isConfused = playerInvisible;
    this.isSpotted = !playerInvisible && this.hasLineOfSight(grid, this.x, this.y, playerX, playerY);
    this.repathTimer -= dtMs;

    const myCell = this.getGridPos();
    let targetCell: GridPoint;

    if (playerInvisible) {
      // Patrol / wander randomly while Harsha is invisible
      if (
        !this.wanderTarget ||
        (myCell.col === this.wanderTarget.col && myCell.row === this.wanderTarget.row) ||
        this.repathTimer <= 0
      ) {
        this.wanderTarget = this.pickRandomWalkableCell(grid);
        this.repathTimer = 900;
        this.path = findPathAStar(grid, myCell, this.wanderTarget);
        this.pathIndex = this.path.length > 1 ? 1 : 0;
      }
      targetCell = this.wanderTarget;
    } else {
      targetCell = {
        col: Math.floor(playerX / TILE_SIZE),
        row: Math.floor(playerY / TILE_SIZE),
      };

      if (this.repathTimer <= 0 || this.path.length === 0) {
        this.path = findPathAStar(grid, myCell, targetCell);
        this.pathIndex = this.path.length > 1 ? 1 : 0;
        this.repathTimer = this.repathMs;
      }
    }

    // Advance waypoint if close to current tile center
    let moveTargetX = playerX;
    let moveTargetY = playerY;

    if (this.path.length > 0 && this.pathIndex < this.path.length) {
      const wp = this.path[this.pathIndex];
      const wpX = wp.col * TILE_SIZE + TILE_SIZE / 2;
      const wpY = wp.row * TILE_SIZE + TILE_SIZE / 2;
      const dxWp = wpX - this.x;
      const dyWp = wpY - this.y;
      if (dxWp * dxWp + dyWp * dyWp < 10 * 10 && this.pathIndex < this.path.length - 1) {
        this.pathIndex++;
      }
      const activeWp = this.path[this.pathIndex];
      moveTargetX = activeWp.col * TILE_SIZE + TILE_SIZE / 2;
      moveTargetY = activeWp.row * TILE_SIZE + TILE_SIZE / 2;
    } else if (playerInvisible) {
      moveTargetX = targetCell.col * TILE_SIZE + TILE_SIZE / 2;
      moveTargetY = targetCell.row * TILE_SIZE + TILE_SIZE / 2;
    }

    // Direct pursuit when in same/adjacent tile or direct line of sight
    if (!playerInvisible && (this.path.length <= 2 || this.isSpotted)) {
      moveTargetX = playerX;
      moveTargetY = playerY;
    }

    const dx = moveTargetX - this.x;
    const dy = moveTargetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 1) {
      const speed = playerInvisible
        ? this.baseSpeed * 0.72
        : this.isSpotted
        ? this.baseSpeed * 1.09
        : this.baseSpeed;
      const vx = (dx / dist) * speed;
      const vy = (dy / dist) * speed;
      if (Math.abs(vx) > 5) {
        this.facingX = vx > 0 ? 1 : -1;
      }
      const resolved = moveWithWallCollision(grid, this.x, this.y, vx, vy, dt, this.radius);
      this.x = resolved.x;
      this.y = resolved.y;
    }

    // Anti-stuck safeguard: if dog barely moved over 350ms, snap slightly toward current tile center & repath
    this.stuckCheckTimer += dtMs;
    if (this.stuckCheckTimer >= 350) {
      const moved = Math.hypot(this.x - this.lastX, this.y - this.lastY);
      if (moved < 6) {
        const centerX = myCell.col * TILE_SIZE + TILE_SIZE / 2;
        const centerY = myCell.row * TILE_SIZE + TILE_SIZE / 2;
        this.x += (centerX - this.x) * 0.45;
        this.y += (centerY - this.y) * 0.45;
        this.repathTimer = 0;
      }
      this.lastX = this.x;
      this.lastY = this.y;
      this.stuckCheckTimer = 0;
    }
  }

  private hasLineOfSight(
    grid: CellType[][],
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): boolean {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist > TILE_SIZE * 7) return false;
    const steps = Math.max(2, Math.ceil(dist / 14));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const col = Math.floor(px / TILE_SIZE);
      const row = Math.floor(py / TILE_SIZE);
      if (isWallTile(grid, col, row)) return false;
    }
    return true;
  }

  private pickRandomWalkableCell(grid: CellType[][]): GridPoint {
    const rows = grid.length;
    const cols = grid[0].length;
    for (let tries = 0; tries < 30; tries++) {
      const c = 1 + Math.floor(Math.random() * (cols - 2));
      const r = 1 + Math.floor(Math.random() * (rows - 2));
      if (grid[r][c] === 0) return { col: c, row: r };
    }
    return this.getGridPos();
  }
}
