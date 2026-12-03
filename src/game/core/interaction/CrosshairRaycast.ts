import * as THREE from 'three';
import type { InteractableItem } from '../../../types/game';
import {
  findDroppedBodyHit,
  findSynchronousObbRayHit,
} from './CrosshairObbRaycaster';
import {
  isHierarchyVisible,
  isRayBlockedByWall,
  mapInteractableToInventoryType,
  MAX_RAY_DIST,
  type InteractionContext,
} from './InteractionTypes';

const TEMP_RAY_ORIGIN = new THREE.Vector3();
const TEMP_RAY_DIR = new THREE.Vector3();

function applyCrosshairTargetItem(ctx: InteractionContext, item: InteractableItem): void {
  const st = ctx.state;
  st.crosshairItem = item;
  let actionText = item.label;
  let isDoorOpen = false;
  let isDoorLocked = false;
  let doorLockSeconds = 0;

  if (item.type === 'door') {
    const door = ctx.getSimDoors().get(item.id);
    isDoorOpen = Boolean(door?.isOpen ?? item.isOpen);
    isDoorLocked = Boolean(door?.isLocked ?? item.isLocked);
    doorLockSeconds = Math.ceil(door?.lockTimer ?? 0);
    actionText = isDoorOpen
      ? 'Закрыть дверь'
      : isDoorLocked
        ? 'На замке [R]'
        : 'Открыть дверь';
  } else if (item.type === 'basement_door') {
    const door = ctx.getSimDoors().get(item.id);
    isDoorOpen = Boolean(door?.isOpen ?? item.isOpen);
    isDoorLocked = Boolean(door?.isLocked ?? item.isLocked);
    doorLockSeconds = Math.ceil(door?.lockTimer ?? 0);
    actionText = !st.basementUnlocked
      ? st.hasBasementKey
        ? 'Отпереть подвал (Ключ)'
        : 'Нужен Ключ от подвала'
      : isDoorOpen
        ? 'Закрыть подвал'
        : isDoorLocked
          ? 'На замке [R]'
          : 'Открыть подвал';
  } else if (item.type === 'locker') {
    actionText = 'Спрятаться в шкаф';
  } else if (item.type === 'cabinet') {
    const cabStyle = ctx.getSimCabinets().get(item.id)?.style ?? 'hinged';
    if (cabStyle === 'drawer' || cabStyle === 'chest_drawer') {
      actionText = item.isOpen ? 'Задвинуть ящик' : 'Выдвинуть ящик';
    } else if (cabStyle === 'tall') {
      actionText = item.isOpen ? 'Закрыть высокий шкаф' : 'Обыскать высокий шкаф';
    } else if (cabStyle === 'wall_med') {
      actionText = item.isOpen ? 'Закрыть аптечку' : 'Открыть аптечку';
    } else if (cabStyle === 'double_door') {
      actionText = item.isOpen ? 'Закрыть шкаф' : 'Обыскать двустворчатый шкаф';
    } else if (cabStyle === 'pedestal') {
      actionText = item.isOpen ? 'Закрыть тумбу-стойку' : 'Обыскать тумбу-стойку';
    } else {
      actionText = item.isOpen ? 'Закрыть шкафчик' : 'Обыскать шкафчик';
    }
  } else if (item.type === 'decor') {
    actionText = `Осмотреть: ${item.label}`;
  } else if (item.type === 'wire_cutters') {
    actionText = 'Взять: Кусачки [E] / В руки [G]';
  } else if (item.type === 'bolt_cutters') {
    actionText = 'Взять: Болторез [E] / В руки [G]';
  } else if (item.type === 'hammer') {
    actionText = 'Взять: Молоток [E] / В руки [G]';
  } else if (item.type === 'screwdriver') {
    actionText = 'Взять: Отвёртка [E] / В руки [G]';
  } else if (item.type === 'electrical_panel') {
    actionText = item.collected
      ? 'Кабель 380В перерезан'
      : !item.isOpen
        ? st.hasScrewdriver
          ? 'Открутить кожух (Отвёртка)'
          : 'Щиток 380В (нужна Отвёртка)'
        : st.hasWireCutters
          ? 'Перерезать кабель 380В (Кусачки)'
          : 'Кабель 380В (нужны Кусачки)';
  } else if (item.type === 'chained_barrier') {
    actionText = item.isOpen
      ? 'Решётка открыта'
      : st.hasBoltCutters
        ? 'Перекусить цепи (Болторез)'
        : 'Цепной замок (нужен Болторез)';
  } else if (item.type === 'nailed_crate') {
    actionText = !item.isOpen
      ? st.hasHammer
        ? 'Разбить доски (Молоток)'
        : 'Заколочено (нужен Молоток)'
      : !item.collected && item.lootType && item.lootType !== 'empty'
        ? 'Забрать содержимое ящика'
        : 'Пустой ящик';
  } else if (item.type === 'vent_grate') {
    actionText = item.isOpen
      ? 'Вентиляция открыта (присед [Shift])'
      : st.hasScrewdriver
        ? 'Открутить решётку (Отвёртка)'
        : 'Вентиляция (нужна Отвёртка)';
  } else if (item.type === 'morgue_glass') {
    actionText = st.morgueGlassBroken
      ? 'Витрина разбита'
      : st.hasBrokenAxe
        ? 'Разбить стекло Разбитым топором'
        : 'Стекло (нужен Разбитый топор)';
  } else if (item.type === 'generator_power') {
    actionText = !st.generatorFueled
      ? 'Заправить Генератор'
      : st.powerCut
        ? st.electricalPanelBypassed
          ? '380В снято полностью (Кнопка А + Щиток)'
          : 'Кнопка А нажата (остался Щиток 380В)'
        : 'Кнопка А: Обесточить Главную дверь';
  } else if (item.type === 'generator_lights') {
    actionText = !st.generatorFueled
      ? 'Нужны Дизель и АКБ'
      : st.hospitalLightsOn
        ? 'Кнопка Б: Вырубить свет (Блэкаут)'
        : 'Свет выключен';
  } else if (item.type === 'safe_box') {
    actionText = st.safeOpened
      ? 'Сейф открыт'
      : st.hasSafeKey
        ? 'Открыть Сейф (Ключ)'
        : 'Сейф (нужен Ключ из Морга)';
  } else if (item.type === 'exit') {
    actionText = !st.powerCut || !st.electricalPanelBypassed
      ? !st.powerCut && !st.electricalPanelBypassed
        ? 'ОПАСНО 380В! Нужны Кнопка А (подвал) и Щиток'
        : !st.powerCut
          ? 'ОПАСНО 380В! Нажмите в подвале Кнопку А'
          : 'ОПАСНО 380В! Перекусите кабель в Электрощитовой'
      : st.planksRemaining > 0
        ? st.hasCrowbar
          ? `Сорвать доску Ломом (${st.planksRemaining})`
          : `Заколочено (${st.planksRemaining}) — нужен Лом`
        : st.hasMasterKey
          ? 'Открыть Главную дверь (Мастер-ключ)!'
          : 'Нужен Мастер-ключ из Сейфа!';
  } else if (item.type === 'blue_potion') {
    actionText = 'Выпить Синее зелье';
  } else if (item.type === 'black_potion') {
    actionText = 'Выпить Чёрное зелье';
  } else if (mapInteractableToInventoryType(item.type) !== null) {
    actionText = `${item.label} [E] · Взять в руки [G]`;
  }

  const prev = st.crosshairTarget;
  if (
    !prev ||
    prev.id !== item.id ||
    prev.type !== item.type ||
    prev.label !== item.label ||
    prev.actionText !== actionText ||
    prev.isDoorOpen !== isDoorOpen ||
    prev.isDoorLocked !== isDoorLocked ||
    prev.doorLockSeconds !== doorLockSeconds
  ) {
    st.crosshairTarget = {
      id: item.id,
      type: item.type,
      label: item.label,
      actionText,
      isDoorOpen,
      isDoorLocked,
      doorLockSeconds,
    };
  }
}

export function findFallbackRayHit(
  ctx: InteractionContext,
  origin: THREE.Vector3,
  dir: THREE.Vector3,
): InteractableItem | null {
  const dropped = findDroppedBodyHit(ctx, origin, dir);
  const obb = findSynchronousObbRayHit(ctx, origin, dir);
  if (dropped && (!obb || dropped.dist <= obb.dist)) return dropped.item;
  return obb ? obb.item : null;
}

export function updateCrosshairRaycast(ctx: InteractionContext, force = false): void {
  const st = ctx.state;
  if (st.lockerTransition) {
    st.crosshairItem = null;
    st.crosshairTarget = null;
    return;
  }
  if (ctx.player.isHiding) {
    st.crosshairItem = null;
    if (st.crosshairTarget?.id !== 'hiding_exit') {
      st.crosshairTarget = {
        id: 'hiding_exit',
        type: 'locker',
        label: 'Железный шкаф',
        actionText: 'Выйти из шкафа',
      };
    }
    return;
  }

  if (!force && st.raycastAccum < 0.045) return;
  st.raycastAccum = 0;

  ctx.camera.updateMatrixWorld();
  ctx.camera.getWorldPosition(TEMP_RAY_ORIGIN);
  ctx.camera.getWorldDirection(TEMP_RAY_DIR);

  const droppedHit = findDroppedBodyHit(ctx, TEMP_RAY_ORIGIN, TEMP_RAY_DIR);
  const syncObbHit = findSynchronousObbRayHit(ctx, TEMP_RAY_ORIGIN, TEMP_RAY_DIR);

  if (ctx.isOffscreenActive && !ctx.editorActive) {
    if (force) st.forceNextWorkerRaycast = true;
    const chosen =
      droppedHit && (!syncObbHit || droppedHit.dist <= syncObbHit.dist)
        ? droppedHit.item
        : syncObbHit?.item ?? null;
    if (chosen) {
      applyCrosshairTargetItem(ctx, chosen);
    } else {
      st.crosshairItem = null;
      st.crosshairTarget = null;
    }
    return;
  }

  if (!ctx.worldGeom) {
    const chosen =
      droppedHit && (!syncObbHit || droppedHit.dist <= syncObbHit.dist)
        ? droppedHit.item
        : syncObbHit?.item ?? null;
    if (chosen) applyCrosshairTargetItem(ctx, chosen);
    else {
      st.crosshairItem = null;
      st.crosshairTarget = null;
    }
    return;
  }

  ctx.raycaster.set(TEMP_RAY_ORIGIN, TEMP_RAY_DIR);
  ctx.raycaster.far = MAX_RAY_DIST;
  ctx.rayCandidates.length = 0;

  const allTargets = ctx.worldGeom.raycastTargets;
  const ox = TEMP_RAY_ORIGIN.x;
  const oy = TEMP_RAY_ORIGIN.y;
  const oz = TEMP_RAY_ORIGIN.z;
  for (let i = 0; i < allTargets.length; i++) {
    const tgt = allTargets[i];
    const id = tgt.userData?.interactableId as string | undefined;
    if (!id) continue;
    const item = ctx.interactableById.get(id);
    if (!item || item.type === 'creaking_floor') continue;
    if (item.collected && item.type !== 'cabinet') continue;
    if (item.type === 'basement_key' && !st.basementKeyDropped) continue;
    if (!isHierarchyVisible(tgt)) continue;
    if (Math.abs((item.y ?? 0) - oy) > 3.6) continue;
    const dx = item.x - ox;
    const dz = item.z - oz;
    if (dx * dx + dz * dz > 25) continue;
    ctx.rayCandidates.push(tgt);
  }

  ctx.rayHits.length = 0;
  if (ctx.rayCandidates.length > 0) {
    ctx.raycaster.intersectObjects(ctx.rayCandidates, false, ctx.rayHits);
  }

  let meshHitItem: InteractableItem | null = null;
  let meshHitDist = Infinity;
  for (const h of ctx.rayHits) {
    const id = h.object.userData?.interactableId as string | undefined;
    if (!id) continue;
    const item = ctx.interactableById.get(id);
    if (!item || item.type === 'creaking_floor') continue;
    if (item.collected && item.type !== 'cabinet') continue;
    if (item.type === 'basement_key' && !st.basementKeyDropped) continue;
    if (!isHierarchyVisible(h.object)) continue;
    if (isRayBlockedByWall(TEMP_RAY_ORIGIN, h.point, ctx.collision)) continue;
    meshHitItem = item;
    meshHitDist = h.distance;
    break;
  }

  let bestItem: InteractableItem | null = meshHitItem;
  let bestDist = meshHitDist;
  if (droppedHit && droppedHit.dist < bestDist) {
    bestItem = droppedHit.item;
    bestDist = droppedHit.dist;
  }
  if (syncObbHit && syncObbHit.dist + 0.05 < bestDist) {
    bestItem = syncObbHit.item;
    bestDist = syncObbHit.dist;
  }

  if (bestItem) {
    applyCrosshairTargetItem(ctx, bestItem);
  } else {
    st.crosshairItem = null;
    st.crosshairTarget = null;
  }
}
