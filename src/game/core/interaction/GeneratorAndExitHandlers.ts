import type { InteractableItem } from '../../../types/game';
import type { InteractionContext } from './InteractionTypes';

export function handleGeneratorInteraction(ctx: InteractionContext, isLightsButton: boolean): void {
  const st = ctx.state;
  const gen = ctx.worldGeom?.generator ?? null;
  if (!st.generatorFueled) {
    let installedSomething = false;
    if (st.hasDiesel && !st.dieselInstalled) {
      st.dieselInstalled = true;
      st.hasDiesel = false;
      if (gen) gen.dieselVisual.visible = true;
      installedSomething = true;
    }
    if (st.hasGenBattery && !st.genBatteryInstalled) {
      st.genBatteryInstalled = true;
      st.hasGenBattery = false;
      if (gen) gen.batteryVisual.visible = true;
      installedSomething = true;
    }

    st.generatorFueled = st.dieselInstalled && st.genBatteryInstalled;
    if (installedSomething) {
      ctx.offscreenClient?.sendCommand({
        type: 'generatorState',
        dieselVisible: st.dieselInstalled,
        batteryVisible: st.genBatteryInstalled,
        fueled: st.generatorFueled,
        powerCut: st.powerCut,
        panelBypassed: st.electricalPanelBypassed,
        lightsOn: st.hospitalLightsOn,
      });
      st.viewmodelUseTimer = 0.36;
      ctx.audio.playGeneratorFuel();
      ctx.emitNoise(0.88, 20.0, ctx.layout.generatorSpot.x, ctx.layout.generatorSpot.z, true);
      st.selectedItemId = ctx.firstInventoryItemId();
      if (st.selectedItemId === null) st.selectedSlotIndex = 0;
      ctx.syncInventoryUI();
      ctx.signals.emit('generator:fueled', {
        hasDiesel: st.dieselInstalled,
        hasBattery: st.genBatteryInstalled,
        ready: st.generatorFueled,
      });
    } else {
      ctx.audio.playLockedRattle();
      ctx.emitNoise(0.46, 7.2, ctx.layout.generatorSpot.x, ctx.layout.generatorSpot.z);
    }

    if (!st.generatorFueled) {
      const miss: string[] = [];
      if (!st.dieselInstalled) miss.push('Канистра дизеля (Хозблок)');
      if (!st.genBatteryInstalled) miss.push('Аккумулятор (Пост охраны)');
      ctx.setStatus(`Генератор не готов! Не хватает: ${miss.join(' и ')}.`, 3.4);
      return;
    }
    ctx.setStatus('Генератор заправлен! Нажмите Кнопку А (380В) или Кнопку Б (Блэкаут)!', 3.4);
    return;
  }

  if (!isLightsButton) {
    if (st.powerCut) {
      ctx.setStatus(
        st.electricalPanelBypassed
          ? 'Кнопка А и Щиток отключены — Главная дверь полностью обесточена.'
          : 'Кнопка А уже нажата! Осталось перерезать кабель в Электрощитовой.',
        2.4,
      );
      return;
    }
    st.powerCut = true;
    const fullyDeenergized = st.powerCut && st.electricalPanelBypassed;
    if (ctx.worldGeom?.mainDoorElectricGroup) {
      ctx.worldGeom.mainDoorElectricGroup.visible = !fullyDeenergized;
    }
    if (ctx.worldGeom?.exitIndicatorMat) {
      ctx.worldGeom.exitIndicatorMat.color.setHex(fullyDeenergized ? 0x22c55e : 0xf59e0b);
      ctx.worldGeom.exitIndicatorMat.emissive.setHex(fullyDeenergized ? 0x22c55e : 0xd97706);
    }
    if (gen) {
      gen.powerLedMat.color.setHex(0x22c55e);
      gen.powerLedMat.emissive.setHex(0x16a34a);
    }
    ctx.offscreenClient?.sendCommand({
      type: 'generatorState',
      dieselVisible: st.dieselInstalled,
      batteryVisible: st.genBatteryInstalled,
      fueled: st.generatorFueled,
      powerCut: true,
      panelBypassed: st.electricalPanelBypassed,
      lightsOn: st.hospitalLightsOn,
    });
    ctx.audio.playGeneratorSwitch(false);
    ctx.emitNoise(1.0, 26.0, ctx.layout.generatorSpot.x, ctx.layout.generatorSpot.z, true);
    ctx.signals.emit('power:cut', { cut: true });
    ctx.setStatus(
      fullyDeenergized
        ? 'КНОПКА А: Напряжение 380В полностью снято с Главной двери!'
        : 'КНОПКА А нажата! Перекусите резервный кабель 380В в Электрощитовой на 1 этаже.',
      3.8,
    );
  } else {
    if (!st.hospitalLightsOn) {
      ctx.setStatus(`Свет уже выключен (~${Math.ceil(ctx.doctor.lightsRestoreTimer)}с до возврата врача).`, 2.2);
      return;
    }
    st.hospitalLightsOn = false;
    ctx.doctor.startBlackoutCountdown(ctx.settings.difficulty);
    if (gen) {
      gen.lightsLedMat.color.setHex(0xef4444);
      gen.lightsLedMat.emissive.setHex(0x991b1b);
    }
    ctx.offscreenClient?.sendCommand({
      type: 'generatorState',
      dieselVisible: st.dieselInstalled,
      batteryVisible: st.genBatteryInstalled,
      fueled: st.generatorFueled,
      powerCut: st.powerCut,
      panelBypassed: st.electricalPanelBypassed,
      lightsOn: false,
    });
    ctx.audio.playGeneratorSwitch(true);
    ctx.emitNoise(0.92, 22.0, ctx.layout.generatorSpot.x, ctx.layout.generatorSpot.z, true);
    ctx.signals.emit('lights:toggled', { lightsOn: false, byDoctor: false });
    ctx.setStatus('КНОПКА Б: БЛЭКАУТ! Без фонаря на [Shift] врач не видит вас дальше 0.5–1м!', 4.2);
  }
}

export function handleExitInteraction(ctx: InteractionContext, item: InteractableItem): void {
  const st = ctx.state;
  if (!st.powerCut || !st.electricalPanelBypassed) {
    ctx.audio.silenceGameplayLoops(0.035);
    ctx.audio.playElectrocution();
    st.electrocuteFlash = true;
    st.shockDeathCause = 'electrocuted';
    st.endingMode = 'death_shock';
    st.endingTimer = 0;
    st.endingDuration = 2.9;
    st.manualZoom = false;
    st.eyeVisionActive = false;
    ctx.player.resetMovementInputs();
    const activeDom = ctx.getActiveCanvas();
    if (activeDom && document.pointerLockElement === activeDom) {
      document.exitPointerLock();
    }
    ctx.setStatus(
      !st.powerCut && !st.electricalPanelBypassed
        ? 'УДАР ТОКОМ 380В! Отключите Генератор в подвале и перережьте кабель в Электрощитовой!'
        : !st.powerCut
          ? 'УДАР ТОКОМ 380В! Сначала обесточьте дверь на генераторе в подвале!'
          : 'УДАР ТОКОМ 380В! Резервный кабель в Электрощитовой всё ещё под напряжением!',
      3.2,
    );
    ctx.signals.emit('ending:started', { mode: 'death', cause: 'electrocuted' });
    return;
  }

  if (st.planksRemaining > 0) {
    if (!st.hasCrowbar) {
      ctx.audio.playLockedRattle();
      ctx.emitNoise(0.46, 7.2, item.x, item.z);
      ctx.setStatus('Доски держат дверь! Найдите Лом в Морге.', 3.0);
      return;
    }
    if (st.selectedItemId !== 'crowbar') {
      st.selectedItemId = 'crowbar';
      ctx.syncInventoryUI();
    }
    st.planksRemaining--;
    const plank = ctx.worldGeom?.mainDoorPlanks[st.planksRemaining];
    if (plank) plank.visible = false;
    ctx.offscreenClient?.sendCommand({ type: 'planksRemaining', remaining: st.planksRemaining });
    ctx.player.swingTimer = 0.42;
    ctx.audio.playPlankBreak();
    ctx.emitNoise(1.0, 28.0, item.x, item.z, true);
    ctx.setStatus(
      st.planksRemaining > 0
        ? `Доска сорвана! Осталось: ${st.planksRemaining}`
        : 'Все доски сняты! Вставьте Мастер-ключ из подвального Сейфа!',
      2.8,
    );
    return;
  }

  if (!st.hasMasterKey) {
    ctx.audio.playLockedRattle();
    ctx.emitNoise(0.46, 7.2, item.x, item.z);
    ctx.setStatus('Замок Главной двери закрыт! Мастер-ключ внутри Сейфа в подвале.', 3.2);
    return;
  }

  st.viewmodelUseTimer = 0.36;
  st.endingMode = 'escape_walk';
  st.endingTimer = 0;
  st.endingDuration = 2.6;
  st.exitDoorOpening = true;
  ctx.player.resetMovementInputs();
  st.manualZoom = false;
  ctx.audio.playDoorToggle(true);
  ctx.audio.playEscapeChime();
  const activeDom = ctx.getActiveCanvas();
  if (activeDom && document.pointerLockElement === activeDom) {
    document.exitPointerLock();
  }
  ctx.setStatus('Главная дверь открыта! Вы выходите на свободу...', 2.5);
  ctx.signals.emit('ending:started', { mode: 'escape', cause: 'doctor' });
}
