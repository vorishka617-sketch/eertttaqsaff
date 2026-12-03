import * as THREE from 'three';
import { createLutDataTexture } from '../workers/ComputeWorkerPool';
import { applyDoorPadlockPose } from '../world/InteractablesGeometryBuilder';
import { applyCabinetOpenPose } from '../world/PropsAndFurnitureBuilder';
import { buildThreeTextureFromRgba } from '../world/PbrTextureAssetStore';
import {
  F_VM_LOOK_DX,
  F_VM_LOOK_DY,
  type RenderWorkerCommand,
} from './RenderProtocol';
import {
  applyWorkerPerformanceMode,
  buildWorkerSceneWorld,
  onWorkerContextLost,
  onWorkerContextRestored,
} from './RenderWorkerSetup';
import {
  createRenderWorkerRuntime,
  postWorkerOut,
} from './RenderWorkerState';
import { handleWorkerWorldResetAndRebuild } from './RenderWorkerReset';

const rt = createRenderWorkerRuntime();

self.onmessage = (e: MessageEvent<RenderWorkerCommand>) => {
  const cmd = e.data;
  try {
    switch (cmd.type) {
      case 'init': {
        buildWorkerSceneWorld(rt, cmd);
        break;
      }
      case 'frame': {
        rt.pendingLookDX += cmd.buffer[F_VM_LOOK_DX];
        rt.pendingLookDY += cmd.buffer[F_VM_LOOK_DY];
        rt.latestFrame.set(cmd.buffer);
        rt.hasLatestFrame = true;
        break;
      }
      case 'setLuts': {
        rt.blueNoiseTex?.dispose();
        rt.mistTex?.dispose();
        rt.blueNoiseTex = createLutDataTexture(cmd.blueNoisePixels, cmd.size, THREE.NearestFilter);
        rt.mistTex = createLutDataTexture(cmd.volumetricMistPixels, cmd.size, THREE.LinearFilter);
        if (rt.fogUniforms) {
          rt.fogUniforms.uMistTex.value = rt.mistTex;
          rt.fogUniforms.uHasMistTex.value = 1;
        }
        rt.postProcess?.setLutTextures(rt.blueNoiseTex, rt.mistTex);
        break;
      }
      case 'applyPvs': {
        rt.culler.applyPvsBake({
          generation: cmd.generation,
          wordsPerCell: cmd.wordsPerCell,
          boxCount: cmd.boxCount,
          bitset: cmd.bitset,
        });
        break;
      }
      case 'activeSlot': {
        rt.heldViewmodels?.setActive(cmd.itemId);
        break;
      }
      case 'doorState': {
        const door = rt.worldGeom?.doors.get(cmd.id);
        const item = rt.interactableById.get(cmd.id);
        if (door) {
          door.isOpen = cmd.isOpen;
          door.lockTimer = cmd.lockTimer;
          door.breachProgress = cmd.breachProgress;
          door.targetAngle = cmd.targetAngle;
          if (cmd.bashShake !== undefined) door.bashShake = cmd.bashShake;
          if (door.isLocked !== cmd.isLocked) {
            door.padlockSwingVel += cmd.isLocked ? -2.4 : 2.8;
          }
          door.isLocked = cmd.isLocked;
          applyDoorPadlockPose(door, 0.016, 0);
          if (door.isBasementEntry && cmd.isLocked) {
            door.lockLedMat.color.setHex(0xf59e0b);
            door.lockLedMat.emissive.setHex(0xd97706);
          } else {
            door.lockLedMat.color.setHex(cmd.isLocked ? 0xef4444 : 0x22c55e);
            door.lockLedMat.emissive.setHex(cmd.isLocked ? 0x991b1b : 0x16a34a);
          }
          rt.layout?.setDoorOpen(door.col, door.row, cmd.isOpen, door.id);
        }
        if (item) {
          item.isOpen = cmd.isOpen;
          item.isLocked = cmd.isLocked;
        }
        break;
      }
      case 'lockerState': {
        const l = rt.worldGeom?.lockers.get(cmd.id);
        if (l) {
          l.targetDoorAngle = cmd.targetDoorAngle;
          l.doorAutoCloseTimer = cmd.doorAutoCloseTimer;
        }
        break;
      }
      case 'cabinetState': {
        const cab = rt.worldGeom?.cabinets.get(cmd.id);
        const item = rt.interactableById.get(cmd.id);
        if (cab) {
          cab.targetOpen = cmd.targetOpen;
          if (cmd.lootType !== undefined) cab.setLootType(cmd.lootType);
        }
        if (item) {
          item.isOpen = cmd.isOpen;
        }
        break;
      }
      case 'itemVisible': {
        const mesh = rt.worldGeom?.interactableMeshes.get(cmd.id);
        const item = rt.interactableById.get(cmd.id);
        if (mesh) {
          mesh.visible = cmd.visible;
          if (cmd.x !== undefined && cmd.y !== undefined && cmd.z !== undefined) {
            mesh.position.set(cmd.x, cmd.y, cmd.z);
          }
        }
        if (item) {
          item.collected = !cmd.visible;
          if (cmd.x !== undefined && cmd.y !== undefined && cmd.z !== undefined) {
            item.x = cmd.x;
            item.y = cmd.y;
            item.z = cmd.z;
          }
        }
        break;
      }
      case 'morgueGlassBroken': {
        if (rt.worldGeom?.morgueGlass) {
          rt.worldGeom.morgueGlass.glassPane.visible = !cmd.broken;
          rt.worldGeom.morgueGlass.safeKeyInside.visible = !cmd.broken;
          rt.worldGeom.morgueGlass.brokenShards.visible = cmd.broken;
        }
        break;
      }
      case 'safeOpened': {
        if (rt.worldGeom?.safeBox) {
          rt.worldGeom.safeBox.targetAngle = cmd.opened ? -Math.PI * 0.58 : 0;
          rt.worldGeom.safeBox.masterKeyVisual.visible = !cmd.opened;
        }
        break;
      }
      case 'generatorState': {
        rt.lastPowerCut = cmd.powerCut;
        if (cmd.panelBypassed !== undefined) {
          rt.lastPanelBypassed = cmd.panelBypassed;
        }
        rt.exitElectrified = !(rt.lastPowerCut && rt.lastPanelBypassed);
        if (rt.worldGeom?.generator) {
          rt.worldGeom.generator.dieselVisual.visible = cmd.dieselVisible;
          rt.worldGeom.generator.batteryVisual.visible = cmd.batteryVisible;
          rt.worldGeom.generator.powerLedMat.color.setHex(cmd.fueled ? 0x4ade80 : 0xef4444);
          rt.worldGeom.generator.powerLedMat.emissive.setHex(cmd.fueled ? 0x22c55e : 0xef4444);
          rt.worldGeom.generator.lightsLedMat.color.setHex(cmd.lightsOn ? 0x4ade80 : 0xef4444);
          rt.worldGeom.generator.lightsLedMat.emissive.setHex(cmd.lightsOn ? 0x22c55e : 0x991b1b);
        }
        if (rt.worldGeom?.mainDoorElectricGroup) {
          rt.worldGeom.mainDoorElectricGroup.visible = rt.exitElectrified;
        }
        if (rt.worldGeom?.exitIndicatorMat) {
          rt.worldGeom.exitIndicatorMat.color.setHex(rt.exitElectrified ? 0x38bdf8 : 0x22c55e);
          rt.worldGeom.exitIndicatorMat.emissive.setHex(rt.exitElectrified ? 0x38bdf8 : 0x22c55e);
        }
        break;
      }
      case 'electricalPanelState': {
        const ep = rt.worldGeom?.electricalPanels.get(cmd.id);
        const item = rt.interactableById.get(cmd.id);
        if (ep) {
          ep.targetOpen = cmd.targetOpen;
          ep.isCut = cmd.isCut;
          for (const sc of ep.screws) sc.visible = !cmd.isOpen;
          ep.cutWireMesh.visible = !cmd.isCut;
          for (const stub of ep.cutWireBrokenMeshes) stub.visible = cmd.isCut;
          ep.ledMat.color.setHex(cmd.isCut ? 0x22c55e : 0xef4444);
          ep.ledMat.emissive.setHex(cmd.isCut ? 0x16a34a : 0xdc2626);
        }
        if (item) {
          item.isOpen = cmd.isOpen;
          item.collected = cmd.isCut;
        }
        break;
      }
      case 'chainedBarrierState': {
        const cb = rt.worldGeom?.chainedBarriers.get(cmd.id);
        const item = rt.interactableById.get(cmd.id);
        if (cb) {
          cb.isUnlocked = cmd.isUnlocked;
          cb.targetAngle = cmd.targetAngle;
          cb.chainGroup.visible = !cmd.isUnlocked;
          cb.padlockGroup.visible = !cmd.isUnlocked;
        }
        if (item) {
          item.isOpen = cmd.isUnlocked;
          item.isLocked = !cmd.isUnlocked;
          rt.layout?.setChainedBarrierOpen(item.id, item.x, item.z, cmd.isUnlocked);
        }
        break;
      }
      case 'nailedCrateState': {
        const nc = rt.worldGeom?.nailedCrates.get(cmd.id);
        const item = rt.interactableById.get(cmd.id);
        if (nc) {
          nc.isBroken = cmd.isBroken;
          nc.plankGroup.visible = !cmd.isBroken;
          nc.lootHolder.visible = cmd.isBroken && !cmd.lootCollected;
        }
        if (item) {
          item.isOpen = cmd.isBroken;
          if (cmd.lootCollected !== undefined) {
            item.collected = cmd.lootCollected;
          }
        }
        break;
      }
      case 'ventGrateState': {
        const vg = rt.worldGeom?.ventGrates.get(cmd.id);
        const item = rt.interactableById.get(cmd.id);
        if (vg) {
          vg.isOpen = cmd.isOpen;
          vg.targetAngle = cmd.targetAngle;
          for (const sc of vg.screwMeshes) sc.visible = !cmd.isOpen;
        }
        if (item) {
          item.isOpen = cmd.isOpen;
          rt.layout?.setVentOpen(item.id, item.x, item.z, cmd.isOpen);
        }
        break;
      }
      case 'planksRemaining': {
        rt.worldGeom?.mainDoorPlanks.forEach((p, idx) => {
          p.visible = idx < cmd.remaining;
        });
        break;
      }
      case 'carriedPropState': {
        if (!rt.scene) break;
        if (!cmd.active || !cmd.itemType) {
          if (rt.carriedPropMesh) {
            rt.scene.remove(rt.carriedPropMesh);
            rt.carriedPropMesh = null;
            rt.carriedPropType = null;
          }
          break;
        }
        if (!rt.carriedPropMesh || rt.carriedPropType !== cmd.itemType) {
          if (rt.carriedPropMesh) rt.scene.remove(rt.carriedPropMesh);
          const built = rt.propFactory.build(cmd.itemType, 'carried').group;
          rt.carriedPropMesh = built;
          rt.carriedPropType = cmd.itemType;
          rt.scene.add(built);
        }
        rt.carriedPropMesh.position.set(cmd.x, cmd.y, cmd.z);
        rt.carriedPropMesh.quaternion.set(cmd.qx, cmd.qy, cmd.qz, cmd.qw);
        break;
      }
      case 'droppedPropState': {
        if (!rt.scene) break;
        const existing = rt.droppedPropMeshes.get(cmd.id);
        if (cmd.remove) {
          if (existing) {
            rt.scene.remove(existing);
            rt.droppedPropMeshes.delete(cmd.id);
          }
          break;
        }
        let mesh = existing;
        if (!mesh) {
          mesh = rt.propFactory.build(cmd.itemType, 'carried').group;
          rt.droppedPropMeshes.set(cmd.id, mesh);
          rt.scene.add(mesh);
        }
        mesh.position.set(cmd.x, cmd.y, cmd.z);
        mesh.quaternion.set(cmd.qx, cmd.qy, cmd.qz, cmd.qw);
        break;
      }
      case 'setSettings': {
        rt.curShaderQuality = cmd.shaderQuality;
        rt.curDifficulty = cmd.difficulty;
        rt.curEffectScale = cmd.effectScale;
        rt.framePacer.configure(cmd.targetFps, cmd.vsync);
        const isHigh = cmd.shaderQuality === 'high';
        if (rt.scene?.fog instanceof THREE.FogExp2) {
          rt.scene.fog.density = cmd.fogDensity;
        }
        if (rt.renderer) {
          rt.renderer.setPixelRatio(rt.isSoftwareGl ? Math.min(1, cmd.pixelRatio) : cmd.pixelRatio);
          rt.postProcess?.setQuality(isHigh);
          rt.postProcess?.setEffectScale(cmd.effectScale);
          applyWorkerPerformanceMode(rt, !isHigh);
        }
        rt.doctorRig?.setDifficulty(cmd.difficulty);
        break;
      }
      case 'resize': {
        if (rt.camera && rt.renderer) {
          rt.camera.aspect = cmd.width / cmd.height;
          rt.camera.updateProjectionMatrix();
          rt.renderer.setPixelRatio(rt.isSoftwareGl ? Math.min(1, cmd.pixelRatio) : cmd.pixelRatio);
          rt.renderer.setSize(cmd.width, cmd.height, false);
          if (cmd.effectScale !== undefined) {
            rt.curEffectScale = cmd.effectScale;
            rt.postProcess?.setEffectScale(cmd.effectScale);
          }
          rt.postProcess?.setSize(cmd.width, cmd.height);
        }
        break;
      }
      case 'resetWorld':
      case 'rebuildLayout': {
        handleWorkerWorldResetAndRebuild(rt, cmd, (c) => self.onmessage?.({ data: c } as MessageEvent<RenderWorkerCommand>));
        break;
      }
      case 'setSurfaceMaterials': {
        const aniso = rt.renderer ? rt.renderer.capabilities.getMaxAnisotropy() : 4;
        for (let i = 0; i < cmd.assets.length; i++) {
          const asset = cmd.assets[i];
          let entry = rt.workerPbrCache.get(asset.assetId);
          if (!entry) {
            entry = {};
            rt.workerPbrCache.set(asset.assetId, entry);
          }
          entry[asset.slot]?.dispose();
          const rgba = new Uint8ClampedArray(
            asset.pixels.buffer,
            asset.pixels.byteOffset,
            asset.pixels.byteLength,
          );
          entry[asset.slot] = buildThreeTextureFromRgba(
            rgba,
            asset.width,
            asset.height,
            asset.slot,
            aniso,
          );
        }
        rt.lastSurfaceMaterials = { ...cmd.surfaceMaterials };
        rt.worldGeom?.applySurfaceMaterials(rt.lastSurfaceMaterials, rt.workerPbrCache, aniso);
        break;
      }
      case 'setActive': {
        rt.workerActive = cmd.active;
        break;
      }
      case 'dispose': {
        rt.disposed = true;
        rt.framePacer.stop();
        rt.workerCanvas = null;
        void onWorkerContextLost;
        void onWorkerContextRestored;
        void applyCabinetOpenPose;
        rt.postProcess?.dispose();
        rt.worldGeom?.dispose();
        rt.doctorRig?.dispose();
        rt.heldViewmodels?.dispose();
        if (rt.carriedPropMesh) {
          rt.scene?.remove(rt.carriedPropMesh);
          rt.carriedPropMesh = null;
          rt.carriedPropType = null;
        }
        for (const dm of rt.droppedPropMeshes.values()) {
          rt.scene?.remove(dm);
        }
        rt.droppedPropMeshes.clear();
        rt.propFactory.dispose();
        rt.textures?.dispose();
        for (const entry of rt.workerPbrCache.values()) {
          entry.albedo?.dispose();
          entry.roughness?.dispose();
          entry.metalness?.dispose();
          entry.normal?.dispose();
        }
        rt.workerPbrCache.clear();
        rt.blueNoiseTex?.dispose();
        rt.mistTex?.dispose();
        rt.scene?.clear();
        rt.renderer?.renderLists?.dispose();
        rt.renderer?.dispose();
        rt.renderer?.forceContextLoss();
        break;
      }
    }
  } catch (err) {
    postWorkerOut({
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
