import { updateCrosshairRaycast } from './interaction/CrosshairRaycast';
import {
  startLockerEnter,
  startLockerExit,
  toggleDoorLock,
  toggleStandardDoor,
  updateLockerTransition,
} from './interaction/DoorLockerHandlers';
import {
  isRayBlockedByWall,
  MAX_RAY_DIST,
  type InteractionContext,
  type InteractionSystemState,
  type LockerTransitionState,
} from './interaction/InteractionTypes';
import {
  handleDirectItemPickup,
  triggerGrabOrDrop,
  triggerStowCarried,
} from './interaction/PickupGrabHandlers';
import {
  grantLootFromContainer,
  handleChainedBarrierInteraction,
  handleElectricalPanelInteraction,
  handleExitInteraction,
  handleGeneratorInteraction,
  handleMorgueGlassInteraction,
  handleNailedCrateInteraction,
  handleSafeBoxInteraction,
  handleVentGrateInteraction,
} from './interaction/QuestToolHandlers';

export {
  isRayBlockedByWall,
  MAX_RAY_DIST,
  toggleDoorLock,
  toggleStandardDoor,
  triggerGrabOrDrop,
  triggerStowCarried,
  updateCrosshairRaycast,
  updateLockerTransition,
  type InteractionContext,
  type InteractionSystemState,
  type LockerTransitionState,
};

export function triggerInteract(ctx: InteractionContext): void {
  const st = ctx.state;
  if (
    st.wakeUpActive ||
    st.endingMode !== 'none' ||
    st.jumpscareActive ||
    st.eyeVisionActive ||
    st.lockerTransition
  ) {
    return;
  }
  ctx.audio.unlockAndStartAmbient(false);

  if (ctx.player.isHiding && ctx.player.hidingLocker) {
    startLockerExit(ctx, ctx.player.hidingLocker);
    return;
  }

  updateCrosshairRaycast(ctx, true);
  const item = st.crosshairItem;
  if (!item) {
    if (st.hasFlashlightMod && st.selectedItemId === 'flashlight_mod') {
      ctx.installFlashlightUpgrade();
    } else if (st.hasMap && st.selectedItemId === 'hospital_map') {
      ctx.onToggleMap?.();
    }
    return;
  }

  if (item.type === 'locker') {
    const l = ctx.getSimLockers().get(item.id);
    if (l) startLockerEnter(ctx, l);
    return;
  }

  if (item.type === 'basement_door') {
    const door = ctx.getSimDoors().get(item.id);
    if (!door) return;
    if (!st.basementUnlocked) {
      if (!st.hasBasementKey) {
        ctx.audio.playLockedRattle();
        ctx.emitNoise(0.46, 7.2, item.x, item.z);
        ctx.setStatus(
          'Подвал заперт! Оглушите Г. Морозова Алексеевича топором [ЛКМ], чтобы выбить Ключ от подвала.',
          3.6,
        );
        return;
      }
      st.basementUnlocked = true;
      door.isLocked = false;
      item.isLocked = false;
      door.isOpen = true;
      item.isOpen = true;
      door.targetAngle = Math.PI * 0.48;
      door.padlockSwingVel += 2.6;
      ctx.layout.setDoorOpen(door.col, door.row, true, door.id);
      door.lockLedMat.color.setHex(0x22c55e);
      door.lockLedMat.emissive.setHex(0x16a34a);
      ctx.offscreenClient?.sendCommand({
        type: 'doorState',
        id: door.id,
        isOpen: true,
        isLocked: false,
        lockTimer: 0,
        breachProgress: 0,
        targetAngle: door.targetAngle,
      });
      st.viewmodelUseTimer = 0.36;
      ctx.audio.playSafeOpen();
      ctx.emitNoise(0.68, 12.0, item.x, item.z, true);
      ctx.signals.emit('basement:unlocked', { id: door.id });
      ctx.setStatus('Подвал (-3.4м) отперт! Спускайтесь по лестнице к Генератору и Сейфу.', 3.6);
    } else {
      toggleStandardDoor(ctx, door, item);
    }
    return;
  }

  if (item.type === 'door') {
    const door = ctx.getSimDoors().get(item.id);
    if (!door) return;
    if (door.isLocked) {
      ctx.audio.playLockedRattle();
      door.padlockSwingVel += 1.4;
      ctx.emitNoise(0.46, 7.2, item.x, item.z);
      ctx.setStatus('Замок закрыт! Нажмите [R], чтобы открыть навесной замок.', 2.2);
      return;
    }
    toggleStandardDoor(ctx, door, item);
    return;
  }

  if (item.type === 'cabinet') {
    const cab = ctx.getSimCabinets().get(item.id);
    if (!cab) return;
    item.isOpen = !item.isOpen;
    cab.targetOpen = item.isOpen ? 1 : 0;
    ctx.offscreenClient?.sendCommand({
      type: 'cabinetState',
      id: item.id,
      isOpen: item.isOpen,
      targetOpen: cab.targetOpen,
    });
    ctx.audio.playCabinetOpen(item.isOpen);
    ctx.emitNoise(0.48, 7.8, item.x, item.z);
    if (item.isOpen && !item.collected) {
      item.collected = true;
      if (cab.lootMesh) cab.lootMesh.visible = false;
      ctx.offscreenClient?.sendCommand({
        type: 'cabinetState',
        id: item.id,
        isOpen: item.isOpen,
        targetOpen: cab.targetOpen,
        lootType: 'empty',
      });
      grantLootFromContainer(ctx, item, 'cabinet');
    }
    return;
  }

  if (item.type === 'electrical_panel') {
    handleElectricalPanelInteraction(ctx, item);
    return;
  }
  if (item.type === 'chained_barrier') {
    handleChainedBarrierInteraction(ctx, item);
    return;
  }
  if (item.type === 'nailed_crate') {
    handleNailedCrateInteraction(ctx, item);
    return;
  }
  if (item.type === 'vent_grate') {
    handleVentGrateInteraction(ctx, item);
    return;
  }
  if (item.type === 'morgue_glass') {
    handleMorgueGlassInteraction(ctx, item);
    return;
  }
  if (item.type === 'safe_box') {
    handleSafeBoxInteraction(ctx, item);
    return;
  }
  if (item.type === 'generator_power' || item.type === 'generator_lights') {
    handleGeneratorInteraction(ctx, item.type === 'generator_lights');
    return;
  }
  if (item.type === 'exit') {
    handleExitInteraction(ctx, item);
    return;
  }

  handleDirectItemPickup(ctx, item);
}
