import * as THREE from 'three';
import type { DecorStyle, SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyMetricBoxUVs } from '../MeshUvUtils';
import {
  applyRecordTransform,
  enablePropsShadows,
  getDecorPalette,
  syncTriggerHitMesh,
  tagSceneObjectHierarchy,
  type AnimatedDecorEntry,
  type HitMeshEntry,
  type PropsBuildContext,
} from './PropsTypesAndGeos';

export function buildDecorProp3D(
  rec: SceneObjectRecord,
  ctx: PropsBuildContext,
  interactItem?: InteractableItem | null,
): THREE.Group {
  const { root, sceneObjectGroups, disposables, raycastTargets, triggerHitMeshes, interactableMeshes, mats } = ctx;
  const palette = getDecorPalette(ctx);
  const g = new THREE.Group();
  applyRecordTransform(g, rec);

  const style: DecorStyle = rec.variant?.decorStyle ?? 'potted_ficus';
  const phase = Math.abs(rec.x * 1.37 + rec.z * 2.13) % 6.283;
  const animEntry: AnimatedDecorEntry = { id: rec.id, style, phase };
  let baseHitSize: [number, number, number] = [0.68, 1.45, 0.68];

  if (style === 'potted_ficus') {
    const potGeo = new THREE.CylinderGeometry(0.22, 0.15, 0.34, 12);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.23, 0.06, 12);
    const soilGeo = new THREE.CylinderGeometry(0.205, 0.205, 0.03, 12);
    const trunkGeo = new THREE.CylinderGeometry(0.026, 0.042, 0.68, 7);
    const branchGeo = new THREE.CylinderGeometry(0.014, 0.02, 0.34, 6);
    const leafClusterGeo = new THREE.DodecahedronGeometry(0.21, 1);
    disposables.push(potGeo, rimGeo, soilGeo, trunkGeo, branchGeo, leafClusterGeo);

    const pot = new THREE.Mesh(potGeo, palette.terracottaMat);
    pot.position.set(0, 0.17, 0);
    const rim = new THREE.Mesh(rimGeo, palette.terracottaMat);
    rim.position.set(0, 0.34, 0);
    const soil = new THREE.Mesh(soilGeo, palette.soilMat);
    soil.position.set(0, 0.33, 0);
    g.add(pot, rim, soil);

    const foliagePivot = new THREE.Group();
    foliagePivot.position.set(0, 0.34, 0);
    const trunk = new THREE.Mesh(trunkGeo, mats.woodMat);
    trunk.position.set(0, 0.34, 0);
    foliagePivot.add(trunk);

    const branches: [number, number, number, number, number][] = [
      [0.1, 0.56, 0.04, 0.3, -0.5],
      [-0.1, 0.62, -0.05, -0.35, 0.48],
      [0.02, 0.72, -0.1, -0.5, -0.2],
    ];
    for (const [bx, by, bz, rx, rz] of branches) {
      const br = new THREE.Mesh(branchGeo, mats.woodMat);
      br.position.set(bx, by, bz);
      br.rotation.set(rx, 0, rz);
      foliagePivot.add(br);
    }

    const clusters: [number, number, number, number][] = [
      [0, 0.96, 0, 1.15],
      [0.19, 0.76, 0.08, 0.9],
      [-0.18, 0.8, -0.07, 0.85],
      [0.04, 0.88, -0.17, 0.82],
      [-0.06, 0.72, 0.15, 0.76],
    ];
    for (const [lx, ly, lz, sc] of clusters) {
      const leaf = new THREE.Mesh(leafClusterGeo, palette.foliageMat);
      leaf.position.set(lx, ly, lz);
      leaf.scale.set(sc, sc * 0.82, sc);
      foliagePivot.add(leaf);
    }
    g.add(foliagePivot);
    animEntry.foliagePivot = foliagePivot;
    ctx.animatedDecor?.push(animEntry);
    baseHitSize = [0.68, 1.45, 0.68];
  } else if (style === 'potted_cactus') {
    const potGeo = new THREE.CylinderGeometry(0.18, 0.13, 0.24, 10);
    const soilGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.03, 10);
    const bodyGeo = new THREE.CylinderGeometry(0.082, 0.092, 0.64, 10);
    const capGeo = new THREE.SphereGeometry(0.082, 10, 8);
    const armGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.24, 8);
    const armCapGeo = new THREE.SphereGeometry(0.045, 8, 6);
    disposables.push(potGeo, soilGeo, bodyGeo, capGeo, armGeo, armCapGeo);

    const pot = new THREE.Mesh(potGeo, palette.whiteEnamelMat);
    pot.position.set(0, 0.12, 0);
    const soil = new THREE.Mesh(soilGeo, palette.soilMat);
    soil.position.set(0, 0.23, 0);
    const body = new THREE.Mesh(bodyGeo, palette.cactusMat);
    body.position.set(0, 0.56, 0);
    const topCap = new THREE.Mesh(capGeo, palette.cactusMat);
    topCap.position.set(0, 0.88, 0);
    g.add(pot, soil, body, topCap);

    const armL = new THREE.Mesh(armGeo, palette.cactusMat);
    armL.position.set(-0.13, 0.58, 0);
    armL.rotation.z = 0.35;
    const armLCap = new THREE.Mesh(armCapGeo, palette.cactusMat);
    armLCap.position.set(-0.17, 0.69, 0);

    const armR = new THREE.Mesh(armGeo, palette.cactusMat);
    armR.position.set(0.12, 0.68, 0.02);
    armR.rotation.z = -0.32;
    const armRCap = new THREE.Mesh(armCapGeo, palette.cactusMat);
    armRCap.position.set(0.16, 0.79, 0.02);

    g.add(armL, armLCap, armR, armRCap);
    baseHitSize = [0.58, 1.05, 0.58];
  } else if (style === 'iv_stand') {
    const hubGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.08, 10);
    const legGeo = new THREE.BoxGeometry(0.24, 0.03, 0.032);
    const casterGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.022, 8);
    casterGeo.rotateZ(Math.PI / 2);
    const poleLowerGeo = new THREE.CylinderGeometry(0.022, 0.024, 1.08, 8);
    const poleUpperGeo = new THREE.CylinderGeometry(0.014, 0.015, 0.85, 8);
    const crossHookGeo = new THREE.BoxGeometry(0.32, 0.02, 0.02);
    const bagGeo = new THREE.BoxGeometry(0.12, 0.22, 0.055);
    const capGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.04, 8);
    disposables.push(hubGeo, legGeo, casterGeo, poleLowerGeo, poleUpperGeo, crossHookGeo, bagGeo, capGeo);

    const hub = new THREE.Mesh(hubGeo, mats.steelMat);
    hub.position.set(0, 0.07, 0);
    g.add(hub);

    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      const leg = new THREE.Mesh(legGeo, mats.steelMat);
      leg.position.set(Math.cos(ang) * 0.13, 0.055, Math.sin(ang) * 0.13);
      leg.rotation.y = -ang;
      const wheel = new THREE.Mesh(casterGeo, mats.gripMat);
      wheel.position.set(Math.cos(ang) * 0.23, 0.024, Math.sin(ang) * 0.23);
      wheel.rotation.y = -ang;
      g.add(leg, wheel);
    }

    const poleLower = new THREE.Mesh(poleLowerGeo, mats.steelMat);
    poleLower.position.set(0, 0.62, 0);
    const poleUpper = new THREE.Mesh(poleUpperGeo, mats.steelMat);
    poleUpper.position.set(0, 1.48, 0);
    const hookBar = new THREE.Mesh(crossHookGeo, mats.steelMat);
    hookBar.position.set(0, 1.88, 0);
    const bag = new THREE.Mesh(bagGeo, palette.salineMat);
    bag.position.set(0.13, 1.72, 0);
    const dripCap = new THREE.Mesh(capGeo, mats.cyanMat);
    dripCap.position.set(0.13, 1.59, 0);
    g.add(poleLower, poleUpper, hookBar, bag, dripCap);
    baseHitSize = [0.66, 1.95, 0.66];
  } else if (style === 'ecg_monitor') {
    const baseGeo = new THREE.BoxGeometry(0.58, 0.06, 0.54);
    const wheelGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10);
    wheelGeo.rotateX(Math.PI / 2);
    const shelfGeo = new THREE.BoxGeometry(0.54, 0.04, 0.48);
    const colGeo = new THREE.BoxGeometry(0.08, 0.92, 0.08);
    const monitorGeo = new THREE.BoxGeometry(0.46, 0.36, 0.32);
    const screenGeo = new THREE.PlaneGeometry(0.36, 0.24);
    const pulseGeo = new THREE.BoxGeometry(0.3, 0.022, 0.008);
    const knobGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8);
    knobGeo.rotateX(Math.PI / 2);
    disposables.push(baseGeo, wheelGeo, shelfGeo, colGeo, monitorGeo, screenGeo, pulseGeo, knobGeo);

    const ecgScreenMat = new HorrorSurfaceMaterial({
      globals: ctx.fogUniforms ?? undefined,
      color: 0x0b3b24,
      emissive: 0x22c55e,
      emissiveIntensity: 1.15,
      roughness: 0.22,
    });
    const pulseLineMat = new HorrorSurfaceMaterial({
      globals: ctx.fogUniforms ?? undefined,
      color: 0x86efac,
      emissive: 0x4ade80,
      emissiveIntensity: 2.2,
    });
    disposables.push(ecgScreenMat, pulseLineMat);

    const base = new THREE.Mesh(baseGeo, mats.steelMat);
    base.position.set(0, 0.1, 0);
    const shelf = new THREE.Mesh(shelfGeo, palette.whiteEnamelMat);
    shelf.position.set(0, 0.88, 0);
    const col = new THREE.Mesh(colGeo, mats.steelMat);
    col.position.set(0, 0.52, -0.14);
    g.add(base, shelf, col);

    for (const wx of [-0.24, 0.24]) {
      for (const wz of [-0.22, 0.22]) {
        const w = new THREE.Mesh(wheelGeo, mats.gripMat);
        w.position.set(wx, 0.04, wz);
        g.add(w);
      }
    }

    const monitorHead = new THREE.Group();
    monitorHead.position.set(0, 1.12, 0);
    monitorHead.rotation.x = -0.14;
    const housing = new THREE.Mesh(monitorGeo, palette.whiteEnamelMat);
    const screen = new THREE.Mesh(screenGeo, ecgScreenMat);
    screen.position.set(-0.02, 0.02, 0.163);
    const pulseBar = new THREE.Mesh(pulseGeo, pulseLineMat);
    pulseBar.position.set(-0.02, 0.02, 0.168);
    monitorHead.add(housing, screen, pulseBar);

    for (let k = 0; k < 3; k++) {
      const knob = new THREE.Mesh(knobGeo, mats.gripMat);
      knob.position.set(0.18, 0.08 - k * 0.075, 0.165);
      monitorHead.add(knob);
    }
    g.add(monitorHead);

    animEntry.ecgScreenMat = ecgScreenMat;
    animEntry.ecgPulseBar = pulseBar;
    ctx.animatedDecor?.push(animEntry);
    baseHitSize = [0.76, 1.55, 0.76];
  } else if (style === 'med_cart') {
    const shelfGeo = new THREE.BoxGeometry(0.84, 0.04, 0.52);
    const legGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.78, 8);
    const wheelGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.028, 10);
    wheelGeo.rotateX(Math.PI / 2);
    const handleGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.5, 8);
    handleGeo.rotateX(Math.PI / 2);
    const trayGeo = new THREE.BoxGeometry(0.32, 0.035, 0.22);
    const boxGeo = new THREE.BoxGeometry(0.18, 0.09, 0.13);
    const ampouleGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.1, 8);
    disposables.push(shelfGeo, legGeo, wheelGeo, handleGeo, trayGeo, boxGeo, ampouleGeo);

    for (const sy of [0.22, 0.78]) {
      const sh = new THREE.Mesh(shelfGeo, mats.steelMat);
      sh.position.set(0, sy, 0);
      g.add(sh);
    }
    for (const lx of [-0.38, 0.38]) {
      for (const lz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(legGeo, mats.steelMat);
        leg.position.set(lx, 0.45, lz);
        const w = new THREE.Mesh(wheelGeo, mats.gripMat);
        w.position.set(lx, 0.04, lz);
        g.add(leg, w);
      }
    }
    const pushHandle = new THREE.Mesh(handleGeo, mats.gripMat);
    pushHandle.position.set(-0.44, 0.86, 0);
    const tray = new THREE.Mesh(trayGeo, palette.whiteEnamelMat);
    tray.position.set(-0.14, 0.82, 0.04);
    const bandageBox = new THREE.Mesh(boxGeo, palette.whiteEnamelMat);
    bandageBox.position.set(0.22, 0.845, -0.06);
    const ampA = new THREE.Mesh(ampouleGeo, mats.amberMat);
    ampA.position.set(0.16, 0.85, 0.12);
    const ampB = new THREE.Mesh(ampouleGeo, mats.cyanMat);
    ampB.position.set(0.24, 0.85, 0.14);
    g.add(pushHandle, tray, bandageBox, ampA, ampB);
    baseHitSize = [0.96, 1.05, 0.72];
  } else if (style === 'chair') {
    const seatGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.46, 0.045, 0.44), 0.85);
    const backGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.44, 0.24, 0.035), 0.85);
    const legGeo = new THREE.CylinderGeometry(0.016, 0.014, 0.44, 8);
    const uprightGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.46, 8);
    disposables.push(seatGeo, backGeo, legGeo, uprightGeo);

    const seat = new THREE.Mesh(seatGeo, mats.woodMat);
    seat.position.set(0, 0.45, 0);
    const back = new THREE.Mesh(backGeo, mats.woodMat);
    back.position.set(0, 0.78, -0.2);
    g.add(seat, back);

    for (const lx of [-0.19, 0.19]) {
      for (const lz of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(legGeo, mats.gripMat);
        leg.position.set(lx, 0.22, lz);
        g.add(leg);
      }
      const up = new THREE.Mesh(uprightGeo, mats.gripMat);
      up.position.set(lx, 0.67, -0.2);
      g.add(up);
    }
    baseHitSize = [0.62, 0.98, 0.62];
  } else if (style === 'desk_lamp') {
    const baseGeo = new THREE.CylinderGeometry(0.11, 0.125, 0.035, 14);
    const lowerArmGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.26, 8);
    const upperArmGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.24, 8);
    const shadeGeo = new THREE.CylinderGeometry(0.055, 0.125, 0.15, 14);
    const bulbGeo = new THREE.SphereGeometry(0.042, 10, 8);
    disposables.push(baseGeo, lowerArmGeo, upperArmGeo, shadeGeo, bulbGeo);

    const lampShadeMat = new HorrorSurfaceMaterial({
      globals: ctx.fogUniforms ?? undefined,
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.95,
      roughness: 0.3,
    });
    disposables.push(lampShadeMat);

    const base = new THREE.Mesh(baseGeo, mats.gripMat);
    base.position.set(0, 0.018, 0);
    const armL = new THREE.Mesh(lowerArmGeo, mats.brassMat);
    armL.position.set(0, 0.14, -0.04);
    armL.rotation.x = -0.32;
    const armU = new THREE.Mesh(upperArmGeo, mats.brassMat);
    armU.position.set(0, 0.33, 0.02);
    armU.rotation.x = 0.56;
    const shade = new THREE.Mesh(shadeGeo, mats.lockerMat);
    shade.position.set(0, 0.41, 0.11);
    shade.rotation.x = 0.45;
    const bulb = new THREE.Mesh(bulbGeo, lampShadeMat);
    bulb.position.set(0, 0.37, 0.13);
    g.add(base, armL, armU, shade, bulb);

    animEntry.lampShadeMat = lampShadeMat;
    ctx.animatedDecor?.push(animEntry);
    baseHitSize = [0.48, 0.65, 0.48];
  } else {
    const box1Geo = new THREE.BoxGeometry(0.46, 0.32, 0.38);
    const box2Geo = new THREE.BoxGeometry(0.38, 0.28, 0.34);
    const box3Geo = new THREE.BoxGeometry(0.34, 0.26, 0.3);
    const tape1Geo = new THREE.BoxGeometry(0.47, 0.035, 0.06);
    const tape2Geo = new THREE.BoxGeometry(0.39, 0.032, 0.055);
    const labelGeo = new THREE.BoxGeometry(0.14, 0.08, 0.01);
    disposables.push(box1Geo, box2Geo, box3Geo, tape1Geo, tape2Geo, labelGeo);

    const b1 = new THREE.Mesh(box1Geo, palette.cardboardMat);
    b1.position.set(-0.12, 0.16, 0.04);
    b1.rotation.y = 0.08;
    const t1 = new THREE.Mesh(tape1Geo, palette.tapeMat);
    t1.position.set(-0.12, 0.32, 0.04);
    t1.rotation.y = 0.08;
    const l1 = new THREE.Mesh(labelGeo, palette.whiteEnamelMat);
    l1.position.set(-0.12, 0.18, 0.235);
    l1.rotation.y = 0.08;

    const b2 = new THREE.Mesh(box2Geo, palette.cardboardMat);
    b2.position.set(0.24, 0.14, -0.05);
    b2.rotation.y = -0.24;
    const t2 = new THREE.Mesh(tape2Geo, palette.tapeMat);
    t2.position.set(0.24, 0.28, -0.05);
    t2.rotation.y = -0.24;

    const b3 = new THREE.Mesh(box3Geo, palette.cardboardMat);
    b3.position.set(-0.08, 0.45, 0.02);
    b3.rotation.y = -0.18;
    const l3 = new THREE.Mesh(labelGeo, palette.whiteEnamelMat);
    l3.position.set(-0.06, 0.46, 0.175);
    l3.rotation.y = -0.18;

    g.add(b1, t1, l1, b2, t2, b3, l3);
    baseHitSize = [0.92, 0.92, 0.78];
  }

  if (interactItem || rec.variant?.inspectText?.trim()) {
    const hitGeo = new THREE.BoxGeometry(baseHitSize[0], baseHitSize[1], baseHitSize[2]);
    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, baseHitSize[1] * 0.5, 0);
    hit.userData.interactableId = rec.id;
    g.add(hit);
    disposables.push(hitGeo);
    raycastTargets.push(hit);
    const hitEntry: HitMeshEntry = {
      mesh: hit,
      baseSizeX: baseHitSize[0],
      baseSizeY: baseHitSize[1],
      baseSizeZ: baseHitSize[2],
    };
    triggerHitMeshes.set(rec.id, hitEntry);
    syncTriggerHitMesh(hitEntry, rec);
    interactableMeshes.set(rec.id, g);
  }

  enablePropsShadows(g, mats);
  tagSceneObjectHierarchy(g, rec.id);
  root.add(g);
  sceneObjectGroups.set(rec.id, g);
  return g;
}
