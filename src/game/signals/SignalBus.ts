import type { DeathCause, DoctorAIState, InventoryItemId } from '../../types/game';

export interface GameSignalMap {
  'status:message': { text: string };
  'doctor:striked': { x: number; y: number; z: number; droppedBasementKey: boolean };
  'doctor:respawned': { x: number; y: number; z: number };
  'doctor:enraged': { speech: string };
  'doctor:state_changed': { from: DoctorAIState; to: DoctorAIState };
  'doctor:restore_lights': { restored: boolean };
  'axe:broken': { brokeAtX: number; brokeAtZ: number };
  'glass:shattered': { id: string };
  'basement:unlocked': { id: string };
  'safe:opened': { id: string };
  'generator:fueled': { hasDiesel: boolean; hasBattery: boolean; ready: boolean };
  'power:cut': { cut: boolean };
  'lights:toggled': { lightsOn: boolean; byDoctor: boolean };
  'door:locked': { doorId: string; locked: boolean };
  'door:breached': { doorId: string };
  'cabinet:opened': { id: string; lootLabel: string | null };
  'locker:changed': { hiding: boolean; lockerId: string | null };
  'ending:started': { mode: 'escape' | 'death'; cause: DeathCause };
  'ending:finished': { outcome: 'ESCAPED' | 'DEAD'; cause: DeathCause; elapsedSeconds: number };
  'item:grabbed': { id: string; itemType: InventoryItemId; label: string };
  'item:stowed': { id: string; itemType: InventoryItemId; label: string };
  'item:dropped': { id: string; itemType: InventoryItemId; x: number; y: number; z: number; impactSpeed: number };
  'item:collided': { id: string; itemType: InventoryItemId; strength: number; x: number; y: number; z: number };
}

export interface CachedSignalEntry<K extends keyof GameSignalMap = keyof GameSignalMap> {
  event: K;
  payload: GameSignalMap[K];
  timestampMs: number;
}

type SignalHandler<T> = (payload: T) => void;

const STATEFUL_DEDUPE_EVENTS = new Set<keyof GameSignalMap>([
  'doctor:state_changed',
  'doctor:restore_lights',
  'power:cut',
  'lights:toggled',
  'locker:changed',
]);

const COOLDOWN_MS_BY_EVENT: Partial<Record<keyof GameSignalMap, number>> = {
  'status:message': 120,
  'doctor:enraged': 650,
};

function shallowEqualPayload(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const recA = a as Record<string, unknown>;
  const recB = b as Record<string, unknown>;
  const keysA = Object.keys(recA);
  const keysB = Object.keys(recB);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const k = keysA[i];
    if (recA[k] !== recB[k]) return false;
  }
  return true;
}

export class SignalBus {
  private listeners = new Map<keyof GameSignalMap, Set<SignalHandler<unknown>>>();
  private stateCache = new Map<keyof GameSignalMap, CachedSignalEntry>();
  private recentHistory: CachedSignalEntry[] = [];
  private readonly maxHistory = 64;

  public on<K extends keyof GameSignalMap>(
    event: K,
    handler: SignalHandler<GameSignalMap[K]>,
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as SignalHandler<unknown>);
    return () => {
      set?.delete(handler as SignalHandler<unknown>);
    };
  }

  public emit<K extends keyof GameSignalMap>(event: K, payload: GameSignalMap[K]): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cached = this.stateCache.get(event);

    // Deduplicate identical consecutive state-transition signals
    if (STATEFUL_DEDUPE_EVENTS.has(event) && cached && shallowEqualPayload(cached.payload, payload)) {
      return;
    }

    // Throttle identical bursty UI/toast signals within cooldown window
    const cooldown = COOLDOWN_MS_BY_EVENT[event];
    if (
      cooldown !== undefined &&
      cached &&
      now - cached.timestampMs < cooldown &&
      shallowEqualPayload(cached.payload, payload)
    ) {
      return;
    }

    const entry: CachedSignalEntry<K> = { event, payload, timestampMs: now };
    this.stateCache.set(event, entry);

    if (this.recentHistory.length >= this.maxHistory) {
      this.recentHistory.shift();
    }
    this.recentHistory.push(entry);

    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => {
      (fn as SignalHandler<GameSignalMap[K]>)(payload);
    });
  }

  public getCached<K extends keyof GameSignalMap>(event: K): GameSignalMap[K] | undefined {
    return this.stateCache.get(event)?.payload as GameSignalMap[K] | undefined;
  }

  public getRecentEvents(): readonly CachedSignalEntry[] {
    return this.recentHistory;
  }

  public resetCache(): void {
    this.stateCache.clear();
    this.recentHistory.length = 0;
  }

  public clear(): void {
    this.listeners.clear();
    this.resetCache();
  }
}
