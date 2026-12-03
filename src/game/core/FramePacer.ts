import type { TargetFpsOption } from '../../types/game';

export interface FramePacerOptions {
  targetFps: TargetFpsOption;
  vsync: boolean;
  maxDeltaSeconds?: number;
}

/**
 * Adaptive frame pacing scheduler supporting both V-Sync (`requestAnimationFrame`)
 * and unlocked / high-refresh modes (60..240 FPS or Unlimited) via low-latency
 * MessageChannel + coarse setTimeout hybrid pacing so CPU usage remains modest
 * without blocking on a fixed 60 Hz tick.
 */
export class FramePacer {
  private targetFps: TargetFpsOption;
  private vsync: boolean;
  private maxDeltaSeconds: number;

  private running = false;
  private callback: ((nowMs: number, dtSeconds: number) => void) | null = null;
  private rafId: number | null = null;
  private timeoutId: ReturnType<typeof setTimeout> | null = null;
  private channel: MessageChannel | null = null;
  private channelPending = false;

  private lastFrameNow = 0;
  private nextDeadlineMs = 0;

  constructor(options: FramePacerOptions) {
    this.targetFps = options.targetFps;
    this.vsync = options.vsync;
    this.maxDeltaSeconds = options.maxDeltaSeconds ?? 0.05;
  }

  public configure(targetFps: TargetFpsOption, vsync: boolean): void {
    const changed = this.targetFps !== targetFps || this.vsync !== vsync;
    this.targetFps = targetFps;
    this.vsync = vsync;
    if (changed && this.running) {
      this.nextDeadlineMs = performance.now();
      this.cancelScheduled();
      this.scheduleNext();
    }
  }

  public getTargetFps(): TargetFpsOption {
    return this.targetFps;
  }

  public isVsyncEnabled(): boolean {
    return this.vsync;
  }

  public start(cb: (nowMs: number, dtSeconds: number) => void): void {
    this.stop();
    this.callback = cb;
    this.running = true;
    const now = performance.now();
    this.lastFrameNow = now;
    this.nextDeadlineMs = now;
    this.scheduleNext();
  }

  public resetClock(): void {
    const now = performance.now();
    this.lastFrameNow = now;
    this.nextDeadlineMs = now;
  }

  public stop(): void {
    this.running = false;
    this.callback = null;
    this.cancelScheduled();
    if (this.channel) {
      this.channel.port1.onmessage = null;
      this.channel.port1.close();
      this.channel.port2.close();
      this.channel = null;
    }
  }

  private cancelScheduled(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this.channelPending = false;
  }

  private getTargetIntervalMs(): number {
    if (this.targetFps <= 0) return 0;
    return 1000 / this.targetFps;
  }

  private ensureChannel(): MessageChannel | null {
    if (this.channel) return this.channel;
    if (typeof MessageChannel !== 'undefined') {
      this.channel = new MessageChannel();
      this.channel.port1.onmessage = () => {
        this.channelPending = false;
        this.onHighRateTick();
      };
      return this.channel;
    }
    return null;
  }

  private scheduleNext(): void {
    if (!this.running) return;

    // When V-Sync is active, lock presentation cadence to display V-Blank via rAF
    // (if targetFps is lower than display Hz, excess V-Blanks are skipped cleanly).
    if (this.vsync && typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame((nowMs) => {
        this.rafId = null;
        this.onVsyncTick(nowMs);
      });
      return;
    }

    // Unlocked or custom FPS cadence (>60Hz / Unlimited)
    const intervalMs = this.getTargetIntervalMs();
    if (intervalMs <= 0) {
      // Unlimited FPS: yield cleanly via MessageChannel micro-macro task (or rAF fallback)
      const ch = this.ensureChannel();
      if (ch && !this.channelPending) {
        this.channelPending = true;
        ch.port2.postMessage(undefined);
      } else {
        this.timeoutId = setTimeout(() => {
          this.timeoutId = null;
          this.onHighRateTick();
        }, 0);
      }
      return;
    }

    const now = performance.now();
    const remaining = this.nextDeadlineMs - now;
    if (remaining > 4.0) {
      // Coarse sleep leaving ~2.5ms margin to hit precise deadline without spin-wait
      this.timeoutId = setTimeout(() => {
        this.timeoutId = null;
        this.onHighRateTick();
      }, Math.max(0, Math.floor(remaining - 2.5)));
    } else if (remaining <= 0.15) {
      const ch = this.ensureChannel();
      if (ch && !this.channelPending) {
        this.channelPending = true;
        ch.port2.postMessage(undefined);
      } else {
        this.timeoutId = setTimeout(() => {
          this.timeoutId = null;
          this.onHighRateTick();
        }, 0);
      }
    } else {
      // Short spin-yield via MessageChannel until exact target deadline
      const ch = this.ensureChannel();
      if (ch && !this.channelPending) {
        this.channelPending = true;
        ch.port2.postMessage(undefined);
      } else {
        this.timeoutId = setTimeout(() => {
          this.timeoutId = null;
          this.onHighRateTick();
        }, 1);
      }
    }
  }

  private onVsyncTick(nowMs: number): void {
    if (!this.running || !this.callback) return;

    const intervalMs = this.getTargetIntervalMs();
    if (intervalMs > 0) {
      const elapsed = nowMs - this.lastFrameNow;
      // Allow 12% jitter margin so 60Hz VSync never skips on a 60Hz monitor (16.6ms vs 16.67ms)
      if (elapsed < intervalMs * 0.86) {
        this.scheduleNext();
        return;
      }
    }

    const rawDt = (nowMs - this.lastFrameNow) / 1000;
    const dt = Math.min(this.maxDeltaSeconds, Math.max(0.0005, rawDt));
    this.lastFrameNow = nowMs;
    this.callback(nowMs, dt);
    this.scheduleNext();
  }

  private onHighRateTick(): void {
    if (!this.running || !this.callback) return;
    const nowMs = performance.now();
    const intervalMs = this.getTargetIntervalMs();

    if (intervalMs > 0 && nowMs + 0.2 < this.nextDeadlineMs) {
      this.scheduleNext();
      return;
    }

    if (intervalMs > 0) {
      // Advance deadline cleanly while preventing spiral-of-death drift on slow frames
      const next = this.nextDeadlineMs + intervalMs;
      this.nextDeadlineMs = nowMs - next > intervalMs * 2 ? nowMs + intervalMs : next;
    } else {
      this.nextDeadlineMs = nowMs;
    }

    const rawDt = (nowMs - this.lastFrameNow) / 1000;
    const dt = Math.min(this.maxDeltaSeconds, Math.max(0.0002, rawDt));
    this.lastFrameNow = nowMs;
    this.callback(nowMs, dt);
    this.scheduleNext();
  }
}

export function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
