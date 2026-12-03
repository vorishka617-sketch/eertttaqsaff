import { isPointInsideConvexPolygonXZ } from '../editor/CsgSubtractionEngine';
import {
  CELL_SIZE,
  DOOR_OPENING_WIDTH,
  HospitalLayout,
  MAP_COLS,
  MAP_ROWS,
} from './HospitalLayout';

export class CollisionSystem {
  private pushX = 0;
  private pushZ = 0;

  constructor(private layout: HospitalLayout) {}

  public isWall(col: number, row: number): boolean {
    if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return true;
    const cell = this.layout.grid[row][col];
    if (cell !== 1) return false;
    const key = row * MAP_COLS + col;
    if (this.layout.carvedWallCellKeys.has(key)) {
      return !this.layout.passableCarvedCells.has(key);
    }
    return true;
  }

  public isPointBlockedByWall(x: number, y: number, z: number): boolean {
    const col = Math.floor(x / CELL_SIZE);
    const row = Math.floor(z / CELL_SIZE);
    if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return true;
    const cell = this.layout.grid[row][col];
    if (cell !== 1 && cell !== 3) return false;

    const key = row * MAP_COLS + col;
    if (this.layout.carvedWallCellKeys.has(key)) {
      const list = this.layout.carvedWallCollidersByCell.get(key);
      if (!list || list.length === 0) return false;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (
          y >= c.minY &&
          y <= c.maxY &&
          x >= c.minX &&
          x <= c.maxX &&
          z >= c.minZ &&
          z <= c.maxZ &&
          isPointInsideConvexPolygonXZ(x, z, c.polyXZ)
        ) {
          return true;
        }
      }
      return false;
    }

    return cell === 1;
  }

  public isSolid(col: number, row: number): boolean {
    if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return true;
    const v = this.layout.grid[row][col];
    if (v === 2) return true;
    if (v === 1) {
      const key = row * MAP_COLS + col;
      if (this.layout.carvedWallCellKeys.has(key)) {
        return !this.layout.passableCarvedCells.has(key);
      }
      return true;
    }
    return false;
  }

  private pushOutAabb(
    nx: number,
    nz: number,
    radius: number,
    left: number,
    right: number,
    top: number,
    bottom: number,
  ): void {
    const closestX = Math.max(left, Math.min(nx, right));
    const closestZ = Math.max(top, Math.min(nz, bottom));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        this.pushX = nx + (dx / dist) * overlap;
        this.pushZ = nz + (dz / dist) * overlap;
        return;
      }
      // Inside box center fallback: push along smallest penetration axis
      const pushL = Math.abs(nx - left);
      const pushR = Math.abs(right - nx);
      const pushT = Math.abs(nz - top);
      const pushB = Math.abs(bottom - nz);
      const minPush = Math.min(pushL, pushR, pushT, pushB);
      if (minPush === pushL) {
        this.pushX = left - radius;
        this.pushZ = nz;
      } else if (minPush === pushR) {
        this.pushX = right + radius;
        this.pushZ = nz;
      } else if (minPush === pushT) {
        this.pushX = nx;
        this.pushZ = top - radius;
      } else {
        this.pushX = nx;
        this.pushZ = bottom + radius;
      }
      return;
    }
    this.pushX = nx;
    this.pushZ = nz;
  }

  private pushOutObb(
    nx: number,
    nz: number,
    radius: number,
    cx: number,
    cz: number,
    halfW: number,
    halfD: number,
    yaw: number,
  ): void {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const wx = nx - cx;
    const wz = nz - cz;
    const lx = wx * cosY - wz * sinY;
    const lz = wx * sinY + wz * cosY;

    const clampedX = Math.max(-halfW, Math.min(lx, halfW));
    const clampedZ = Math.max(-halfD, Math.min(lz, halfD));
    const dx = lx - clampedX;
    const dz = lz - clampedZ;
    const distSq = dx * dx + dz * dz;

    if (distSq >= radius * radius) {
      this.pushX = nx;
      this.pushZ = nz;
      return;
    }

    let nlx = lx;
    let nlz = lz;
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      nlx = lx + (dx / dist) * overlap;
      nlz = lz + (dz / dist) * overlap;
    } else {
      const pushL = Math.abs(lx + halfW);
      const pushR = Math.abs(halfW - lx);
      const pushT = Math.abs(lz + halfD);
      const pushB = Math.abs(halfD - lz);
      const minPush = Math.min(pushL, pushR, pushT, pushB);
      if (minPush === pushL) nlx = -halfW - radius;
      else if (minPush === pushR) nlx = halfW + radius;
      else if (minPush === pushT) nlz = -halfD - radius;
      else nlz = halfD + radius;
    }

    this.pushX = cx + nlx * cosY + nlz * sinY;
    this.pushZ = cz - nlx * sinY + nlz * cosY;
  }

  private pushOutConvexPolygon2D(
    nx: number,
    nz: number,
    radius: number,
    poly: { x: number; z: number }[],
  ): void {
    const n = poly.length;
    if (n < 3) {
      this.pushX = nx;
      this.pushZ = nz;
      return;
    }

    let inside = true;
    let bestDistSq = Infinity;
    let bestClosestX = nx;
    let bestClosestZ = nz;
    let bestNormX = 0;
    let bestNormZ = 0;

    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1e-8) continue;

      const cross = abx * (nz - a.z) - abz * (nx - a.x);
      if (cross < 0) inside = false;

      const t = Math.max(0, Math.min(1, ((nx - a.x) * abx + (nz - a.z) * abz) / lenSq));
      const cx = a.x + abx * t;
      const cz = a.z + abz * t;
      const dx = nx - cx;
      const dz = nz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestClosestX = cx;
        bestClosestZ = cz;
        const invLen = 1 / Math.sqrt(lenSq);
        bestNormX = abz * invLen;
        bestNormZ = -abx * invLen;
      }
    }

    if (inside) {
      this.pushX = bestClosestX + bestNormX * radius;
      this.pushZ = bestClosestZ + bestNormZ * radius;
      return;
    }

    if (bestDistSq < radius * radius) {
      if (bestDistSq > 1e-8) {
        const dist = Math.sqrt(bestDistSq);
        const overlap = radius - dist;
        this.pushX = nx + ((nx - bestClosestX) / dist) * overlap;
        this.pushZ = nz + ((nz - bestClosestZ) / dist) * overlap;
      } else {
        this.pushX = bestClosestX + bestNormX * radius;
        this.pushZ = bestClosestZ + bestNormZ * radius;
      }
      return;
    }

    this.pushX = nx;
    this.pushZ = nz;
  }

  public isCircleBlocked(
    x: number,
    z: number,
    radius: number,
    options?: {
      ignoreClosedDoors?: boolean;
      exemptLockerId?: string | null;
      skipStaticProps?: boolean;
      allowCrouchPass?: boolean;
    },
  ): boolean {
    const res = this.resolveCircleCollision(x, z, radius, options);
    return Math.abs(res.x - x) > 0.005 || Math.abs(res.z - z) > 0.005;
  }

  public resolveCircleCollision(
    x: number,
    z: number,
    radius: number,
    options?: {
      ignoreClosedDoors?: boolean;
      exemptLockerId?: string | null;
      skipStaticProps?: boolean;
      allowCrouchPass?: boolean;
    },
    out?: { x: number; z: number },
  ): { x: number; z: number } {
    let nx = x;
    let nz = z;

    const minCol = Math.floor((nx - radius) / CELL_SIZE) - 1;
    const maxCol = Math.floor((nx + radius) / CELL_SIZE) + 1;
    const minRow = Math.floor((nz - radius) / CELL_SIZE) - 1;
    const maxRow = Math.floor((nz + radius) / CELL_SIZE) + 1;

    const jambWidth = (CELL_SIZE - DOOR_OPENING_WIDTH) / 2;
    const jambInset = 0.045;
    const halfThick = 0.21;
    const carvedKeys = this.layout.carvedWallCellKeys;

    for (let pass = 0; pass < 2; pass++) {
      for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) {
            this.pushOutAabb(
              nx,
              nz,
              radius,
              c * CELL_SIZE,
              (c + 1) * CELL_SIZE,
              r * CELL_SIZE,
              (r + 1) * CELL_SIZE,
            );
            nx = this.pushX;
            nz = this.pushZ;
            continue;
          }

          const cell = this.layout.grid[r][c];
          const key = r * MAP_COLS + c;
          if (carvedKeys.has(key) && (cell === 1 || cell === 3)) {
            continue;
          }

          if (cell === 1 || cell === 2) {
            const inset = cell === 2 ? 0.52 : 0;
            this.pushOutAabb(
              nx,
              nz,
              radius,
              c * CELL_SIZE + inset,
              (c + 1) * CELL_SIZE - inset,
              r * CELL_SIZE + inset,
              (r + 1) * CELL_SIZE - inset,
            );
            nx = this.pushX;
            nz = this.pushZ;
          } else if (cell === 3) {
            const wz = (r + 0.5) * CELL_SIZE;

            this.pushOutAabb(
              nx,
              nz,
              radius,
              c * CELL_SIZE,
              c * CELL_SIZE + jambWidth - jambInset,
              wz - halfThick,
              wz + halfThick,
            );
            nx = this.pushX;
            nz = this.pushZ;

            this.pushOutAabb(
              nx,
              nz,
              radius,
              (c + 1) * CELL_SIZE - jambWidth + jambInset,
              (c + 1) * CELL_SIZE,
              wz - halfThick,
              wz + halfThick,
            );
            nx = this.pushX;
            nz = this.pushZ;
          }
        }
      }

      const carvedList = this.layout.carvedWallColliders;
      for (let i = 0; i < carvedList.length; i++) {
        const cv = carvedList[i];
        if (
          nx + radius <= cv.minX ||
          nx - radius >= cv.maxX ||
          nz + radius <= cv.minZ ||
          nz - radius >= cv.maxZ
        ) {
          continue;
        }
        this.pushOutConvexPolygon2D(nx, nz, radius, cv.polyXZ);
        nx = this.pushX;
        nz = this.pushZ;
      }

      if (!options?.ignoreClosedDoors) {
        const doorCols = this.layout.dynamicDoorColliders;
        for (let i = 0; i < doorCols.length; i++) {
          const dc = doorCols[i];
          if (dc.isOpen) continue;
          const reach = Math.max(dc.halfW, dc.halfD) + radius + 0.1;
          if (Math.abs(nx - dc.cx) > reach || Math.abs(nz - dc.cz) > reach) continue;
          this.pushOutObb(nx, nz, radius, dc.cx, dc.cz, dc.halfW, dc.halfD, dc.yaw);
          nx = this.pushX;
          nz = this.pushZ;
        }
      }

      // Solid OBB/AABB collision for all Beds, Crates, Tables, Lockers, Cabinets, Safe, Generator, Glass Display!
      if (!options?.skipStaticProps) {
        const boxes = this.layout.staticObstacles;
        for (let i = 0; i < boxes.length; i++) {
          const box = boxes[i];
          if (options?.exemptLockerId && box.id === options.exemptLockerId) {
            continue;
          }
          if (options?.allowCrouchPass && box.crouchPassable) {
            continue;
          }
          if (
            nx + radius <= box.minX ||
            nx - radius >= box.maxX ||
            nz + radius <= box.minZ ||
            nz - radius >= box.maxZ
          ) {
            continue;
          }
          if (
            box.yaw &&
            Math.abs(box.yaw) > 1e-4 &&
            box.cx !== undefined &&
            box.cz !== undefined &&
            box.halfW !== undefined &&
            box.halfD !== undefined
          ) {
            this.pushOutObb(nx, nz, radius, box.cx, box.cz, box.halfW, box.halfD, box.yaw);
          } else {
            this.pushOutAabb(
              nx,
              nz,
              radius,
              box.minX,
              box.maxX,
              box.minZ,
              box.maxZ,
            );
          }
          nx = this.pushX;
          nz = this.pushZ;
        }
      }
    }

    if (out) {
      out.x = nx;
      out.z = nz;
      return out;
    }
    return { x: nx, z: nz };
  }
}

