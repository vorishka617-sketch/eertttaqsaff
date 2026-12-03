import * as THREE from 'three';
import {
  DEFAULT_AI_NOISE_CONFIG,
  EDITOR_TEMPLATES,
  type SceneArchBlockRecord,
  type SceneArchGroup,
  type SceneLayoutData,
  type SceneObjectRecord,
  type SceneObjectType,
  type SceneSubtractionRecord,
  type SceneVariantSpec,
  type SurfaceMaterialConfig,
} from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import { getFloorHeightAt, WALL_HEIGHT } from '../../map/HospitalLayout';
import { createObjectFromTemplate, recomputeDerivedAnchors, snapAngleRad, snapValue } from '../ObjectSyncEngine';
import { cloneSceneLayoutData, saveSceneLayoutToStorage } from '../SceneLayoutStore';
import { computeEditorCameraBasis } from './EditorInputAndPick';
import { NON_DELETABLE_TYPES, r3, type EditorHostInternal } from './EditorTypes';

const _camDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();

export function addFromTemplateOp(h: EditorHostInternal, type: SceneObjectType, templateId?: string, variantOverride?: SceneVariantSpec): void {
  const tpl = EDITOR_TEMPLATES.find((t) => (templateId ? (t.id ?? t.type) === templateId : t.type === type)) ?? EDITOR_TEMPLATES.find((t) => t.type === type);
  const cam = h.bridge.camera;
  computeEditorCameraBasis(h.cameraYaw, h.cameraPitch, _camDir, _camRight);
  const spawnX = cam.position.x + _camDir.x * 2.8, spawnZ = cam.position.z + _camDir.z * 2.8;
  const baseFloor = getFloorHeightAt(spawnX, spawnZ);
  const mergedVariant = tpl?.defaultVariant || variantOverride ? { ...(tpl?.defaultVariant ?? {}), ...(variantOverride ?? {}) } : undefined;
  const spawnY = type === 'eye' ? baseFloor + 1.55 : type === 'hospital_map' ? baseFloor + 1.62 : type === 'cabinet' && mergedVariant?.cabinetStyle === 'wall_med' ? baseFloor + 1.35 : baseFloor;
  const snappedYaw = snapAngleRad(Math.atan2(cam.position.x - spawnX, cam.position.z - spawnZ), h.snap.angleStepDeg ?? 15);
  const id = `${type}_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
  const rec = createObjectFromTemplate(type, id, snapValue(spawnX, h.snap.gridStep), r3(spawnY), snapValue(spawnZ, h.snap.gridStep), r3(snappedYaw), mergedVariant);
  if (tpl) rec.label = `${tpl.defaultName}`;

  h.bridge.layout.sceneLayout.objects.push(rec);
  const item = h.bridge.layout.recordToInteractableItem(rec);
  if (item) { h.bridge.interactables.push(item); h.bridge.interactableById.set(item.id, item); }
  h.bridge.worldGeom.spawnSceneObject(rec, item);
  h.syncObjectToRuntime(rec, true);
  h.rebuildMarkers();
  h.selectById(rec.id);
  h.scheduleStorageSave(50);
  h.setToast(`Добавлен: ${rec.label}`);
  h.emitStateImmediate();
}

export function addSubtractionOp(h: EditorHostInternal): void {
  const cam = h.bridge.camera;
  computeEditorCameraBasis(h.cameraYaw, h.cameraPitch, _camDir, _camRight);
  const spawnX = snapValue(cam.position.x + _camDir.x * 2.8, h.snap.gridStep);
  const spawnZ = snapValue(cam.position.z + _camDir.z * 2.8, h.snap.gridStep);
  const spawnY = r3(getFloorHeightAt(spawnX, spawnZ));
  const snappedYaw = r3(snapAngleRad(Math.atan2(cam.position.x - spawnX, cam.position.z - spawnZ), h.snap.angleStepDeg ?? 15));
  const subs = h.getSubtractions();
  const sub: SceneSubtractionRecord = {
    id: `sub_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`,
    label: `Проём CSG #${subs.length + 1}`, x: spawnX, y: spawnY, z: spawnZ, yaw: snappedYaw,
    sizeX: 1.8, sizeY: 2.35, sizeZ: 3.4, carveCollision: true, enabled: true,
  };
  subs.push(sub);
  h.rebuildSubtractionMeshes();
  h.rebuildCsgLive();
  h.selectSubtractionById(sub.id);
  h.scheduleStorageSave(120);
  h.setToast(`Создан вырез CSG (${sub.sizeX}×${sub.sizeY}×${sub.sizeZ}м) — двигайте к стене!`);
  h.emitStateImmediate();
}

export function updateSelectedSubtractionOp(h: EditorHostInternal, partial: Partial<Omit<SceneSubtractionRecord, 'id'>>): void {
  const sub = h.getSubtractionById(h.selectedId);
  if (!sub) return;
  if (partial.x !== undefined && Number.isFinite(partial.x)) sub.x = r3(partial.x);
  if (partial.y !== undefined && Number.isFinite(partial.y)) sub.y = r3(partial.y);
  if (partial.z !== undefined && Number.isFinite(partial.z)) sub.z = r3(partial.z);
  if (partial.yaw !== undefined && Number.isFinite(partial.yaw)) sub.yaw = r3(partial.yaw);
  if (partial.sizeX !== undefined && Number.isFinite(partial.sizeX)) sub.sizeX = r3(Math.max(0.25, Math.min(16, partial.sizeX)));
  if (partial.sizeY !== undefined && Number.isFinite(partial.sizeY)) sub.sizeY = r3(Math.max(0.25, Math.min(8, partial.sizeY)));
  if (partial.sizeZ !== undefined && Number.isFinite(partial.sizeZ)) sub.sizeZ = r3(Math.max(0.25, Math.min(16, partial.sizeZ)));
  if (partial.label !== undefined) sub.label = partial.label;
  if (partial.carveCollision !== undefined) sub.carveCollision = partial.carveCollision;
  if (partial.enabled !== undefined) sub.enabled = partial.enabled;
  h.syncSubtractionMesh(sub);
  h.rebuildCsgLive();
  h.scheduleStorageSave(200);
  h.emitStateImmediate();
}

export function addArchBlockOp(h: EditorHostInternal, group: SceneArchGroup): void {
  const cam = h.bridge.camera;
  computeEditorCameraBasis(h.cameraYaw, h.cameraPitch, _camDir, _camRight);
  const spawnX = snapValue(cam.position.x + _camDir.x * 3.2, h.snap.gridStep);
  const spawnZ = snapValue(cam.position.z + _camDir.z * 3.2, h.snap.gridStep);
  const baseFloor = getFloorHeightAt(spawnX, spawnZ);
  const snappedYaw = r3(snapAngleRad(Math.atan2(cam.position.x - spawnX, cam.position.z - spawnZ), h.snap.angleStepDeg ?? 15));
  const isBasement = baseFloor < -1.0;
  const blocks = h.getArchBlocks();
  const countInGroup = blocks.filter((b) => b.group === group).length + 1;
  const arch: SceneArchBlockRecord = group === 'wall'
    ? { id: `wall_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`, group: 'wall', label: `Стена #${countInGroup}`, x: spawnX, y: r3(baseFloor), z: spawnZ, yaw: snappedYaw, sizeX: 3.0, sizeY: WALL_HEIGHT, sizeZ: 0.28, material: isBasement ? 'basement_wall' : 'upper_wall', collide: true }
    : group === 'floor'
      ? { id: `floor_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`, group: 'floor', label: `Пол #${countInGroup}`, x: spawnX, y: r3(baseFloor), z: spawnZ, yaw: snappedYaw, sizeX: 3.0, sizeY: 0.22, sizeZ: 3.0, material: isBasement ? 'basement_floor' : 'upper_floor', collide: false }
      : { id: `ceiling_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`, group: 'ceiling', label: `Потолок #${countInGroup}`, x: spawnX, y: r3(baseFloor + WALL_HEIGHT), z: spawnZ, yaw: snappedYaw, sizeX: 3.0, sizeY: 0.22, sizeZ: 3.0, material: 'ceiling', collide: false };
  blocks.push(arch);
  h.bridge.worldGeom.spawnArchBlock(arch);
  h.syncArchToRuntime(arch, false, false);
  h.selectArchById(arch.id);
  h.scheduleStorageSave(100);
  h.setToast(`Добавлен блок: ${arch.label}`);
  h.emitStateImmediate();
}

export function convertWallSegmentToArchBlockOp(h: EditorHostInternal, segmentId?: string | null): SceneArchBlockRecord | null {
  const targetId = segmentId ?? h.selectedWallSegmentId;
  if (!targetId) return null;
  const seg = h.levelWallSegmentsCache.find((w) => w.id === targetId);
  if (!seg) return null;
  const bottomY = r3(seg.y - seg.sizeY * 0.5);
  const subId = `sub_wall_${seg.id}`;
  const subs = h.getSubtractions();
  const existingSub = subs.find((s) => s.id === subId);
  if (existingSub) {
    existingSub.enabled = true; existingSub.carveCollision = true;
    existingSub.x = r3(seg.x); existingSub.y = r3(bottomY - 0.02); existingSub.z = r3(seg.z); existingSub.yaw = 0;
    existingSub.sizeX = r3(seg.sizeX + 0.04); existingSub.sizeY = r3(seg.sizeY + 0.08); existingSub.sizeZ = r3(seg.sizeZ + 0.04);
  } else {
    subs.push({
      id: subId, label: `Вырез стены: ${seg.label}`, x: r3(seg.x), y: r3(bottomY - 0.02), z: r3(seg.z), yaw: 0,
      sizeX: r3(seg.sizeX + 0.04), sizeY: r3(seg.sizeY + 0.08), sizeZ: r3(seg.sizeZ + 0.04), carveCollision: true, enabled: true,
    });
  }
  const arch: SceneArchBlockRecord = {
    id: `wall_blk_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`, group: 'wall', label: `${seg.label} (блок)`,
    x: r3(seg.x), y: bottomY, z: r3(seg.z), yaw: 0, sizeX: r3(seg.sizeX), sizeY: r3(seg.sizeY), sizeZ: r3(seg.sizeZ),
    material: seg.tier === 'basement' ? 'basement_wall' : 'upper_wall', collide: true,
  };
  h.getArchBlocks().push(arch);
  h.rebuildSubtractionMeshes();
  h.bakeSubtractions(false);
  h.bridge.worldGeom.spawnArchBlock(arch);
  h.syncArchToRuntime(arch, false, false);
  h.selectArchById(arch.id);
  h.scheduleStorageSave(100);
  h.setToast(`Стена «${seg.label}» переведена в двигаемый блок [G]`);
  h.emitStateImmediate();
  return arch;
}

export function duplicateSelectedOp(h: EditorHostInternal): void {
  if (h.selectedKind === 'subtraction') {
    const src = h.getSubtractionById(h.selectedId);
    if (!src) return;
    const copy: SceneSubtractionRecord = { ...src, id: `sub_copy_${Date.now().toString(36).slice(-4)}_${Math.floor(Math.random() * 99)}`, label: `${src.label} (копия)`, x: r3(src.x + 1.0), z: r3(src.z + 1.0) };
    h.getSubtractions().push(copy);
    h.rebuildSubtractionMeshes(); h.rebuildCsgLive(); h.selectSubtractionById(copy.id);
    h.scheduleStorageSave(120); h.setToast(`Дублирован вырез: ${copy.label}`); h.emitStateImmediate();
    return;
  }
  if (h.selectedKind === 'arch') {
    const src = h.getArchBlockById(h.selectedId);
    if (!src) return;
    const copy: SceneArchBlockRecord = { ...src, id: `${src.group}_copy_${Date.now().toString(36).slice(-4)}_${Math.floor(Math.random() * 99)}`, label: `${src.label} (копия)`, x: r3(src.x + 1.0), z: r3(src.z + 1.0) };
    h.getArchBlocks().push(copy);
    h.bridge.worldGeom.spawnArchBlock(copy); h.syncArchToRuntime(copy, false, false); h.selectArchById(copy.id);
    h.scheduleStorageSave(100); h.setToast(`Дублирован блок: ${copy.label}`); h.emitStateImmediate();
    return;
  }
  const src = h.getRecordById(h.selectedId);
  if (!src) return;
  if (src.kind === 'spawn' || src.type === 'exit' || src.type === 'generator_power') {
    h.setToast('Уникальный квестовый/спавн объект нельзя дублировать'); h.emitStateImmediate(); return;
  }
  const copy: SceneObjectRecord = JSON.parse(JSON.stringify(src)) as SceneObjectRecord;
  copy.id = `${src.type}_copy_${Date.now().toString(36).slice(-4)}_${Math.floor(Math.random() * 99)}`;
  copy.x = r3(src.x + 0.9); copy.z = r3(src.z + 0.9); copy.label = `${src.label} (копия)`;
  copy.anchors = recomputeDerivedAnchors(copy);
  h.bridge.layout.sceneLayout.objects.push(copy);
  const item = h.bridge.layout.recordToInteractableItem(copy);
  if (item) { h.bridge.interactables.push(item); h.bridge.interactableById.set(item.id, item); }
  h.bridge.worldGeom.spawnSceneObject(copy, item); h.syncObjectToRuntime(copy, true);
  h.rebuildMarkers(); h.selectById(copy.id); h.scheduleStorageSave(50);
  h.setToast(`Дублирован: ${copy.label}`); h.emitStateImmediate();
}

export function deleteSelectedOp(h: EditorHostInternal): void {
  if (h.selectedKind === 'subtraction') {
    const sub = h.getSubtractionById(h.selectedId);
    if (!sub) return;
    h.transformControls.detach(); h.gizmoHelper.visible = false;
    const subs = h.getSubtractions(), idx = subs.findIndex((s) => s.id === sub.id);
    if (idx !== -1) subs.splice(idx, 1);
    h.selectedId = null; h.selectedKind = null;
    h.rebuildSubtractionMeshes(); h.bakeSubtractions(false); h.dirty = true;
    h.scheduleStorageSave(80); h.setToast(`Удалён вырез: ${sub.label}`); h.emitStateImmediate();
    return;
  }
  if (h.selectedKind === 'arch') {
    const arch = h.getArchBlockById(h.selectedId);
    if (!arch) return;
    h.transformControls.detach(); h.gizmoHelper.visible = false;
    const blocks = h.getArchBlocks(), idx = blocks.findIndex((a) => a.id === arch.id);
    if (idx !== -1) blocks.splice(idx, 1);
    h.bridge.worldGeom.removeArchBlock(arch.id);
    h.bridge.layout.upsertStaticObstacle(null, `arch_${arch.id}`);
    h.bridge.pathfinder.invalidateCache();
    h.selectedId = null; h.selectedKind = null;
    h.rebuildObstacleOverviewGeometry(); h.updateSelectedHelperVisuals(); h.dirty = true;
    h.scheduleStorageSave(80); h.setToast(`Удалён блок: ${arch.label}`); h.emitStateImmediate();
    return;
  }
  const rec = h.getRecordById(h.selectedId);
  if (!rec) return;
  if (NON_DELETABLE_TYPES.has(rec.type)) { h.setToast('Ключевой объект игры нельзя удалить — его можно переместить'); h.emitStateImmediate(); return; }
  if (rec.kind === 'patrol' && h.bridge.layout.sceneLayout.objects.filter((o) => o.kind === 'patrol').length <= 2) {
    h.setToast('Нельзя оставить меньше 2 точек патруля врача'); h.emitStateImmediate(); return;
  }
  h.transformControls.detach(); h.gizmoHelper.visible = false;
  const objs = h.bridge.layout.sceneLayout.objects, idx = objs.findIndex((o) => o.id === rec.id);
  if (idx !== -1) objs.splice(idx, 1);
  h.bridge.interactableById.delete(rec.id);
  const itIdx = h.bridge.interactables.findIndex((i) => i.id === rec.id);
  if (itIdx !== -1) h.bridge.interactables.splice(itIdx, 1);
  h.bridge.worldGeom.removeSceneObject(rec.id);
  h.bridge.layout.upsertStaticObstacle(null, rec.id);
  h.bridge.layout.removeDynamicDoorCollider(rec.id);
  h.bridge.layout.syncLayoutMetadataFromSceneData(h.bridge.layout.sceneLayout);
  h.bridge.pathfinder.invalidateCache();
  h.selectedId = null; h.selectedKind = null;
  h.rebuildMarkers(); h.rebuildObstacleOverviewGeometry(); h.updateSelectedHelperVisuals();
  h.dirty = true; h.scheduleStorageSave(50); h.setToast(`Удалён: ${rec.label}`); h.emitStateImmediate();
}

export function applyLayoutDataOp(h: EditorHostInternal, nextData: SceneLayoutData, source: 'default' | 'localStorage' | 'imported', persistToStorage = true): void {
  h.transformControls.detach(); h.gizmoHelper.visible = false;
  h.selectedId = null; h.selectedKind = null; h.selectedWallSegmentId = null; h.visuals.wallHighlightGroup.visible = false;
  for (const id of Array.from(h.bridge.worldGeom.sceneObjectGroups.keys())) {
    if (id === 'item_basement_key') continue;
    h.bridge.worldGeom.removeSceneObject(id);
  }
  h.bridge.layout.applySceneLayout(cloneSceneLayoutData(nextData), source);
  const nextInteractables = h.bridge.layout.createInitialInteractables();
  h.bridge.interactables.length = 0; h.bridge.interactables.push(...nextInteractables);
  h.bridge.interactableById.clear();
  const map = new Map<string, InteractableItem>();
  for (const it of nextInteractables) { h.bridge.interactableById.set(it.id, it); map.set(it.id, it); }
  for (const rec of h.bridge.layout.sceneLayout.objects) h.bridge.worldGeom.spawnSceneObject(rec, map.get(rec.id) ?? null);
  h.bridge.worldGeom.rebuildAllArchBlocks(h.getArchBlocks());
  const csgRes = h.bridge.worldGeom.rebuildCsgArchitecture(h.getSubtractions(), true);
  h.lastCsgMs = csgRes.csgMs; h.csgDirty = false;
  h.bridge.onSyncEngineAfterLayoutImport();
  h.bridge.onAiNoiseConfigChange?.({ ...DEFAULT_AI_NOISE_CONFIG, ...(h.bridge.layout.sceneLayout.aiNoiseConfig ?? {}) });
  h.bridge.onSurfaceMaterialsChange?.((h.bridge.layout.sceneLayout.surfaceMaterials ?? {}) as Record<string, SurfaceMaterialConfig>);
  h.bridge.pathfinder.invalidateCache();
  h.rebuildMarkers(); h.rebuildSubtractionMeshes(); h.rebuildObstacleOverviewGeometry(); h.updateSelectedHelperVisuals();
  if (persistToStorage) { saveSceneLayoutToStorage(h.bridge.layout.sceneLayout); h.dirty = false; }
  h.emitStateImmediate();
}
