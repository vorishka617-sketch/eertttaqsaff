import * as THREE from 'three';
import type { SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem, InventoryItemId } from '../../../types/game';
import { createDetailedItemMesh } from '../../entities/items/ItemFactory';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyAspectBandPlaneUVs, applyMetricBoxUVs } from '../MeshUvUtils';
import { buildPotionFlaskGroup } from '../PotionMeshBuilder';
import {
  applyRecordTransform,
  syncTriggerHitMesh,
  tagSceneObjectHierarchy,
  trackGroupGeos,
  type HitMeshEntry,
} from '../PropsAndFurnitureBuilder';
import {
  enableGroupMeshShadows,
  getInteractablesItemPalette,
  type InteractablesBuildContext,
} from './InteractablesTypes';

function registerInteractableGroup(
  g: THREE.Group,
  hit: THREE.Mesh,
  item: InteractableItem,
  rec: SceneObjectRecord,
  hitSize: [number, number, number] | null,
  ctx: InteractablesBuildContext,
): void {
  if (hitSize) {
    const hitEntry: HitMeshEntry = {
      mesh: hit,
      baseSizeX: hitSize[0],
      baseSizeY: hitSize[1],
      baseSizeZ: hitSize[2],
    };
    ctx.triggerHitMeshes.set(item.id, hitEntry);
    syncTriggerHitMesh(hitEntry, rec);
  }
  enableGroupMeshShadows(g, ctx.mats, true, true);
  tagSceneObjectHierarchy(g, item.id);
  ctx.raycastTargets.push(hit);
  ctx.root.add(g);
  ctx.interactableMeshes.set(item.id, g);
  ctx.sceneObjectGroups.set(item.id, g);
}

function buildDetailedToolPickup(
  mappedId: InventoryItemId,
  item: InteractableItem,
  rec: SceneObjectRecord,
  ctx: InteractablesBuildContext,
): void {
  const { mats, geos, disposables, floatingProps } = ctx;
  const palette = getInteractablesItemPalette(ctx);
  const g = new THREE.Group();
  applyRecordTransform(g, rec);

  let hitGeo: THREE.BufferGeometry = geos.crowbarHitGeo;
  let hitY = 0.68;
  let hitSize: [number, number, number] | null = [0.85, 1.25, 0.85];
  let propY = 0.86;

  if (mappedId === 'weapon') {
    const stand = new THREE.Mesh(geos.weaponStandGeo, mats.bedFrameMat);
    stand.position.set(0, 0.39, 0);
    const pad = new THREE.Mesh(geos.weaponPadGeo, mats.gripMat);
    pad.position.set(0, 0.795, 0);
    g.add(stand, pad);
    propY = 0.92;
    hitGeo = geos.weaponHitGeo;
    hitY = 0.73;
    hitSize = [0.88, 1.38, 0.88];
  } else if (mappedId === 'crowbar') {
    const table = new THREE.Mesh(geos.crowbarTableGeo, mats.bedFrameMat);
    table.position.set(0, 0.39, 0);
    g.add(table);
    propY = 0.88;
    hitY = 0.69;
  } else if (mappedId === 'flashlight_mod') {
    const table = new THREE.Mesh(geos.upgTableGeo, mats.bedFrameMat);
    table.position.set(0, 0.38, 0);
    g.add(table);
    propY = 0.88;
    hitGeo = geos.upgHitGeo;
    hitY = 0.69;
    hitSize = [0.82, 1.3, 0.82];
  } else if (mappedId === 'basement_key') {
    g.visible = false;
    propY = 0.34;
    hitGeo = geos.keyHitGeo;
    hitY = 0.32;
    hitSize = null;
  } else {
    const table = new THREE.Mesh(geos.batStoolGeo, mats.bedFrameMat);
    table.position.set(0, 0.36, 0);
    const trayGeo = new THREE.BoxGeometry(0.48, 0.03, 0.42);
    const tray = new THREE.Mesh(trayGeo, mats.gripMat);
    tray.position.set(0, 0.73, 0);
    disposables.push(trayGeo);
    g.add(table, tray);
  }

  const propGroup = createDetailedItemMesh(mappedId, palette, 'world');
  propGroup.name = 'floatingProp';
  propGroup.position.set(0, propY, 0);
  if (mappedId === 'basement_key') propGroup.scale.setScalar(1.35);
  trackGroupGeos(propGroup, disposables);
  g.add(propGroup);
  floatingProps.push(propGroup);

  const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
  hit.position.set(0, hitY, 0);
  hit.userData.interactableId = item.id;
  g.add(hit);

  registerInteractableGroup(g, hit, item, rec, hitSize, ctx);
}

export function buildToolOrPickupInteractable(
  item: InteractableItem,
  rec: SceneObjectRecord,
  ctx: InteractablesBuildContext,
): boolean {
  const {
    textures,
    fogUniforms,
    disposables,
    raycastTargets,
    interactableMeshes,
    sceneObjectGroups,
    triggerHitMeshes,
    floatingProps,
    potionLiquidUniforms,
    mats,
    geos,
  } = ctx;

  if (
    item.type === 'weapon' ||
    item.type === 'crowbar' ||
    item.type === 'screwdriver' ||
    item.type === 'wire_cutters' ||
    item.type === 'bolt_cutters' ||
    item.type === 'hammer' ||
    item.type === 'basement_key' ||
    item.type === 'upgrade'
  ) {
    const mappedId: InventoryItemId =
      item.type === 'upgrade' ? 'flashlight_mod' : (item.type as InventoryItemId);
    buildDetailedToolPickup(mappedId, item, rec, ctx);
    return true;
  }

  if (item.type === 'eye') {
    const g = new THREE.Group();
    applyRecordTransform(g, { x: rec.x, y: rec.y ?? 1.55, z: rec.z, yaw: rec.yaw, scale: rec.scale });

    const ampoule = new THREE.Group();
    const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.44, 16), mats.glassMat);
    const brassCap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 16), mats.brassMat);
    brassCap.position.set(0, 0.24, 0);
    const brassBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16), mats.brassMat);
    brassBase.position.set(0, -0.24, 0);
    const fluidCore = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.38, 14), mats.amberMat);
    const eyeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), mats.eyeIrisMat);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mats.eyeSocketMat);
    pupil.position.set(0, 0, 0.08);
    disposables.push(
      glassCyl.geometry,
      brassCap.geometry,
      brassBase.geometry,
      fluidCore.geometry,
      eyeSphere.geometry,
      pupil.geometry,
    );

    ampoule.add(glassCyl, brassCap, brassBase, fluidCore, eyeSphere, pupil);
    g.add(ampoule);

    const hit = new THREE.Mesh(geos.eyeHitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0, 0.15);
    hit.userData.interactableId = item.id;
    g.add(hit);
    registerInteractableGroup(g, hit, item, rec, [0.75, 0.75, 0.55], ctx);
    return true;
  }

  if (item.type === 'battery') {
    const g = new THREE.Group();
    applyRecordTransform(g, rec);

    const stool = new THREE.Mesh(geos.batStoolGeo, mats.bedFrameMat);
    stool.position.set(0, 0.36, 0);
    g.add(stool);

    const batGroup = new THREE.Group();
    batGroup.name = 'floatingProp';
    batGroup.position.set(0, 0.78, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.1), mats.gripMat);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.154, 0.09, 0.104), mats.amberMat);
    const termMale = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.035, 10), mats.steelMat);
    termMale.position.set(-0.04, 0.115, 0);
    const termFemale = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.035, 6), mats.steelMat);
    termFemale.position.set(0.04, 0.115, 0);
    disposables.push(body.geometry, band.geometry, termMale.geometry, termFemale.geometry);

    batGroup.add(body, band, termMale, termFemale);
    g.add(batGroup);
    floatingProps.push(batGroup);

    const hit = new THREE.Mesh(geos.batHitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0.63, 0);
    hit.userData.interactableId = item.id;
    g.add(hit);
    registerInteractableGroup(g, hit, item, rec, [0.68, 1.15, 0.68], ctx);
    return true;
  }

  if (item.type === 'blue_potion' || item.type === 'black_potion') {
    const color = item.type === 'black_potion' ? 'black' : 'blue';
    const res = buildPotionFlaskGroup(color, fogUniforms, disposables, {
      scale: 1.08,
      withPedestal: true,
      hitMaterial: mats.invisibleHitMat,
      interactableId: item.id,
    });
    const g = res.group;
    applyRecordTransform(g, rec);
    res.flaskGroup.name = 'floatingProp';
    floatingProps.push(res.flaskGroup);
    potionLiquidUniforms.push(res.liquidUniforms);

    if (res.hitMesh) {
      const hitEntry: HitMeshEntry = { mesh: res.hitMesh, baseSizeX: 0.62, baseSizeY: 1.28, baseSizeZ: 0.62 };
      triggerHitMeshes.set(item.id, hitEntry);
      syncTriggerHitMesh(hitEntry, rec);
      raycastTargets.push(res.hitMesh);
    }

    enableGroupMeshShadows(g, mats, true, true);
    tagSceneObjectHierarchy(g, item.id);
    ctx.root.add(g);
    interactableMeshes.set(item.id, g);
    sceneObjectGroups.set(item.id, g);
    return true;
  }

  if (item.type === 'creaking_floor') {
    const g = new THREE.Group();
    applyRecordTransform(g, rec);
    const widthX = Math.max(0.6, (rec.scale?.x ?? 1) * (rec.trigger?.sizeX ?? 1.8));
    const depthZ = Math.max(0.6, (rec.scale?.z ?? 1) * (rec.trigger?.sizeZ ?? 1.8));
    const plankCount = 5;
    const plankW = depthZ / plankCount;
    const plankGeo = applyMetricBoxUVs(new THREE.BoxGeometry(widthX, 0.02, plankW - 0.015), 0.85);
    const nailGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.025, 6);
    disposables.push(plankGeo, nailGeo);

    for (let i = 0; i < plankCount; i++) {
      const p = new THREE.Mesh(plankGeo, mats.plankMat);
      const pz = -depthZ / 2 + plankW * (i + 0.5);
      p.position.set(0, 0.01, pz);
      p.castShadow = false;
      p.receiveShadow = true;
      g.add(p);
      for (const nx of [-widthX / 2 + 0.08, widthX / 2 - 0.08]) {
        const nail = new THREE.Mesh(nailGeo, mats.steelMat);
        nail.position.set(nx, 0.02, pz);
        nail.castShadow = false;
        nail.receiveShadow = true;
        g.add(nail);
      }
    }

    const hitGeo = new THREE.BoxGeometry(widthX, 0.25, depthZ);
    disposables.push(hitGeo);
    const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0.1, 0);
    hit.userData.interactableId = item.id;
    hit.castShadow = false;
    hit.receiveShadow = false;
    g.add(hit);
    const hitEntry: HitMeshEntry = { mesh: hit, baseSizeX: widthX, baseSizeY: 0.25, baseSizeZ: depthZ };
    triggerHitMeshes.set(item.id, hitEntry);
    syncTriggerHitMesh(hitEntry, rec);
    tagSceneObjectHierarchy(g, item.id);
    raycastTargets.push(hit);
    ctx.root.add(g);
    interactableMeshes.set(item.id, g);
    sceneObjectGroups.set(item.id, g);
    return true;
  }

  if (item.type === 'note') {
    const g = new THREE.Group();
    applyRecordTransform(g, rec);
    const table = new THREE.Mesh(geos.noteTableGeo, mats.bedFrameMat);
    table.position.set(0, 0.37, 0);
    const sheet = new THREE.Mesh(geos.noteSheetGeo, mats.paperMat);
    sheet.position.set(0, 0.76, 0);
    sheet.rotation.y = 0.25;
    g.add(table, sheet);
    const hit = new THREE.Mesh(geos.noteHitGeo, mats.invisibleHitMat);
    hit.position.set(0, 0.56, 0);
    hit.userData.interactableId = item.id;
    g.add(hit);
    registerInteractableGroup(g, hit, item, rec, [0.8, 1.1, 0.65], ctx);
    return true;
  }

  if (item.type === 'hospital_map') {
    const g = new THREE.Group();
    applyRecordTransform(g, { x: rec.x, y: rec.y ?? 1.62, z: rec.z, yaw: rec.yaw, scale: rec.scale });
    const mapMat = new HorrorSurfaceMaterial({
      globals: fogUniforms,
      map: textures.hospitalMapTex,
      emissive: 0x0f241c,
      emissiveIntensity: 0.45,
      roughness: 0.72,
    });
    const frameBack = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.76, 0.04), mats.woodMat);
    const canvasPlaneGeo = applyAspectBandPlaneUVs(new THREE.PlaneGeometry(0.92, 0.66), 0.02, 0.98, 0.155, 0.845);
    const canvasPlane = new THREE.Mesh(canvasPlaneGeo, mapMat);
    canvasPlane.position.set(0, 0, 0.025);
    const pinGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8);
    pinGeo.rotateX(Math.PI / 2);
    const lampBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.045, 0.09), mats.brassMat);
    lampBar.position.set(0, 0.42, 0.05);
    disposables.push(mapMat, frameBack.geometry, canvasPlane.geometry, pinGeo, lampBar.geometry);
    g.add(frameBack, canvasPlane, lampBar);
    for (const px of [-0.42, 0.42]) {
      for (const py of [-0.29, 0.29]) {
        const pin = new THREE.Mesh(pinGeo, mats.brassMat);
        pin.position.set(px, py, 0.03);
        g.add(pin);
      }
    }
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 0.8), mats.invisibleHitMat);
    hit.position.set(0, 0, 0.25);
    hit.userData.interactableId = item.id;
    disposables.push(hit.geometry);
    g.add(hit);
    registerInteractableGroup(g, hit, item, rec, [1.25, 1.15, 0.8], ctx);
    return true;
  }

  return false;
}
