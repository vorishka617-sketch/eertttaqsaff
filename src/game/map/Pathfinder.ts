import {
  CELL_SIZE,
  EYE_HEIGHT,
  getFloorHeightAt,
  HospitalLayout,
  MAP_COLS,
  MAP_ROWS,
} from './HospitalLayout';
import type { CollisionSystem } from './CollisionSystem';
import type { ComputeWorkerPool } from '../workers/ComputeWorkerPool';

const DIR_DC = [1, -1, 0, 0] as const;
const DIR_DR = [0, 0, 1, -1] as const;
const MAX_PATH_CACHE = 512;
const MAX_LOS_CACHE = 256;
const LOS_CACHE_TTL_MS = 45;

interface CachedPathEntry {
  found: boolean;
  nextX: number;
  nextZ: number;
}

interface CachedLosEntry {
  result: boolean;
  expiresAt: number;
}

export class Pathfinder {
  private readonly totalCells = MAP_COLS * MAP_ROWS;
  private readonly visited = new Uint8Array(MAP_COLS * MAP_ROWS);
  private readonly parent = new Int32Array(MAP_COLS * MAP_ROWS);
  private readonly queue = new Int32Array(MAP_COLS * MAP_ROWS);
  private readonly pathCells = new Int32Array(MAP_COLS * MAP_ROWS);

  private readonly pathLru = new Map<number, CachedPathEntry>();
  private readonly losCache = new Map<string, CachedLosEntry>();
  private readonly gridBuf = new Uint8Array(MAP_COLS * MAP_ROWS);
  private readonly carvedPassBuf = new Uint8Array(MAP_COLS * MAP_ROWS);
  private cacheEpoch = 1;
  private nextQueryId = 1;
  private inflightKeys = new Set<number>();
  private workerPool: ComputeWorkerPool | null = null;

  constructor(
    private layout: HospitalLayout,
    private collision: CollisionSystem,
  ) {}

  public bindWorkerPool(pool: ComputeWorkerPool | null): void {
    this.workerPool = pool;
  }

  public invalidateCache(): void {
    this.cacheEpoch++;
    this.pathLru.clear();
    this.losCache.clear();
    this.inflightKeys.clear();
  }

  private packPathKey(
    startC: number,
    startR: number,
    goalC: number,
    goalR: number,
    basementUnlocked: boolean,
  ): number {
    // 6 bits per coord (MAP_COLS, MAP_ROWS < 64) = 24 bits + 1 bit basementUnlocked = 25 bits (exact SMI)
    return (
      startC |
      (startR << 6) |
      (goalC << 12) |
      (goalR << 18) |
      ((basementUnlocked ? 1 : 0) << 24)
    );
  }

  private putPathLru(key: number, entry: CachedPathEntry): void {
    if (this.pathLru.has(key)) {
      this.pathLru.delete(key);
    } else if (this.pathLru.size >= MAX_PATH_CACHE) {
      const oldest = this.pathLru.keys().next().value;
      if (oldest !== undefined) this.pathLru.delete(oldest);
    }
    this.pathLru.set(key, entry);
  }

  private syncGridBuffers(): void {
    const vents = this.layout.crouchVentCellKeys;
    const lockedBarriers = this.layout.lockedBarrierCellKeys;
    for (let r = 0; r < MAP_ROWS; r++) {
      const rowOffset = r * MAP_COLS;
      const rowArr = this.layout.grid[r];
      for (let c = 0; c < MAP_COLS; c++) {
        const idx = rowOffset + c;
        if (vents.has(idx) || lockedBarriers.has(idx)) {
          this.gridBuf[idx] = 1;
          this.carvedPassBuf[idx] = 0;
        } else {
          this.gridBuf[idx] = rowArr[c];
          this.carvedPassBuf[idx] = this.layout.passableCarvedCells.has(idx) ? 1 : 0;
        }
      }
    }
  }

  /**
   * Queues an async path solve on the ComputeWorkerPool to pre-populate the LRU cache
   * without stalling the simulation tick.
   */
  public prewarmPathAsync(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    basementUnlocked: boolean,
  ): void {
    if (!this.workerPool?.isMultiThreaded) return;
    const startC = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(fromX / CELL_SIZE)));
    const startR = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(fromZ / CELL_SIZE)));
    const goalC = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(toX / CELL_SIZE)));
    const goalR = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(toZ / CELL_SIZE)));
    if (startC === goalC && startR === goalR) return;

    const key = this.packPathKey(startC, startR, goalC, goalR, basementUnlocked);
    if (this.pathLru.has(key) || this.inflightKeys.has(key)) return;
    this.inflightKeys.add(key);

    const epochAtLaunch = this.cacheEpoch;
    this.syncGridBuffers();
    const { col: bCol, row: bRow } = this.layout.basementDoorCell;

    this.workerPool
      .solvePathAsync(
        this.nextQueryId++,
        fromX,
        fromZ,
        toX,
        toZ,
        basementUnlocked,
        bCol,
        bRow,
        this.gridBuf,
        this.carvedPassBuf,
      )
      .then((res) => {
        this.inflightKeys.delete(key);
        if (this.cacheEpoch !== epochAtLaunch) return;
        this.putPathLru(key, {
          found: res.found,
          nextX: res.nextX,
          nextZ: res.nextZ,
        });
      })
      .catch(() => {
        this.inflightKeys.delete(key);
      });
  }

  public hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return true;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const qx1 = Math.round(x1 * 4);
    const qz1 = Math.round(z1 * 4);
    const qx2 = Math.round(x2 * 4);
    const qz2 = Math.round(z2 * 4);
    const losKey = `${qx1},${qz1}->${qx2},${qz2}`;
    const cached = this.losCache.get(losKey);
    if (cached && cached.expiresAt > now) {
      return cached.result;
    }

    const steps = Math.ceil(dist / 0.45);
    const sx = dx / steps;
    const sz = dz / steps;
    const doorCols = this.layout.dynamicDoorColliders;

    let visible = true;
    for (let i = 1; i < steps; i++) {
      const px = x1 + sx * i;
      const pz = z1 + sz * i;
      const py = getFloorHeightAt(px, pz) + EYE_HEIGHT * 0.72;
      if (this.collision.isPointBlockedByWall(px, py, pz)) {
        visible = false;
        break;
      }

      for (let d = 0; d < doorCols.length; d++) {
        const dc = doorCols[d];
        if (dc.isOpen) continue;
        const relX = px - dc.cx;
        const relZ = pz - dc.cz;
        const maxR = Math.max(dc.halfW, dc.halfD) + 0.4;
        if (Math.abs(relX) > maxR || Math.abs(relZ) > maxR) continue;
        const cosY = Math.cos(dc.yaw);
        const sinY = Math.sin(dc.yaw);
        const lx = relX * cosY - relZ * sinY;
        const lz = relX * sinY + relZ * cosY;
        if (Math.abs(lx) <= dc.halfW && Math.abs(lz) <= dc.halfD + 0.26) {
          visible = false;
          break;
        }
      }
      if (!visible) break;
    }

    if (this.losCache.size >= MAX_LOS_CACHE) {
      const oldest = this.losCache.keys().next().value;
      if (oldest !== undefined) this.losCache.delete(oldest);
    }
    this.losCache.set(losKey, { result: visible, expiresAt: now + LOS_CACHE_TTL_MS });
    return visible;
  }

  /**
   * Checks a straight corridor segment with lateral body clearance (±halfWidth) against walls
   * so actors don't clip wall/door corners diagonally and crab-walk along them.
   */
  public hasBodyLineOfSight(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    halfWidth = 0.34,
    ignoreClosedDoors = false,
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

    for (let i = 1; i <= steps; i++) {
      const cx = x1 + sx * i;
      const cz = z1 + sz * i;
      const cy = getFloorHeightAt(cx, cz) + EYE_HEIGHT * 0.65;
      if (this.collision.isPointBlockedByWall(cx, cy, cz)) return false;
      if (
        this.collision.isCircleBlocked(cx, cz, halfWidth, {
          ignoreClosedDoors,
          skipStaticProps: false,
        })
      ) {
        return false;
      }
      if (
        this.collision.isPointBlockedByWall(cx + nx * halfWidth, cy, cz + nz * halfWidth) ||
        this.collision.isPointBlockedByWall(cx - nx * halfWidth, cy, cz - nz * halfWidth)
      ) {
        return false;
      }
    }
    return true;
  }

  public findPathNextTarget(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    basementUnlocked: boolean,
    out?: { x: number; z: number },
  ): { x: number; z: number } {
    const startC = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(fromX / CELL_SIZE)));
    const startR = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(fromZ / CELL_SIZE)));
    const goalC = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(toX / CELL_SIZE)));
    const goalR = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(toZ / CELL_SIZE)));

    if (startC === goalC && startR === goalR) {
      if (out) {
        out.x = toX;
        out.z = toZ;
        return out;
      }
      return { x: toX, z: toZ };
    }

    const key = this.packPathKey(startC, startR, goalC, goalR, basementUnlocked);
    const cached = this.pathLru.get(key);
    if (cached) {
      // Refresh LRU recency
      this.pathLru.delete(key);
      this.pathLru.set(key, cached);
      const rx = cached.found ? cached.nextX : toX;
      const rz = cached.found ? cached.nextZ : toZ;
      if (out) {
        out.x = rx;
        out.z = rz;
        return out;
      }
      return { x: rx, z: rz };
    }

    const visited = this.visited;
    const parent = this.parent;
    const queue = this.queue;
    visited.fill(0);
    parent.fill(-1);

    let head = 0;
    let tail = 0;

    const startIdx = startR * MAP_COLS + startC;
    const goalIdx = goalR * MAP_COLS + goalC;
    queue[tail++] = startIdx;
    visited[startIdx] = 1;

    const { col: bCol, row: bRow } = this.layout.basementDoorCell;

    let found = false;
    while (head < tail) {
      const curr = queue[head++];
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
        if (!basementUnlocked && nc === bCol && nr === bRow) continue;

        const nIdx = nr * MAP_COLS + nc;
        if (visited[nIdx]) continue;
        if (this.layout.crouchVentCellKeys.has(nIdx) || this.layout.lockedBarrierCellKeys.has(nIdx)) {
          continue;
        }
        const cell = this.layout.grid[nr][nc];
        const canPassCarved = cell === 1 && this.layout.passableCarvedCells.has(nIdx);
        if (cell !== 0 && cell !== 3 && !canPassCarved) continue;
        visited[nIdx] = 1;
        parent[nIdx] = curr;
        if (tail < this.totalCells) {
          queue[tail++] = nIdx;
        }
      }
    }

    if (!found) {
      this.putPathLru(key, { found: false, nextX: toX, nextZ: toZ });
      if (out) {
        out.x = toX;
        out.z = toZ;
        return out;
      }
      return { x: toX, z: toZ };
    }

    let pathLen = 0;
    let trace = goalIdx;
    while (trace !== -1 && trace !== startIdx && pathLen < this.totalCells) {
      this.pathCells[pathLen++] = trace;
      trace = parent[trace];
    }

    let chosenIdx = pathLen > 0 ? this.pathCells[pathLen - 1] : goalIdx;
    const maxLookahead = Math.min(pathLen, 10);
    for (let k = pathLen - maxLookahead; k < pathLen - 1; k++) {
      if (k < 0) continue;
      const cellIdx = this.pathCells[k];
      const cr = Math.floor(cellIdx / MAP_COLS);
      const cc = cellIdx % MAP_COLS;
      const wx = (cc + 0.5) * CELL_SIZE;
      const wz = (cr + 0.5) * CELL_SIZE;
      if (this.hasBodyLineOfSight(fromX, fromZ, wx, wz, 0.34)) {
        chosenIdx = cellIdx;
        break;
      }
    }

    const nextR = Math.floor(chosenIdx / MAP_COLS);
    const nextC = chosenIdx % MAP_COLS;
    const nx = chosenIdx === goalIdx ? toX : (nextC + 0.5) * CELL_SIZE;
    const nz = chosenIdx === goalIdx ? toZ : (nextR + 0.5) * CELL_SIZE;
    this.putPathLru(key, { found: true, nextX: nx, nextZ: nz });

    if (out) {
      out.x = nx;
      out.z = nz;
      return out;
    }
    return { x: nx, z: nz };
  }
}
