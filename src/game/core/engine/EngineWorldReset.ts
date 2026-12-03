import * as THREE from 'three';
import type { SceneObjectRecord } from '../../../types/editor';
import { applyDoorPadlockPose } from '../../world/InteractablesGeometryBuilder';
import { applyCabinetOpenPose } from '../../world/PropsAndFurnitureBuilder';
import type { EngineContextAccess } from './EngineContextBuilders';
import { collectWorldInteractableStates, loadSavedZoomLevel } from './EngineTypes';

export function resetGameWorldState(
  a: EngineContextAccess,
  wakeStartPos: THREE.Vector3,
  setWakeStartYaw: (y: number) => void,
  resetClocksAndFrame: () => void,
): void {
  a.audio.stopCriticalSounds();
  a.signals.resetCache();
  a.pathfinder.invalidateCache();
  a.physicalGrab.reset();
  a.player.reset();
  a.doctor.reset();

  const doctorRig = a.getDoctorRig();
  doctorRig.root.rotation.set(0, a.doctor.yaw, 0);
  doctorRig.root.position.set(a.doctor.x, a.doctor.y, a.doctor.z);

  const worldGeom = a.getWorldGeom();
  const recById = new Map<string, SceneObjectRecord>(a.layout.sceneLayout.objects.map((r) => [r.id, r]));
  a.interactables.length = 0;
  a.interactables.push(...a.layout.createInitialInteractables());
  a.interactableById.clear();
  for (const it of a.interactables) {
    a.interactableById.set(it.id, it);
    if (it.type === 'cabinet') a.getSimCabinets().get(it.id)?.setLootType(it.lootType);
    const m = worldGeom?.interactableMeshes.get(it.id);
    if (m) {
      m.visible = it.type !== 'basement_key';
      m.position.set(it.x, it.y ?? 0, it.z);
      m.rotation.set(0, it.facingAngle ?? 0, 0);
    }
  }

  for (const d of a.getSimDoors().values()) {
    const rec = recById.get(d.id);
    if (rec) { d.worldPos.set(rec.x, rec.y ?? 0, rec.z); d.facingAngle = rec.yaw || 0; }
    d.isOpen = Boolean(rec?.variant?.isOpen);
    d.targetAngle = d.isOpen ? Math.PI * 0.48 : 0;
    d.currentAngle = d.targetAngle;
    d.doorPivot.rotation.y = d.currentAngle;
    d.isLocked = rec?.variant?.isLocked ?? d.isBasementEntry;
    d.lockTimer = 0; d.breachProgress = 0; d.nextBashSoundAt = 0; d.bashShake = 0;
    d.lockProgress = d.isLocked ? 1 : 0; d.padlockSwingVel = 0;
    applyDoorPadlockPose(d, 1, 0);
    d.lockLedMat.color.setHex(d.isLocked ? (d.isBasementEntry ? 0xf59e0b : 0xef4444) : 0x22c55e);
    d.lockLedMat.emissive.setHex(d.isLocked ? (d.isBasementEntry ? 0xd97706 : 0x991b1b) : 0x16a34a);
    a.layout.setDoorOpen(d.col, d.row, d.isOpen, d.id);
  }

  for (const l of a.getSimLockers().values()) {
    const rec = recById.get(l.id);
    if (rec) { l.worldPos.set(rec.x, rec.y ?? 0, rec.z); l.facingAngle = rec.yaw || 0; l.scaleZ = Math.max(0.25, rec.scale?.z ?? 1); }
    l.targetDoorAngle = 0; l.currentDoorAngle = 0; l.doorAutoCloseTimer = 0;
    l.doorPivot.rotation.y = 0; l.playerSpottedInside = false;
  }

  for (const cab of a.getSimCabinets().values()) {
    const rec = recById.get(cab.id);
    cab.targetOpen = rec?.variant?.isOpen ? 1 : 0;
    cab.currentOpen = cab.targetOpen;
    applyCabinetOpenPose(cab);
    if (cab.lootMesh) cab.lootMesh.visible = true;
  }

  for (const ep of a.getSimElectricalPanels().values()) {
    ep.targetOpen = 0; ep.currentOpen = 0; ep.coverPivot.rotation.y = 0; ep.isCut = false;
    for (const sc of ep.screws) sc.visible = true;
    ep.cutWireMesh.visible = true;
    for (const st of ep.cutWireBrokenMeshes) st.visible = false;
    ep.ledMat.color.setHex(0xef4444); ep.ledMat.emissive.setHex(0xdc2626);
  }

  for (const cb of a.getSimChainedBarriers().values()) {
    cb.isUnlocked = false; cb.targetAngle = 0; cb.currentAngle = 0; cb.gatePivot.rotation.y = 0;
    cb.chainGroup.visible = true; cb.padlockGroup.visible = true;
    const it = a.interactableById.get(cb.id);
    if (it) { it.isOpen = false; it.isLocked = true; a.layout.setChainedBarrierOpen(it.id, it.x, it.z, false); }
  }

  for (const nc of a.getSimNailedCrates().values()) {
    nc.isBroken = false; nc.plankGroup.visible = true; nc.lootHolder.visible = false;
  }

  for (const vg of a.getSimVentGrates().values()) {
    vg.isOpen = false; vg.targetAngle = 0; vg.currentAngle = 0; vg.gratePivot.rotation.y = 0;
    for (const sc of vg.screwMeshes) sc.visible = true;
    const it = a.interactableById.get(vg.id);
    if (it) { it.isOpen = false; a.layout.setVentOpen(it.id, it.x, it.z, false); }
  }

  if (worldGeom?.morgueGlass) {
    worldGeom.morgueGlass.glassPane.visible = true;
    worldGeom.morgueGlass.safeKeyInside.visible = true;
    worldGeom.morgueGlass.brokenShards.visible = false;
  }
  if (worldGeom?.generator) {
    worldGeom.generator.dieselVisual.visible = false;
    worldGeom.generator.batteryVisual.visible = false;
    worldGeom.generator.powerLedMat.color.setHex(0xef4444); worldGeom.generator.powerLedMat.emissive.setHex(0xef4444);
    worldGeom.generator.lightsLedMat.color.setHex(0x4ade80); worldGeom.generator.lightsLedMat.emissive.setHex(0x22c55e);
  }
  if (worldGeom?.safeBox) {
    worldGeom.safeBox.targetAngle = 0; worldGeom.safeBox.currentAngle = 0;
    worldGeom.safeBox.doorPivot.rotation.y = 0; worldGeom.safeBox.masterKeyVisual.visible = true;
  }

  const exitRec = a.layout.sceneLayout.objects.find((o) => o.type === 'exit');
  const initialPlanks = Math.max(0, Math.min(3, exitRec?.variant?.planksCount ?? 3));
  worldGeom?.mainDoorPlanks.forEach((p, idx) => (p.visible = idx < initialPlanks));
  if (worldGeom?.mainDoorElectricGroup) worldGeom.mainDoorElectricGroup.visible = true;
  if (worldGeom?.exitIndicatorMat) { worldGeom.exitIndicatorMat.color.setHex(0x38bdf8); worldGeom.exitIndicatorMat.emissive.setHex(0x38bdf8); }
  if (worldGeom?.exitDoorPivot) worldGeom.exitDoorPivot.rotation.y = 0;

  Object.assign(a.st, {
    powerCut: false, electricalPanelBypassed: false, hospitalLightsOn: true, dieselInstalled: false, genBatteryInstalled: false,
    generatorFueled: false, hasDiesel: false, hasGenBattery: false, hasBasementKey: false, basementKeyDropped: false,
    basementUnlocked: false, hasSafeKey: false, safeOpened: false, morgueGlassBroken: false, planksRemaining: initialPlanks,
    hasCrowbar: false, hasMasterKey: false, hasWeapon: false, hasBrokenAxe: false, hasWireCutters: false, hasBoltCutters: false,
    hasHammer: false, hasScrewdriver: false, hasFlashlightMod: false, hasMap: false, activeNavTargetId: null,
    selectedItemId: null, selectedSlotIndex: 0, eyeCharges: 1, eyeVisionActive: false, eyeVisionTimer: 0, manualZoom: false,
    zoomLevel: loadSavedZoomLevel(), elapsedSeconds: 0, jumpscareActive: false, jumpscareTimer: 0, electrocuteFlash: false,
    endingMode: 'none', endingTimer: 0, exitDoorOpening: false, exitDoorAngle: 0, doorShakeImpulse: 0, lockerTransition: null,
    crosshairTarget: null, crosshairItem: null, lastWorkerHitId: null, forceNextWorkerRaycast: false, mainSparkOverride: -1,
    viewmodelUseTimer: 0, cachedInventoryMask: -1, cachedNavTarget: null, carriedItem: null, handReachActive: false, flashLensGlow: 0, statusMessage: null,
  });

  a.flashlightFade.reset(false);
  a.lightCullState.blackedOut = false;
  a.lightCullState.needsSync = true;
  a.potionManager.reset();
  a.st.potion = a.potionManager.getHudStatus();
  const cam = a.getCamera();
  if (cam) { cam.fov = 72; cam.updateProjectionMatrix(); }
  resetClocksAndFrame();
  a.syncInventoryUI();
  a.getEditorFacade().syncAiAndCreakFromLayout();
  a.creakingFloors.resetCooldowns();

  const wakeBed = recById.get('bed_iso_wake');
  const bx = wakeBed?.x ?? 4.8, by = wakeBed?.y ?? 0, bz = wakeBed?.z ?? 7.5, bYaw = wakeBed?.yaw ?? 0;
  wakeStartPos.set(bx - Math.cos(bYaw) * 0.52, by + 0.72, bz + Math.sin(bYaw) * 0.52);
  const startYaw = a.player.yaw - 0.35;
  setWakeStartYaw(startYaw);
  a.st.wakeUpDuration = 4.0;
  a.st.wakeUpTimer = 4.0;
  a.st.wakeUpActive = !a.getEditorFacade().editor?.active;
  a.st.wakeUpBlink = a.st.wakeUpActive ? 1 : 0;
  a.st.wakeUpBlurPx = a.st.wakeUpActive ? 14 : 0;
  if (a.st.wakeUpActive && cam) {
    cam.position.copy(wakeStartPos);
    cam.rotation.set(1.04, startYaw, 0.14, 'YXZ');
    a.getHeldViewmodels().root.visible = false;
    a.audio.playWakeUpGasp();
  }

  const settings = a.getSettings();
  a.getOffscreenClient()?.sendCommand({
    type: 'resetWorld',
    states: collectWorldInteractableStates(a.interactables),
    initialPlanks,
    difficulty: settings.difficulty,
    fogDensity: settings.fogDensity,
  });
  for (let i = 0; i < Math.min(3, a.layout.patrolPoints.length); i++) {
    a.pathfinder.prewarmPathAsync(a.doctor.x, a.doctor.z, a.layout.patrolPoints[i].x, a.layout.patrolPoints[i].z, false);
  }
  a.emitHud();
}
