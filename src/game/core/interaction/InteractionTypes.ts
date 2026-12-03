import * as THREE from 'three';
import type {
  DeathCause,
  EndingCinematicMode,
  GameSettings,
  HudSnapshot,
  InteractableItem,
  InteractableType,
  InventoryItemId,
  NoteDocument,
  PotionColor,
} from '../../../types/game';
import type { AudioEngine } from '../../audio/AudioEngine';
import type { DoctorAI } from '../../entities/DoctorAI';
import type { PlayerController } from '../../entities/PlayerController';
import type { CollisionSystem } from '../../map/CollisionSystem';
import type { HospitalLayout } from '../../map/HospitalLayout';
import type { PhysicalGrabSystem } from '../../physics/PhysicalGrabSystem';
import type { OffscreenRenderClient } from '../../render/OffscreenRenderClient';
import type { SignalBus } from '../../signals/SignalBus';
import type {
  ChainedBarrier3D,
  Door3D,
  ElectricalPanel3D,
  HospitalGeometryResult,
  Locker3D,
  NailedCrate3D,
  VentGrate3D,
} from '../../world/HospitalGeometryBuilder';
import type { Cabinet3D } from '../../world/PropsAndFurnitureBuilder';

export const MAX_RAY_DIST = 3.6;

export interface LockerTransitionState {
  mode: 'entering' | 'exiting';
  locker: Locker3D;
  timer: number;
  duration: number;
  startX: number;
  startY: number;
  startZ: number;
  startYaw: number;
  startPitch: number;
  frontX: number;
  frontZ: number;
  endX: number;
  endY: number;
  endZ: number;
  endYaw: number;
  endPitch: number;
  spottedInside: boolean;
  doorStageDone: boolean;
}

export interface InteractionSystemState {
  powerCut: boolean;
  electricalPanelBypassed: boolean;
  hospitalLightsOn: boolean;
  dieselInstalled: boolean;
  genBatteryInstalled: boolean;
  generatorFueled: boolean;
  hasDiesel: boolean;
  hasGenBattery: boolean;
  hasBasementKey: boolean;
  basementKeyDropped: boolean;
  basementUnlocked: boolean;
  hasSafeKey: boolean;
  safeOpened: boolean;
  morgueGlassBroken: boolean;
  planksRemaining: number;
  hasCrowbar: boolean;
  hasMasterKey: boolean;
  hasWeapon: boolean;
  hasBrokenAxe: boolean;
  hasWireCutters: boolean;
  hasBoltCutters: boolean;
  hasHammer: boolean;
  hasScrewdriver: boolean;
  hasFlashlightMod: boolean;
  hasMap: boolean;
  selectedItemId: InventoryItemId | null;
  selectedSlotIndex: number;
  eyeCharges: number;
  eyeVisionActive: boolean;
  manualZoom: boolean;
  wakeUpActive: boolean;
  endingMode: EndingCinematicMode;
  endingTimer: number;
  endingDuration: number;
  exitDoorOpening: boolean;
  jumpscareActive: boolean;
  electrocuteFlash: boolean;
  shockDeathCause: DeathCause;
  viewmodelUseTimer: number;
  crosshairTarget: HudSnapshot['crosshairTarget'];
  crosshairItem: InteractableItem | null;
  lockerTransition: LockerTransitionState | null;
  raycastAccum: number;
  lastWorkerHitId: string | null;
  lastWorkerHitPoint: THREE.Vector3;
  forceNextWorkerRaycast: boolean;
}

export interface InteractionContext {
  state: InteractionSystemState;
  player: PlayerController;
  doctor: DoctorAI;
  camera: THREE.PerspectiveCamera;
  layout: HospitalLayout;
  collision: CollisionSystem;
  audio: AudioEngine;
  signals: SignalBus;
  settings: GameSettings;
  physicalGrab: PhysicalGrabSystem;
  worldGeom: HospitalGeometryResult | null;
  isOffscreenActive: boolean;
  editorActive: boolean;
  offscreenClient: OffscreenRenderClient | null;
  interactables: InteractableItem[];
  interactableById: Map<string, InteractableItem>;
  raycaster: THREE.Raycaster;
  rayHits: THREE.Intersection[];
  rayCandidates: THREE.Object3D[];
  tempCollisionOut: { x: number; z: number };
  getSimDoors: () => Map<string, Door3D>;
  getSimLockers: () => Map<string, Locker3D>;
  getSimCabinets: () => Map<string, Cabinet3D>;
  getSimElectricalPanels: () => Map<string, ElectricalPanel3D>;
  getSimChainedBarriers: () => Map<string, ChainedBarrier3D>;
  getSimNailedCrates: () => Map<string, NailedCrate3D>;
  getSimVentGrates: () => Map<string, VentGrate3D>;
  invalidatePathfinder: () => void;
  getActiveCanvas: () => HTMLCanvasElement | null;
  syncInventoryUI: () => void;
  firstInventoryItemId: () => InventoryItemId | null;
  installFlashlightUpgrade: () => void;
  onOpenNote: (note: NoteDocument) => void;
  onToggleMap?: () => void;
  onDrinkPotion: (color: PotionColor, sourceLabel?: string) => void;
  emitNoise: (hudLevel: number, alertRadius: number, x?: number, z?: number, forcePriority?: boolean) => void;
  setStatus: (msg: string, seconds?: number) => void;
  emitHud: () => void;
}

export function isHierarchyVisible(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

export function isRayBlockedByWall(
  origin: THREE.Vector3,
  target: THREE.Vector3,
  collision: CollisionSystem,
): boolean {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const dist = Math.hypot(dx, dy, dz);
  const maxCheck = dist - 0.18;
  if (maxCheck <= 0.2) return false;

  const invDist = 1 / dist;
  const dirX = dx * invDist;
  const dirY = dy * invDist;
  const dirZ = dz * invDist;
  const step = 0.22;
  for (let d = 0.22; d <= maxCheck; d += step) {
    const wx = origin.x + dirX * d;
    const wy = origin.y + dirY * d;
    const wz = origin.z + dirZ * d;
    if (collision.isPointBlockedByWall(wx, wy, wz)) return true;
  }
  return collision.isPointBlockedByWall(
    origin.x + dirX * maxCheck,
    origin.y + dirY * maxCheck,
    origin.z + dirZ * maxCheck,
  );
}

export function mapInteractableToInventoryType(type: InteractableType): InventoryItemId | null {
  switch (type) {
    case 'weapon':
      return 'weapon';
    case 'basement_key':
      return 'basement_key';
    case 'diesel':
      return 'diesel';
    case 'gen_battery':
      return 'gen_battery';
    case 'safe_key':
      return 'safe_key';
    case 'crowbar':
      return 'crowbar';
    case 'master_key':
      return 'master_key';
    case 'wire_cutters':
      return 'wire_cutters';
    case 'bolt_cutters':
      return 'bolt_cutters';
    case 'hammer':
      return 'hammer';
    case 'screwdriver':
      return 'screwdriver';
    case 'upgrade':
      return 'flashlight_mod';
    case 'hospital_map':
      return 'hospital_map';
    default:
      return null;
  }
}

export function inventoryIdToInteractableType(id: InventoryItemId): InteractableType {
  if (id === 'flashlight_mod') return 'upgrade';
  if (id === 'broken_axe') return 'weapon';
  return id;
}

export function grantInventoryFlag(st: InteractionSystemState, id: InventoryItemId): void {
  switch (id) {
    case 'weapon':
      st.hasWeapon = true;
      break;
    case 'broken_axe':
      st.hasBrokenAxe = true;
      break;
    case 'basement_key':
      st.hasBasementKey = true;
      break;
    case 'diesel':
      st.hasDiesel = true;
      break;
    case 'gen_battery':
      st.hasGenBattery = true;
      break;
    case 'safe_key':
      st.hasSafeKey = true;
      break;
    case 'crowbar':
      st.hasCrowbar = true;
      break;
    case 'master_key':
      st.hasMasterKey = true;
      break;
    case 'wire_cutters':
      st.hasWireCutters = true;
      break;
    case 'bolt_cutters':
      st.hasBoltCutters = true;
      break;
    case 'hammer':
      st.hasHammer = true;
      break;
    case 'screwdriver':
      st.hasScrewdriver = true;
      break;
    case 'flashlight_mod':
      st.hasFlashlightMod = true;
      break;
    case 'hospital_map':
      st.hasMap = true;
      break;
  }
}

export function consumeInventoryFlag(st: InteractionSystemState, id: InventoryItemId): void {
  switch (id) {
    case 'weapon':
      st.hasWeapon = false;
      break;
    case 'broken_axe':
      st.hasBrokenAxe = false;
      break;
    case 'basement_key':
      st.hasBasementKey = false;
      break;
    case 'diesel':
      st.hasDiesel = false;
      break;
    case 'gen_battery':
      st.hasGenBattery = false;
      break;
    case 'safe_key':
      st.hasSafeKey = false;
      break;
    case 'crowbar':
      st.hasCrowbar = false;
      break;
    case 'master_key':
      st.hasMasterKey = false;
      break;
    case 'wire_cutters':
      st.hasWireCutters = false;
      break;
    case 'bolt_cutters':
      st.hasBoltCutters = false;
      break;
    case 'hammer':
      st.hasHammer = false;
      break;
    case 'screwdriver':
      st.hasScrewdriver = false;
      break;
    case 'flashlight_mod':
      st.hasFlashlightMod = false;
      break;
    case 'hospital_map':
      st.hasMap = false;
      break;
  }
}

export function getCarryItemLabel(id: InventoryItemId): string {
  const labels: Record<InventoryItemId, string> = {
    weapon: 'Пожарный топор',
    broken_axe: 'Разбитый топор',
    basement_key: 'Ключ от подвала',
    diesel: 'Канистра дизеля',
    gen_battery: 'АКБ генератора',
    safe_key: 'Ключ от сейфа',
    crowbar: 'Лом',
    master_key: 'Мастер-ключ',
    flashlight_mod: 'Оптика МК-II',
    hospital_map: 'Карта корпуса Б',
    wire_cutters: 'Кусачки',
    bolt_cutters: 'Болторез',
    hammer: 'Молоток',
    screwdriver: 'Отвёртка',
  };
  return labels[id];
}
