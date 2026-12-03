import type { PbrSlotKey, SceneLayoutData, SurfaceMaterialConfig } from '../../types/editor';
import type {
  DifficultyMode,
  EffectResolutionScale,
  InteractableItem,
  InventoryItemId,
  ShaderQuality,
  TargetFpsOption,
} from '../../types/game';
import type { PvsBakeInputs } from '../world/SceneCuller';

export const FRAME_FLOAT_COUNT = 64;

// Float offsets inside packed frame state buffer
export const F_CAM_X = 0;
export const F_CAM_Y = 1;
export const F_CAM_Z = 2;
export const F_CAM_RX = 3;
export const F_CAM_RY = 4;
export const F_CAM_RZ = 5;
export const F_CAM_FOV = 6;

export const F_FLASH_X = 7;
export const F_FLASH_Y = 8;
export const F_FLASH_Z = 9;
export const F_FLASH_DX = 10;
export const F_FLASH_DY = 11;
export const F_FLASH_DZ = 12;
export const F_FLASH_INTENSITY = 13;
export const F_FLASH_DIST = 14;
export const F_FLASH_ANGLE = 15;
export const F_FLASH_COLOR = 16;
export const F_FLASH_FOG_POWER = 17;

export const F_BOUNCE_X = 18;
export const F_BOUNCE_Y = 19;
export const F_BOUNCE_Z = 20;
export const F_BOUNCE_INTENSITY = 21;
export const F_BOUNCE_COLOR = 22;

export const F_DOC_X = 23;
export const F_DOC_Y = 24;
export const F_DOC_Z = 25;
export const F_DOC_YAW = 26;
export const F_DOC_SPEED = 27;
export const F_DOC_STATE = 28;
export const F_DOC_FLAGS = 29; // bit0=lightEnraged, bit1=visible

export const F_VM_VISIBLE = 30;
export const F_VM_BOB_PHASE = 31;
export const F_VM_FLAGS = 32; // bit0=isMoving, bit1=isSprinting, bit2=isCrouching
export const F_VM_LOOK_DX = 33;
export const F_VM_LOOK_DY = 34;
export const F_VM_SWING = 35;
export const F_VM_USE = 36;

export const F_TIME = 37;
export const F_DT = 38;
export const F_BRIGHTNESS = 39;
export const F_DANGER = 40;
export const F_JUMPSCARE = 41;
export const F_ELECTRO_FLASH = 42;
export const F_THREAT_DIR = 43;
export const F_VHS = 44;
export const F_ZOOM_AMT = 45;
export const F_HALLUCINATION = 46;
export const F_NIGHTMARE_BLOOD = 47;

export const F_WORLD_FLAGS = 48; // bit0=lightsOn, bit1=eyeVision, bit2=powerCut, bit3=genFueled, bit4=basementKeyDropped, bit5=exitDoorOpening, bit6=editorBrightLight
export const F_EXIT_DOOR_ANGLE = 49;
export const F_FOG_DENSITY = 50;
export const F_PLAYER_X = 51;
export const F_PLAYER_Y = 52;
export const F_PLAYER_Z = 53;
export const F_FORCE_RAYCAST = 54;
export const F_SHADER_HIGH = 55;
export const F_MAIN_SPARK_OVERRIDE = 56; // -1 = auto, >=0 = explicit emissiveIntensity
export const F_POTION_MODE = 57; // 0=none, 1=invis_nv, 2=speed, 3=dizziness, 4=disorientation
export const F_POTION_STRENGTH = 58; // 0..1
export const F_VM_REACH = 59; // 0..1 reach animation
export const F_VM_CARRYING = 60; // 1 if carrying physical object
export const F_VM_CARRY_PUSHBACK = 61; // 0..1 arm recoil against wall
export const F_VM_WAKE_UP = 62; // 0..1 waking progress
export const F_FLASH_LENS_GLOW = 63; // 0..1 smooth flashlight filament/lens glow

export const DOCTOR_STATE_CODES = [
  'PATROL',
  'INVESTIGATE',
  'SEARCH',
  'CHASE',
  'STUNNED',
  'DEAD_RESPAWN',
  'REVIVING',
  'OPEN_LOCKER',
  'BREACH_DOOR',
  'BREACH',
  'RESTORE_LIGHTS',
  'JUMPSCARE',
  'CUTSCENE_SLASH',
] as const;

export function encodeDoctorState(state: string): number {
  const idx = DOCTOR_STATE_CODES.indexOf(state as (typeof DOCTOR_STATE_CODES)[number]);
  return idx >= 0 ? idx : 0;
}

export function decodeDoctorState(code: number): string {
  return DOCTOR_STATE_CODES[code] ?? 'PATROL';
}

export interface DecodedPbrWorkerAssetPayload {
  assetId: string;
  slot: PbrSlotKey;
  width: number;
  height: number;
  pixels: Uint8Array;
}

export interface ResetWorldInteractableState {
  id: string;
  collected: boolean;
  isOpen: boolean;
  isLocked: boolean;
  lootType?: InteractableItem['lootType'];
}

export type RenderWorkerCommand =
  | {
      type: 'init';
      canvas: OffscreenCanvas;
      width: number;
      height: number;
      pixelRatio: number;
      difficulty: DifficultyMode;
      shaderQuality: ShaderQuality;
      effectScale: EffectResolutionScale;
      fogDensity: number;
      targetFps: TargetFpsOption;
      vsync: boolean;
      sceneLayoutData: SceneLayoutData;
    }
  | {
      type: 'frame';
      buffer: Float32Array;
    }
  | {
      type: 'setLuts';
      size: number;
      blueNoisePixels: Uint8Array;
      volumetricMistPixels: Uint8Array;
    }
  | {
      type: 'applyPvs';
      generation: number;
      wordsPerCell: number;
      boxCount: number;
      bitset: Uint32Array;
    }
  | {
      type: 'activeSlot';
      itemId: InventoryItemId | null;
    }
  | {
      type: 'doorState';
      id: string;
      isOpen: boolean;
      isLocked: boolean;
      lockTimer: number;
      breachProgress: number;
      targetAngle: number;
      bashShake?: number;
    }
  | {
      type: 'lockerState';
      id: string;
      targetDoorAngle: number;
      doorAutoCloseTimer: number;
    }
  | {
      type: 'cabinetState';
      id: string;
      isOpen: boolean;
      targetOpen: number;
      lootType?: InteractableItem['lootType'];
    }
  | {
      type: 'itemVisible';
      id: string;
      visible: boolean;
      x?: number;
      y?: number;
      z?: number;
    }
  | {
      type: 'morgueGlassBroken';
      broken: boolean;
    }
  | {
      type: 'safeOpened';
      opened: boolean;
    }
  | {
      type: 'generatorState';
      dieselVisible: boolean;
      batteryVisible: boolean;
      fueled: boolean;
      powerCut: boolean;
      panelBypassed?: boolean;
      lightsOn: boolean;
    }
  | {
      type: 'electricalPanelState';
      id: string;
      isOpen: boolean;
      isCut: boolean;
      targetOpen: number;
    }
  | {
      type: 'chainedBarrierState';
      id: string;
      isUnlocked: boolean;
      targetAngle: number;
    }
  | {
      type: 'nailedCrateState';
      id: string;
      isBroken: boolean;
      lootCollected?: boolean;
    }
  | {
      type: 'ventGrateState';
      id: string;
      isOpen: boolean;
      targetAngle: number;
    }
  | {
      type: 'planksRemaining';
      remaining: number;
    }
  | {
      type: 'carriedPropState';
      active: boolean;
      itemType: InventoryItemId | null;
      x: number;
      y: number;
      z: number;
      qx: number;
      qy: number;
      qz: number;
      qw: number;
    }
  | {
      type: 'droppedPropState';
      id: string;
      itemType: InventoryItemId;
      remove?: boolean;
      x: number;
      y: number;
      z: number;
      qx: number;
      qy: number;
      qz: number;
      qw: number;
    }
  | {
      type: 'setSettings';
      shaderQuality: ShaderQuality;
      effectScale: EffectResolutionScale;
      fogDensity: number;
      difficulty: DifficultyMode;
      pixelRatio: number;
      targetFps: TargetFpsOption;
      vsync: boolean;
    }
  | {
      type: 'resize';
      width: number;
      height: number;
      pixelRatio: number;
      effectScale?: EffectResolutionScale;
    }
  | {
      type: 'resetWorld';
      states: ResetWorldInteractableState[];
      initialPlanks: number;
      difficulty: DifficultyMode;
      fogDensity: number;
    }
  | {
      type: 'rebuildLayout';
      sceneLayoutData: SceneLayoutData;
      states: ResetWorldInteractableState[];
      initialPlanks: number;
      difficulty: DifficultyMode;
      fogDensity: number;
    }
  | {
      type: 'setSurfaceMaterials';
      surfaceMaterials: Record<string, SurfaceMaterialConfig>;
      assets: DecodedPbrWorkerAssetPayload[];
    }
  | {
      type: 'setActive';
      active: boolean;
    }
  | {
      type: 'dispose';
    };

export type RenderWorkerOutMsg =
  | {
      type: 'ready';
      isSoftwareGl: boolean;
      bakeTimeMs: number;
      pvsInputs: PvsBakeInputs;
    }
  | {
      type: 'pvsInputs';
      pvsInputs: PvsBakeInputs;
    }
  | {
      type: 'raycastResult';
      hitId: string | null;
      hx: number;
      hy: number;
      hz: number;
    }
  | {
      type: 'perfMetrics';
      fps: number;
      frameMs: number;
      activePooled: number;
      poolCapacity: number;
      effectScale: EffectResolutionScale;
    }
  | {
      type: 'prewarmDone';
    }
  | {
      type: 'contextLost';
    }
  | {
      type: 'contextRestored';
    }
  | {
      type: 'error';
      message: string;
    };
