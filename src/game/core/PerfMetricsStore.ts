import type { EffectResolutionScale, TargetFpsOption } from '../../types/game';

export interface PerfTelemetrySnapshot {
  fps: number;
  frameMs: number;
  targetFps: TargetFpsOption;
  vsync: boolean;
  activePooled: number;
  poolCapacity: number;
  mapLoadMs: number;
  effectScale: EffectResolutionScale;
  prewarmed: boolean;
  contextLost: boolean;
  rendererMode: 'offscreen' | 'main' | 'initializing';
}

type Listener = () => void;

class PerfMetricsStoreImpl {
  private snapshot: PerfTelemetrySnapshot = {
    fps: 60,
    frameMs: 16.7,
    targetFps: 120,
    vsync: true,
    activePooled: 0,
    poolCapacity: 0,
    mapLoadMs: 0,
    effectScale: 1.0,
    prewarmed: false,
    contextLost: false,
    rendererMode: 'initializing',
  };

  private readonly listeners = new Set<Listener>();
  private loggedStartup = false;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): PerfTelemetrySnapshot => this.snapshot;

  private notify(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }

  public update(partial: Partial<PerfTelemetrySnapshot>): void {
    let changed = false;
    const next = { ...this.snapshot };
    (Object.keys(partial) as (keyof PerfTelemetrySnapshot)[]).forEach((k) => {
      const val = partial[k];
      if (val !== undefined && next[k] !== val) {
        (next[k] as unknown) = val;
        changed = true;
      }
    });
    if (!changed) return;
    this.snapshot = next;
    this.notify();
  }

  public resetSession(): void {
    this.loggedStartup = false;
    this.snapshot = {
      ...this.snapshot,
      fps: 60,
      frameMs: 16.7,
      prewarmed: false,
      contextLost: false,
      rendererMode: 'initializing',
    };
    this.notify();
  }

  public logStartupSummary(extra?: { cachedTextures?: number; lutsCached?: boolean }): void {
    if (this.loggedStartup) return;
    this.loggedStartup = true;
    const s = this.snapshot;
    console.info(
      `[Hospital3D] Старт готов · Режим: ${s.rendererMode} · Карта: ${s.mapLoadMs.toFixed(1)} мс · Эффекты: ${s.effectScale}x · Пулы: ${s.activePooled}/${s.poolCapacity} · Текстуры (кэш): ${extra?.cachedTextures ?? 0}${extra?.lutsCached ? ' + LUT' : ''}`,
    );
  }
}

export const PerfMetricsStore = new PerfMetricsStoreImpl();
