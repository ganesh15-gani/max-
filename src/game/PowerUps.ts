import { PowerUpType, TILE_SIZE } from './GameConfig';
import { PowerUpSpawn } from './MazeGenerator';
import { circleOverlap } from './CollisionSystem';

export interface PowerUpMetadata {
  type: PowerUpType;
  label: string;
  teluguLabel: string;
  emoji: string;
  color: number;
  cssColor: string;
  durationSec: number;
}

export const POWERUP_INFO: Record<PowerUpType, PowerUpMetadata> = {
  RUN_FAST: {
    type: 'RUN_FAST',
    label: 'RUN FAST',
    teluguLabel: 'ఫాస్ట్ పరుగు!',
    emoji: '⚡',
    color: 0x38bdf8,
    cssColor: '#38bdf8',
    durationSec: 6,
  },
  DOG_FREEZE: {
    type: 'DOG_FREEZE',
    label: 'DOG FREEZE',
    teluguLabel: 'కుక్క ఫ్రీజ్!',
    emoji: '🧊',
    color: 0x67e8f9,
    cssColor: '#67e8f9',
    durationSec: 5,
  },
  INVISIBLE: {
    type: 'INVISIBLE',
    label: 'INVISIBLE MODE',
    teluguLabel: 'గాయబ్ మోడ్!',
    emoji: '👻',
    color: 0xc084fc,
    cssColor: '#c084fc',
    durationSec: 6,
  },
  SPEED_BOOST: {
    type: 'SPEED_BOOST',
    label: 'SPEED BOOST',
    teluguLabel: 'టర్బో బూస్ట్!',
    emoji: '🚀',
    color: 0xfacc15,
    cssColor: '#facc15',
    durationSec: 4.5,
  },
};

export interface PowerUpItem {
  id: string;
  type: PowerUpType;
  col: number;
  row: number;
  x: number;
  y: number;
  collected: boolean;
}

export class PowerUpManager {
  public items: PowerUpItem[];

  constructor(spawns: PowerUpSpawn[]) {
    this.items = spawns.map((s, idx) => ({
      id: `pu-${idx}-${s.type}`,
      type: s.type,
      col: s.col,
      row: s.row,
      x: s.col * TILE_SIZE + TILE_SIZE / 2,
      y: s.row * TILE_SIZE + TILE_SIZE / 2,
      collected: false,
    }));
  }

  public checkPickup(playerX: number, playerY: number, playerRadius: number): PowerUpItem | null {
    for (const item of this.items) {
      if (item.collected) continue;
      if (circleOverlap(playerX, playerY, playerRadius, item.x, item.y, 18)) {
        item.collected = true;
        return item;
      }
    }
    return null;
  }
}
