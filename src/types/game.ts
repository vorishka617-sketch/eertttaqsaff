export type GameScreenState = 'MENU' | 'PLAYING' | 'PAUSED' | 'DEAD' | 'ESCAPED';

export type DifficultyMode = 'normal' | 'nightmare';
export type ShaderQuality = 'high' | 'performance';
export type EffectResolutionScale = 0.5 | 0.75 | 1.0;
export type TargetFpsOption = 60 | 90 | 120 | 144 | 160 | 180 | 240 | 0; // 0 = Unlimited
export type UiPreset = 'pc' | 'mobile';
export type FloorLevel = 'upper' | 'stairs' | 'basement';
export type LanguageCode = 'ru' | 'en';

export const TARGET_FPS_OPTIONS: { value: TargetFpsOption; label: string }[] = [
  { value: 60, label: '60 FPS' },
  { value: 90, label: '90 FPS' },
  { value: 120, label: '120 FPS' },
  { value: 144, label: '144 FPS' },
  { value: 160, label: '160 FPS' },
  { value: 180, label: '180 FPS' },
  { value: 240, label: '240 FPS' },
  { value: 0, label: 'Без лимита' },
];

export type DoctorAIState =
  | 'PATROL'
  | 'INVESTIGATE'
  | 'CHASE'
  | 'SEARCH'
  | 'OPEN_LOCKER'
  | 'RESTORE_LIGHTS'
  | 'JUMPSCARE'
  | 'DEAD_RESPAWN'
  | 'REVIVING';

export type DeathCause = 'doctor' | 'electrocuted';
export type EndingCinematicMode = 'none' | 'escape_walk' | 'death_saw' | 'death_shock';

export interface GameSettings {
  masterVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  brightness: number; // default 4.5x (2.0..10.0) - calibrated moody dark horror
  fogDensity: number; // default 0.022
  lookSensitivity: number;
  shaderQuality: ShaderQuality;
  effectScale: EffectResolutionScale;
  targetFps: TargetFpsOption;
  vsync: boolean;
  uiPreset: UiPreset;
  vibration: boolean;
  difficulty: DifficultyMode;
}

const IS_MOBILE_DEVICE =
  typeof window !== 'undefined' &&
  (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    window.matchMedia('(pointer: coarse)').matches);

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.85,
  ambientVolume: 0.82,
  sfxVolume: 0.92,
  brightness: 4.5,
  fogDensity: 0.022,
  lookSensitivity: 1.0,
  shaderQuality: IS_MOBILE_DEVICE ? 'performance' : 'high',
  effectScale: IS_MOBILE_DEVICE ? 0.75 : 1.0,
  targetFps: IS_MOBILE_DEVICE ? 60 : 120,
  vsync: true,
  uiPreset: IS_MOBILE_DEVICE ? 'mobile' : 'pc',
  vibration: true,
  difficulty: 'normal',
};

export type InteractableType =
  | 'crowbar'
  | 'master_key'
  | 'basement_key'
  | 'safe_key'
  | 'diesel'
  | 'gen_battery'
  | 'weapon'
  | 'wire_cutters'
  | 'bolt_cutters'
  | 'hammer'
  | 'screwdriver'
  | 'electrical_panel'
  | 'chained_barrier'
  | 'nailed_crate'
  | 'vent_grate'
  | 'morgue_glass'
  | 'basement_door'
  | 'generator_power'
  | 'generator_lights'
  | 'safe_box'
  | 'cabinet'
  | 'upgrade'
  | 'eye'
  | 'battery'
  | 'blue_potion'
  | 'black_potion'
  | 'locker'
  | 'door'
  | 'note'
  | 'hospital_map'
  | 'creaking_floor'
  | 'decor'
  | 'exit';

export type PickupSoundKind = 'heavy' | 'key' | 'paper' | 'eye' | 'tech';

export type PotionColor = 'blue' | 'black';

export type PotionEffectType =
  | 'none'
  | 'invisibility_nv'
  | 'speed'
  | 'dizziness'
  | 'disorientation';

export interface PotionHudStatus {
  activeEffect: PotionEffectType;
  effectLabel: string;
  effectHint: string;
  remainingSeconds: number;
  durationSeconds: number;
  primerColor: PotionColor | null;
  primerRemainingSeconds: number;
}

export type InventoryItemId =
  | 'weapon'
  | 'broken_axe'
  | 'basement_key'
  | 'diesel'
  | 'gen_battery'
  | 'safe_key'
  | 'crowbar'
  | 'master_key'
  | 'flashlight_mod'
  | 'hospital_map'
  | 'wire_cutters'
  | 'bolt_cutters'
  | 'hammer'
  | 'screwdriver';

export interface MapDestination {
  id: string;
  name: string;
  subtitle: string;
  floor: 'upper' | 'basement';
  x: number;
  z: number;
}

export interface InventorySlotItem {
  id: InventoryItemId;
  name: string;
  description: string;
  usesLeft?: number;
}

export interface InteractableItem {
  id: string;
  type: InteractableType;
  label: string;
  sublabel?: string;
  x: number; // world X in meters
  y?: number; // base world Y (0 upper, -3.4 basement)
  z: number; // world Z in meters
  facingAngle?: number;
  collected?: boolean;
  isOpen?: boolean;
  isLocked?: boolean;
  lootType?:
    | 'battery'
    | 'diesel'
    | 'gen_battery'
    | 'eye'
    | 'weapon'
    | 'broken_axe'
    | 'crowbar'
    | 'wire_cutters'
    | 'bolt_cutters'
    | 'hammer'
    | 'screwdriver'
    | 'basement_key'
    | 'safe_key'
    | 'master_key'
    | 'flashlight_mod'
    | 'blue_potion'
    | 'black_potion'
    | 'hospital_map'
    | 'note'
    | 'empty';
  noteTitle?: string;
  noteBody?: string;
  noteAuthor?: string;
}

export interface HudSnapshot {
  battery: number;
  flashlightOn: boolean;
  flashlightUpgraded: boolean;
  flashlightRecharging: boolean;
  stamina: number;
  noiseLevel: number;
  zoneName: string;
  floorLevel: FloorLevel;
  doctorBearing: number; // -1 (left) .. 0 (front) .. +1 (right)
  powerCut: boolean;
  hospitalLightsOn: boolean;
  lightsRestoreSeconds: number;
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
  electricalPanelBypassed: boolean;
  hasMap: boolean;
  navTarget: {
    id: string;
    name: string;
    floor: 'upper' | 'basement';
    distanceMeters: number;
    arrowAngleRad: number;
  } | null;
  playerPos: {
    x: number;
    z: number;
    yaw: number;
  };
  eyeCharges: number;
  eyeVisionActive: boolean;
  eyeVisionSeconds: number;
  zoomActive: boolean;
  zoomLevel: number;
  doorBreachSeconds: number;
  isCrouching: boolean;
  wakeUpActive: boolean;
  wakeUpProgress: number; // 0..1
  wakeUpBlink: number; // 0..1 eyelid closure
  wakeUpBlurPx: number;
  targetFps: TargetFpsOption;
  vsync: boolean;
  doctorLightEnraged: boolean;
  doctorEnragedSpeech: string | null;
  inventory: InventorySlotItem[];
  selectedItemId: InventoryItemId | null;
  selectedSlotIndex: number;
  canStrikeDoctor: boolean;
  doctorRespawnSeconds: number;
  questTitle: string;
  questHint: string;
  doctorDistance: number;
  doctorState: DoctorAIState;
  isHiding: boolean;
  crosshairTarget: {
    id: string;
    type: InteractableType;
    label: string;
    actionText: string;
    isDoorOpen?: boolean;
    isDoorLocked?: boolean;
    doorLockSeconds?: number;
  } | null;
  elapsedSeconds: number;
  dangerLevel: number; // 0..1
  statusMessage: string | null;
  jumpscareActive: boolean;
  electrocuteFlash: boolean;
  endingMode: EndingCinematicMode;
  endingProgress: number;
  pointerLocked: boolean;
  bakeTimeMs: number;
  potion: PotionHudStatus;
  carriedItem: {
    id: string;
    type: InventoryItemId;
    label: string;
    isBlockedByObstacle: boolean;
    weightKg: number;
  } | null;
  handReachActive: boolean;
  inputKeys: {
    w: boolean;
    a: boolean;
    s: boolean;
    d: boolean;
    sprint: boolean;
    crouch: boolean;
    lmb: boolean;
    rmb: boolean;
    interactE: boolean;
  };
}

export interface NoteDocument {
  id: string;
  title: string;
  author: string;
  body: string;
}

export interface TouchInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  crouch: boolean;
}
