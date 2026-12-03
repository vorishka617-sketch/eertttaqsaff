export interface ObjectPoolStats {
  active: number;
  pooled: number;
  capacity: number;
}

/**
 * Fixed-overhead reusable object pool eliminating per-frame heap allocations & GC spikes.
 */
export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly activeSet = new Set<T>();
  private readonly factory: () => T;
  private readonly resetFn?: (item: T) => void;
  private readonly maxCapacity: number;

  constructor(
    factory: () => T,
    opts?: {
      initialSize?: number;
      maxCapacity?: number;
      reset?: (item: T) => void;
    },
  ) {
    this.factory = factory;
    this.resetFn = opts?.reset;
    this.maxCapacity = Math.max(1, opts?.maxCapacity ?? 256);

    const initial = Math.min(this.maxCapacity, Math.max(0, opts?.initialSize ?? 0));
    for (let i = 0; i < initial; i++) {
      const item = this.factory();
      this.resetFn?.(item);
      this.items.push(item);
    }
  }

  public acquire(): T | null {
    let item: T;
    if (this.items.length > 0) {
      item = this.items.pop()!;
    } else if (this.activeSet.size < this.maxCapacity) {
      item = this.factory();
    } else {
      return null;
    }
    this.resetFn?.(item);
    this.activeSet.add(item);
    return item;
  }

  public release(item: T): void {
    if (!this.activeSet.delete(item)) return;
    this.resetFn?.(item);
    this.items.push(item);
  }

  public releaseAll(): void {
    if (this.activeSet.size === 0) return;
    for (const item of this.activeSet) {
      this.resetFn?.(item);
      this.items.push(item);
    }
    this.activeSet.clear();
  }

  public forEachActive(cb: (item: T) => void): void {
    for (const item of this.activeSet) {
      cb(item);
    }
  }

  public get activeCount(): number {
    return this.activeSet.size;
  }

  public get pooledCount(): number {
    return this.items.length;
  }

  public get totalAllocated(): number {
    return this.activeSet.size + this.items.length;
  }

  public getStats(): ObjectPoolStats {
    return {
      active: this.activeSet.size,
      pooled: this.items.length,
      capacity: this.maxCapacity,
    };
  }
}
