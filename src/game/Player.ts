import { PowerUpType, TILE_SIZE } from './GameConfig';
import { CellType, GridPoint } from './MazeGenerator';
import { moveWithWallCollision } from './CollisionSystem';

export interface ActivePowerUps {
  RUN_FAST: number;
  DOG_FREEZE: number;
  INVISIBLE: number;
  SPEED_BOOST: number;
}

export class Player {
  public x: number;
  public y: number;
  public readonly radius = 15;
  public baseSpeed: number;
  public facingX = 1;
  public isMoving = false;
  public activePowerUps: ActivePowerUps = {
    RUN_FAST: 0,
    DOG_FREEZE: 0,
    INVISIBLE: 0,
    SPEED_BOOST: 0,
  };

  constructor(start: GridPoint, baseSpeed: number) {
    this.x = start.col * TILE_SIZE + TILE_SIZE / 2;
    this.y = start.row * TILE_SIZE + TILE_SIZE / 2;
    this.baseSpeed = baseSpeed;
  }

  public getCurrentSpeed(): number {
    let multiplier = 1;
    if (this.activePowerUps.RUN_FAST > 0) multiplier = Math.max(multiplier, 1.42);
    if (this.activePowerUps.SPEED_BOOST > 0) multiplier = Math.max(multiplier, 1.65);
    return this.baseSpeed * multiplier;
  }

  public isInvisible(): boolean {
    return this.activePowerUps.INVISIBLE > 0;
  }

  public activatePowerUp(type: PowerUpType, durationSec: number): void {
    this.activePowerUps[type] = Math.max(this.activePowerUps[type], durationSec);
  }

  public update(dtMs: number, grid: CellType[][], dirX: number, dirY: number): void {
    const dt = dtMs / 1000;

    // Tick down active power-ups
    (Object.keys(this.activePowerUps) as PowerUpType[]).forEach((key) => {
      if (this.activePowerUps[key] > 0) {
        this.activePowerUps[key] = Math.max(0, this.activePowerUps[key] - dt);
      }
    });

    const mag = Math.hypot(dirX, dirY);
    if (mag > 0.01) {
      const nx = dirX / mag;
      const ny = dirY / mag;
      const speed = this.getCurrentSpeed();
      if (Math.abs(nx) > 0.1) {
        this.facingX = nx > 0 ? 1 : -1;
      }
      const next = moveWithWallCollision(grid, this.x, this.y, nx * speed, ny * speed, dt, this.radius);
      this.x = next.x;
      this.y = next.y;
      this.isMoving = true;
    } else {
      this.isMoving = false;
    }
  }
}
