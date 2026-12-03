import type { InteractableItem, PotionColor } from '../../../types/game';
import type { InteractionContext } from './InteractionTypes';

export function grantLootFromContainer(
  ctx: InteractionContext,
  item: InteractableItem,
  containerKind: 'cabinet' | 'crate',
): void {
  const st = ctx.state;
  const whereLabel = containerKind === 'crate' ? 'в ящике' : 'в шкафчике';
  const emitCab = (lootLabel: string | null) => {
    if (containerKind === 'cabinet') {
      ctx.signals.emit('cabinet:opened', { id: item.id, lootLabel });
    }
  };

  if (item.lootType === 'weapon') {
    st.hasWeapon = true;
    st.selectedItemId = 'weapon';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('heavy');
    ctx.setStatus('Пожарный топор найден! Ударьте врача [ЛКМ], чтобы выбить Ключ от подвала.', 3.6);
    emitCab('Пожарный топор');
  } else if (item.lootType === 'broken_axe') {
    st.hasBrokenAxe = true;
    st.selectedItemId = 'broken_axe';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('heavy');
    ctx.setStatus('Найден Разбитый топор! Разбейте им стекло витрины Морга.', 3.4);
    emitCab('Разбитый топор');
  } else if (item.lootType === 'crowbar') {
    st.hasCrowbar = true;
    st.selectedItemId = 'crowbar';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('heavy');
    ctx.setStatus('Найден Лом (Монтировка)! Им срываются доски на Главной двери.', 3.2);
    emitCab('Лом');
  } else if (item.lootType === 'wire_cutters') {
    st.hasWireCutters = true;
    st.selectedItemId = 'wire_cutters';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('heavy');
    ctx.setStatus('Найдены Диэлектрические кусачки! Перережьте кабель 380В в щитке.', 3.4);
    emitCab('Кусачки');
  } else if (item.lootType === 'bolt_cutters') {
    st.hasBoltCutters = true;
    st.selectedItemId = 'bolt_cutters';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('heavy');
    ctx.setStatus('Найден Тяжёлый болторез! Перекусите цепи на запертых решётках.', 3.4);
    emitCab('Болторез');
  } else if (item.lootType === 'hammer') {
    st.hasHammer = true;
    st.selectedItemId = 'hammer';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('heavy');
    ctx.setStatus('Найден Слесарный молоток! Разбивайте им заколоченные ящики.', 3.4);
    emitCab('Молоток');
  } else if (item.lootType === 'screwdriver') {
    st.hasScrewdriver = true;
    st.selectedItemId = 'screwdriver';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('tech');
    ctx.setStatus('Найдена Крестовая отвёртка! Открывает вентиляцию и кожух щитка.', 3.4);
    emitCab('Отвёртка');
  } else if (item.lootType === 'diesel') {
    st.hasDiesel = true;
    st.selectedItemId = 'diesel';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('heavy');
    ctx.setStatus('Найдена Канистра дизеля для подвального генератора!', 3.2);
    emitCab('Дизель');
  } else if (item.lootType === 'gen_battery') {
    st.hasGenBattery = true;
    st.selectedItemId = 'gen_battery';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('tech');
    ctx.setStatus('Найден Аккумулятор генератора! Отнесите в подвал.', 3.2);
    emitCab('Аккумулятор');
  } else if (item.lootType === 'battery') {
    ctx.player.battery = Math.min(100, ctx.player.battery + 35);
    ctx.audio.playPickup('tech');
    ctx.setStatus('Подобрана батарея 9V (+35% заряда фонарика).', 2.4);
    emitCab('Батарея 9V');
  } else if (item.lootType === 'eye') {
    st.eyeCharges++;
    ctx.audio.playPickup('eye');
    ctx.setStatus('Найден препарат «Глаз» [V]', 2.2);
    emitCab('Глаз');
  } else if (item.lootType === 'blue_potion' || item.lootType === 'black_potion') {
    const color: PotionColor = item.lootType === 'blue_potion' ? 'blue' : 'black';
    ctx.onDrinkPotion(color, whereLabel);
    emitCab(color === 'blue' ? 'Синее зелье' : 'Чёрное зелье');
  } else if (item.lootType === 'flashlight_mod') {
    st.hasFlashlightMod = true;
    st.selectedItemId = 'flashlight_mod';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('tech');
    ctx.setStatus('Найден модуль «Оптика МК-II»! Нажмите [ПКМ / E], чтобы улучшить фонарик.', 3.8);
    emitCab('Оптика МК-II');
  } else if (item.lootType === 'basement_key') {
    st.hasBasementKey = true;
    st.selectedItemId = 'basement_key';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('key');
    ctx.setStatus('Найден Ключ от подвала! Идите к юго-восточной двери подвала.', 3.4);
    emitCab('Ключ от подвала');
  } else if (item.lootType === 'safe_key') {
    st.hasSafeKey = true;
    st.selectedItemId = 'safe_key';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('key');
    ctx.setStatus('Найден Ключ от подвального Сейфа!', 3.4);
    emitCab('Ключ от сейфа');
  } else if (item.lootType === 'master_key') {
    st.hasMasterKey = true;
    st.selectedItemId = 'master_key';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('key');
    ctx.setStatus('Найден Мастер-ключ Главной двери!', 3.6);
    emitCab('Мастер-ключ');
  } else if (item.lootType === 'hospital_map') {
    st.hasMap = true;
    st.selectedItemId = 'hospital_map';
    ctx.syncInventoryUI();
    st.viewmodelUseTimer = 0.36;
    ctx.audio.playPickup('paper');
    ctx.setStatus('Найдена Карта корпуса Б! Нажмите [M / E / ПКМ], чтобы открыть план.', 4.0);
    emitCab('Карта корпуса Б');
  } else if (item.lootType === 'note') {
    ctx.audio.playPickup('paper');
    ctx.onOpenNote({
      id: `${item.id}_note`,
      title: item.noteTitle?.trim() || 'Записка',
      author: item.noteAuthor?.trim() || 'Персонал',
      body: item.noteBody?.trim() || 'На клочке бумаги оставлена короткая пометка.',
    });
    emitCab('Записка');
  } else {
    emitCab(null);
  }
}
