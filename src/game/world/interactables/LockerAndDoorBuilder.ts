import * as THREE from 'three';
import type { SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import { CELL_SIZE, DOOR_OPENING_WIDTH, getFloorHeightAt } from '../../map/HospitalLayout';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyDoorLeafPartUVs } from '../MeshUvUtils';
import {
  applyRecordTransform,
  syncTriggerHitMesh,
  tagSceneObjectHierarchy,
  type HitMeshEntry,
} from '../PropsAndFurnitureBuilder';
import {
  applyDoorPadlockPose,
  enableGroupMeshShadows,
  type Door3D,
  type InteractablesBuildContext,
} from './InteractablesTypes';

export function buildLockerInteractable(
  item: InteractableItem,
  rec: SceneObjectRecord,
  ctx: InteractablesBuildContext,
): void {
  const {
    root,
    raycastTargets,
    interactableMeshes,
    sceneObjectGroups,
    triggerHitMeshes,
    lockers,
    mats,
    geos,
  } = ctx;

  const lw = 1.04;
  const lh = 2.15;
  const ld = 0.84;
  const wallThick = 0.05;
  const lDoorW = lw - wallThick * 2;

  const g = new THREE.Group();
  const ly = rec.y ?? getFloorHeightAt(rec.x, rec.z);
  applyRecordTransform(g, { x: rec.x, y: ly, z: rec.z, yaw: rec.yaw, scale: rec.scale });

  const back = new THREE.Mesh(geos.lockerBackGeo, mats.lockerMat);
  back.position.set(0, lh / 2, -ld / 2 + wallThick / 2);
  const left = new THREE.Mesh(geos.lockerSideGeo, mats.lockerMat);
  left.position.set(-lw / 2 + wallThick / 2, lh / 2, 0);
  const right = new THREE.Mesh(geos.lockerSideGeo, mats.lockerMat);
  right.position.set(lw / 2 - wallThick / 2, lh / 2, 0);
  const top = new THREE.Mesh(geos.lockerCapGeo, mats.lockerMat);
  top.position.set(0, lh - wallThick / 2, 0);
  const bottom = new THREE.Mesh(geos.lockerCapGeo, mats.lockerMat);
  bottom.position.set(0, wallThick / 2, 0);
  g.add(back, left, right, top, bottom);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-lDoorW / 2, lh / 2, ld / 2 - 0.02);

  const lowerPanel = new THREE.Mesh(geos.lockerLowerGeo, mats.lockerMat);
  lowerPanel.position.set(lDoorW / 2, -0.34, 0);
  const upperPanel = new THREE.Mesh(geos.lockerUpperGeo, mats.lockerMat);
  upperPanel.position.set(lDoorW / 2, 0.92, 0);
  const leftStile = new THREE.Mesh(geos.lockerStileGeo, mats.lockerMat);
  leftStile.position.set(0.045, 0.57, 0);
  const rightStile = new THREE.Mesh(geos.lockerStileGeo, mats.lockerMat);
  rightStile.position.set(lDoorW - 0.045, 0.57, 0);
  doorPivot.add(lowerPanel, upperPanel, leftStile, rightStile);

  for (const sy of [0.78, 0.67, 0.39]) {
    const slat = new THREE.Mesh(geos.lockerSlatGeo, mats.lockerMat);
    slat.position.set(lDoorW / 2, sy, 0.005);
    slat.rotation.x = 0.28;
    doorPivot.add(slat);
  }

  const handle = new THREE.Mesh(geos.lockerHandleGeo, mats.bedFrameMat);
  handle.position.set(lDoorW - 0.1, 0, 0.045);
  doorPivot.add(handle);
  g.add(doorPivot);

  const proxy = new THREE.Mesh(geos.lockerHitGeo, mats.invisibleHitMat);
  proxy.position.set(0, lh / 2, 0.22);
  proxy.userData.interactableId = item.id;
  proxy.userData.isTriggerHit = true;
  g.add(proxy);

  const hitEntry: HitMeshEntry = {
    mesh: proxy,
    baseSizeX: lw + 0.24,
    baseSizeY: lh + 0.1,
    baseSizeZ: ld + 0.44,
  };
  triggerHitMeshes.set(item.id, hitEntry);
  syncTriggerHitMesh(hitEntry, rec);

  enableGroupMeshShadows(g, mats, true, true);
  tagSceneObjectHierarchy(g, item.id);
  root.add(g);
  raycastTargets.push(proxy);
  interactableMeshes.set(item.id, g);
  sceneObjectGroups.set(item.id, g);
  lockers.set(item.id, {
    id: item.id,
    group: g,
    doorPivot,
    worldPos: new THREE.Vector3(rec.x, ly, rec.z),
    facingAngle: rec.yaw || 0,
    scaleZ: Math.max(0.1, rec.scale?.z ?? 1),
    targetDoorAngle: 0,
    currentDoorAngle: 0,
    doorAutoCloseTimer: 0,
    playerSpottedInside: false,
  });
}

export function buildDoorInteractable(
  item: InteractableItem,
  rec: SceneObjectRecord,
  ctx: InteractablesBuildContext,
): void {
  const {
    root,
    layout,
    difficulty,
    fogUniforms,
    disposables,
    raycastTargets,
    interactableMeshes,
    sceneObjectGroups,
    doors,
    mats,
    geos,
  } = ctx;

  const dc = layout.doorCells.find((d) => d.id === item.id);
  const isBasementEntry = dc?.isBasementEntry ?? item.type === 'basement_door';
  const doorGroup = new THREE.Group();
  applyRecordTransform(doorGroup, rec);

  const dW = DOOR_OPENING_WIDTH - 0.04;
  const dH = 2.34;
  const dD = 0.085;
  const frameCasingGeo = new THREE.BoxGeometry(0.085, dH + 0.06, 0.26);
  const frameTopCasingGeo = new THREE.BoxGeometry(DOOR_OPENING_WIDTH + 0.14, 0.1, 0.28);
  const casingMat = isBasementEntry ? mats.bedFrameMat : mats.woodMat;
  const frameL = new THREE.Mesh(frameCasingGeo, casingMat);
  frameL.position.set(-DOOR_OPENING_WIDTH * 0.5 - 0.02, 1.18, 0);
  const frameR = new THREE.Mesh(frameCasingGeo, casingMat);
  frameR.position.set(DOOR_OPENING_WIDTH * 0.5 + 0.02, 1.18, 0);
  const frameTop = new THREE.Mesh(frameTopCasingGeo, casingMat);
  frameTop.position.set(0, 2.39, 0);
  doorGroup.add(frameL, frameR, frameTop);
  disposables.push(frameCasingGeo, frameTopCasingGeo);

  const pivot = new THREE.Group();
  pivot.position.set(-dW / 2, 1.18, 0);

  const winW = 0.44;
  const winH = 0.52;
  const winY = 0.4;
  const stileW = (dW - winW) / 2;
  const leafMat = isBasementEntry ? mats.lockerMat : mats.doorMat;

  const leafGroup = new THREE.Group();
  leafGroup.position.set(dW / 2, 0, 0);

  const leftStileGeo = applyDoorLeafPartUVs(new THREE.BoxGeometry(stileW, dH, dD), -dW / 2 + stileW / 2, 0, dW, dH, 1.2);
  const rightStileGeo = applyDoorLeafPartUVs(new THREE.BoxGeometry(stileW, dH, dD), dW / 2 - stileW / 2, 0, dW, dH, 1.2);
  const leftStile = new THREE.Mesh(leftStileGeo, leafMat);
  leftStile.position.set(-dW / 2 + stileW / 2, 0, 0);
  const rightStile = new THREE.Mesh(rightStileGeo, leafMat);
  rightStile.position.set(dW / 2 - stileW / 2, 0, 0);
  leafGroup.add(leftStile, rightStile);

  const topH = dH / 2 - (winY + winH / 2);
  const topRailGeo = applyDoorLeafPartUVs(new THREE.BoxGeometry(winW, topH, dD), 0, winY + winH / 2 + topH / 2, dW, dH, 1.2);
  const topRail = new THREE.Mesh(topRailGeo, leafMat);
  topRail.position.set(0, winY + winH / 2 + topH / 2, 0);

  const botH = winY - winH / 2 - (-dH / 2);
  const botRailGeo = applyDoorLeafPartUVs(new THREE.BoxGeometry(winW, botH, dD), 0, -dH / 2 + botH / 2, dW, dH, 1.2);
  const botRail = new THREE.Mesh(botRailGeo, leafMat);
  botRail.position.set(0, -dH / 2 + botH / 2, 0);
  leafGroup.add(topRail, botRail);

  const lockRailGeo = new THREE.BoxGeometry(dW * 0.82, 0.09, dD + 0.018);
  const lockRail = new THREE.Mesh(lockRailGeo, casingMat);
  lockRail.position.set(0, -0.02, 0);
  const panelGeo = new THREE.BoxGeometry(dW * 0.72, 0.64, dD + 0.02);
  const panel = new THREE.Mesh(panelGeo, casingMat);
  panel.position.set(0, -0.54, 0);
  const innerTrimGeo = new THREE.BoxGeometry(dW * 0.56, 0.48, dD + 0.028);
  const innerTrim = new THREE.Mesh(innerTrimGeo, leafMat);
  innerTrim.position.set(0, -0.54, 0);
  leafGroup.add(lockRail, panel, innerTrim);

  const kickGeo = new THREE.BoxGeometry(dW + 0.01, 0.25, dD + 0.015);
  const kickplate = new THREE.Mesh(kickGeo, isBasementEntry ? mats.steelMat : mats.brassMat);
  kickplate.position.set(0, -dH / 2 + 0.125, 0);
  leafGroup.add(kickplate);

  const hingeGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.11, 8);
  for (const hy of [-0.72, 0.0, 0.76]) {
    const hinge = new THREE.Mesh(hingeGeo, mats.brassMat);
    hinge.position.set(-dW / 2 + 0.01, hy, dD * 0.5 + 0.008);
    leafGroup.add(hinge);
  }

  const winFrameGeo = new THREE.BoxGeometry(winW + 0.07, winH + 0.07, dD + 0.036);
  const winFrame = new THREE.Mesh(winFrameGeo, casingMat);
  winFrame.position.set(0, winY, 0);
  leafGroup.add(winFrame);

  const glassPaneGeo = new THREE.BoxGeometry(winW - 0.02, winH - 0.02, 0.015);
  const glassPane = new THREE.Mesh(glassPaneGeo, mats.glassMat);
  glassPane.position.set(0, winY, 0);
  glassPane.castShadow = false;
  glassPane.receiveShadow = true;
  leafGroup.add(glassPane);

  const barHGeo = new THREE.CylinderGeometry(0.0055, 0.0055, winW - 0.02, 6);
  const barH = new THREE.Mesh(barHGeo, mats.steelMat);
  barH.rotation.z = Math.PI / 2;
  barH.position.set(0, winY, 0);
  const barVGeo = new THREE.CylinderGeometry(0.0055, 0.0055, winH - 0.02, 6);
  const barV = new THREE.Mesh(barVGeo, mats.steelMat);
  barV.position.set(0, winY, 0);
  leafGroup.add(barH, barV);

  const roseGeo = new THREE.BoxGeometry(0.06, 0.19, 0.015);
  const handleRoseF = new THREE.Mesh(roseGeo, mats.brassMat);
  handleRoseF.position.set(DOOR_OPENING_WIDTH - 0.18, -0.06, dD * 0.5 + 0.008);
  const handleRoseB = new THREE.Mesh(roseGeo, mats.brassMat);
  handleRoseB.position.set(DOOR_OPENING_WIDTH - 0.18, -0.06, -dD * 0.5 - 0.008);
  const handleF = new THREE.Mesh(geos.doorHandleGeo, mats.brassMat);
  handleF.position.set(DOOR_OPENING_WIDTH - 0.21, -0.05, 0.085);
  const handleB = new THREE.Mesh(geos.doorHandleGeo, mats.brassMat);
  handleB.position.set(DOOR_OPENING_WIDTH - 0.21, -0.05, -0.085);

  const haspX = dW - 0.11;
  const haspY = -0.22;
  const haspPlateF = new THREE.Mesh(geos.padlockHaspGeo, mats.steelMat);
  haspPlateF.position.set(haspX, haspY, dD * 0.5 + 0.015);
  const haspPlateB = new THREE.Mesh(geos.padlockHaspGeo, mats.steelMat);
  haspPlateB.position.set(haspX, haspY, -dD * 0.5 - 0.015);
  const stapleGeo = new THREE.TorusGeometry(0.018, 0.006, 6, 10, Math.PI);
  const stapleF = new THREE.Mesh(stapleGeo, mats.steelMat);
  stapleF.rotation.x = Math.PI / 2;
  stapleF.position.set(haspX + 0.04, haspY, dD * 0.5 + 0.025);
  const stapleB = new THREE.Mesh(stapleGeo, mats.steelMat);
  stapleB.rotation.x = -Math.PI / 2;
  stapleB.position.set(haspX + 0.04, haspY, -dD * 0.5 - 0.025);

  const padlockPivot = new THREE.Group();
  padlockPivot.position.set(haspX + 0.04, haspY - 0.02, dD * 0.5 + 0.055);
  const padlockBody = new THREE.Mesh(geos.padlockBodyGeo, mats.brassMat);
  padlockBody.position.set(0, -0.065, 0);
  const keyholeGeo = new THREE.BoxGeometry(0.016, 0.038, 0.048);
  const keyhole = new THREE.Mesh(keyholeGeo, mats.gripMat);
  keyhole.position.set(0, -0.068, 0);
  const collarRingGeo = new THREE.BoxGeometry(0.094, 0.018, 0.05);
  const collarRing = new THREE.Mesh(collarRingGeo, mats.amberMat);
  collarRing.position.set(0, -0.02, 0);

  const padlockShacklePivot = new THREE.Group();
  padlockShacklePivot.position.set(-0.022, -0.018, 0);
  const shackle = new THREE.Mesh(geos.padlockShackleGeo, mats.steelMat);
  shackle.position.set(0.022, 0.004, 0);
  padlockShacklePivot.add(shackle);
  padlockPivot.add(padlockBody, keyhole, collarRing, padlockShacklePivot);

  const backPadBody = new THREE.Mesh(geos.padlockBodyGeo, mats.brassMat);
  backPadBody.position.set(haspX + 0.04, haspY - 0.082, -dD * 0.5 - 0.055);
  const backShackle = new THREE.Mesh(geos.padlockShackleGeo, mats.steelMat);
  backShackle.position.set(haspX + 0.04, haspY - 0.032, -dD * 0.5 - 0.055);

  disposables.push(
    leftStileGeo, rightStileGeo, topRailGeo, botRailGeo, lockRailGeo, panelGeo, innerTrimGeo,
    kickGeo, hingeGeo, winFrameGeo, glassPaneGeo, barHGeo, barVGeo, roseGeo, stapleGeo, keyholeGeo, collarRingGeo,
  );

  const initLocked = rec.variant?.isLocked ?? isBasementEntry;
  const lockLedMat = new HorrorSurfaceMaterial({
    globals: fogUniforms,
    color: isBasementEntry ? 0xf59e0b : initLocked ? 0xef4444 : 0x22c55e,
    emissive: isBasementEntry ? 0xd97706 : initLocked ? 0xdc2626 : 0x16a34a,
    emissiveIntensity: initLocked || isBasementEntry ? 2.4 : 0.9,
  });
  disposables.push(lockLedMat);

  const ledFront = new THREE.Mesh(geos.lockLedGeo, lockLedMat);
  ledFront.position.set(DOOR_OPENING_WIDTH - 0.2, 0.14, 0.062);
  const ledBack = new THREE.Mesh(geos.lockLedGeo, lockLedMat);
  ledBack.position.set(DOOR_OPENING_WIDTH - 0.2, 0.14, -0.062);

  const hit = new THREE.Mesh(geos.doorHitGeo, mats.invisibleHitMat);
  hit.position.set((DOOR_OPENING_WIDTH - 0.04) / 2, 0, 0);
  hit.userData.interactableId = item.id;
  hit.userData.isTriggerHit = true;

  const thresholdHit = new THREE.Mesh(geos.doorHitGeo, mats.invisibleHitMat);
  thresholdHit.position.set(0, 1.18, 0);
  thresholdHit.userData.interactableId = item.id;
  thresholdHit.userData.isTriggerHit = true;

  pivot.add(
    leafGroup, handleRoseF, handleRoseB, handleF, handleB, haspPlateF, haspPlateB,
    stapleF, stapleB, padlockPivot, backPadBody, backShackle, ledFront, ledBack, hit,
  );
  doorGroup.add(pivot, thresholdHit);
  enableGroupMeshShadows(doorGroup, mats, true, true);
  glassPane.castShadow = false;

  tagSceneObjectHierarchy(doorGroup, item.id);
  root.add(doorGroup);
  raycastTargets.push(hit, thresholdHit);
  interactableMeshes.set(item.id, doorGroup);
  sceneObjectGroups.set(item.id, doorGroup);

  const c = CELL_SIZE;
  const col = dc?.col ?? Math.floor(rec.x / c);
  const row = dc?.row ?? Math.floor(rec.z / c);
  const doorRec: Door3D = {
    id: item.id,
    group: doorGroup,
    col,
    row,
    isBasementEntry,
    doorPivot: pivot,
    worldPos: new THREE.Vector3(rec.x, rec.y ?? 0, rec.z),
    facingAngle: rec.yaw || 0,
    isOpen: Boolean(rec.variant?.isOpen),
    targetAngle: rec.variant?.isOpen ? Math.PI * 0.48 : 0,
    currentAngle: rec.variant?.isOpen ? Math.PI * 0.48 : 0,
    isLocked: initLocked,
    lockTimer: 0,
    breachProgress: 0,
    breachRequired: difficulty === 'nightmare' ? 5.2 : 6.5,
    nextBashSoundAt: 0,
    bashShake: 0,
    padlockPivot,
    padlockShacklePivot,
    lockProgress: initLocked ? 1 : 0,
    padlockSwingVel: 0,
    lockLedMat,
  };
  applyDoorPadlockPose(doorRec, 1, 0);
  doors.set(item.id, doorRec);
}
