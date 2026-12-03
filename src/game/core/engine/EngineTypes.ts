import * as THREE from 'three';
import type { DebugEditorState, SceneObjectRecord } from '../../../types/editor';
import type {
  DeathCause,
  GameSettings,
  HudSnapshot,
  InteractableItem,
  InventoryItemId,
  NoteDocument,
} from '../../../types/game';
import type { DoctorRig3D } from '../../entities/DoctorModel3D';
import { createPlayerArmRig } from '../../entities/hands/PlayerArmRig';
import type { HeldViewmodels } from '../../entities/HeldViewmodels';
import type { ResetWorldInteractableState } from '../../render/RenderProtocol';
import type { CombatEndingState } from '../EngineCombatAndEndings';
import type { HudBuilderState } from '../EngineHudSnapshot';
import type { InteractionSystemState } from '../EngineInteractionSystem';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOpenNote: (note: NoteDocument) => void;
  onToggleMap?: () => void;
  onEditorStateChange?: (state: DebugEditorState) => void;
  onPlayerDied: (elapsedSeconds: number, cause: DeathCause) => void;
  onPlayerEscaped: (elapsedSeconds: number) => void;
}

export type EngineCombinedState = CombatEndingState &
  InteractionSystemState &
  HudBuilderState & {
    flashLensGlow: number;
  };

export function loadSavedZoomLevel(): number {
  try {
    const raw = localStorage.getItem('deadbolt_zoom_level');
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        return Math.max(1.5, Math.min(4.5, Math.round(parsed * 10) / 10));
      }
    }
  } catch {
    // ignore storage failure
  }
  return 1.8;
}

export function createInitialEngineState(settings: GameSettings): EngineCombinedState {
  return {
    powerCut: false,
    electricalPanelBypassed: false,
    hospitalLightsOn: true,
    dieselInstalled: false,
    genBatteryInstalled: false,
    generatorFueled: false,
    hasDiesel: false,
    hasGenBattery: false,
    hasBasementKey: false,
    basementKeyDropped: false,
    basementUnlocked: false,
    hasSafeKey: false,
    safeOpened: false,
    morgueGlassBroken: false,
    planksRemaining: 3,
    hasCrowbar: false,
    hasMasterKey: false,
    hasWeapon: false,
    hasBrokenAxe: false,
    hasWireCutters: false,
    hasBoltCutters: false,
    hasHammer: false,
    hasScrewdriver: false,
    hasFlashlightMod: false,
    hasMap: false,
    activeNavTargetId: null,
    selectedItemId: null,
    selectedSlotIndex: 0,
    eyeCharges: 1,
    eyeVisionActive: false,
    eyeVisionTimer: 0,
    manualZoom: false,
    zoomLevel: loadSavedZoomLevel(),
    wakeUpActive: false,
    wakeUpTimer: 0,
    wakeUpDuration: 4.0,
    wakeUpBlink: 0,
    wakeUpBlurPx: 0,
    targetFps: settings.targetFps,
    vsync: settings.vsync,
    viewmodelUseTimer: 0,
    flashLensGlow: 0,
    crosshairTarget: null,
    crosshairItem: null,
    lockerTransition: null,
    elapsedSeconds: 0,
    statusMessage: null,
    jumpscareActive: false,
    jumpscareTimer: 0,
    electrocuteFlash: false,
    endingMode: 'none',
    endingTimer: 0,
    endingDuration: 2.4,
    exitDoorOpening: false,
    exitDoorAngle: 0,
    shockDeathCause: 'doctor',
    doorShakeImpulse: 0,
    mainSparkOverride: -1,
    hudEmitAccum: 0,
    raycastAccum: 0,
    lastWorkerHitId: null,
    lastWorkerHitPoint: new THREE.Vector3(),
    forceNextWorkerRaycast: false,
    cachedInventoryMask: -1,
    cachedInventory: [],
    potion: {
      activeEffect: 'none',
      effectLabel: '',
      effectHint: '',
      remainingSeconds: 0,
      durationSeconds: 0,
      primerColor: null,
      primerRemainingSeconds: 0,
    },
    carriedItem: null,
    handReachActive: false,
    cachedInputKeys: {
      w: false,
      a: false,
      s: false,
      d: false,
      sprint: false,
      crouch: false,
      lmb: false,
      rmb: false,
      interactE: false,
    },
    cachedPlayerPos: { x: 10.5, z: 7.5, yaw: -Math.PI / 2 },
    cachedNavTarget: null,
    navPathOut: { x: 0, z: 0 },
  };
}

export function buildHeadlessRigStubs(onAnimUpdate: (speed: number, state: string, enraged: boolean) => void): {
  doctorRig: DoctorRig3D;
  heldViewmodels: HeldViewmodels;
} {
  const emptyGrp = () => new THREE.Group();
  const doctorRig: DoctorRig3D = {
    root: emptyGrp(),
    bodyPivot: emptyGrp(),
    headPivot: emptyGrp(),
    jawPivot: emptyGrp(),
    leftArmPivot: emptyGrp(),
    rightArmPivot: emptyGrp(),
    leftLegPivot: emptyGrp(),
    rightLegPivot: emptyGrp(),
    leftKneePivot: emptyGrp(),
    rightKneePivot: emptyGrp(),
    sawBladeMesh: new THREE.Mesh(),
    headlamp: new THREE.SpotLight(),
    headlampHalo: new THREE.Sprite(),
    updateAnimation: (_dt, _t, speed, state, lightEnraged = false) => {
      onAnimUpdate(speed, state, lightEnraged);
    },
    setPerformanceMode: () => {},
    setDifficulty: () => {},
    dispose: () => {},
  };

  const armRig = createPlayerArmRig();
  const dummyGroups: Record<InventoryItemId, THREE.Group> = {
    weapon: emptyGrp(),
    broken_axe: emptyGrp(),
    basement_key: emptyGrp(),
    diesel: emptyGrp(),
    gen_battery: emptyGrp(),
    safe_key: emptyGrp(),
    crowbar: emptyGrp(),
    master_key: emptyGrp(),
    wire_cutters: emptyGrp(),
    bolt_cutters: emptyGrp(),
    hammer: emptyGrp(),
    screwdriver: emptyGrp(),
    flashlight_mod: emptyGrp(),
    hospital_map: emptyGrp(),
  };
  const heldViewmodels: HeldViewmodels = {
    root: emptyGrp(),
    armRig,
    groups: dummyGroups,
    setActive: () => {},
    setPerformanceMode: () => {},
    triggerEquip: () => {},
    updateAnimation: () => {},
    dispose: () => {
      for (let i = 0; i < armRig.disposables.length; i++) {
        armRig.disposables[i].dispose();
      }
    },
  };
  return { doctorRig, heldViewmodels };
}

export function collectWorldInteractableStates(
  interactables: InteractableItem[],
): ResetWorldInteractableState[] {
  return interactables.map((it) => ({
    id: it.id,
    collected: Boolean(it.collected),
    isOpen: Boolean(it.isOpen),
    isLocked: Boolean(it.isLocked),
    lootType: it.lootType,
  }));
}

export function buildInteractableRecordMap(objects: SceneObjectRecord[]): Map<string, SceneObjectRecord> {
  const map = new Map<string, SceneObjectRecord>();
  for (let i = 0; i < objects.length; i++) {
    map.set(objects[i].id, objects[i]);
  }
  return map;
}
