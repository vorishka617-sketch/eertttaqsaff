import { CELL_SIZE, MAP_COLS, MAP_ROWS } from '../map/MapConstants';

function hash2D(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function tileableValueNoise(u: number, v: number, freq: number, seed: number): number {
  const gx = u * freq;
  const gy = v * freq;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const ix0 = ((x0 % freq) + freq) % freq;
  const iy0 = ((y0 % freq) + freq) % freq;
  const ix1 = (ix0 + 1) % freq;
  const iy1 = (iy0 + 1) % freq;

  const n00 = hash2D(ix0, iy0, seed);
  const n10 = hash2D(ix1, iy0, seed);
  const n01 = hash2D(ix0, iy1, seed);
  const n11 = hash2D(ix1, iy1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

export function bakeBlueNoiseLut(size: number): Uint8Array {
  const count = size * size;
  const rawA = new Float32Array(count);
  const rawB = new Float32Array(count);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      rawA[idx] = hash2D(x, y, 17);
      rawB[idx] = hash2D(x, y, 91);
    }
  }

  const pixels = new Uint8Array(count * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const idx = y * size + x;

      const avgA =
        (rawA[ym * size + xm] +
          rawA[ym * size + x] +
          rawA[ym * size + xp] +
          rawA[y * size + xm] +
          rawA[y * size + xp] +
          rawA[yp * size + xm] +
          rawA[yp * size + x] +
          rawA[yp * size + xp]) *
        0.125;

      const avgB =
        (rawB[ym * size + xm] +
          rawB[ym * size + x] +
          rawB[ym * size + xp] +
          rawB[y * size + xm] +
          rawB[y * size + xp] +
          rawB[yp * size + xm] +
          rawB[yp * size + x] +
          rawB[yp * size + xp]) *
        0.125;

      const hpA = Math.max(0, Math.min(1, 0.5 + (rawA[idx] - avgA) * 1.38));
      const hpB = Math.max(0, Math.min(1, 0.5 + (rawB[idx] - avgB) * 1.38));
      const moteSeed = hash2D(x >> 1, y >> 1, 211);
      const moteLocal = rawA[idx];
      const dustMote = moteSeed > 0.965 && moteLocal > 0.72 ? Math.min(1, (moteLocal - 0.72) * 3.5) : 0;
      const ig = (52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1)) % 1;

      const p = idx * 4;
      pixels[p] = Math.round(hpA * 255);
      pixels[p + 1] = Math.round(hpB * 255);
      pixels[p + 2] = Math.round(dustMote * 255);
      pixels[p + 3] = Math.round(ig * 255);
    }
  }
  return pixels;
}

export function bakeVolumetricMistLut(size: number): Uint8Array {
  const pixels = new Uint8Array(size * size * 4);
  const inv = 1 / size;
  for (let y = 0; y < size; y++) {
    const v = y * inv;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const cloud =
        tileableValueNoise(u, v, 4, 11) * 0.58 +
        tileableValueNoise(u, v, 8, 29) * 0.28 +
        tileableValueNoise(u, v, 16, 47) * 0.14;
      const wisp =
        tileableValueNoise(u + 0.31, v + 0.17, 6, 73) * 0.55 +
        tileableValueNoise(u, v, 12, 101) * 0.3 +
        tileableValueNoise(u, v, 24, 137) * 0.15;
      const speckRaw = tileableValueNoise(u, v, 32, 181);
      const speck = Math.max(0, Math.min(1, (speckRaw - 0.62) * 2.9));
      const sheen =
        tileableValueNoise(u, v, 10, 223) * 0.65 +
        tileableValueNoise(u, v, 20, 251) * 0.35;

      const p = (y * size + x) * 4;
      pixels[p] = Math.round(Math.max(0, Math.min(1, cloud)) * 255);
      pixels[p + 1] = Math.round(Math.max(0, Math.min(1, wisp)) * 255);
      pixels[p + 2] = Math.round(speck * 255);
      pixels[p + 3] = Math.round(Math.max(0, Math.min(1, sheen)) * 255);
    }
  }
  return pixels;
}

const NEAR_GRACE_SQ = 5.4 * 5.4;

function isPointOccludedWorker(
  camX: number,
  camZ: number,
  tx: number,
  tz: number,
  grid: Uint8Array,
  carved: Uint8Array,
): boolean {
  const dx = tx - camX;
  const dz = tz - camZ;
  if (dx * dx + dz * dz <= NEAR_GRACE_SQ) return false;

  const invCell = 1 / CELL_SIZE;
  const x0 = camX * invCell;
  const z0 = camZ * invCell;
  const x1 = tx * invCell;
  const z1 = tz * invCell;

  let col = Math.floor(x0);
  let row = Math.floor(z0);
  const targetCol = Math.floor(x1);
  const targetRow = Math.floor(z1);

  if (col === targetCol && row === targetRow) return false;

  const rdx = x1 - x0;
  const rdz = z1 - z0;
  const stepX = rdx >= 0 ? 1 : -1;
  const stepZ = rdz >= 0 ? 1 : -1;

  const tDeltaX = Math.abs(rdx) > 1e-6 ? Math.abs(1 / rdx) : 1e9;
  const tDeltaZ = Math.abs(rdz) > 1e-6 ? Math.abs(1 / rdz) : 1e9;

  let tMaxX =
    Math.abs(rdx) > 1e-6 ? (rdx > 0 ? col + 1 - x0 : x0 - col) * tDeltaX : 1e9;
  let tMaxZ =
    Math.abs(rdz) > 1e-6 ? (rdz > 0 ? row + 1 - z0 : z0 - row) * tDeltaZ : 1e9;

  const maxSteps = MAP_COLS + MAP_ROWS + 8;
  for (let step = 0; step < maxSteps; step++) {
    if (tMaxX < tMaxZ) {
      col += stepX;
      tMaxX += tDeltaX;
    } else {
      row += stepZ;
      tMaxZ += tDeltaZ;
    }
    if (col === targetCol && row === targetRow) return false;
    if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) continue;
    const cellIdx = row * MAP_COLS + col;
    if (grid[cellIdx] === 1 && carved[cellIdx] === 0) {
      return true;
    }
  }
  return false;
}

function isBoxVisibleFromCam(
  camX: number,
  camZ: number,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
  grid: Uint8Array,
  carved: Uint8Array,
): boolean {
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const dx = cx - camX;
  const dz = cz - camZ;
  if (dx * dx + dz * dz <= NEAR_GRACE_SQ) return true;

  if (!isPointOccludedWorker(camX, camZ, cx, cz, grid, carved)) return true;
  const padX = Math.min(0.15, (maxX - minX) * 0.1);
  const padZ = Math.min(0.15, (maxZ - minZ) * 0.1);
  const x0 = minX + padX;
  const x1 = maxX - padX;
  const z0 = minZ + padZ;
  const z1 = maxZ - padZ;
  if (!isPointOccludedWorker(camX, camZ, x0, z0, grid, carved)) return true;
  if (!isPointOccludedWorker(camX, camZ, x1, z0, grid, carved)) return true;
  if (!isPointOccludedWorker(camX, camZ, x1, z1, grid, carved)) return true;
  if (!isPointOccludedWorker(camX, camZ, x0, z1, grid, carved)) return true;
  return false;
}

export function bakePvsSlice(
  startRow: number,
  endRow: number,
  grid: Uint8Array,
  carved: Uint8Array,
  boxes: Float32Array,
  boxCount: number,
): { wordsPerCell: number; bitset: Uint32Array } {
  const rowCount = Math.max(0, endRow - startRow);
  const wordsPerCell = Math.max(1, Math.ceil(boxCount / 32));
  const bitset = new Uint32Array(rowCount * MAP_COLS * wordsPerCell);

  const half = CELL_SIZE * 0.38;
  for (let r = startRow; r < endRow; r++) {
    const localR = r - startRow;
    const baseZ = (r + 0.5) * CELL_SIZE;
    for (let c = 0; c < MAP_COLS; c++) {
      const cellIdx = r * MAP_COLS + c;
      if (grid[cellIdx] === 1 && carved[cellIdx] === 0) continue;

      const baseX = (c + 0.5) * CELL_SIZE;
      const cellWordOffset = (localR * MAP_COLS + c) * wordsPerCell;

      for (let b = 0; b < boxCount; b++) {
        const b4 = b * 4;
        const minX = boxes[b4];
        const minZ = boxes[b4 + 1];
        const maxX = boxes[b4 + 2];
        const maxZ = boxes[b4 + 3];

        const vis =
          isBoxVisibleFromCam(baseX, baseZ, minX, minZ, maxX, maxZ, grid, carved) ||
          isBoxVisibleFromCam(baseX - half, baseZ - half, minX, minZ, maxX, maxZ, grid, carved) ||
          isBoxVisibleFromCam(baseX + half, baseZ - half, minX, minZ, maxX, maxZ, grid, carved) ||
          isBoxVisibleFromCam(baseX + half, baseZ + half, minX, minZ, maxX, maxZ, grid, carved) ||
          isBoxVisibleFromCam(baseX - half, baseZ + half, minX, minZ, maxX, maxZ, grid, carved);

        if (vis) {
          bitset[cellWordOffset + (b >>> 5)] |= 1 << (b & 31);
        }
      }
    }
  }

  return { wordsPerCell, bitset };
}
