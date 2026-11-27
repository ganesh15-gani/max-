import { DIALOGUES, TILE_SIZE } from './GameConfig';
import { GridPoint } from './MazeGenerator';
import { circleOverlap } from './CollisionSystem';

export class Church {
  public readonly col: number;
  public readonly row: number;
  public readonly x: number;
  public readonly y: number;
  public readonly triggerRadius = TILE_SIZE * 0.56;
  public visitedCount = 0;
  private cooldownTimer = 0;

  constructor(location: GridPoint) {
    this.col = location.col;
    this.row = location.row;
    this.x = location.col * TILE_SIZE + TILE_SIZE / 2;
    this.y = location.row * TILE_SIZE + TILE_SIZE / 2;
  }

  public update(dtMs: number): void {
    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dtMs / 1000);
    }
  }

  /**
   * Returns the Telugu church dialogue if Harsha just entered the church zone.
   */
  public checkEntry(playerX: number, playerY: number, playerRadius: number): string | null {
    if (this.cooldownTimer > 0) return null;
    if (circleOverlap(playerX, playerY, playerRadius, this.x, this.y, this.triggerRadius)) {
      this.visitedCount++;
      this.cooldownTimer = 9; // allow re-triggering if Harsha returns after 9 seconds
      return DIALOGUES.church;
    }
    return null;
  }
}
