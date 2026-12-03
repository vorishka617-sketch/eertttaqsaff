import { bakeBlueNoiseLut, bakePvsSlice, bakeVolumetricMistLut } from './ComputeLutBake';
import { solvePathWorker } from './ComputePathSolver';

export type ComputeTaskRequest =
  | {
      taskId: number;
      type: 'bake_shader_lut';
      kind: 'blue_noise' | 'volumetric_mist';
      size: number;
    }
  | {
      taskId: number;
      type: 'bake_pvs_slice';
      generation: number;
      startRow: number;
      endRow: number;
      grid: Uint8Array;
      carved: Uint8Array;
      boxes: Float32Array;
      boxCount: number;
    }
  | {
      taskId: number;
      type: 'solve_path';
      queryId: number;
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      basementUnlocked: boolean;
      basementDoorCol: number;
      basementDoorRow: number;
      grid: Uint8Array;
      carvedPassable: Uint8Array;
    };

export type ComputeTaskResponse =
  | {
      taskId: number;
      type: 'bake_shader_lut';
      kind: 'blue_noise' | 'volumetric_mist';
      size: number;
      pixels: Uint8Array;
    }
  | {
      taskId: number;
      type: 'bake_pvs_slice';
      generation: number;
      startRow: number;
      endRow: number;
      wordsPerCell: number;
      bitset: Uint32Array;
    }
  | {
      taskId: number;
      type: 'solve_path';
      queryId: number;
      found: boolean;
      nextX: number;
      nextZ: number;
    };

self.onmessage = (e: MessageEvent<ComputeTaskRequest>) => {
  const req = e.data;
  if (req.type === 'bake_shader_lut') {
    const pixels =
      req.kind === 'blue_noise' ? bakeBlueNoiseLut(req.size) : bakeVolumetricMistLut(req.size);
    const msg: ComputeTaskResponse = {
      taskId: req.taskId,
      type: 'bake_shader_lut',
      kind: req.kind,
      size: req.size,
      pixels,
    };
    (self as unknown as Worker).postMessage(msg, [pixels.buffer]);
    return;
  }

  if (req.type === 'bake_pvs_slice') {
    const { wordsPerCell, bitset } = bakePvsSlice(
      req.startRow,
      req.endRow,
      req.grid,
      req.carved,
      req.boxes,
      req.boxCount,
    );
    const msg: ComputeTaskResponse = {
      taskId: req.taskId,
      type: 'bake_pvs_slice',
      generation: req.generation,
      startRow: req.startRow,
      endRow: req.endRow,
      wordsPerCell,
      bitset,
    };
    (self as unknown as Worker).postMessage(msg, [bitset.buffer]);
    return;
  }

  if (req.type === 'solve_path') {
    const res = solvePathWorker(req);
    const msg: ComputeTaskResponse = {
      taskId: req.taskId,
      type: 'solve_path',
      queryId: req.queryId,
      found: res.found,
      nextX: res.nextX,
      nextZ: res.nextZ,
    };
    (self as unknown as Worker).postMessage(msg);
  }
};
