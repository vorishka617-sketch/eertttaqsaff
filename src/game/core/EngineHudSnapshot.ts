import type {
  EndingCinematicMode,
  HudSnapshot,
  InventoryItemId,
  InventorySlotItem,
  PotionHudStatus,
  TargetFpsOption,
} from '../../types/game';
import type { DoctorAI } from '../entities/DoctorAI';
import type { PlayerController } from '../entities/PlayerController';
import { getFloorLevelAt, HospitalLayout, MAP_DESTINATIONS } from '../map/HospitalLayout';
import type { Pathfinder } from '../map/Pathfinder';
import { AXE_MELEE_RANGE } from './EngineCombatAndEndings';
import type { HudSnapshotCache } from './HudSnapshotCache';

export interface HudBuilderState {
  powerCut: boolean;
  electricalPanelBypassed: boolean;
  hospitalLightsOn: boolean;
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
  activeNavTargetId: string | null;
  selectedItemId: InventoryItemId | null;
  selectedSlotIndex: number;
  eyeCharges: number;
  eyeVisionActive: boolean;
  eyeVisionTimer: number;
  manualZoom: boolean;
  zoomLevel: number;
  crosshairTarget: HudSnapshot['crosshairTarget'];
  elapsedSeconds: number;
  statusMessage: string | null;
  jumpscareActive: boolean;
  electrocuteFlash: boolean;
  endingMode: EndingCinematicMode;
  endingTimer: number;
  endingDuration: number;
  wakeUpActive: boolean;
  wakeUpTimer: number;
  wakeUpDuration: number;
  wakeUpBlink: number;
  wakeUpBlurPx: number;
  targetFps: TargetFpsOption;
  vsync: boolean;
  cachedInventoryMask: number;
  cachedInventory: InventorySlotItem[];
  potion: PotionHudStatus;
  carriedItem: HudSnapshot['carriedItem'];
  handReachActive: boolean;
  cachedInputKeys: HudSnapshot['inputKeys'];
  cachedPlayerPos: HudSnapshot['playerPos'];
  cachedNavTarget: HudSnapshot['navTarget'];
  navPathOut: { x: number; z: number };
}

export function buildInventoryList(state: HudBuilderState): InventorySlotItem[] {
  let mask = 0;
  if (state.hasWeapon) mask |= 1 << 0;
  if (state.hasBrokenAxe) mask |= 1 << 1;
  if (state.hasBasementKey) mask |= 1 << 2;
  if (state.hasDiesel) mask |= 1 << 3;
  if (state.hasGenBattery) mask |= 1 << 4;
  if (state.hasSafeKey) mask |= 1 << 5;
  if (state.hasCrowbar) mask |= 1 << 6;
  if (state.hasMasterKey) mask |= 1 << 7;
  if (state.hasFlashlightMod) mask |= 1 << 8;
  if (state.hasMap) mask |= 1 << 9;
  if (state.hasWireCutters) mask |= 1 << 10;
  if (state.hasBoltCutters) mask |= 1 << 11;
  if (state.hasHammer) mask |= 1 << 12;
  if (state.hasScrewdriver) mask |= 1 << 13;

  if (mask === state.cachedInventoryMask) {
    return state.cachedInventory;
  }
  state.cachedInventoryMask = mask;

  const list: InventorySlotItem[] = [];
  if (state.hasWeapon) {
    list.push({ id: 'weapon', name: 'Пожарный топор', description: 'Удар врачу [ЛКМ]' });
  }
  if (state.hasBrokenAxe) {
    list.push({
      id: 'broken_axe',
      name: 'Разбитый топор',
      description: 'Разбить витрину Морга',
    });
  }
  if (state.hasBasementKey) {
    list.push({
      id: 'basement_key',
      name: 'Ключ от подвала',
      description: 'Открыть дверь в подвал',
    });
  }
  if (state.hasDiesel) {
    list.push({ id: 'diesel', name: 'Дизель', description: 'Топливо для генератора' });
  }
  if (state.hasGenBattery) {
    list.push({ id: 'gen_battery', name: 'АКБ генератора', description: 'Питание генератора' });
  }
  if (state.hasSafeKey) {
    list.push({ id: 'safe_key', name: 'Ключ от сейфа', description: 'Открыть сейф в подвале' });
  }
  if (state.hasCrowbar) {
    list.push({ id: 'crowbar', name: 'Лом', description: 'Сорвать доски на выходе' });
  }
  if (state.hasMasterKey) {
    list.push({ id: 'master_key', name: 'Мастер-ключ', description: 'Открыть Главную дверь!' });
  }
  if (state.hasScrewdriver) {
    list.push({
      id: 'screwdriver',
      name: 'Отвёртка',
      description: 'Открутить щиток 380В и вентиляцию',
    });
  }
  if (state.hasWireCutters) {
    list.push({
      id: 'wire_cutters',
      name: 'Кусачки',
      description: 'Перерезать кабель 380В в щитке',
    });
  }
  if (state.hasBoltCutters) {
    list.push({
      id: 'bolt_cutters',
      name: 'Болторез',
      description: 'Перекусить цепи на решётках',
    });
  }
  if (state.hasHammer) {
    list.push({
      id: 'hammer',
      name: 'Молоток',
      description: 'Разбить заколоченные ящики',
    });
  }
  if (state.hasFlashlightMod) {
    list.push({
      id: 'flashlight_mod',
      name: 'Оптика МК-II',
      description: 'Установить на фонарик [ПКМ / E]',
    });
  }
  if (state.hasMap) {
    list.push({
      id: 'hospital_map',
      name: 'Карта корпуса Б',
      description: 'Маршрут в любую комнату [E / ПКМ / M]',
    });
  }
  state.cachedInventory = list;
  return list;
}

export function computeQuestProgress(state: HudBuilderState): { title: string; hint: string } {
  if (state.wakeUpActive) {
    return {
      title: 'Придите в себя (Изолятор №407)',
      hint: 'Вы очнулись на больничной койке после процедуры... Осмотрите палату.',
    };
  }
  if (!state.hasWeapon && !state.hasBrokenAxe && !state.hasBasementKey && !state.basementUnlocked) {
    return {
      title: 'Найдите Пожарный топор',
      hint: 'Топор в высоком шкафу Изолятора №407 — ударьте им Г. Морозова Алексеевича [ЛКМ].',
    };
  }
  if (!state.basementUnlocked && !state.hasBasementKey) {
    return {
      title: 'Выбейте Ключ от подвала',
      hint: 'Оглушите Г. Морозова Алексеевича [ЛКМ] вплотную — выпадет ключ, а топор сломается.',
    };
  }
  if (state.hasBrokenAxe && !state.morgueGlassBroken) {
    return {
      title: 'Разбейте витрину в Морге',
      hint: 'Возьмите Разбитый топор и разбейте стекло в Морге, чтобы достать Ключ от сейфа.',
    };
  }
  if (!state.electricalPanelBypassed) {
    if (!state.hasScrewdriver || !state.hasWireCutters) {
      return {
        title: 'Найдите Отвёртку и Кусачки',
        hint: 'Открутите Отвёрткой щиток в Электрощитовой и перережьте Кусачками резервный кабель 380В.',
      };
    }
    return {
      title: 'Отключите щиток 380В',
      hint: 'В Электрощитовой откройте кожух Отвёрткой и перекусите силовой кабель Кусачками.',
    };
  }
  if (!state.generatorFueled) {
    return {
      title: 'Соберите Дизель и АКБ',
      hint: 'Ищите в шкафчиках Хозблока (дизель) и Поста охраны (АКБ), откройте подвал (-3.4м).',
    };
  }
  if (!state.powerCut) {
    return {
      title: 'Запустите Генератор · Кнопка А',
      hint: 'В подвале (-3.4м) заправьте генератор и отключите 380В с Главной двери!',
    };
  }
  if (!state.hasMasterKey) {
    return {
      title: 'Откройте Сейф в подвале',
      hint: 'Используйте Ключ от сейфа из Морга, чтобы забрать Мастер-ключ.',
    };
  }
  if (state.planksRemaining > 0) {
    return {
      title: `Сорвите доски (${3 - state.planksRemaining}/3)`,
      hint: 'Возьмите Лом в Морге и сбейте доски с Главной двери.',
    };
  }
  return {
    title: 'Бегите через Главную дверь!',
    hint: 'Обе цепи 380В сняты — используйте Мастер-ключ на Главной двери!',
  };
}

export function buildAndEmitHud(params: {
  state: HudBuilderState;
  player: PlayerController;
  doctor: DoctorAI;
  layout: HospitalLayout;
  pathfinder: Pathfinder;
  hudCache: HudSnapshotCache;
  bakeTimeMs: number;
  setStatus: (msg: string, sec?: number) => void;
  onHudUpdate: (snap: HudSnapshot) => void;
}): void {
  const { state, player, doctor, layout, pathfinder, hudCache, bakeTimeMs, setStatus, onHudUpdate } = params;
  const docDist = Math.hypot(doctor.x - player.x, doctor.z - player.z);
  const dangerRaw =
    doctor.state === 'DEAD_RESPAWN'
      ? 0
      : Math.max(0, Math.min(1, 1 - (docDist - 2.0) / 18.0));
  const danger = Math.round(dangerRaw * 50) / 50;
  const canStrike =
    state.hasWeapon &&
    doctor.state !== 'DEAD_RESPAWN' &&
    docDist <= AXE_MELEE_RANGE &&
    pathfinder.hasLineOfSight(player.x, player.z, doctor.x, doctor.z);

  const quest = computeQuestProgress(state);
  const curFloor = getFloorLevelAt(player.z);
  let navTarget: HudSnapshot['navTarget'] = null;
  if (state.activeNavTargetId) {
    const dest = MAP_DESTINATIONS.find((d) => d.id === state.activeNavTargetId);
    if (dest) {
      const directDist = Math.hypot(dest.x - player.x, dest.z - player.z);
      const sameFloor =
        (dest.floor === 'basement' && curFloor === 'basement') ||
        (dest.floor === 'upper' && curFloor === 'upper');
      if (sameFloor && directDist < 2.6) {
        state.activeNavTargetId = null;
        setStatus(`Вы пришли: ${dest.name}`, 2.6);
        state.cachedNavTarget = null;
      } else {
        const wp = pathfinder.findPathNextTarget(
          player.x,
          player.z,
          dest.x,
          dest.z,
          true,
          state.navPathOut,
        );
        const dx = wp.x - player.x;
        const dz = wp.z - player.z;
        const len = Math.hypot(dx, dz) || 1;
        const ndx = dx / len;
        const ndz = dz / len;
        const fwdX = -Math.sin(player.yaw);
        const fwdZ = -Math.cos(player.yaw);
        const rightX = Math.cos(player.yaw);
        const rightZ = -Math.sin(player.yaw);
        const fwdDot = ndx * fwdX + ndz * fwdZ;
        const rightDot = ndx * rightX + ndz * rightZ;
        const distM = Math.max(1, Math.round(directDist));
        const angleQ = Math.round(Math.atan2(rightDot, fwdDot) * 40) / 40;
        const prevNav = state.cachedNavTarget;
        if (
          prevNav &&
          prevNav.id === dest.id &&
          prevNav.distanceMeters === distM &&
          prevNav.arrowAngleRad === angleQ
        ) {
          navTarget = prevNav;
        } else {
          navTarget = {
            id: dest.id,
            name: dest.name,
            floor: dest.floor,
            distanceMeters: distM,
            arrowAngleRad: angleQ,
          };
          state.cachedNavTarget = navTarget;
        }
      }
    }
  } else {
    state.cachedNavTarget = null;
  }

  const rawKeys = player.getInputVisualState();
  const prevKeys = state.cachedInputKeys;
  if (
    prevKeys.w !== rawKeys.w ||
    prevKeys.a !== rawKeys.a ||
    prevKeys.s !== rawKeys.s ||
    prevKeys.d !== rawKeys.d ||
    prevKeys.sprint !== rawKeys.sprint ||
    prevKeys.crouch !== rawKeys.crouch ||
    prevKeys.lmb !== rawKeys.lmb ||
    prevKeys.rmb !== rawKeys.rmb ||
    prevKeys.interactE !== rawKeys.interactE
  ) {
    state.cachedInputKeys = rawKeys;
  }

  const prevPos = state.cachedPlayerPos;
  if (
    Math.abs(player.x - prevPos.x) > 0.04 ||
    Math.abs(player.z - prevPos.z) > 0.04 ||
    Math.abs(player.yaw - prevPos.yaw) > 0.03
  ) {
    state.cachedPlayerPos = {
      x: player.x,
      z: player.z,
      yaw: player.yaw,
    };
  }

  const nextHud: HudSnapshot = {
    battery: Math.round(player.battery),
    flashlightOn: player.flashlightOn && player.battery > 0.2,
    flashlightUpgraded: player.flashlightUpgraded,
    flashlightRecharging: !player.flashlightOn && player.battery < 99.5,
    stamina: Math.round(player.stamina),
    noiseLevel: Math.round(player.noiseLevel * 50) / 50,
    zoneName: layout.getZoneNameAt(player.x, player.z),
    floorLevel: curFloor,
    doctorBearing: Math.round(doctor.bearing * 40) / 40,
    powerCut: state.powerCut,
    hospitalLightsOn: state.hospitalLightsOn,
    lightsRestoreSeconds: state.hospitalLightsOn ? 0 : Math.ceil(doctor.lightsRestoreTimer),
    generatorFueled: state.generatorFueled,
    hasDiesel: state.hasDiesel,
    hasGenBattery: state.hasGenBattery,
    hasBasementKey: state.hasBasementKey,
    basementKeyDropped: state.basementKeyDropped,
    basementUnlocked: state.basementUnlocked,
    hasSafeKey: state.hasSafeKey,
    safeOpened: state.safeOpened,
    morgueGlassBroken: state.morgueGlassBroken,
    planksRemaining: state.planksRemaining,
    hasCrowbar: state.hasCrowbar,
    hasMasterKey: state.hasMasterKey,
    hasWeapon: state.hasWeapon,
    hasBrokenAxe: state.hasBrokenAxe,
    hasWireCutters: state.hasWireCutters,
    hasBoltCutters: state.hasBoltCutters,
    hasHammer: state.hasHammer,
    hasScrewdriver: state.hasScrewdriver,
    electricalPanelBypassed: state.electricalPanelBypassed,
    hasMap: state.hasMap,
    navTarget,
    playerPos: state.cachedPlayerPos,
    eyeCharges: state.eyeCharges,
    eyeVisionActive: state.eyeVisionActive,
    eyeVisionSeconds: Math.max(0, Math.ceil(state.eyeVisionTimer)),
    zoomActive: state.manualZoom,
    zoomLevel: state.zoomLevel,
    doorBreachSeconds: doctor.breachingDoor
      ? Math.max(0, Math.ceil(doctor.breachingDoor.breachRequired - doctor.breachingDoor.breachProgress))
      : 0,
    isCrouching: player.isCrouching,
    wakeUpActive: state.wakeUpActive,
    wakeUpProgress: state.wakeUpActive
      ? Math.round(
          Math.max(0, Math.min(1, 1 - state.wakeUpTimer / Math.max(0.1, state.wakeUpDuration))) *
            100,
        ) / 100
      : 1,
    wakeUpBlink: Math.round(Math.max(0, Math.min(1, state.wakeUpBlink)) * 100) / 100,
    wakeUpBlurPx: Math.round(Math.max(0, state.wakeUpBlurPx) * 10) / 10,
    targetFps: state.targetFps,
    vsync: state.vsync,
    doctorLightEnraged: doctor.lightEnragedTimer > 0,
    doctorEnragedSpeech: doctor.enragedSpeech,
    inventory: buildInventoryList(state),
    selectedItemId: state.selectedItemId,
    selectedSlotIndex: state.selectedSlotIndex,
    canStrikeDoctor: canStrike,
    doctorRespawnSeconds:
      doctor.state === 'DEAD_RESPAWN' ? Math.max(0, Math.ceil(doctor.respawnTimer)) : 0,
    questTitle: quest.title,
    questHint: quest.hint,
    doctorDistance: Math.round(docDist),
    doctorState: doctor.state,
    isHiding: player.isHiding,
    crosshairTarget: state.crosshairTarget,
    elapsedSeconds: Math.floor(state.elapsedSeconds),
    dangerLevel: danger,
    statusMessage: state.statusMessage,
    jumpscareActive: state.jumpscareActive,
    electrocuteFlash: state.electrocuteFlash,
    endingMode: state.endingMode,
    endingProgress:
      state.endingMode === 'none'
        ? 0
        : Math.round(Math.min(1, state.endingTimer / Math.max(0.1, state.endingDuration)) * 50) / 50,
    pointerLocked: player.pointerLocked,
    bakeTimeMs,
    potion: state.potion,
    carriedItem: state.carriedItem,
    handReachActive: state.handReachActive,
    inputKeys: state.cachedInputKeys,
  };

  if (!hudCache.shouldEmit(nextHud)) {
    return;
  }
  onHudUpdate(nextHud);
}
