import type { HudSnapshot } from '../../types/game';

function sameCrosshair(
  a: HudSnapshot['crosshairTarget'],
  b: HudSnapshot['crosshairTarget'],
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.label === b.label &&
    a.actionText === b.actionText &&
    a.isDoorLocked === b.isDoorLocked &&
    a.doorLockSeconds === b.doorLockSeconds
  );
}

function sameNavTarget(
  a: HudSnapshot['navTarget'],
  b: HudSnapshot['navTarget'],
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.floor === b.floor &&
    a.distanceMeters === b.distanceMeters &&
    a.arrowAngleRad === b.arrowAngleRad
  );
}

function sameInventory(a: HudSnapshot['inventory'], b: HudSnapshot['inventory']): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const ia = a[i];
    const ib = b[i];
    if (
      ia.id !== ib.id ||
      ia.name !== ib.name ||
      ia.description !== ib.description ||
      ia.usesLeft !== ib.usesLeft
    ) {
      return false;
    }
  }
  return true;
}

function sameInputKeys(a: HudSnapshot['inputKeys'], b: HudSnapshot['inputKeys']): boolean {
  if (a === b) return true;
  return (
    a.w === b.w &&
    a.a === b.a &&
    a.s === b.s &&
    a.d === b.d &&
    a.sprint === b.sprint &&
    a.crouch === b.crouch &&
    a.lmb === b.lmb &&
    a.rmb === b.rmb &&
    a.interactE === b.interactE
  );
}

function samePotionStatus(a: HudSnapshot['potion'], b: HudSnapshot['potion']): boolean {
  if (a === b) return true;
  return (
    a.activeEffect === b.activeEffect &&
    a.effectLabel === b.effectLabel &&
    a.effectHint === b.effectHint &&
    a.remainingSeconds === b.remainingSeconds &&
    a.durationSeconds === b.durationSeconds &&
    a.primerColor === b.primerColor &&
    a.primerRemainingSeconds === b.primerRemainingSeconds
  );
}

function sameCarriedItem(a: HudSnapshot['carriedItem'], b: HudSnapshot['carriedItem']): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.label === b.label &&
    a.isBlockedByObstacle === b.isBlockedByObstacle &&
    a.weightKg === b.weightKg
  );
}

/**
 * Diff-cache for HUD snapshots so React only re-renders when quantized HUD fields actually change.
 */
export class HudSnapshotCache {
  private last: HudSnapshot | null = null;

  public reset(): void {
    this.last = null;
  }

  public shouldEmit(next: HudSnapshot): boolean {
    const prev = this.last;
    if (!prev) {
      this.last = next;
      return true;
    }

    const changed =
      prev.battery !== next.battery ||
      prev.flashlightOn !== next.flashlightOn ||
      prev.flashlightUpgraded !== next.flashlightUpgraded ||
      prev.flashlightRecharging !== next.flashlightRecharging ||
      prev.stamina !== next.stamina ||
      prev.noiseLevel !== next.noiseLevel ||
      prev.zoneName !== next.zoneName ||
      prev.floorLevel !== next.floorLevel ||
      prev.doctorBearing !== next.doctorBearing ||
      prev.powerCut !== next.powerCut ||
      prev.hospitalLightsOn !== next.hospitalLightsOn ||
      prev.lightsRestoreSeconds !== next.lightsRestoreSeconds ||
      prev.generatorFueled !== next.generatorFueled ||
      prev.hasDiesel !== next.hasDiesel ||
      prev.hasGenBattery !== next.hasGenBattery ||
      prev.hasBasementKey !== next.hasBasementKey ||
      prev.basementKeyDropped !== next.basementKeyDropped ||
      prev.basementUnlocked !== next.basementUnlocked ||
      prev.hasSafeKey !== next.hasSafeKey ||
      prev.safeOpened !== next.safeOpened ||
      prev.morgueGlassBroken !== next.morgueGlassBroken ||
      prev.planksRemaining !== next.planksRemaining ||
      prev.hasCrowbar !== next.hasCrowbar ||
      prev.hasMasterKey !== next.hasMasterKey ||
      prev.hasWeapon !== next.hasWeapon ||
      prev.hasBrokenAxe !== next.hasBrokenAxe ||
      prev.hasWireCutters !== next.hasWireCutters ||
      prev.hasBoltCutters !== next.hasBoltCutters ||
      prev.hasHammer !== next.hasHammer ||
      prev.hasScrewdriver !== next.hasScrewdriver ||
      prev.electricalPanelBypassed !== next.electricalPanelBypassed ||
      prev.hasMap !== next.hasMap ||
      prev.eyeCharges !== next.eyeCharges ||
      prev.eyeVisionActive !== next.eyeVisionActive ||
      prev.eyeVisionSeconds !== next.eyeVisionSeconds ||
      prev.zoomActive !== next.zoomActive ||
      prev.zoomLevel !== next.zoomLevel ||
      prev.doorBreachSeconds !== next.doorBreachSeconds ||
      prev.isCrouching !== next.isCrouching ||
      prev.wakeUpActive !== next.wakeUpActive ||
      prev.wakeUpProgress !== next.wakeUpProgress ||
      prev.wakeUpBlink !== next.wakeUpBlink ||
      prev.wakeUpBlurPx !== next.wakeUpBlurPx ||
      prev.targetFps !== next.targetFps ||
      prev.vsync !== next.vsync ||
      prev.doctorLightEnraged !== next.doctorLightEnraged ||
      prev.doctorEnragedSpeech !== next.doctorEnragedSpeech ||
      prev.selectedItemId !== next.selectedItemId ||
      prev.selectedSlotIndex !== next.selectedSlotIndex ||
      prev.canStrikeDoctor !== next.canStrikeDoctor ||
      prev.doctorRespawnSeconds !== next.doctorRespawnSeconds ||
      prev.questTitle !== next.questTitle ||
      prev.questHint !== next.questHint ||
      prev.doctorDistance !== next.doctorDistance ||
      prev.doctorState !== next.doctorState ||
      prev.isHiding !== next.isHiding ||
      prev.elapsedSeconds !== next.elapsedSeconds ||
      prev.dangerLevel !== next.dangerLevel ||
      prev.statusMessage !== next.statusMessage ||
      prev.jumpscareActive !== next.jumpscareActive ||
      prev.electrocuteFlash !== next.electrocuteFlash ||
      prev.endingMode !== next.endingMode ||
      prev.endingProgress !== next.endingProgress ||
      prev.pointerLocked !== next.pointerLocked ||
      prev.bakeTimeMs !== next.bakeTimeMs ||
      prev.playerPos.x !== next.playerPos.x ||
      prev.playerPos.z !== next.playerPos.z ||
      prev.playerPos.yaw !== next.playerPos.yaw ||
      prev.handReachActive !== next.handReachActive ||
      !sameCarriedItem(prev.carriedItem, next.carriedItem) ||
      !sameCrosshair(prev.crosshairTarget, next.crosshairTarget) ||
      !sameNavTarget(prev.navTarget, next.navTarget) ||
      !sameInventory(prev.inventory, next.inventory) ||
      !sameInputKeys(prev.inputKeys, next.inputKeys) ||
      !samePotionStatus(prev.potion, next.potion);

    if (!changed) {
      return false;
    }

    this.last = next;
    return true;
  }
}
