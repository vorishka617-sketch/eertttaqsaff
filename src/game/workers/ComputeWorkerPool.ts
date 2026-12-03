import * as THREE from 'three';
import { CELL_SIZE, MAP_COLS, MAP_ROWS } from '../map/MapConstants';
import {
  isTauriRuntime,
  rustBakePvsBitset,
  rustBakeShaderLuts,
  rustSolvePath,
} from '../../utils/tauriBridge';
import type { ComputeTaskRequest, ComputeTaskResponse } from './compute.worker';

export interface ShaderLutTextures {
  blueNoiseTex: THREE.DataTexture;
  volumetricMistTex: THREE.DataTexture;
  blueNoisePixels: Uint8Array;
  volumetricMistPixels: Uint8Array;
  size: number;
  dispose: () => void;
}

export interface PvsBakeResult {
  generation: number;
  wordsPerCell: number;
  bitset: Uint32Array;
  boxCount: number;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

interface PendingTask {
  resolve: (res: ComputeTaskResponse) => void;
  reject: (err: unknown) => void;
}

export class ComputeWorkerPool {
  private workers: Worker[] = [];
  private workerLoads: number[] = [];
  private pending = new Map<number, PendingTask>();
  private nextTaskId = 1;
  private disposed = false;
  public readonly threadCount: number;

  constructor() {
    const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
    this.threadCount = Math.max(2, Math.min(4, hw));

    if (typeof Worker !== 'undefined') {
      for (let i = 0; i < this.threadCount; i++) {
        try {
          const w = new Worker(new URL('./compute.worker.ts', import.meta.url), {
            type: 'module',
          });
          w.onmessage = (e: MessageEvent<ComputeTaskResponse>) => {
            this.handleMessage(i, e.data);
          };
          w.onerror = (err) => {
            console.warn('[ComputeWorkerPool] worker error:', err);
          };
          this.workers.push(w);
          this.workerLoads.push(0);
        } catch {
          // Fallback if worker creation fails in restricted environment
          break;
        }
      }
    }
  }

  public get isMultiThreaded(): boolean {
    return isTauriRuntime() || this.workers.length > 0;
  }

  private handleMessage(workerIdx: number, res: ComputeTaskResponse): void {
    if (this.workerLoads[workerIdx] > 0) this.workerLoads[workerIdx]--;
    const entry = this.pending.get(res.taskId);
    if (!entry) return;
    this.pending.delete(res.taskId);
    entry.resolve(res);
  }

  private dispatch(
    req: DistributiveOmit<ComputeTaskRequest, 'taskId'>,
    transfer?: Transferable[],
    preferredWorker?: number,
  ): Promise<ComputeTaskResponse> {
    if (this.disposed || this.workers.length === 0) {
      return Promise.reject(new Error('Worker pool unavailable'));
    }

    let bestIdx = 0;
    if (preferredWorker !== undefined && preferredWorker >= 0 && preferredWorker < this.workers.length) {
      bestIdx = preferredWorker;
    } else {
      let minLoad = this.workerLoads[0];
      for (let i = 1; i < this.workers.length; i++) {
        if (this.workerLoads[i] < minLoad) {
          minLoad = this.workerLoads[i];
          bestIdx = i;
        }
      }
    }

    const taskId = this.nextTaskId++;
    const fullReq = { ...req, taskId } as ComputeTaskRequest;
    this.workerLoads[bestIdx]++;

    return new Promise<ComputeTaskResponse>((resolve, reject) => {
      this.pending.set(taskId, { resolve, reject });
      if (transfer && transfer.length > 0) {
        this.workers[bestIdx].postMessage(fullReq, transfer);
      } else {
        this.workers[bestIdx].postMessage(fullReq);
      }
    });
  }

  /**
   * Generates tileable Blue-Noise & Volumetric Mist LUT textures in parallel on separate CPU cores.
   */
  public async bakeShaderLuts(size = 128): Promise<ShaderLutTextures> {
    let bluePixels: Uint8Array | null = null;
    let mistPixels: Uint8Array | null = null;

    if (isTauriRuntime()) {
      const rustRes = await rustBakeShaderLuts(size);
      const expectedBytes = size * size * 4;
      if (
        rustRes &&
        rustRes.blueNoiseRgba.length === expectedBytes &&
        rustRes.volumetricMistRgba.length === expectedBytes
      ) {
        bluePixels = new Uint8Array(rustRes.blueNoiseRgba);
        mistPixels = new Uint8Array(rustRes.volumetricMistRgba);
      }
    }

    if (!bluePixels || !mistPixels) {
      if (this.workers.length >= 2) {
        const [blueRes, mistRes] = await Promise.all([
          this.dispatch({ type: 'bake_shader_lut', kind: 'blue_noise', size }, undefined, 0),
          this.dispatch({ type: 'bake_shader_lut', kind: 'volumetric_mist', size }, undefined, 1),
        ]);
        bluePixels = (blueRes as Extract<ComputeTaskResponse, { type: 'bake_shader_lut' }>).pixels;
        mistPixels = (mistRes as Extract<ComputeTaskResponse, { type: 'bake_shader_lut' }>).pixels;
      } else if (this.workers.length === 1) {
        const blueRes = await this.dispatch({ type: 'bake_shader_lut', kind: 'blue_noise', size }, undefined, 0);
        const mistRes = await this.dispatch({ type: 'bake_shader_lut', kind: 'volumetric_mist', size }, undefined, 0);
        bluePixels = (blueRes as Extract<ComputeTaskResponse, { type: 'bake_shader_lut' }>).pixels;
        mistPixels = (mistRes as Extract<ComputeTaskResponse, { type: 'bake_shader_lut' }>).pixels;
      } else {
        bluePixels = createFallbackNoisePixels(size, 17);
        mistPixels = createFallbackNoisePixels(size, 73);
      }
    }

    const blueNoiseTex = createLutDataTexture(bluePixels, size, THREE.NearestFilter);
    const volumetricMistTex = createLutDataTexture(mistPixels, size, THREE.LinearFilter);

    return {
      blueNoiseTex,
      volumetricMistTex,
      blueNoisePixels: bluePixels,
      volumetricMistPixels: mistPixels,
      size,
      dispose: () => {
        blueNoiseTex.dispose();
        volumetricMistTex.dispose();
      },
    };
  }

  /**
   * Splits map rows across all worker threads to bake a full-map cell occlusion PVS bitset in parallel.
   */
  public async bakePvsParallel(
    generation: number,
    grid: Uint8Array,
    carved: Uint8Array,
    boxes: Float32Array,
    boxCount: number,
  ): Promise<PvsBakeResult | null> {
    if (this.disposed || boxCount <= 0) return null;

    if (isTauriRuntime()) {
      const rustPvs = await rustBakePvsBitset({
        generation,
        cols: MAP_COLS,
        rows: MAP_ROWS,
        cellSize: CELL_SIZE,
        grid: Array.from(grid),
        carved: Array.from(carved),
        boxes: Array.from(boxes),
      });
      if (rustPvs && rustPvs.bitset.length > 0) {
        return {
          generation: rustPvs.generation,
          wordsPerCell: rustPvs.wordsPerCell,
          bitset: new Uint32Array(rustPvs.bitset),
          boxCount: rustPvs.boxCount,
        };
      }
    }

    if (this.workers.length === 0) return null;

    const workerCount = Math.min(this.workers.length, MAP_ROWS);
    const rowsPerSlice = Math.ceil(MAP_ROWS / workerCount);
    const jobs: Promise<ComputeTaskResponse>[] = [];

    for (let w = 0; w < workerCount; w++) {
      const startRow = w * rowsPerSlice;
      const endRow = Math.min(MAP_ROWS, startRow + rowsPerSlice);
      if (startRow >= endRow) continue;

      const gridCopy = new Uint8Array(grid);
      const carvedCopy = new Uint8Array(carved);
      const boxesCopy = new Float32Array(boxes);

      jobs.push(
        this.dispatch(
          {
            type: 'bake_pvs_slice',
            generation,
            startRow,
            endRow,
            grid: gridCopy,
            carved: carvedCopy,
            boxes: boxesCopy,
            boxCount,
          },
          [gridCopy.buffer, carvedCopy.buffer, boxesCopy.buffer],
          w,
        ),
      );
    }

    const results = await Promise.all(jobs);
    if (this.disposed) return null;

    const first = results[0] as Extract<ComputeTaskResponse, { type: 'bake_pvs_slice' }> | undefined;
    if (!first) return null;

    const wordsPerCell = first.wordsPerCell;
    const fullBitset = new Uint32Array(MAP_ROWS * MAP_COLS * wordsPerCell);

    for (let i = 0; i < results.length; i++) {
      const slice = results[i] as Extract<ComputeTaskResponse, { type: 'bake_pvs_slice' }>;
      const offsetWords = slice.startRow * MAP_COLS * wordsPerCell;
      fullBitset.set(slice.bitset, offsetWords);
    }

    return {
      generation,
      wordsPerCell,
      bitset: fullBitset,
      boxCount,
    };
  }

  public async solvePathAsync(
    queryId: number,
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    basementUnlocked: boolean,
    basementDoorCol: number,
    basementDoorRow: number,
    grid: Uint8Array,
    carvedPassable: Uint8Array,
  ): Promise<{ found: boolean; nextX: number; nextZ: number }> {
    if (this.disposed) {
      return { found: false, nextX: toX, nextZ: toZ };
    }
    if (isTauriRuntime()) {
      const rustPath = await rustSolvePath({
        queryId,
        fromX,
        fromZ,
        toX,
        toZ,
        cols: MAP_COLS,
        rows: MAP_ROWS,
        cellSize: CELL_SIZE,
        basementUnlocked,
        basementDoorCol,
        basementDoorRow,
        grid: Array.from(grid),
        carvedPassable: Array.from(carvedPassable),
      });
      if (rustPath) {
        return { found: rustPath.found, nextX: rustPath.nextX, nextZ: rustPath.nextZ };
      }
    }
    if (this.workers.length === 0) {
      return { found: false, nextX: toX, nextZ: toZ };
    }
    const gridCopy = new Uint8Array(grid);
    const carvedCopy = new Uint8Array(carvedPassable);
    return this.dispatch(
      {
        type: 'solve_path',
        queryId,
        fromX,
        fromZ,
        toX,
        toZ,
        basementUnlocked,
        basementDoorCol,
        basementDoorRow,
        grid: gridCopy,
        carvedPassable: carvedCopy,
      },
      [gridCopy.buffer, carvedCopy.buffer],
    ).then((res) => {
      const r = res as Extract<ComputeTaskResponse, { type: 'solve_path' }>;
      return { found: r.found, nextX: r.nextX, nextZ: r.nextZ };
    });
  }

  public dispose(): void {
    this.disposed = true;
    for (const p of this.pending.values()) {
      p.reject(new Error('ComputeWorkerPool disposed'));
    }
    this.pending.clear();
    for (const w of this.workers) {
      w.terminate();
    }
    this.workers = [];
    this.workerLoads = [];
  }
}

export function createLutDataTexture(
  pixels: Uint8Array,
  size: number,
  filter: THREE.MagnificationTextureFilter,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = filter;
  tex.minFilter = filter === THREE.LinearFilter ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
  tex.generateMipmaps = filter === THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createFallbackNoisePixels(size: number, seed: number): Uint8Array {
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    let h = Math.imul(i + 1, 374761393) + Math.imul(seed, 668265263);
    h = Math.imul((h ^ (h >>> 13)) | 0, 1274126177);
    const v = ((h ^ (h >>> 16)) >>> 0) & 255;
    const p = i * 4;
    pixels[p] = v;
    pixels[p + 1] = (v * 3 + 71) & 255;
    pixels[p + 2] = v > 246 ? 220 : 0;
    pixels[p + 3] = (v * 7 + 19) & 255;
  }
  return pixels;
}
