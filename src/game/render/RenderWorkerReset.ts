import * as THREE from 'three';
import type { SurfaceMaterialConfig } from '../../types/editor';
import { HospitalLayout } from '../map/HospitalLayout';
import { buildHospitalGeometry } from '../world/HospitalGeometryBuilder';
import { applyDoorPadlockPose } from '../world/InteractablesGeometryBuilder';
import { applyCabinetOpenPose } from '../world/PropsAndFurnitureBuilder';
import type { RenderWorkerCommand } from './RenderProtocol';
import { applyWorkerPerformanceMode } from './RenderWorkerSetup';
import { postWorkerOut, type RenderWorkerRuntime } from './RenderWorkerState';

export function handleWorkerWorldResetAndRebuild(
  rt: RenderWorkerRuntime,
  cmd: Extract<RenderWorkerCommand, { type: 'resetWorld' | 'rebuildLayout' }>,
  requeueReset: (c: Extract<RenderWorkerCommand, { type: 'resetWorld' }>) => void,
): void {
  if (cmd.type === 'resetWorld') {
    if (!rt.worldGeom || !rt.layout) return;
    if (rt.carriedPropMesh) {
      rt.scene?.remove(rt.carriedPropMesh);
      rt.carriedPropMesh = null;
      rt.carriedPropType = null;
    }
    for (const dm of rt.droppedPropMeshes.values()) {
      rt.scene?.remove(dm);
    }
    rt.droppedPropMeshes.clear();
    rt.curDifficulty = cmd.difficulty;
    const isNightmare = cmd.difficulty === 'nightmare';
    if (rt.scene) {
      rt.scene.background = new THREE.Color(isNightmare ? 0x0d0608 : 0x09100e);
      if (rt.scene.fog instanceof THREE.FogExp2) {
        rt.scene.fog.color.setHex(isNightmare ? 0x16090c : 0x0c1412);
        rt.scene.fog.density = cmd.fogDensity;
      }
    }
    rt.doctorRig?.setDifficulty(cmd.difficulty);
    if (rt.doctorRig) rt.doctorRig.root.visible = true;

    for (const st of cmd.states) {
      const item = rt.interactableById.get(st.id);
      if (item) {
        item.collected = st.collected;
        item.isOpen = st.isOpen;
        item.isLocked = st.isLocked;
        if (st.lootType !== undefined) item.lootType = st.lootType;
      }
      if (st.lootType !== undefined) {
        rt.worldGeom.cabinets.get(st.id)?.setLootType(st.lootType);
      }
      const mesh = rt.worldGeom.interactableMeshes.get(st.id);
      if (mesh) {
        if (item?.type === 'basement_key') mesh.visible = false;
        else if (item && item.type !== 'cabinet' && item.type !== 'door' && item.type !== 'basement_door') {
          mesh.visible = !st.collected;
        }
      }
    }

    for (const d of rt.worldGeom.doors.values()) {
      d.isOpen = false;
      d.targetAngle = 0;
      d.currentAngle = 0;
      d.doorPivot.rotation.y = 0;
      d.isLocked = d.isBasementEntry;
      d.lockTimer = 0;
      d.breachProgress = 0;
      d.bashShake = 0;
      d.lockProgress = d.isBasementEntry ? 1 : 0;
      d.padlockSwingVel = 0;
      applyDoorPadlockPose(d, 1, 0);
      d.lockLedMat.color.setHex(d.isBasementEntry ? 0xf59e0b : 0x22c55e);
      d.lockLedMat.emissive.setHex(d.isBasementEntry ? 0xd97706 : 0x16a34a);
      rt.layout.setDoorOpen(d.col, d.row, false, d.id);
    }
    for (const l of rt.worldGeom.lockers.values()) {
      l.targetDoorAngle = 0;
      l.currentDoorAngle = 0;
      l.doorAutoCloseTimer = 0;
      l.doorPivot.rotation.y = 0;
    }
    for (const cab of rt.worldGeom.cabinets.values()) {
      cab.targetOpen = 0;
      cab.currentOpen = 0;
      applyCabinetOpenPose(cab);
    }
    for (const ep of rt.worldGeom.electricalPanels.values()) {
      ep.targetOpen = 0;
      ep.currentOpen = 0;
      ep.coverPivot.rotation.y = 0;
      ep.isCut = false;
      for (const sc of ep.screws) sc.visible = true;
      ep.cutWireMesh.visible = true;
      for (const stub of ep.cutWireBrokenMeshes) stub.visible = false;
      ep.ledMat.color.setHex(0xef4444);
      ep.ledMat.emissive.setHex(0xdc2626);
    }
    for (const cb of rt.worldGeom.chainedBarriers.values()) {
      cb.isUnlocked = false;
      cb.targetAngle = 0;
      cb.currentAngle = 0;
      cb.gatePivot.rotation.y = 0;
      cb.chainGroup.visible = true;
      cb.padlockGroup.visible = true;
      const item = rt.interactableById.get(cb.id);
      if (item) {
        item.isOpen = false;
        item.isLocked = true;
        rt.layout.setChainedBarrierOpen(item.id, item.x, item.z, false);
      }
    }
    for (const nc of rt.worldGeom.nailedCrates.values()) {
      nc.isBroken = false;
      nc.plankGroup.visible = true;
      nc.lootHolder.visible = false;
    }
    for (const vg of rt.worldGeom.ventGrates.values()) {
      vg.isOpen = false;
      vg.targetAngle = 0;
      vg.currentAngle = 0;
      vg.gratePivot.rotation.y = 0;
      for (const sc of vg.screwMeshes) sc.visible = true;
      const item = rt.interactableById.get(vg.id);
      if (item) {
        item.isOpen = false;
        rt.layout.setVentOpen(item.id, item.x, item.z, false);
      }
    }
    if (rt.worldGeom.morgueGlass) {
      rt.worldGeom.morgueGlass.glassPane.visible = true;
      rt.worldGeom.morgueGlass.safeKeyInside.visible = true;
      rt.worldGeom.morgueGlass.brokenShards.visible = false;
    }
    if (rt.worldGeom.generator) {
      rt.worldGeom.generator.dieselVisual.visible = false;
      rt.worldGeom.generator.batteryVisual.visible = false;
      rt.worldGeom.generator.powerLedMat.color.setHex(0xef4444);
      rt.worldGeom.generator.powerLedMat.emissive.setHex(0xef4444);
      rt.worldGeom.generator.lightsLedMat.color.setHex(0x4ade80);
      rt.worldGeom.generator.lightsLedMat.emissive.setHex(0x22c55e);
    }
    if (rt.worldGeom.safeBox) {
      rt.worldGeom.safeBox.targetAngle = 0;
      rt.worldGeom.safeBox.currentAngle = 0;
      rt.worldGeom.safeBox.doorPivot.rotation.y = 0;
      rt.worldGeom.safeBox.masterKeyVisual.visible = true;
    }
    rt.worldGeom.mainDoorPlanks.forEach((p, idx) => (p.visible = idx < cmd.initialPlanks));
    rt.lastPowerCut = false;
    rt.lastPanelBypassed = false;
    rt.exitElectrified = true;
    if (rt.worldGeom.mainDoorElectricGroup) rt.worldGeom.mainDoorElectricGroup.visible = true;
    if (rt.worldGeom.exitIndicatorMat) {
      rt.worldGeom.exitIndicatorMat.color.setHex(0x38bdf8);
      rt.worldGeom.exitIndicatorMat.emissive.setHex(0x38bdf8);
    }
    if (rt.worldGeom.exitDoorPivot) rt.worldGeom.exitDoorPivot.rotation.y = 0;
    rt.lightCullState.blackedOut = false;
    rt.lightCullState.needsSync = true;
    rt.rayState.lastSentHitId = undefined;
    return;
  }

  if (!rt.scene || !rt.textures || !rt.fogUniforms) return;
  if (rt.worldGeom) {
    rt.scene.remove(rt.worldGeom.root);
    rt.worldGeom.dispose();
  }
  rt.culler.invalidateCache();
  rt.layout = new HospitalLayout(cmd.sceneLayoutData);
  rt.interactables = rt.layout.createInitialInteractables();
  rt.interactableById.clear();
  for (const it of rt.interactables) rt.interactableById.set(it.id, it);
  rt.worldGeom = buildHospitalGeometry(rt.layout, rt.textures, rt.interactables, rt.fogUniforms, cmd.difficulty);
  if (cmd.sceneLayoutData.surfaceMaterials) {
    rt.lastSurfaceMaterials = {
      ...cmd.sceneLayoutData.surfaceMaterials,
    } as Record<string, SurfaceMaterialConfig>;
  }
  if (Object.keys(rt.lastSurfaceMaterials).length > 0 && rt.renderer) {
    rt.worldGeom.applySurfaceMaterials(
      rt.lastSurfaceMaterials,
      rt.workerPbrCache,
      rt.renderer.capabilities.getMaxAnisotropy(),
    );
  }
  rt.scene.add(rt.worldGeom.root);
  applyWorkerPerformanceMode(rt, rt.curShaderQuality !== 'high');

  const pvsInputs = rt.culler.buildPvsInputs(rt.layout, rt.worldGeom);
  postWorkerOut({ type: 'pvsInputs', pvsInputs }, [
    pvsInputs.grid.buffer,
    pvsInputs.carved.buffer,
    pvsInputs.boxes.buffer,
  ]);
  requeueReset({
    type: 'resetWorld',
    states: cmd.states,
    initialPlanks: cmd.initialPlanks,
    difficulty: cmd.difficulty,
    fogDensity: cmd.fogDensity,
  });
}
