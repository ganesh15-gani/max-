import { LevelConfig, PowerUpType } from './GameConfig';

export type CellType = 0 | 1 | 2; // 0 = floor, 1 = wall, 2 = obstacle block

export interface GridPoint {
  col: number;
  row: number;
}

export interface PowerUpSpawn extends GridPoint {
  type: PowerUpType;
}

export interface GeneratedMaze {
  cols: number;
  rows: number;
  grid: CellType[][];
  start: GridPoint;
  exit: GridPoint;
  dogSpawn: GridPoint;
  church: GridPoint;
  powerUps: PowerUpSpawn[];
}

const POWERUP_TYPES: PowerUpType[] = ['RUN_FAST', 'DOG_FREEZE', 'INVISIBLE', 'SPEED_BOOST'];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function keyOf(p: GridPoint): string {
  return `${p.col},${p.row}`;
}

export function bfsDistances(grid: CellType[][], origin: GridPoint): Map<string, number> {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = new Map<string, number>();
  const queue: GridPoint[] = [origin];
  dist.set(keyOf(origin), 0);

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const d = dist.get(keyOf(curr))!;
    const dirs = [
      { col: curr.col + 1, row: curr.row },
      { col: curr.col - 1, row: curr.row },
      { col: curr.col, row: curr.row + 1 },
      { col: curr.col, row: curr.row - 1 },
    ];
    for (const next of dirs) {
      if (next.col < 0 || next.col >= cols || next.row < 0 || next.row >= rows) continue;
      if (grid[next.row][next.col] !== 0) continue;
      const k = keyOf(next);
      if (!dist.has(k)) {
        dist.set(k, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

export function generateMaze(config: LevelConfig): GeneratedMaze {
  const cols = config.cols % 2 === 0 ? config.cols + 1 : config.cols;
  const rows = config.rows % 2 === 0 ? config.rows + 1 : config.rows;

  const grid: CellType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 1 as CellType)
  );

  // Pick a random odd corner for start so every level feels fresh
  const corners: GridPoint[] = [
    { col: 1, row: 1 },
    { col: cols - 2, row: 1 },
    { col: 1, row: rows - 2 },
  ];
  const start = corners[Math.floor(Math.random() * corners.length)];

  // Recursive backtracker (iterative stack)
  const stack: GridPoint[] = [start];
  grid[start.row][start.col] = 0;

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const neighbors = shuffle([
      { col: curr.col + 2, row: curr.row, midCol: curr.col + 1, midRow: curr.row },
      { col: curr.col - 2, row: curr.row, midCol: curr.col - 1, midRow: curr.row },
      { col: curr.col, row: curr.row + 2, midCol: curr.col, midRow: curr.row + 1 },
      { col: curr.col, row: curr.row - 2, midCol: curr.col, midRow: curr.row - 1 },
    ]);

    let carved = false;
    for (const n of neighbors) {
      if (n.col > 0 && n.col < cols - 1 && n.row > 0 && n.row < rows - 1 && grid[n.row][n.col] === 1) {
        grid[n.midRow][n.midCol] = 0;
        grid[n.row][n.col] = 0;
        stack.push({ col: n.col, row: n.row });
        carved = true;
        break;
      }
    }
    if (!carved) {
      stack.pop();
    }
  }

  // Braid maze: open a fraction of dead-ends so players can outmaneuver Maala Kukka
  for (let r = 1; r < rows - 1; r += 2) {
    for (let c = 1; c < cols - 1; c += 2) {
      if (grid[r][c] !== 0) continue;
      const openNeighbors: GridPoint[] = [];
      const wallNeighbors: { wall: GridPoint; beyond: GridPoint }[] = [];
      const deltas = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dc, dr] of deltas) {
        const wc = c + dc;
        const wr = r + dr;
        const bc = c + dc * 2;
        const br = r + dr * 2;
        if (bc <= 0 || bc >= cols - 1 || br <= 0 || br >= rows - 1) continue;
        if (grid[wr][wc] === 0) {
          openNeighbors.push({ col: wc, row: wr });
        } else if (grid[br][bc] === 0) {
          wallNeighbors.push({ wall: { col: wc, row: wr }, beyond: { col: bc, row: br } });
        }
      }
      if (openNeighbors.length === 1 && wallNeighbors.length > 0 && Math.random() < config.braidFactor) {
        const pick = wallNeighbors[Math.floor(Math.random() * wallNeighbors.length)];
        grid[pick.wall.row][pick.wall.col] = 0;
      }
    }
  }

  // Create a couple of small open courtyards for obstacles in levels with extraObstacles
  if (config.extraObstacles > 0) {
    const candidates: GridPoint[] = [];
    for (let r = 2; r < rows - 2; r++) {
      for (let c = 2; c < cols - 2; c++) {
        if (grid[r][c] === 1) {
          const adjFloors = [
            grid[r - 1][c],
            grid[r + 1][c],
            grid[r][c - 1],
            grid[r][c + 1],
          ].filter((v) => v === 0).length;
          if (adjFloors >= 3) {
            candidates.push({ col: c, row: r });
          }
        }
      }
    }
    const toConvert = shuffle(candidates).slice(0, config.extraObstacles);
    for (const p of toConvert) {
      grid[p.row][p.col] = 2; // distinctive obstacle block
    }
  }

  // Compute BFS distances from start to place Exit, Dog, Church, and PowerUps safely
  const distFromStart = bfsDistances(grid, start);
  const reachable: { point: GridPoint; dist: number }[] = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (grid[r][c] === 0) {
        const d = distFromStart.get(keyOf({ col: c, row: r }));
        if (d !== undefined && d > 0) {
          reachable.push({ point: { col: c, row: r }, dist: d });
        }
      }
    }
  }
  reachable.sort((a, b) => b.dist - a.dist);

  // Exit = one of the top 3 farthest reachable cells from start
  const exitPool = reachable.slice(0, Math.min(3, reachable.length));
  const exit = exitPool[Math.floor(Math.random() * exitPool.length)].point;

  // Dog spawn = far from start (at least 60% of max maze distance, never on start or exit)
  const maxDist = reachable[0]?.dist ?? 10;
  const dogCandidates = reachable.filter(
    (entry) =>
      entry.dist >= Math.max(8, Math.floor(maxDist * 0.58)) &&
      (entry.point.col !== exit.col || entry.point.row !== exit.row)
  );
  const dogPool = dogCandidates.length > 0 ? dogCandidates : reachable.slice(0, 5);
  const dogSpawn = dogPool[Math.floor(Math.random() * Math.min(6, dogPool.length))].point;

  // Church = mid-maze walkable cell (between 25% and 75% of maxDist), distinct from start/exit/dog
  const occupied = new Set<string>([keyOf(start), keyOf(exit), keyOf(dogSpawn)]);
  const churchCandidates = reachable.filter(
    (entry) =>
      !occupied.has(keyOf(entry.point)) &&
      entry.dist >= Math.floor(maxDist * 0.25) &&
      entry.dist <= Math.floor(maxDist * 0.78)
  );
  const churchPool = churchCandidates.length > 0 ? churchCandidates : reachable.filter((e) => !occupied.has(keyOf(e.point)));
  const church = churchPool[Math.floor(Math.random() * churchPool.length)].point;
  occupied.add(keyOf(church));

  // PowerUps = distributed across remaining walkable cells at varied distances
  const powerUpCandidates = shuffle(
    reachable.filter((e) => !occupied.has(keyOf(e.point)) && e.dist >= 4)
  );
  const powerUps: PowerUpSpawn[] = [];
  for (let i = 0; i < config.powerUpCount && i < powerUpCandidates.length; i++) {
    const pt = powerUpCandidates[i].point;
    // Keep powerups somewhat spaced out
    const tooClose = powerUps.some(
      (existing) => Math.abs(existing.col - pt.col) + Math.abs(existing.row - pt.row) < 3
    );
    if (tooClose && powerUpCandidates.length > config.powerUpCount) {
      continue;
    }
    powerUps.push({
      col: pt.col,
      row: pt.row,
      type: POWERUP_TYPES[powerUps.length % POWERUP_TYPES.length],
    });
    occupied.add(keyOf(pt));
  }
  // Top up if spacing skipped any
  for (let i = 0; powerUps.length < config.powerUpCount && i < powerUpCandidates.length; i++) {
    const pt = powerUpCandidates[i].point;
    if (!occupied.has(keyOf(pt))) {
      powerUps.push({
        col: pt.col,
        row: pt.row,
        type: POWERUP_TYPES[powerUps.length % POWERUP_TYPES.length],
      });
      occupied.add(keyOf(pt));
    }
  }

  return {
    cols,
    rows,
    grid,
    start,
    exit,
    dogSpawn,
    church,
    powerUps,
  };
}
