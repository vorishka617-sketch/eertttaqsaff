import type { EffectResolutionScale } from '../../types/game';
import type { PvsBakeInputs } from '../world/SceneCuller';
import {
  FRAME_FLOAT_COUNT,
  type RenderWorkerCommand,
  type RenderWorkerOutMsg,
} from './RenderProtocol';

export function supportsOffscreenWebGL2(): boolean {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return false;
  if (
    typeof HTMLCanvasElement === 'undefined' ||
    !('transferControlToOffscreen' in HTMLCanvasElement.prototype)
  ) {
    return false;
  }
  try {
    const probe = new OffscreenCanvas(1, 1);
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export interface OffscreenRenderCallbacks {
  onReady: (isSoftwareGl: boolean, bakeTimeMs: number, pvsInputs: PvsBakeInputs) => void;
  onPvsInputs: (pvsInputs: PvsBakeInputs) => void;
  onRaycastResult: (hitId: string | null, hx: number, hy: number, hz: number) => void;
  onPerfMetrics?: (metrics: {
    fps: number;
    frameMs: number;
    activePooled: number;
    poolCapacity: number;
    effectScale: EffectResolutionScale;
  }) => void;
  onPrewarmDone?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onError: (msg: string) => void;
}

export class OffscreenRenderClient {
  private worker: Worker;
  private disposed = false;
  // Double-buffered scratch array reused on main thread; copied to transferable buffer per frame
  private readonly stagingFrame = new Float32Array(FRAME_FLOAT_COUNT);

  constructor(private callbacks: OffscreenRenderCallbacks) {
    this.worker = new Worker(new URL('./render.worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker.onmessage = (e: MessageEvent<RenderWorkerOutMsg>) => {
      if (this.disposed) return;
      const msg = e.data;
      if (msg.type === 'ready') {
        this.callbacks.onReady(msg.isSoftwareGl, msg.bakeTimeMs, msg.pvsInputs);
      } else if (msg.type === 'pvsInputs') {
        this.callbacks.onPvsInputs(msg.pvsInputs);
      } else if (msg.type === 'raycastResult') {
        this.callbacks.onRaycastResult(msg.hitId, msg.hx, msg.hy, msg.hz);
      } else if (msg.type === 'perfMetrics') {
        this.callbacks.onPerfMetrics?.(msg);
      } else if (msg.type === 'prewarmDone') {
        this.callbacks.onPrewarmDone?.();
      } else if (msg.type === 'contextLost') {
        this.callbacks.onContextLost?.();
      } else if (msg.type === 'contextRestored') {
        this.callbacks.onContextRestored?.();
      } else if (msg.type === 'error') {
        this.callbacks.onError(msg.message);
      }
    };
  }

  public get frameScratch(): Float32Array {
    return this.stagingFrame;
  }

  public sendCommand(cmd: RenderWorkerCommand, transfer?: Transferable[]): void {
    if (this.disposed) return;
    if (transfer && transfer.length > 0) {
      this.worker.postMessage(cmd, transfer);
    } else {
      this.worker.postMessage(cmd);
    }
  }

  public postFrame(): void {
    if (this.disposed) return;
    const copy = new Float32Array(this.stagingFrame);
    this.worker.postMessage({ type: 'frame', buffer: copy } satisfies RenderWorkerCommand, [
      copy.buffer,
    ]);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.worker.postMessage({ type: 'dispose' } satisfies RenderWorkerCommand);
    } catch {
      // Ignore
    }
    this.worker.terminate();
  }
}
