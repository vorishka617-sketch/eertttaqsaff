import type { InteractableItem } from '../../../types/game';
import { grantLootFromContainer } from './ContainerLootGrant';
import { updateCrosshairRaycast } from './CrosshairRaycast';
import { handleExitInteraction, handleGeneratorInteraction } from './GeneratorAndExitHandlers';
import type { InteractionContext } from './InteractionTypes';

export { grantLootFromContainer, handleExitInteraction, handleGeneratorInteraction };

export function handleElectricalPanelInteraction(ctx: InteractionContext, item: InteractableItem): void {
  const st = ctx.state;
  const ep = ctx.getSimElectricalPanels().get(item.id);
  if (!ep) return;
  if (item.collected || ep.isCut) {
    ctx.setStatus('Резервный кабель 380В в щитке уже перерезан.', 2.2);
    return;
  }
  if (!item.isOpen) {
    if (!st.hasScrewdriver) {
      ctx.audio.playLockedRattle();
      ctx.emitNoise(0.4, 6.5, item.x, item.z);
      ctx.setStatus('Кожух щитка закручен винтами! Найдите Отвёртку (Архив / Пост охраны).', 3.4);
      return;
    }
    if (st.selectedItemId !== 'screwdriver') {
      st.selectedItemId = 'screwdriver';
      ctx.syncInventoryUI();
    }
    item.isOpen = true;
    ep.targetOpen = 1;
    for (const sc of ep.screws) sc.visible = false;
    ctx.offscreenClient?.sendCommand({
      type: 'electricalPanelState',
      id: item.id,
      isOpen: true,
      isCut: false,
      targetOpen: 1,
    });
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playScrewdriverUnscrew();
    ctx.audio.playElectricalPanelOpen();
    ctx.emitNoise(0.55, 9.0, item.x, item.z);
    ctx.setStatus('Кожух щитка снят! Перекусите толстый кабель 380В Кусачками.', 3.4);
    updateCrosshairRaycast(ctx, true);
    ctx.emitHud();
    return;
  }

  if (!st.hasWireCutters) {
    ctx.audio.playLockedRattle();
    ctx.emitNoise(0.4, 6.5, item.x, item.z);
    ctx.setStatus('Кабель под напряжением! Нужны Диэлектрические кусачки.', 3.4);
    return;
  }
  if (st.selectedItemId !== 'wire_cutters') {
    st.selectedItemId = 'wire_cutters';
    ctx.syncInventoryUI();
  }
  item.collected = true;
  ep.isCut = true;
  ep.cutWireMesh.visible = false;
  for (const stub of ep.cutWireBrokenMeshes) stub.visible = true;
  ep.ledMat.color.setHex(0x22c55e);
  ep.ledMat.emissive.setHex(0x16a34a);
  st.electricalPanelBypassed = true;

  const fullyDeenergized = st.powerCut && st.electricalPanelBypassed;
  if (ctx.worldGeom?.mainDoorElectricGroup) {
    ctx.worldGeom.mainDoorElectricGroup.visible = !fullyDeenergized;
  }
  if (ctx.worldGeom?.exitIndicatorMat) {
    ctx.worldGeom.exitIndicatorMat.color.setHex(fullyDeenergized ? 0x22c55e : 0xf59e0b);
    ctx.worldGeom.exitIndicatorMat.emissive.setHex(fullyDeenergized ? 0x22c55e : 0xd97706);
  }

  ctx.offscreenClient?.sendCommand({
    type: 'electricalPanelState',
    id: item.id,
    isOpen: true,
    isCut: true,
    targetOpen: 1,
  });
  ctx.offscreenClient?.sendCommand({
    type: 'generatorState',
    dieselVisible: st.dieselInstalled,
    batteryVisible: st.genBatteryInstalled,
    fueled: st.generatorFueled,
    powerCut: st.powerCut,
    panelBypassed: true,
    lightsOn: st.hospitalLightsOn,
  });
  st.viewmodelUseTimer = 0.36;
  ctx.audio.playWireCutSnip();
  ctx.emitNoise(0.75, 13.0, item.x, item.z, true);
  ctx.signals.emit('status:message', {
    text: fullyDeenergized
      ? 'Кабель перерезан! Обе линии 380В сняты с Главной двери!'
      : 'Щиток обесточен! Осталось нажать Кнопку А на генераторе в подвале.',
  });
  updateCrosshairRaycast(ctx, true);
  ctx.emitHud();
}

export function handleChainedBarrierInteraction(ctx: InteractionContext, item: InteractableItem): void {
  const st = ctx.state;
  const cb = ctx.getSimChainedBarriers().get(item.id);
  if (!cb || item.isOpen || cb.isUnlocked) return;
  if (!st.hasBoltCutters) {
    ctx.audio.playLockedRattle();
    ctx.emitNoise(0.48, 7.5, item.x, item.z);
    ctx.setStatus('Стальная решётка заперта цепью! Нужен Болторез (Хозблок / Операционная).', 3.4);
    return;
  }
  if (st.selectedItemId !== 'bolt_cutters') {
    st.selectedItemId = 'bolt_cutters';
    ctx.syncInventoryUI();
  }
  item.isOpen = true;
  item.isLocked = false;
  item.collected = true;
  cb.isUnlocked = true;
  cb.targetAngle = -1.55;
  cb.chainGroup.visible = false;
  cb.padlockGroup.visible = false;
  ctx.layout.setChainedBarrierOpen(item.id, item.x, item.z, true);
  ctx.invalidatePathfinder();
  ctx.offscreenClient?.sendCommand({
    type: 'chainedBarrierState',
    id: item.id,
    isUnlocked: true,
    targetAngle: -1.55,
  });
  st.viewmodelUseTimer = 0.36;
  ctx.audio.playBoltCutterSnap();
  ctx.emitNoise(0.82, 15.0, item.x, item.z, true);
  ctx.setStatus('Цепь перекушена! Решётка открыта.', 2.8);
  updateCrosshairRaycast(ctx, true);
  ctx.emitHud();
}

export function handleNailedCrateInteraction(ctx: InteractionContext, item: InteractableItem): void {
  const st = ctx.state;
  const nc = ctx.getSimNailedCrates().get(item.id);
  if (!nc) return;
  if (!item.isOpen) {
    if (!st.hasHammer) {
      ctx.audio.playLockedRattle();
      ctx.emitNoise(0.45, 7.0, item.x, item.z);
      ctx.setStatus('Ящик заколочен толстыми досками! Нужен Слесарный молоток.', 3.2);
      return;
    }
    if (st.selectedItemId !== 'hammer') {
      st.selectedItemId = 'hammer';
      ctx.syncInventoryUI();
    }
    item.isOpen = true;
    nc.isBroken = true;
    nc.plankGroup.visible = false;
    const hasLoot = Boolean(item.lootType && item.lootType !== 'empty');
    nc.lootHolder.visible = hasLoot;
    if (!hasLoot) item.collected = true;
    ctx.offscreenClient?.sendCommand({
      type: 'nailedCrateState',
      id: item.id,
      isBroken: true,
      lootCollected: !hasLoot,
    });
    ctx.player.swingTimer = 0.42;
    ctx.audio.playCrateBreak();
    ctx.emitNoise(0.95, 22.0, item.x, item.z, true);
    ctx.setStatus(
      hasLoot ? 'Доски разбиты! Заберите содержимое внутри ящика [E].' : 'Ящик разбит — внутри пусто.',
      3.0,
    );
    updateCrosshairRaycast(ctx, true);
    ctx.emitHud();
    return;
  }

  if (!item.collected) {
    item.collected = true;
    nc.lootHolder.visible = false;
    ctx.offscreenClient?.sendCommand({
      type: 'nailedCrateState',
      id: item.id,
      isBroken: true,
      lootCollected: true,
    });
    grantLootFromContainer(ctx, item, 'crate');
    updateCrosshairRaycast(ctx, true);
    ctx.emitHud();
  }
}

export function handleVentGrateInteraction(ctx: InteractionContext, item: InteractableItem): void {
  const st = ctx.state;
  const vg = ctx.getSimVentGrates().get(item.id);
  if (!vg) return;
  if (item.isOpen || vg.isOpen) {
    ctx.setStatus('Вентиляция открыта — пригнитесь [Shift], чтобы пролезть.', 2.4);
    return;
  }
  if (!st.hasScrewdriver) {
    ctx.audio.playLockedRattle();
    ctx.emitNoise(0.42, 6.2, item.x, item.z);
    ctx.setStatus('Решётка прикручена винтами! Нужна Отвёртка.', 3.2);
    return;
  }
  if (st.selectedItemId !== 'screwdriver') {
    st.selectedItemId = 'screwdriver';
    ctx.syncInventoryUI();
  }
  item.isOpen = true;
  item.collected = true;
  vg.isOpen = true;
  vg.targetAngle = -1.75;
  for (const sc of vg.screwMeshes) sc.visible = false;
  ctx.layout.setVentOpen(item.id, item.x, item.z, true);
  ctx.invalidatePathfinder();
  ctx.offscreenClient?.sendCommand({
    type: 'ventGrateState',
    id: item.id,
    isOpen: true,
    targetAngle: -1.75,
  });
  st.viewmodelUseTimer = 0.36;
  ctx.audio.playScrewdriverUnscrew();
  ctx.emitNoise(0.5, 8.0, item.x, item.z);
  ctx.setStatus('Вентиляционная решётка снята! Пролезайте в присяде [Shift].', 3.4);
  updateCrosshairRaycast(ctx, true);
  ctx.emitHud();
}

export function handleMorgueGlassInteraction(ctx: InteractionContext, item: InteractableItem): void {
  const st = ctx.state;
  if (st.morgueGlassBroken) {
    ctx.setStatus('Витрина уже разбита — Ключ от сейфа у вас.', 2.0);
    return;
  }
  if (!st.hasBrokenAxe) {
    ctx.audio.playLockedRattle();
    ctx.emitNoise(0.46, 7.2, item.x, item.z);
    ctx.setStatus('Толстое стекло! Разбить можно только Разбитым топором (после удара по врачу).', 3.4);
    return;
  }
  st.morgueGlassBroken = true;
  st.hasBrokenAxe = false;
  st.hasSafeKey = true;
  st.selectedItemId = 'safe_key';
  ctx.syncInventoryUI();
  if (ctx.worldGeom?.morgueGlass) {
    ctx.worldGeom.morgueGlass.glassPane.visible = false;
    ctx.worldGeom.morgueGlass.safeKeyInside.visible = false;
    ctx.worldGeom.morgueGlass.brokenShards.visible = true;
  }
  ctx.offscreenClient?.sendCommand({ type: 'morgueGlassBroken', broken: true });
  ctx.player.swingTimer = 0.42;
  ctx.audio.playGlassShatter();
  ctx.emitNoise(1.0, 26.0, item.x, item.z, true);
  ctx.signals.emit('glass:shattered', { id: item.id });
  ctx.setStatus('Витрина разбита! Вы забрали Ключ от подвального Сейфа!', 3.6);
}

export function handleSafeBoxInteraction(ctx: InteractionContext, item: InteractableItem): void {
  const st = ctx.state;
  if (st.safeOpened) return;
  if (!st.hasSafeKey) {
    ctx.audio.playLockedRattle();
    ctx.emitNoise(0.46, 7.2, item.x, item.z);
    ctx.setStatus('Сейф заперт! Ключ от сейфа за стеклом витрины в Морге.', 3.2);
    return;
  }
  st.safeOpened = true;
  st.hasSafeKey = false;
  st.hasMasterKey = true;
  st.selectedItemId = 'master_key';
  ctx.syncInventoryUI();
  if (ctx.worldGeom?.safeBox) {
    ctx.worldGeom.safeBox.targetAngle = -Math.PI * 0.58;
    ctx.worldGeom.safeBox.masterKeyVisual.visible = false;
  }
  ctx.offscreenClient?.sendCommand({ type: 'safeOpened', opened: true });
  st.viewmodelUseTimer = 0.36;
  ctx.audio.playSafeOpen();
  ctx.emitNoise(0.78, 14.0, item.x, item.z, true);
  ctx.signals.emit('safe:opened', { id: item.id });
  ctx.setStatus('Сейф открыт! Внутри Мастер-ключ Главной двери!', 3.6);
}
