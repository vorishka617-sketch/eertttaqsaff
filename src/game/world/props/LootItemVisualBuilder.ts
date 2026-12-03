import * as THREE from 'three';
import type { InteractableItem, InventoryItemId } from '../../../types/game';
import { createDetailedItemMesh } from '../../entities/items/ItemFactory';
import { buildPotionFlaskGroup } from '../PotionMeshBuilder';
import {
  getSharedWorldItemPalette,
  trackGroupGeos,
  type PropsBuildContext,
  type PropsBuildMaterials,
  type SharedPropsGeometries,
} from './PropsTypesAndGeos';

const DETAILED_INVENTORY_IDS = new Set<string>([
  'weapon',
  'broken_axe',
  'crowbar',
  'hammer',
  'screwdriver',
  'wire_cutters',
  'bolt_cutters',
  'diesel',
  'gen_battery',
  'flashlight_mod',
  'hospital_map',
  'master_key',
  'basement_key',
  'safe_key',
]);

export function buildLootItemVisual(
  lootType: InteractableItem['lootType'],
  mats: PropsBuildMaterials,
  _geos: SharedPropsGeometries,
  ctx?: PropsBuildContext,
): THREE.Object3D | null {
  if (!lootType || lootType === 'empty') return null;

  if (DETAILED_INVENTORY_IDS.has(lootType)) {
    const palette = getSharedWorldItemPalette(ctx);
    const mesh = createDetailedItemMesh(lootType as InventoryItemId, palette, 'world');
    mesh.position.set(0, 0.03, 0);
    if (ctx) trackGroupGeos(mesh, ctx.disposables);
    return mesh;
  }

  const paperMat = mats.paperMat ?? mats.mattressMat;
  const track = (g: THREE.Object3D) => {
    if (ctx) trackGroupGeos(g, ctx.disposables);
    return g;
  };

  if (lootType === 'battery') {
    const batGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.08), mats.gripMat);
    body.position.set(0, 0.08, 0);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.07, 0.084), mats.amberMat);
    band.position.set(0, 0.08, 0);
    const termA = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.024, 8), mats.steelMat);
    termA.position.set(-0.032, 0.17, 0);
    const termB = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.024, 6), mats.steelMat);
    termB.position.set(0.032, 0.17, 0);
    batGroup.add(body, band, termA, termB);
    return track(batGroup);
  }

  if (lootType === 'eye') {
    const eyeGroup = new THREE.Group();
    const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.19, 12), mats.glassMat);
    vial.position.set(0, 0.095, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.035, 12), mats.brassMat);
    cap.position.set(0, 0.2, 0);
    const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.15, 10), mats.amberMat);
    fluid.position.set(0, 0.09, 0);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), mats.redMat);
    pupil.position.set(0, 0.09, 0);
    eyeGroup.add(vial, cap, fluid, pupil);
    return track(eyeGroup);
  }

  if (lootType === 'blue_potion' || lootType === 'black_potion') {
    const color = lootType === 'black_potion' ? 'black' : 'blue';
    const res = buildPotionFlaskGroup(color, null, ctx?.disposables ?? [], {
      scale: 0.72,
      withPedestal: false,
    });
    if (ctx?.potionLiquidUniforms) {
      ctx.potionLiquidUniforms.push(res.liquidUniforms);
    }
    res.group.position.set(0, 0.02, 0);
    return res.group;
  }

  if (lootType === 'note') {
    const noteGroup = new THREE.Group();
    const sheetA = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.008, 0.3), paperMat);
    sheetA.position.set(0, 0.006, 0);
    const sheetB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.28), paperMat);
    sheetB.position.set(0.015, 0.014, -0.01);
    sheetB.rotation.y = 0.22;
    const stamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.03), mats.redMat);
    stamp.position.set(-0.04, 0.02, 0.06);
    noteGroup.add(sheetA, sheetB, stamp);
    return track(noteGroup);
  }

  return null;
}
