import * as THREE from 'three';
import type { SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyMetricBoxUVs } from '../MeshUvUtils';
import {
  applyRecordTransform,
  syncTriggerHitMesh,
  tagSceneObjectHierarchy,
  type HitMeshEntry,
} from '../PropsAndFurnitureBuilder';
import { enableGroupMeshShadows, type InteractablesBuildContext } from './InteractablesTypes';

export function buildExitDoorNode(
  item: InteractableItem,
  rec: SceneObjectRecord,
  ctx: InteractablesBuildContext,
): boolean {
  const {
    root, fogUniforms, disposables, raycastTargets,
    interactableMeshes, sceneObjectGroups, triggerHitMeshes, mats, exitRefs,
  } = ctx;

  const g = new THREE.Group();
  applyRecordTransform(g, rec);

  const sideFrameGeo = new THREE.BoxGeometry(0.18, 2.74, 0.36);
  const lintelGeo = new THREE.BoxGeometry(2.74, 0.22, 0.38);
  const thresholdGeo = new THREE.BoxGeometry(2.6, 0.04, 0.44);
  const frameLeft = new THREE.Mesh(sideFrameGeo, mats.bedFrameMat);
  frameLeft.position.set(-1.28, 1.37, 0);
  const frameRight = new THREE.Mesh(sideFrameGeo, mats.bedFrameMat);
  frameRight.position.set(1.28, 1.37, 0);
  const frameTop = new THREE.Mesh(lintelGeo, mats.bedFrameMat);
  frameTop.position.set(0, 2.68, 0);
  const threshold = new THREE.Mesh(thresholdGeo, mats.steelMat);
  threshold.position.set(0, 0.02, 0);
  disposables.push(sideFrameGeo, lintelGeo, thresholdGeo);
  g.add(frameLeft, frameRight, frameTop, threshold);

  const exitDoorPivot = new THREE.Group();
  exitDoorPivot.position.set(-1.175, 0, 0);

  const coreDoorGeo = applyMetricBoxUVs(new THREE.BoxGeometry(2.35, 2.58, 0.22), 1.15);
  const coreDoor = new THREE.Mesh(coreDoorGeo, mats.lockerMat);
  coreDoor.position.set(1.175, 1.29, 0);

  const leafPanelGeo = new THREE.BoxGeometry(1.06, 2.38, 0.05);
  const leftLeaf = new THREE.Mesh(leafPanelGeo, mats.bedFrameMat);
  leftLeaf.position.set(0.58, 1.29, -0.11);
  const rightLeaf = new THREE.Mesh(leafPanelGeo, mats.bedFrameMat);
  rightLeaf.position.set(1.77, 1.29, -0.11);

  const kickPlateGeo = new THREE.BoxGeometry(1.0, 0.36, 0.03);
  const kickL = new THREE.Mesh(kickPlateGeo, mats.steelMat);
  kickL.position.set(0.58, 0.22, -0.135);
  const kickR = new THREE.Mesh(kickPlateGeo, mats.steelMat);
  kickR.position.set(1.77, 0.22, -0.135);

  const seamGeo = new THREE.BoxGeometry(0.08, 2.52, 0.07);
  const seamBar = new THREE.Mesh(seamGeo, mats.steelMat);
  seamBar.position.set(1.175, 1.29, -0.12);

  const winFrameGeo = new THREE.BoxGeometry(0.46, 0.54, 0.04);
  const winGlassGeo = new THREE.BoxGeometry(0.38, 0.46, 0.025);
  const winBarGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.46, 6);
  for (const wx of [0.58, 1.77]) {
    const wf = new THREE.Mesh(winFrameGeo, mats.gripMat);
    wf.position.set(wx, 1.72, -0.13);
    const wg = new THREE.Mesh(winGlassGeo, mats.glassMat);
    wg.position.set(wx, 1.72, -0.14);
    exitDoorPivot.add(wf, wg);
    for (const bx of [-0.1, 0, 0.1]) {
      const barMesh = new THREE.Mesh(winBarGeo, mats.steelMat);
      barMesh.position.set(wx + bx, 1.72, -0.155);
      exitDoorPivot.add(barMesh);
    }
  }

  const pushBarGeo = new THREE.CylinderGeometry(0.024, 0.024, 1.78, 8);
  const pushBar = new THREE.Mesh(pushBarGeo, mats.steelMat);
  pushBar.rotation.z = Math.PI / 2;
  pushBar.position.set(1.175, 1.06, -0.17);
  const pushMountGeo = new THREE.BoxGeometry(0.08, 0.11, 0.06);
  const mountL = new THREE.Mesh(pushMountGeo, mats.gripMat);
  mountL.position.set(0.32, 1.06, -0.15);
  const mountR = new THREE.Mesh(pushMountGeo, mats.gripMat);
  mountR.position.set(2.03, 1.06, -0.15);

  const lockPlateGeo = new THREE.BoxGeometry(0.24, 0.34, 0.06);
  const lockPlate = new THREE.Mesh(lockPlateGeo, mats.gripMat);
  lockPlate.position.set(1.175, 1.2, -0.145);
  const padlockGeo = new THREE.BoxGeometry(0.12, 0.14, 0.05);
  const padlock = new THREE.Mesh(padlockGeo, mats.brassMat);
  padlock.position.set(1.175, 1.15, -0.175);
  const shackleGeo = new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI);
  const shackle = new THREE.Mesh(shackleGeo, mats.steelMat);
  shackle.position.set(1.175, 1.22, -0.175);

  disposables.push(
    coreDoorGeo, leafPanelGeo, kickPlateGeo, seamGeo, winFrameGeo, winGlassGeo,
    winBarGeo, pushBarGeo, pushMountGeo, lockPlateGeo, padlockGeo, shackleGeo,
  );
  exitDoorPivot.add(coreDoor, leftLeaf, rightLeaf, kickL, kickR, seamBar, pushBar, mountL, mountR, lockPlate, padlock, shackle);
  g.add(exitDoorPivot);
  exitRefs.exitDoorPivot = exitDoorPivot;

  const boxHousingGeo = new THREE.BoxGeometry(1.74, 0.22, 0.14);
  const boxHousing = new THREE.Mesh(boxHousingGeo, mats.gripMat);
  boxHousing.position.set(0, 2.48, -0.18);
  const exitIndicatorMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.2,
  });
  exitRefs.exitIndicatorMat = exitIndicatorMat;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.13, 0.06), exitIndicatorMat);
  bar.position.set(0, 2.48, -0.23);
  disposables.push(boxHousingGeo, bar.geometry, exitIndicatorMat);
  g.add(boxHousing, bar);

  const breakerGeo = new THREE.BoxGeometry(0.32, 0.56, 0.18);
  const breakerBox = new THREE.Mesh(breakerGeo, mats.gripMat);
  breakerBox.position.set(1.38, 1.48, -0.19);
  const warnPlateGeo = new THREE.BoxGeometry(0.22, 0.16, 0.03);
  const warnPlate = new THREE.Mesh(warnPlateGeo, mats.amberMat);
  warnPlate.position.set(1.38, 1.56, -0.285);
  const conduitGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.35, 8);
  const conduit = new THREE.Mesh(conduitGeo, mats.steelMat);
  conduit.position.set(1.38, 2.08, -0.19);
  disposables.push(breakerGeo, warnPlateGeo, conduitGeo);
  g.add(breakerBox, warnPlate, conduit);

  exitRefs.mainDoorPlanks.length = 0;
  const plankGeo = applyMetricBoxUVs(new THREE.BoxGeometry(2.5, 0.19, 0.075), 0.85);
  const boltHeadGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.04, 6);
  disposables.push(plankGeo, boltHeadGeo);
  const activePlanks = rec.variant?.planksCount ?? 3;
  const plankSpecs = [{ y: 0.72, rz: -0.06 }, { y: 1.32, rz: 0.05 }, { y: 1.92, rz: -0.04 }];
  for (let i = 0; i < plankSpecs.length; i++) {
    const spec = plankSpecs[i];
    const plank = new THREE.Mesh(plankGeo, mats.plankMat);
    plank.position.set(0, spec.y, -0.185);
    plank.rotation.z = spec.rz;
    plank.visible = i < activePlanks;
    for (const bx of [-1.1, 1.1]) {
      const bolt = new THREE.Mesh(boltHeadGeo, mats.steelMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(bx, 0, -0.035);
      plank.add(bolt);
    }
    g.add(plank);
    exitRefs.mainDoorPlanks.push(plank);
  }

  const mainDoorElectricGroup = new THREE.Group();
  exitRefs.mainDoorElectricGroup = mainDoorElectricGroup;
  exitRefs.mainDoorSparks.length = 0;
  exitRefs.mainDoorWires.length = 0;
  const mainDoorSparkMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 3.0,
  });
  exitRefs.mainDoorSparkMat = mainDoorSparkMat;
  const wireGeo = new THREE.BoxGeometry(2.28, 0.035, 0.035);
  const sparkNodeGeo = new THREE.OctahedronGeometry(0.085, 0);
  const insulGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.12, 8);
  disposables.push(mainDoorSparkMat, wireGeo, sparkNodeGeo, insulGeo);
  for (let i = 0; i < 3; i++) {
    const py = 0.56 + i * 0.65;
    const wire = new THREE.Mesh(wireGeo, mainDoorSparkMat);
    wire.position.set(0, py, -0.24);
    wire.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.11;
    wire.userData.baseY = py;
    wire.userData.baseRz = wire.rotation.z;
    mainDoorElectricGroup.add(wire);
    exitRefs.mainDoorWires.push(wire);

    const spark = new THREE.Mesh(sparkNodeGeo, mainDoorSparkMat);
    spark.position.set((i - 1) * 0.7, py + 0.05, -0.27);
    spark.userData.baseY = py + 0.05;
    spark.userData.phase = i * 2.1;
    mainDoorElectricGroup.add(spark);
    exitRefs.mainDoorSparks.push(spark);

    for (const ix of [-1.14, 1.14]) {
      const ins = new THREE.Mesh(insulGeo, mats.cyanMat);
      ins.rotation.x = Math.PI / 2;
      ins.position.set(ix, py, -0.22);
      mainDoorElectricGroup.add(ins);
    }
  }
  g.add(mainDoorElectricGroup);

  const hit = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.75, 0.95), mats.invisibleHitMat);
  hit.position.set(0, 1.35, 0);
  hit.userData.interactableId = item.id;
  disposables.push(hit.geometry);
  g.add(hit);

  const hitEntry: HitMeshEntry = { mesh: hit, baseSizeX: 2.6, baseSizeY: 2.75, baseSizeZ: 0.95 };
  triggerHitMeshes.set(item.id, hitEntry);
  syncTriggerHitMesh(hitEntry, rec);

  enableGroupMeshShadows(g, mats, true, true);
  tagSceneObjectHierarchy(g, item.id);
  raycastTargets.push(hit);
  root.add(g);
  interactableMeshes.set(item.id, g);
  sceneObjectGroups.set(item.id, g);
  return true;
}
