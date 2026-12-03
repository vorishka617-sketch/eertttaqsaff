import * as THREE from 'three';
import type { SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyMetricBoxUVs } from '../MeshUvUtils';
import {
  applyRecordTransform,
  buildLootItemVisual,
  getSharedPropsGeos,
  syncTriggerHitMesh,
  tagSceneObjectHierarchy,
  type HitMeshEntry,
} from '../PropsAndFurnitureBuilder';
import {
  enableGroupMeshShadows,
  type InteractablesBuildContext,
} from './InteractablesTypes';
import { buildExitDoorNode } from './ExitDoorBuilder';

const WALL_HEIGHT_DUCT = 3.3;

export function buildQuestNodeInteractable(
  item: InteractableItem,
  rec: SceneObjectRecord,
  ctx: InteractablesBuildContext,
): boolean {
  const {
    root,
    fogUniforms,
    disposables,
    raycastTargets,
    interactableMeshes,
    sceneObjectGroups,
    triggerHitMeshes,
    electricalPanels,
    chainedBarriers,
    nailedCrates,
    ventGrates,
    mats,
    exitRefs,
  } = ctx;

  if (item.type === 'electrical_panel') {
    const g = new THREE.Group();
    applyRecordTransform(g, rec);

    const cabGeo = new THREE.BoxGeometry(0.68, 0.94, 0.2);
    const frameGeo = new THREE.BoxGeometry(0.74, 1.0, 0.06);
    const conduitGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.15, 8);
    const coverGeo = new THREE.BoxGeometry(0.66, 0.9, 0.035);
    const warnGeo = new THREE.BoxGeometry(0.26, 0.22, 0.015);
    const screwGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.03, 6);
    screwGeo.rotateX(Math.PI / 2);
    const wireGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8);
    const busGeo = new THREE.BoxGeometry(0.46, 0.08, 0.05);
    const breakerGeo = new THREE.BoxGeometry(0.1, 0.14, 0.07);
    const ledGeo = new THREE.SphereGeometry(0.035, 8, 8);
    const hitGeo = new THREE.BoxGeometry(0.96, 1.32, 0.75);

    const ledMat = new HorrorSurfaceMaterial({
      globals: fogUniforms,
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 2.5,
    });
    const liveWireMat = new HorrorSurfaceMaterial({
      globals: fogUniforms,
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.85,
      roughness: 0.45,
    });
    disposables.push(
      cabGeo, frameGeo, conduitGeo, coverGeo, warnGeo, screwGeo, wireGeo,
      busGeo, breakerGeo, ledGeo, hitGeo, ledMat, liveWireMat,
    );

    const body = new THREE.Mesh(cabGeo, mats.lockerMat);
    body.position.set(0, 1.38, 0);
    const surround = new THREE.Mesh(frameGeo, mats.bedFrameMat);
    surround.position.set(0, 1.38, -0.06);
    const conduitTop = new THREE.Mesh(conduitGeo, mats.rustPipeMat);
    conduitTop.position.set(-0.18, 2.38, 0);
    const conduitTop2 = new THREE.Mesh(conduitGeo, mats.rustPipeMat);
    conduitTop2.position.set(0.18, 2.38, 0);
    g.add(body, surround, conduitTop, conduitTop2);

    const busTop = new THREE.Mesh(busGeo, mats.brassMat);
    busTop.position.set(0, 1.66, 0.095);
    const busBot = new THREE.Mesh(busGeo, mats.brassMat);
    busBot.position.set(0, 1.12, 0.095);
    const breakerL = new THREE.Mesh(breakerGeo, mats.gripMat);
    breakerL.position.set(-0.14, 1.38, 0.1);
    const breakerR = new THREE.Mesh(breakerGeo, mats.gripMat);
    breakerR.position.set(0.14, 1.38, 0.1);

    const cutWireMesh = new THREE.Mesh(wireGeo, liveWireMat);
    cutWireMesh.position.set(0, 1.39, 0.115);

    const stubGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.15, 8);
    disposables.push(stubGeo);
    const stubTop = new THREE.Mesh(stubGeo, mats.redMat);
    stubTop.position.set(0, 1.54, 0.115);
    stubTop.rotation.z = 0.26;
    stubTop.visible = false;
    const stubBot = new THREE.Mesh(stubGeo, mats.redMat);
    stubBot.position.set(0, 1.24, 0.115);
    stubBot.rotation.z = -0.28;
    stubBot.visible = false;

    const ledMesh = new THREE.Mesh(ledGeo, ledMat);
    ledMesh.position.set(0.22, 1.72, 0.125);
    g.add(busTop, busBot, breakerL, breakerR, cutWireMesh, stubTop, stubBot, ledMesh);

    const coverPivot = new THREE.Group();
    coverPivot.position.set(-0.33, 1.38, 0.12);
    const coverDoor = new THREE.Mesh(coverGeo, mats.lockerMat);
    coverDoor.position.set(0.33, 0, 0);
    const warnPlate = new THREE.Mesh(warnGeo, mats.amberMat);
    warnPlate.position.set(0.33, 0.12, 0.02);
    const panelHandleGeo = new THREE.BoxGeometry(0.032, 0.14, 0.035);
    disposables.push(panelHandleGeo);
    const handle = new THREE.Mesh(panelHandleGeo, mats.gripMat);
    handle.position.set(0.58, -0.05, 0.025);
    coverPivot.add(coverDoor, warnPlate, handle);

    const screws: THREE.Mesh[] = [];
    for (const sx of [0.05, 0.61]) {
      for (const sy of [-0.39, 0.39]) {
        const sc = new THREE.Mesh(screwGeo, mats.brassMat);
        sc.position.set(sx, sy, 0.022);
        coverPivot.add(sc);
        screws.push(sc);
      }
    }
    g.add(coverPivot);

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, 1.38, 0.12);
    hit.userData.interactableId = item.id;
    g.add(hit);

    const hitEntry: HitMeshEntry = { mesh: hit, baseSizeX: 0.96, baseSizeY: 1.32, baseSizeZ: 0.75 };
    triggerHitMeshes.set(item.id, hitEntry);
    syncTriggerHitMesh(hitEntry, rec);

    const isOpen = Boolean(rec.variant?.isOpen);
    const isCut = item.collected === true;
    coverPivot.rotation.y = isOpen ? -1.85 : 0;
    for (const sc of screws) sc.visible = !isOpen;
    cutWireMesh.visible = !isCut;
    stubTop.visible = isCut;
    stubBot.visible = isCut;

    enableGroupMeshShadows(g, mats, true, true);
    tagSceneObjectHierarchy(g, item.id);
    raycastTargets.push(hit);
    root.add(g);
    interactableMeshes.set(item.id, g);
    sceneObjectGroups.set(item.id, g);

    electricalPanels.set(item.id, {
      id: item.id, group: g, coverPivot, screws, cutWireMesh,
      cutWireBrokenMeshes: [stubTop, stubBot], ledMat,
      targetOpen: isOpen ? 1 : 0, currentOpen: isOpen ? 1 : 0, isCut,
    });
    return true;
  }

  if (item.type === 'chained_barrier') {
    const g = new THREE.Group();
    applyRecordTransform(g, rec);

    const postGeo = new THREE.BoxGeometry(0.14, 2.7, 0.24);
    const lintelGeo = new THREE.BoxGeometry(2.96, 0.18, 0.26);
    const railGeo = new THREE.BoxGeometry(2.68, 0.08, 0.08);
    const barGeo = new THREE.CylinderGeometry(0.022, 0.022, 2.48, 8);
    const chainSegGeo = new THREE.TorusGeometry(0.055, 0.015, 6, 10);
    const padGeo = new THREE.BoxGeometry(0.11, 0.13, 0.055);
    const hitGeo = new THREE.BoxGeometry(2.6, 2.6, 0.85);
    disposables.push(postGeo, lintelGeo, railGeo, barGeo, chainSegGeo, padGeo, hitGeo);

    const postL = new THREE.Mesh(postGeo, mats.bedFrameMat);
    postL.position.set(-1.41, 1.35, 0);
    const postR = new THREE.Mesh(postGeo, mats.bedFrameMat);
    postR.position.set(1.41, 1.35, 0);
    const lintel = new THREE.Mesh(lintelGeo, mats.bedFrameMat);
    lintel.position.set(0, 2.68, 0);
    g.add(postL, postR, lintel);

    const gatePivot = new THREE.Group();
    gatePivot.position.set(-1.32, 0, 0);
    for (const ry of [0.18, 1.28, 2.42]) {
      const rail = new THREE.Mesh(railGeo, mats.gripMat);
      rail.position.set(1.32, ry, 0);
      gatePivot.add(rail);
    }
    for (let i = 0; i < 11; i++) {
      const bar = new THREE.Mesh(barGeo, mats.rustPipeMat);
      bar.position.set(0.14 + i * 0.236, 1.3, 0);
      gatePivot.add(bar);
    }

    const chainGroup = new THREE.Group();
    chainGroup.position.set(2.38, 1.28, 0);
    for (let i = 0; i < 6; i++) {
      const link = new THREE.Mesh(chainSegGeo, mats.steelMat);
      link.position.set((i - 2.5) * 0.065, 0, (i % 2 === 0 ? 1 : -1) * 0.02);
      link.rotation.y = i % 2 === 0 ? 0.35 : 1.4;
      chainGroup.add(link);
    }
    const padlockGroup = new THREE.Group();
    padlockGroup.position.set(2.36, 1.15, 0.08);
    padlockGroup.add(new THREE.Mesh(padGeo, mats.brassMat));
    gatePivot.add(chainGroup, padlockGroup);
    g.add(gatePivot);

    const isUnlocked = Boolean(rec.variant?.isOpen);
    chainGroup.visible = !isUnlocked;
    padlockGroup.visible = !isUnlocked;
    gatePivot.rotation.y = isUnlocked ? -1.55 : 0;

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, 1.3, 0);
    hit.userData.interactableId = item.id;
    g.add(hit);

    const hitEntry: HitMeshEntry = { mesh: hit, baseSizeX: 2.6, baseSizeY: 2.6, baseSizeZ: 0.85 };
    triggerHitMeshes.set(item.id, hitEntry);
    syncTriggerHitMesh(hitEntry, rec);

    enableGroupMeshShadows(g, mats, true, true);
    tagSceneObjectHierarchy(g, item.id);
    raycastTargets.push(hit);
    root.add(g);
    interactableMeshes.set(item.id, g);
    sceneObjectGroups.set(item.id, g);

    chainedBarriers.set(item.id, {
      id: item.id, group: g, gatePivot, chainGroup, padlockGroup,
      targetAngle: isUnlocked ? -1.55 : 0, currentAngle: isUnlocked ? -1.55 : 0, isUnlocked,
    });
    return true;
  }

  if (item.type === 'nailed_crate') {
    const g = new THREE.Group();
    applyRecordTransform(g, rec);

    const baseGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.92, 0.56, 0.92), 0.85);
    const cornerGeo = new THREE.BoxGeometry(0.08, 0.6, 0.08);
    const boardGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.96, 0.14, 0.05), 0.85);
    const topLidGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.95, 0.05, 0.22), 0.85);
    const nailGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.04, 6);
    const hitGeo = new THREE.BoxGeometry(1.08, 1.15, 1.08);
    disposables.push(baseGeo, cornerGeo, boardGeo, topLidGeo, nailGeo, hitGeo);

    const crateBox = new THREE.Mesh(baseGeo, mats.woodMat);
    crateBox.position.set(0, 0.28, 0);
    g.add(crateBox);

    for (const cx of [-0.43, 0.43]) {
      for (const cz of [-0.43, 0.43]) {
        const corner = new THREE.Mesh(cornerGeo, mats.bedFrameMat);
        corner.position.set(cx, 0.3, cz);
        g.add(corner);
      }
    }

    const plankGroup = new THREE.Group();
    for (const lz of [-0.28, 0, 0.28]) {
      const topPlank = new THREE.Mesh(topLidGeo, mats.plankMat);
      topPlank.position.set(0, 0.59, lz);
      topPlank.rotation.y = lz * 0.08;
      plankGroup.add(topPlank);
      for (const nx of [-0.4, 0.4]) {
        const nail = new THREE.Mesh(nailGeo, mats.steelMat);
        nail.position.set(nx, 0.62, lz);
        plankGroup.add(nail);
      }
    }
    const diagF = new THREE.Mesh(boardGeo, mats.plankMat);
    diagF.position.set(0, 0.32, 0.48);
    diagF.rotation.z = 0.22;
    plankGroup.add(diagF);
    g.add(plankGroup);

    const lootHolder = new THREE.Group();
    lootHolder.position.set(0, 0.58, 0);
    g.add(lootHolder);

    const isBroken = Boolean(rec.variant?.isOpen);
    plankGroup.visible = !isBroken;
    lootHolder.visible = isBroken;

    let lootMesh: THREE.Object3D | null = null;
    if (ctx.propsCtx && item.lootType && item.lootType !== 'empty') {
      const sharedPropsGeos = getSharedPropsGeos(ctx.propsCtx);
      lootMesh = buildLootItemVisual(item.lootType, mats, sharedPropsGeos, ctx.propsCtx);
      if (lootMesh) lootHolder.add(lootMesh);
    }

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0.56, 0);
    hit.userData.interactableId = item.id;
    g.add(hit);

    const hitEntry: HitMeshEntry = { mesh: hit, baseSizeX: 1.08, baseSizeY: 1.15, baseSizeZ: 1.08 };
    triggerHitMeshes.set(item.id, hitEntry);
    syncTriggerHitMesh(hitEntry, rec);

    enableGroupMeshShadows(g, mats, true, true);
    tagSceneObjectHierarchy(g, item.id);
    raycastTargets.push(hit);
    root.add(g);
    interactableMeshes.set(item.id, g);
    sceneObjectGroups.set(item.id, g);

    nailedCrates.set(item.id, { id: item.id, group: g, plankGroup, lootHolder, lootMesh, isBroken });
    return true;
  }

  if (item.type === 'vent_grate') {
    const g = new THREE.Group();
    applyRecordTransform(g, rec);

    const jambGeo = new THREE.BoxGeometry(0.78, WALL_HEIGHT_DUCT, 2.96);
    const headerGeo = new THREE.BoxGeometry(1.44, WALL_HEIGHT_DUCT - 1.26, 2.96);
    const frameHGeo = new THREE.BoxGeometry(1.42, 0.08, 0.24);
    const frameVGeo = new THREE.BoxGeometry(0.08, 1.24, 0.24);
    const slatGeo = new THREE.BoxGeometry(1.18, 0.045, 0.028);
    const screwGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.035, 6);
    screwGeo.rotateX(Math.PI / 2);
    const hitGeo = new THREE.BoxGeometry(1.48, 1.35, 0.9);
    disposables.push(jambGeo, headerGeo, frameHGeo, frameVGeo, slatGeo, screwGeo, hitGeo);

    const jambL = new THREE.Mesh(jambGeo, mats.bedFrameMat);
    jambL.position.set(-1.11, WALL_HEIGHT_DUCT * 0.5, 0);
    const jambR = new THREE.Mesh(jambGeo, mats.bedFrameMat);
    jambR.position.set(1.11, WALL_HEIGHT_DUCT * 0.5, 0);
    const header = new THREE.Mesh(headerGeo, mats.bedFrameMat);
    header.position.set(0, 1.26 + (WALL_HEIGHT_DUCT - 1.26) * 0.5, 0);
    const ductFloorGeo = new THREE.BoxGeometry(1.44, 0.04, 2.94);
    const ductFloor = new THREE.Mesh(ductFloorGeo, mats.lockerMat);
    ductFloor.position.set(0, 0.02, 0);
    disposables.push(ductFloorGeo);
    g.add(jambL, jambR, header, ductFloor);

    const gratePivot = new THREE.Group();
    gratePivot.position.set(-0.62, 0.62, 0);
    const gTop = new THREE.Mesh(frameHGeo, mats.rustPipeMat);
    gTop.position.set(0.62, 0.56, 0);
    const gBot = new THREE.Mesh(frameHGeo, mats.rustPipeMat);
    gBot.position.set(0.62, -0.56, 0);
    const gL = new THREE.Mesh(frameVGeo, mats.rustPipeMat);
    gL.position.set(0.02, 0, 0);
    const gR = new THREE.Mesh(frameVGeo, mats.rustPipeMat);
    gR.position.set(1.22, 0, 0);
    gratePivot.add(gTop, gBot, gL, gR);

    for (let i = 0; i < 6; i++) {
      const slat = new THREE.Mesh(slatGeo, mats.steelMat);
      slat.position.set(0.62, -0.4 + i * 0.16, 0);
      slat.rotation.x = 0.35;
      gratePivot.add(slat);
    }

    const screwMeshes: THREE.Mesh[] = [];
    for (const sx of [0.06, 1.18]) {
      for (const sy of [-0.5, 0.5]) {
        const sc = new THREE.Mesh(screwGeo, mats.brassMat);
        sc.position.set(sx, sy, 0.09);
        gratePivot.add(sc);
        screwMeshes.push(sc);
      }
    }
    g.add(gratePivot);

    const isOpen = Boolean(rec.variant?.isOpen);
    gratePivot.rotation.y = isOpen ? -1.75 : 0;
    for (const sc of screwMeshes) sc.visible = !isOpen;

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0.68, 0);
    hit.userData.interactableId = item.id;
    g.add(hit);

    const hitEntry: HitMeshEntry = { mesh: hit, baseSizeX: 1.48, baseSizeY: 1.35, baseSizeZ: 0.9 };
    triggerHitMeshes.set(item.id, hitEntry);
    syncTriggerHitMesh(hitEntry, rec);

    enableGroupMeshShadows(g, mats, true, true);
    tagSceneObjectHierarchy(g, item.id);
    raycastTargets.push(hit);
    root.add(g);
    interactableMeshes.set(item.id, g);
    sceneObjectGroups.set(item.id, g);

    ventGrates.set(item.id, {
      id: item.id, group: g, gratePivot, screwMeshes,
      targetAngle: isOpen ? -1.75 : 0, currentAngle: isOpen ? -1.75 : 0, isOpen,
    });
    return true;
  }

  if (item.type === 'exit') {
    return buildExitDoorNode(item, rec, ctx);
  }
  return false;
}
