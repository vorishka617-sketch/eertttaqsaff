import * as THREE from 'three';
import type { CabinetStyle, SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import { applyAspectBandBoxUVs, applyMetricBoxUVs } from '../MeshUvUtils';
import { buildLootItemVisual } from './LootItemVisualBuilder';
import {
  applyCabinetOpenPose,
  enablePropsShadows,
  getDecorPalette,
  getSharedPropsGeos,
  syncTriggerHitMesh,
  tagSceneObjectHierarchy,
  type Cabinet3D,
  type HitMeshEntry,
  type PropsBuildContext,
} from './PropsTypesAndGeos';

export function buildCabinet3D(
  item: InteractableItem,
  ctx: PropsBuildContext,
  rec?: SceneObjectRecord,
): void {
  const { root, disposables, raycastTargets, interactableMeshes, sceneObjectGroups, triggerHitMeshes, cabinets, mats } = ctx;
  const geos = getSharedPropsGeos(ctx);
  const palette = getDecorPalette(ctx);
  const g = new THREE.Group();
  const baseY = item.y ?? 0;
  g.position.set(item.x, baseY, item.z);
  g.rotation.y = item.facingAngle ?? 0;
  if (rec) {
    g.scale.set(rec.scale?.x ?? 1, rec.scale?.y ?? 1, rec.scale?.z ?? 1);
  }

  const style: CabinetStyle = rec?.variant?.cabinetStyle ?? 'hinged';
  const shellMat = mats.woodCabinetMat;

  const doorPivot = new THREE.Group();
  let secondDoorPivot: THREE.Group | undefined;
  const drawerPivot = new THREE.Group();

  const registerHit = (mesh: THREE.Mesh, baseSizeX: number, baseSizeY: number, baseSizeZ: number) => {
    mesh.userData.interactableId = item.id;
    g.add(mesh);
    raycastTargets.push(mesh);
    const hitEntry: HitMeshEntry = { mesh, baseSizeX, baseSizeY, baseSizeZ };
    triggerHitMeshes.set(item.id, hitEntry);
    if (rec) syncTriggerHitMesh(hitEntry, rec);
  };

  if (style === 'tall') {
    const tallH = 2.05;
    const tallW = 0.96;
    const tallD = 0.5;

    const sideGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.04, tallH, tallD), 0.85);
    const topBotGeo = applyMetricBoxUVs(new THREE.BoxGeometry(tallW, 0.05, tallD), 0.85);
    const backGeo = applyMetricBoxUVs(new THREE.BoxGeometry(tallW, tallH, 0.03), 0.85);
    const shelfGeo = new THREE.BoxGeometry(tallW - 0.06, 0.03, tallD - 0.06);
    const doorFrameGeo = new THREE.BoxGeometry(tallW - 0.04, tallH - 0.06, 0.035);
    const glassPaneGeo = new THREE.BoxGeometry(tallW - 0.16, tallH - 0.22, 0.015);
    const handleGeo = new THREE.BoxGeometry(0.03, 0.22, 0.04);
    const hitGeo = new THREE.BoxGeometry(tallW + 0.1, tallH, tallD + 0.3);
    disposables.push(sideGeo, topBotGeo, backGeo, shelfGeo, doorFrameGeo, glassPaneGeo, handleGeo, hitGeo);

    const leftWall = new THREE.Mesh(sideGeo, shellMat);
    leftWall.position.set(-tallW / 2 + 0.02, tallH / 2, 0);
    const rightWall = new THREE.Mesh(sideGeo, shellMat);
    rightWall.position.set(tallW / 2 - 0.02, tallH / 2, 0);
    const topWall = new THREE.Mesh(topBotGeo, shellMat);
    topWall.position.set(0, tallH - 0.025, 0);
    const botWall = new THREE.Mesh(topBotGeo, shellMat);
    botWall.position.set(0, 0.025, 0);
    const backWall = new THREE.Mesh(backGeo, shellMat);
    backWall.position.set(0, tallH / 2, -tallD / 2 + 0.015);
    g.add(leftWall, rightWall, topWall, botWall, backWall);

    for (const sy of [0.46, 0.94, 1.4, 1.78]) {
      const shelf = new THREE.Mesh(shelfGeo, mats.woodMat);
      shelf.position.set(0, sy, 0);
      g.add(shelf);
    }

    doorPivot.position.set(-tallW / 2 + 0.02, tallH / 2, tallD / 2);
    const doorFrame = new THREE.Mesh(doorFrameGeo, mats.woodMat);
    doorFrame.position.set((tallW - 0.04) / 2, 0, 0);
    const glassPane = new THREE.Mesh(glassPaneGeo, mats.glassMat);
    glassPane.position.set((tallW - 0.04) / 2, 0, 0);
    const handle = new THREE.Mesh(handleGeo, mats.brassMat);
    handle.position.set(tallW - 0.1, 0, 0.025);
    doorPivot.add(doorFrame, glassPane, handle);
    g.add(doorPivot);

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, tallH / 2, 0.15);
    registerHit(hit, tallW, tallH, tallD);
  } else if (style === 'wall_med') {
    const mw = 0.62;
    const mh = 0.78;
    const md = 0.24;
    const sideGeo = new THREE.BoxGeometry(0.032, mh, md);
    const topBotGeo = new THREE.BoxGeometry(mw, 0.034, md);
    const backGeo = new THREE.BoxGeometry(mw, mh, 0.024);
    const shelfGeo = new THREE.BoxGeometry(mw - 0.05, 0.022, md - 0.04);
    const doorGeo = new THREE.BoxGeometry(mw - 0.02, mh - 0.02, 0.028);
    const crossHGeo = new THREE.BoxGeometry(0.24, 0.075, 0.014);
    const crossVGeo = new THREE.BoxGeometry(0.075, 0.24, 0.014);
    const handleGeo = new THREE.BoxGeometry(0.025, 0.12, 0.035);
    const hitGeo = new THREE.BoxGeometry(0.78, 0.95, 0.72);
    disposables.push(sideGeo, topBotGeo, backGeo, shelfGeo, doorGeo, crossHGeo, crossVGeo, handleGeo, hitGeo);

    const leftWall = new THREE.Mesh(sideGeo, palette.whiteEnamelMat);
    leftWall.position.set(-mw / 2 + 0.016, mh / 2, 0);
    const rightWall = new THREE.Mesh(sideGeo, palette.whiteEnamelMat);
    rightWall.position.set(mw / 2 - 0.016, mh / 2, 0);
    const topWall = new THREE.Mesh(topBotGeo, palette.whiteEnamelMat);
    topWall.position.set(0, mh - 0.017, 0);
    const botWall = new THREE.Mesh(topBotGeo, palette.whiteEnamelMat);
    botWall.position.set(0, 0.017, 0);
    const backWall = new THREE.Mesh(backGeo, palette.whiteEnamelMat);
    backWall.position.set(0, mh / 2, -md / 2 + 0.012);
    const midShelf = new THREE.Mesh(shelfGeo, mats.steelMat);
    midShelf.position.set(0, 0.36, 0);
    g.add(leftWall, rightWall, topWall, botWall, backWall, midShelf);

    doorPivot.position.set(-mw / 2 + 0.015, mh / 2, md / 2 + 0.004);
    const doorLeaf = new THREE.Mesh(doorGeo, palette.whiteEnamelMat);
    doorLeaf.position.set((mw - 0.02) / 2, 0, 0);
    const crossH = new THREE.Mesh(crossHGeo, mats.redMat);
    crossH.position.set((mw - 0.02) / 2, 0.03, 0.018);
    const crossV = new THREE.Mesh(crossVGeo, mats.redMat);
    crossV.position.set((mw - 0.02) / 2, 0.03, 0.018);
    const handle = new THREE.Mesh(handleGeo, mats.steelMat);
    handle.position.set(mw - 0.075, 0, 0.028);
    doorPivot.add(doorLeaf, crossH, crossV, handle);
    g.add(doorPivot);

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, mh / 2, 0.16);
    registerHit(hit, 0.78, 0.95, 0.72);
  } else if (style === 'double_door') {
    const dw = 1.24;
    const dh = 1.88;
    const dd = 0.54;
    const sideGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.045, dh, dd), 0.85);
    const topBotGeo = applyMetricBoxUVs(new THREE.BoxGeometry(dw, 0.05, dd), 0.85);
    const trimGeo = new THREE.BoxGeometry(dw + 0.04, 0.06, dd + 0.04);
    const backGeo = applyMetricBoxUVs(new THREE.BoxGeometry(dw, dh, 0.03), 0.85);
    const shelfGeo = applyMetricBoxUVs(new THREE.BoxGeometry(dw - 0.08, 0.035, dd - 0.06), 0.85);
    const leafW = (dw - 0.09) * 0.5;
    const leafGeo = applyMetricBoxUVs(new THREE.BoxGeometry(leafW, dh - 0.12, 0.038), 0.85);
    const handleGeo = new THREE.BoxGeometry(0.028, 0.2, 0.045);
    const hitGeo = new THREE.BoxGeometry(1.32, 1.96, 0.98);
    disposables.push(sideGeo, topBotGeo, trimGeo, backGeo, shelfGeo, leafGeo, handleGeo, hitGeo);

    const leftWall = new THREE.Mesh(sideGeo, shellMat);
    leftWall.position.set(-dw / 2 + 0.022, dh / 2, 0);
    const rightWall = new THREE.Mesh(sideGeo, shellMat);
    rightWall.position.set(dw / 2 - 0.022, dh / 2, 0);
    const topWall = new THREE.Mesh(topBotGeo, shellMat);
    topWall.position.set(0, dh - 0.025, 0);
    const crown = new THREE.Mesh(trimGeo, mats.woodMat);
    crown.position.set(0, dh + 0.02, 0.01);
    const botWall = new THREE.Mesh(topBotGeo, shellMat);
    botWall.position.set(0, 0.025, 0);
    const backWall = new THREE.Mesh(backGeo, shellMat);
    backWall.position.set(0, dh / 2, -dd / 2 + 0.015);
    g.add(leftWall, rightWall, topWall, crown, botWall, backWall);

    for (const sy of [0.46, 0.92, 1.38]) {
      const shelf = new THREE.Mesh(shelfGeo, mats.woodMat);
      shelf.position.set(0, sy, 0);
      g.add(shelf);
    }

    doorPivot.position.set(-dw / 2 + 0.042, dh / 2, dd / 2);
    const leftLeaf = new THREE.Mesh(leafGeo, shellMat);
    leftLeaf.position.set(leafW * 0.5, 0, 0);
    const leftHandle = new THREE.Mesh(handleGeo, mats.brassMat);
    leftHandle.position.set(leafW - 0.055, 0.02, 0.032);
    doorPivot.add(leftLeaf, leftHandle);
    g.add(doorPivot);

    secondDoorPivot = new THREE.Group();
    secondDoorPivot.position.set(dw / 2 - 0.042, dh / 2, dd / 2);
    const rightLeaf = new THREE.Mesh(leafGeo, shellMat);
    rightLeaf.position.set(-leafW * 0.5, 0, 0);
    const rightHandle = new THREE.Mesh(handleGeo, mats.brassMat);
    rightHandle.position.set(-(leafW - 0.055), 0.02, 0.032);
    secondDoorPivot.add(rightLeaf, rightHandle);
    g.add(secondDoorPivot);

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, dh / 2, 0.16);
    registerHit(hit, 1.32, 1.96, 0.98);
  } else if (style === 'chest_drawer') {
    const cw = 1.02;
    const ch = 1.18;
    const cd = 0.54;
    const sideGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.045, ch, cd), 0.85);
    const topGeo = applyMetricBoxUVs(new THREE.BoxGeometry(cw + 0.04, 0.05, cd + 0.04), 0.85);
    const backGeo = applyMetricBoxUVs(new THREE.BoxGeometry(cw, ch, 0.03), 0.85);
    const lowerDrawerGeo = applyAspectBandBoxUVs(new THREE.BoxGeometry(cw - 0.1, 0.28, 0.045), 'z', 0.02, 0.98, 0.3, 0.7, 0.85);
    const topDrawerFrontGeo = applyAspectBandBoxUVs(new THREE.BoxGeometry(cw - 0.1, 0.28, 0.045), 'z', 0.02, 0.98, 0.3, 0.7, 0.85);
    const dBotGeo = new THREE.BoxGeometry(cw - 0.14, 0.03, cd - 0.08);
    const dSideGeo = new THREE.BoxGeometry(0.03, 0.18, cd - 0.08);
    const dBackGeo = new THREE.BoxGeometry(cw - 0.14, 0.18, 0.03);
    const hitGeo = new THREE.BoxGeometry(1.08, 1.32, 0.96);
    disposables.push(sideGeo, topGeo, backGeo, lowerDrawerGeo, topDrawerFrontGeo, dBotGeo, dSideGeo, dBackGeo, hitGeo);

    const leftWall = new THREE.Mesh(sideGeo, shellMat);
    leftWall.position.set(-cw / 2 + 0.022, ch / 2, 0);
    const rightWall = new THREE.Mesh(sideGeo, shellMat);
    rightWall.position.set(cw / 2 - 0.022, ch / 2, 0);
    const topCap = new THREE.Mesh(topGeo, mats.woodMat);
    topCap.position.set(0, ch - 0.025, 0.01);
    const botPlinth = new THREE.Mesh(topGeo, shellMat);
    botPlinth.position.set(0, 0.045, 0);
    const backWall = new THREE.Mesh(backGeo, shellMat);
    backWall.position.set(0, ch / 2, -cd / 2 + 0.015);
    g.add(leftWall, rightWall, topCap, botPlinth, backWall);

    for (const dy of [0.26, 0.6]) {
      const df = new THREE.Mesh(lowerDrawerGeo, mats.drawerFrontMat);
      df.position.set(0, dy, cd / 2 - 0.01);
      g.add(df);
      for (const kx of [-0.24, 0.24]) {
        const knob = new THREE.Mesh(geos.cabDrawerKnobGeo, mats.brassMat);
        knob.position.set(kx, dy, cd / 2 + 0.025);
        g.add(knob);
      }
    }

    const topY = 0.94;
    const dBot = new THREE.Mesh(dBotGeo, mats.woodMat);
    dBot.position.set(0, topY - 0.09, 0.01);
    const dLeft = new THREE.Mesh(dSideGeo, mats.woodMat);
    dLeft.position.set(-(cw - 0.14) / 2 + 0.015, topY, 0.01);
    const dRight = new THREE.Mesh(dSideGeo, mats.woodMat);
    dRight.position.set((cw - 0.14) / 2 - 0.015, topY, 0.01);
    const dBack = new THREE.Mesh(dBackGeo, mats.woodMat);
    dBack.position.set(0, topY, -(cd - 0.1) / 2);
    const dFront = new THREE.Mesh(topDrawerFrontGeo, mats.drawerFrontMat);
    dFront.position.set(0, topY, cd / 2 - 0.01);
    const knobL = new THREE.Mesh(geos.cabDrawerKnobGeo, mats.brassMat);
    knobL.position.set(-0.24, topY, cd / 2 + 0.025);
    const knobR = new THREE.Mesh(geos.cabDrawerKnobGeo, mats.brassMat);
    knobR.position.set(0.24, topY, cd / 2 + 0.025);
    drawerPivot.add(dBot, dLeft, dRight, dBack, dFront, knobL, knobR);
    g.add(drawerPivot);

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0.66, 0.16);
    registerHit(hit, 1.08, 1.32, 0.96);
  } else if (style === 'pedestal') {
    const pw = 0.56;
    const pd = 0.48;
    const legGeo = new THREE.CylinderGeometry(0.02, 0.018, 0.42, 8);
    const lowerShelfGeo = applyMetricBoxUVs(new THREE.BoxGeometry(pw - 0.04, 0.03, pd - 0.04), 0.85);
    const cabSideGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.035, 0.62, pd), 0.85);
    const cabHorizGeo = applyMetricBoxUVs(new THREE.BoxGeometry(pw, 0.035, pd), 0.85);
    const cabBackGeo = applyMetricBoxUVs(new THREE.BoxGeometry(pw, 0.62, 0.025), 0.85);
    const doorGeo = applyMetricBoxUVs(new THREE.BoxGeometry(pw - 0.06, 0.56, 0.032), 0.85);
    const hitGeo = new THREE.BoxGeometry(0.76, 1.24, 0.84);
    disposables.push(legGeo, lowerShelfGeo, cabSideGeo, cabHorizGeo, cabBackGeo, doorGeo, hitGeo);

    for (const lx of [-pw / 2 + 0.04, pw / 2 - 0.04]) {
      for (const lz of [-pd / 2 + 0.04, pd / 2 - 0.04]) {
        const leg = new THREE.Mesh(legGeo, mats.steelMat);
        leg.position.set(lx, 0.21, lz);
        g.add(leg);
      }
    }
    const lowerShelf = new THREE.Mesh(lowerShelfGeo, mats.woodMat);
    lowerShelf.position.set(0, 0.2, 0);
    const boxCenterY = 0.72;
    const leftWall = new THREE.Mesh(cabSideGeo, shellMat);
    leftWall.position.set(-pw / 2 + 0.018, boxCenterY, 0);
    const rightWall = new THREE.Mesh(cabSideGeo, shellMat);
    rightWall.position.set(pw / 2 - 0.018, boxCenterY, 0);
    const botPlate = new THREE.Mesh(cabHorizGeo, shellMat);
    botPlate.position.set(0, 0.43, 0);
    const topPlate = new THREE.Mesh(cabHorizGeo, palette.whiteEnamelMat);
    topPlate.position.set(0, 1.03, 0);
    const backWall = new THREE.Mesh(cabBackGeo, shellMat);
    backWall.position.set(0, boxCenterY, -pd / 2 + 0.012);
    g.add(lowerShelf, leftWall, rightWall, botPlate, topPlate, backWall);

    doorPivot.position.set(-pw / 2 + 0.03, boxCenterY, pd / 2);
    const doorLeaf = new THREE.Mesh(doorGeo, shellMat);
    doorLeaf.position.set((pw - 0.06) / 2, 0, 0);
    const handle = new THREE.Mesh(geos.cabHandleGeo, mats.brassMat);
    handle.position.set(pw - 0.11, 0.02, 0.03);
    doorPivot.add(doorLeaf, handle);
    g.add(doorPivot);

    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0.62, 0.14);
    registerHit(hit, 0.76, 1.24, 0.84);
  } else {
    const leftWall = new THREE.Mesh(geos.cabSideGeo, shellMat);
    leftWall.position.set(-0.36, 0.46, 0);
    const rightWall = new THREE.Mesh(geos.cabSideGeo, shellMat);
    rightWall.position.set(0.36, 0.46, 0);
    const topWall = new THREE.Mesh(geos.cabTopBotGeo, shellMat);
    topWall.position.set(0, 0.89, 0);
    const topCap = new THREE.Mesh(geos.cabTrimGeo, mats.woodMat);
    topCap.position.set(0, 0.935, 0.01);
    const botWall = new THREE.Mesh(geos.cabTopBotGeo, shellMat);
    botWall.position.set(0, 0.04, 0);
    const backWall = new THREE.Mesh(geos.cabBackGeo, shellMat);
    backWall.position.set(0, 0.46, -0.26);
    g.add(leftWall, rightWall, topWall, topCap, botWall, backWall);

    if (style === 'drawer') {
      const lowerBody = new THREE.Mesh(geos.cabLowerBodyGeo, shellMat);
      lowerBody.position.set(0, 0.27, 0);
      const midDivider = new THREE.Mesh(geos.cabShelfGeo, mats.woodMat);
      midDivider.position.set(0, 0.51, 0);
      g.add(lowerBody, midDivider);

      const drawerBot = new THREE.Mesh(geos.cabDrawerBotGeo, mats.woodMat);
      drawerBot.position.set(0, 0.56, 0.02);
      const drawerLeft = new THREE.Mesh(geos.cabDrawerSideGeo, mats.woodMat);
      drawerLeft.position.set(-0.305, 0.65, 0.02);
      const drawerRight = new THREE.Mesh(geos.cabDrawerSideGeo, mats.woodMat);
      drawerRight.position.set(0.305, 0.65, 0.02);
      const drawerBack = new THREE.Mesh(geos.cabDrawerBackGeo, mats.woodMat);
      drawerBack.position.set(0, 0.65, -0.195);
      const drawerFront = new THREE.Mesh(geos.cabDrawerFrontGeo, mats.drawerFrontMat);
      drawerFront.position.set(0, 0.71, 0.255);
      const drawerKnob = new THREE.Mesh(geos.cabDrawerKnobGeo, mats.brassMat);
      drawerKnob.position.set(0, 0.71, 0.29);

      drawerPivot.add(drawerBot, drawerLeft, drawerRight, drawerBack, drawerFront, drawerKnob);
      g.add(drawerPivot);
    } else {
      const shelf = new THREE.Mesh(geos.cabShelfGeo, mats.woodMat);
      shelf.position.set(0, 0.44, 0);
      g.add(shelf);

      doorPivot.position.set(-0.35, 0.46, 0.27);
      const door = new THREE.Mesh(geos.cabDoorGeo, shellMat);
      door.position.set(0.35, 0, 0);
      const handle = new THREE.Mesh(geos.cabHandleGeo, mats.brassMat);
      handle.position.set(0.62, 0.04, 0.035);
      doorPivot.add(door, handle);
      g.add(doorPivot);
    }

    const hit = new THREE.Mesh(geos.cabHitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0.75, 0.14);
    registerHit(hit, 0.84, 1.5, 0.92);
  }

  const initialOpen = item.isOpen ? 1 : 0;
  const cabRecord: Cabinet3D = {
    id: item.id,
    style,
    group: g,
    doorPivot,
    secondDoorPivot,
    drawerPivot,
    targetOpen: initialOpen,
    currentOpen: initialOpen,
    lootMesh: null,
    setLootType: (nextLootType) => {
      if (cabRecord.lootMesh) {
        cabRecord.lootMesh.parent?.remove(cabRecord.lootMesh);
        cabRecord.lootMesh = null;
      }
      const nextMesh = buildLootItemVisual(nextLootType, mats, geos, ctx);
      if (nextMesh) {
        const isLongTool =
          nextLootType === 'weapon' || nextLootType === 'crowbar' || nextLootType === 'broken_axe';
        if (style === 'drawer') {
          nextMesh.position.set(0, 0.58, 0.04);
          drawerPivot.add(nextMesh);
        } else if (style === 'chest_drawer') {
          nextMesh.position.set(0, 0.87, 0.04);
          drawerPivot.add(nextMesh);
        } else if (style === 'tall') {
          nextMesh.position.set(0, 0.955, 0.02);
          g.add(nextMesh);
        } else if (style === 'double_door') {
          nextMesh.position.set(0, 0.94, 0.02);
          g.add(nextMesh);
        } else if (style === 'wall_med') {
          nextMesh.position.set(0, 0.37, 0.01);
          nextMesh.scale.setScalar(isLongTool ? 0.68 : 0.84);
          g.add(nextMesh);
        } else if (style === 'pedestal') {
          nextMesh.position.set(0, 0.45, 0.01);
          nextMesh.scale.setScalar(isLongTool ? 0.72 : 0.88);
          g.add(nextMesh);
        } else {
          nextMesh.position.set(0, 0.46, 0.02);
          g.add(nextMesh);
        }
        cabRecord.lootMesh = nextMesh;
        enablePropsShadows(nextMesh, mats);
        tagSceneObjectHierarchy(nextMesh, item.id);
      }
    },
  };
  applyCabinetOpenPose(cabRecord);
  cabRecord.setLootType(item.lootType);

  enablePropsShadows(g, mats);
  tagSceneObjectHierarchy(g, item.id);
  root.add(g);
  interactableMeshes.set(item.id, g);
  sceneObjectGroups.set(item.id, g);
  cabinets.set(item.id, cabRecord);
}
