import * as THREE from 'three';
import type { InventoryItemId } from '../../types/game';
import { createPlayerArmRig, type PlayerArmRig } from './hands/PlayerArmRig';
import { PlayerHandAnimator } from './hands/PlayerHandAnimator';
import { SharedItemModelFactory } from './items/ItemFactory';

export interface ViewmodelAnimState {
  dt: number;
  timeAccum: number;
  headBobPhase: number;
  isMoving: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  swingProgress: number; // 0 = idle, 0..1 = active strike / pry
  useProgress: number; // 0 = idle, 0..1 = key turn / install / inspect
  reachProgress?: number; // 0 = idle, 0..1 = arm reaching for grab
  flashlightOn?: boolean;
  flashlightGlow?: number;
  carryingPhysics?: boolean;
  carryPushback?: number;
  wakeUpProgress?: number;
}

export interface HeldViewmodels {
  root: THREE.Group;
  armRig: PlayerArmRig;
  groups: Record<InventoryItemId, THREE.Group>;
  setActive: (id: InventoryItemId | null) => void;
  setPerformanceMode: (perf: boolean) => void;
  triggerEquip: () => void;
  updateAnimation: (state: ViewmodelAnimState) => void;
  dispose: () => void;
}

const INVENTORY_IDS: InventoryItemId[] = [
  'weapon',
  'broken_axe',
  'basement_key',
  'diesel',
  'gen_battery',
  'safe_key',
  'crowbar',
  'master_key',
  'flashlight_mod',
  'hospital_map',
  'wire_cutters',
  'bolt_cutters',
  'hammer',
  'screwdriver',
];

export function buildHeldViewmodels(): HeldViewmodels {
  const root = new THREE.Group();
  const armRig = createPlayerArmRig();
  const itemFactory = new SharedItemModelFactory();
  const animator = new PlayerHandAnimator();

  root.add(armRig.left.shoulder, armRig.right.shoulder);

  // Subtle close-range hand rim light (< 0.95m) so fingers & held tools remain legible in dark rooms
  const handLight = new THREE.PointLight(0xdce6e0, 0.52, 0.95, 2.0);
  handLight.position.set(0.08, -0.08, -0.22);
  root.add(handLight);

  const groups = {} as Record<InventoryItemId, THREE.Group>;
  for (let i = 0; i < INVENTORY_IDS.length; i++) {
    const id = INVENTORY_IDS[i];
    const { group } = itemFactory.build(id, 'viewmodel');
    group.visible = false;
    armRig.right.mount.add(group);
    groups[id] = group;
  }

  let activeId: InventoryItemId | null = null;

  return {
    root,
    armRig,
    groups,
    setActive: (id) => {
      if (id !== activeId && id !== null) {
        animator.triggerEquip();
      }
      activeId = id;
      for (let i = 0; i < INVENTORY_IDS.length; i++) {
        const k = INVENTORY_IDS[i];
        groups[k].visible = k === id;
      }
    },
    setPerformanceMode: (perf) => {
      handLight.visible = !perf;
    },
    triggerEquip: () => {
      if (activeId !== null) animator.triggerEquip();
    },
    updateAnimation: (state) => {
      animator.update(armRig, {
        dt: state.dt,
        timeAccum: state.timeAccum,
        headBobPhase: state.headBobPhase,
        isMoving: state.isMoving,
        isSprinting: state.isSprinting,
        isCrouching: state.isCrouching,
        lookDeltaX: state.lookDeltaX,
        lookDeltaY: state.lookDeltaY,
        swingProgress: state.swingProgress,
        useProgress: state.useProgress,
        reachProgress: state.reachProgress ?? 0,
        flashlightOn: state.flashlightOn ?? true,
        flashlightGlow: state.flashlightGlow ?? (state.flashlightOn === false ? 0 : 1),
        activeId: state.carryingPhysics ? null : activeId,
        carryingPhysics: Boolean(state.carryingPhysics),
        carryPushback: state.carryPushback ?? 0,
        wakeUpProgress: state.wakeUpProgress ?? 1,
      });
    },
    dispose: () => {
      itemFactory.dispose();
      for (let i = 0; i < armRig.disposables.length; i++) {
        armRig.disposables[i].dispose();
      }
    },
  };
}
