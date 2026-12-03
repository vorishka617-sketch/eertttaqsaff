import * as THREE from 'three';
import type { InteractableItem, InventoryItemId } from '../../../types/game';
import { updateCrosshairRaycast } from './CrosshairRaycast';
import {
  consumeInventoryFlag,
  getCarryItemLabel,
  grantInventoryFlag,
  inventoryIdToInteractableType,
  mapInteractableToInventoryType,
  type InteractionContext,
} from './InteractionTypes';

const TEMP_FWD = new THREE.Vector3();

function hideWorldAndDroppedItem(ctx: InteractionContext, item: InteractableItem): void {
  item.collected = true;
  const mesh = ctx.worldGeom?.interactableMeshes.get(item.id);
  if (mesh) mesh.visible = false;
  ctx.offscreenClient?.sendCommand({ type: 'itemVisible', id: item.id, visible: false });
  ctx.physicalGrab.removeDroppedByItemId(item.id);
  const droppedInv = mapInteractableToInventoryType(item.type) ?? (item.lootType as InventoryItemId) ?? 'weapon';
  ctx.offscreenClient?.sendCommand({
    type: 'droppedPropState',
    id: item.id,
    itemType: droppedInv,
    remove: true,
    x: 0,
    y: 0,
    z: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
  });
}

export function handleDirectItemPickup(ctx: InteractionContext, item: InteractableItem): boolean {
  const st = ctx.state;

  if (item.type === 'eye') {
    hideWorldAndDroppedItem(ctx, item);
    st.eyeCharges++;
    ctx.audio.playPickup('eye');
    return true;
  }

  if (item.type === 'battery') {
    hideWorldAndDroppedItem(ctx, item);
    ctx.player.battery = Math.min(100, ctx.player.battery + 40);
    ctx.audio.playPickup('tech');
    return true;
  }

  if (item.type === 'blue_potion' || item.type === 'black_potion') {
    hideWorldAndDroppedItem(ctx, item);
    ctx.onDrinkPotion(item.type === 'blue_potion' ? 'blue' : 'black');
    return true;
  }

  if (item.type === 'note' || item.type === 'decor') {
    ctx.audio.playPickup('paper');
    ctx.onOpenNote({
      id: item.id,
      title: item.noteTitle ?? item.label,
      author: item.noteAuthor ?? (item.type === 'decor' ? 'Осмотр' : 'Архив'),
      body: item.noteBody ?? item.sublabel ?? '',
    });
    return true;
  }

  const invId =
    item.lootType === 'broken_axe'
      ? 'broken_axe'
      : mapInteractableToInventoryType(item.type);
  if (!invId) return false;

  hideWorldAndDroppedItem(ctx, item);
  grantInventoryFlag(st, invId);
  st.selectedItemId = invId;
  ctx.syncInventoryUI();
  st.viewmodelUseTimer = 0.36;

  if (invId === 'hospital_map' || invId === 'flashlight_mod' || invId === 'screwdriver' || invId === 'gen_battery') {
    ctx.audio.playPickup(invId === 'hospital_map' ? 'paper' : 'tech');
  } else if (invId === 'basement_key' || invId === 'safe_key' || invId === 'master_key') {
    ctx.audio.playPickup('key');
  } else {
    ctx.audio.playPickup('heavy');
  }

  if (invId === 'weapon') {
    ctx.setStatus('Пожарный топор взят! Ударьте врача [ЛКМ], чтобы забрать Ключ от подвала.', 3.4);
  } else if (invId === 'basement_key') {
    ctx.setStatus('Ключ от подвала подобран! Идите к юго-восточной двери подвала.', 3.2);
  } else if (invId === 'wire_cutters') {
    ctx.setStatus('Диэлектрические кусачки взяты! Перекусите кабель в Электрощитовой.', 3.4);
  } else if (invId === 'bolt_cutters') {
    ctx.setStatus('Болторез взят! Перекусите цепи на Палате буйных и в Котельной.', 3.4);
  } else if (invId === 'hammer') {
    ctx.setStatus('Слесарный молоток взят! Им можно разбивать заколоченные ящики.', 3.2);
  } else if (invId === 'screwdriver') {
    ctx.setStatus('Крестовая отвёртка взята! Открывает кожух щитка и вентиляцию.', 3.4);
  } else if (invId === 'crowbar') {
    ctx.setStatus('Лом взят! Им срываются доски на Главной двери.', 2.8);
  } else if (invId === 'flashlight_mod') {
    ctx.setStatus('Модуль «Оптика МК-II» в руках! Нажмите [ПКМ] или [E], чтобы установить.', 3.8);
  } else if (invId === 'hospital_map') {
    ctx.setStatus('Карта корпуса Б взята! Нажмите [E / ПКМ / M], чтобы открыть план.', 4.0);
  } else {
    ctx.setStatus(`Подобрано: ${getCarryItemLabel(invId)}`, 2.6);
  }
  ctx.emitHud();
  return true;
}

export function triggerGrabOrDrop(ctx: InteractionContext): void {
  const st = ctx.state;
  if (
    st.wakeUpActive ||
    st.endingMode !== 'none' ||
    st.jumpscareActive ||
    st.eyeVisionActive ||
    st.lockerTransition ||
    ctx.player.isHiding
  ) {
    return;
  }
  ctx.audio.unlockAndStartAmbient(false);
  ctx.camera.getWorldDirection(TEMP_FWD);

  const carried = ctx.physicalGrab.getCarried();
  if (carried) {
    const dropped = ctx.physicalGrab.releaseCarried(TEMP_FWD);
    ctx.offscreenClient?.sendCommand({
      type: 'carriedPropState',
      active: false,
      itemType: null,
      x: 0,
      y: 0,
      z: 0,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
    });
    if (dropped) {
      ctx.offscreenClient?.sendCommand({
        type: 'droppedPropState',
        id: dropped.item.id,
        itemType: dropped.itemType,
        x: dropped.position.x,
        y: dropped.position.y,
        z: dropped.position.z,
        qx: dropped.quaternion.x,
        qy: dropped.quaternion.y,
        qz: dropped.quaternion.z,
        qw: dropped.quaternion.w,
      });
      ctx.setStatus(`Выпустили из рук: ${getCarryItemLabel(dropped.itemType)}`, 2.0);
    }
    ctx.emitHud();
    return;
  }

  updateCrosshairRaycast(ctx, true);
  const item = st.crosshairItem;
  if (item) {
    const invType =
      item.lootType === 'broken_axe' ? 'broken_axe' : mapInteractableToInventoryType(item.type);
    if (invType) {
      const startPos = new THREE.Vector3(item.x, (item.y ?? 0) + 0.55, item.z);
      const droppedExisting = ctx.physicalGrab.getDroppedBodies().find((b) => b.item.id === item.id);
      if (droppedExisting) {
        startPos.copy(droppedExisting.position);
      }
      const itemForGrab = droppedExisting ? droppedExisting.item : item;
      const itemToGrab: InteractableItem =
        itemForGrab.type === invType ? itemForGrab : { ...itemForGrab, type: inventoryIdToInteractableType(invType), lootType: invType };
      if (ctx.physicalGrab.grabWorldItem(itemToGrab, startPos, ctx.camera.quaternion)) {
        hideWorldAndDroppedItem(ctx, item);
        ctx.setStatus(`В руках: ${getCarryItemLabel(invType)} · [Q] в слот · [G] бросить`, 3.0);
        updateCrosshairRaycast(ctx, true);
        ctx.emitHud();
        return;
      }
    }
  }

  // If aiming at nothing grabbable, pull active selected inventory item into physical drop
  if (st.selectedItemId) {
    const activeId = st.selectedItemId;
    consumeInventoryFlag(st, activeId);
    const virtualItem: InteractableItem = {
      id: `dropped_${activeId}_${Date.now()}`,
      type: inventoryIdToInteractableType(activeId),
      label: getCarryItemLabel(activeId),
      x: ctx.player.x,
      y: ctx.player.floorY,
      z: ctx.player.z,
      lootType: activeId,
      collected: false,
    };
    const dropped = ctx.physicalGrab.dropInventoryItem(virtualItem, ctx.camera.position, TEMP_FWD);
    ctx.physicalGrab.triggerReachAnimation();
    st.selectedItemId = ctx.firstInventoryItemId();
    if (st.selectedItemId === null) st.selectedSlotIndex = 0;
    ctx.syncInventoryUI();
    ctx.offscreenClient?.sendCommand({
      type: 'droppedPropState',
      id: dropped.item.id,
      itemType: dropped.itemType,
      x: dropped.position.x,
      y: dropped.position.y,
      z: dropped.position.z,
      qx: dropped.quaternion.x,
      qy: dropped.quaternion.y,
      qz: dropped.quaternion.z,
      qw: dropped.quaternion.w,
    });
    ctx.setStatus(`Брошено на пол: ${getCarryItemLabel(activeId)}`, 2.2);
    ctx.emitHud();
  }
}

export function triggerStowCarried(ctx: InteractionContext): void {
  const st = ctx.state;
  if (st.wakeUpActive || st.endingMode !== 'none' || st.jumpscareActive) return;
  const stowed = ctx.physicalGrab.stowCarried();
  if (!stowed) return;

  ctx.offscreenClient?.sendCommand({
    type: 'carriedPropState',
    active: false,
    itemType: null,
    x: 0,
    y: 0,
    z: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
  });

  grantInventoryFlag(st, stowed.itemType);
  st.selectedItemId = stowed.itemType;
  ctx.syncInventoryUI();
  ctx.setStatus(`Убрано в слот: ${getCarryItemLabel(stowed.itemType)}`, 2.4);
  ctx.emitHud();
}
