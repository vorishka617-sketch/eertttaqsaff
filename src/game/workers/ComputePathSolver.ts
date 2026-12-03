import { CELL_SIZE, MAP_COLS, MAP_ROWS } from '../map/MapConstants';

export interface SolvePathQuery {
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  basementUnlocked: boolean;
  basementDoorCol: number;
  basementDoorRow: number;
  grid: Uint8Array;
  carvedPassable: Uint8Array;
}

const DIR_DC = [1, -1, 0, 0];
const DIR_DR = [0, 0, 1, -1];
const totalCells = MAP_COLS * MAP_ROWS;
const bfsVisited = new Uint8Array(totalCells);
const bfsParent = new Int32Array(totalCells);
const bfsQueue = new Int32Array(totalCells);
const bfsPathCells = new Int32Array(totalCells);

function hasBodyLosWorker(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  grid: Uint8Array,
  carvedPassable: Uint8Array,
  halfWidth = 0.34,
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.15) return true;
  const nx = -dz / dist;
  const nz = dx / dist;
  const steps = Math.ceil(dist / 0.4);
  const sx = dx / steps;
  const sz = dz / steps;

  const blocked = (px: number, pz: number): boolean => {
    const col = Math.floor(px / CELL_SIZE);
    const row = Math.floor(pz / CELL_SIZE);
    if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return true;
    const idx = row * MAP_COLS + col;
    return grid[idx] === 1 && carvedPassable[idx] === 0;
  };

  for (let i = 1; i <= steps; i++) {
    const cx = x1 + sx * i;
    const cz = z1 + sz * i;
    if (
      blocked(cx, cz) ||
      blocked(cx + nx * halfWidth, cz + nz * halfWidth) ||
      blocked(cx - nx * halfWidth, cz - nz * halfWidth)
    ) {
      return false;
    }
  }
  return true;
}

export function solvePathWorker(
  req: SolvePathQuery,
): { found: boolean; nextX: number; nextZ: number } {
  const startC = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(req.fromX / CELL_SIZE)));
  const startR = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(req.fromZ / CELL_SIZE)));
  const goalC = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(req.toX / CELL_SIZE)));
  const goalR = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(req.toZ / CELL_SIZE)));

  if (startC === goalC && startR === goalR) {
    return { found: true, nextX: req.toX, nextZ: req.toZ };
  }

  bfsVisited.fill(0);
  bfsParent.fill(-1);
  let head = 0;
  let tail = 0;

  const startIdx = startR * MAP_COLS + startC;
  const goalIdx = goalR * MAP_COLS + goalC;
  bfsQueue[tail++] = startIdx;
  bfsVisited[startIdx] = 1;

  let found = false;
  while (head < tail) {
    const curr = bfsQueue[head++];
    if (curr === goalIdx) {
      found = true;
      break;
    }
    const cr = Math.floor(curr / MAP_COLS);
    const cc = curr % MAP_COLS;
    for (let d = 0; d < 4; d++) {
      const nc = cc + DIR_DC[d];
      const nr = cr + DIR_DR[d];
      if (nc < 0 || nc >= MAP_COLS || nr < 0 || nr >= MAP_ROWS) continue;
      if (!req.basementUnlocked && nc === req.basementDoorCol && nr === req.basementDoorRow) {
        continue;
      }
      const nIdx = nr * MAP_COLS + nc;
      if (bfsVisited[nIdx]) continue;
      const cell = req.grid[nIdx];
      const canPassCarved = cell === 1 && req.carvedPassable[nIdx] === 1;
      if (cell !== 0 && cell !== 3 && !canPassCarved) continue;
      bfsVisited[nIdx] = 1;
      bfsParent[nIdx] = curr;
      if (tail < totalCells) {
        bfsQueue[tail++] = nIdx;
      }
    }
  }

  if (!found) {
    return { found: false, nextX: req.toX, nextZ: req.toZ };
  }

  let pathLen = 0;
  let trace = goalIdx;
  while (trace !== -1 && trace !== startIdx && pathLen < totalCells) {
    bfsPathCells[pathLen++] = trace;
    trace = bfsParent[trace];
  }

  let chosenIdx = pathLen > 0 ? bfsPathCells[pathLen - 1] : goalIdx;
  const maxLookahead = Math.min(pathLen, 10);
  for (let k = pathLen - maxLookahead; k < pathLen - 1; k++) {
    if (k < 0) continue;
    const cellIdx = bfsPathCells[k];
    const cr = Math.floor(cellIdx / MAP_COLS);
    const cc = cellIdx % MAP_COLS;
    const wx = (cc + 0.5) * CELL_SIZE;
    const wz = (cr + 0.5) * CELL_SIZE;
    if (hasBodyLosWorker(req.fromX, req.fromZ, wx, wz, req.grid, req.carvedPassable, 0.34)) {
      chosenIdx = cellIdx;
      break;
    }
  }

  const nextR = Math.floor(chosenIdx / MAP_COLS);
  const nextC = chosenIdx % MAP_COLS;
  return {
    found: true,
    nextX: chosenIdx === goalIdx ? req.toX : (nextC + 0.5) * CELL_SIZE,
    nextZ: chosenIdx === goalIdx ? req.toZ : (nextR + 0.5) * CELL_SIZE,
  };
}
