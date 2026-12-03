import {
  DEFAULT_AI_NOISE_CONFIG,
  type AiNoiseConfig,
  type DebugEditorState,
  type SceneArchBlockRecord,
  type SceneObjectRecord,
  type SceneObjectSummary,
} from '../../../types/editor';
import { getFloorHeightAt, WALL_HEIGHT } from '../../map/HospitalLayout';
import { applyDoorPadlockPose } from '../../world/InteractablesGeometryBuilder';
import { applyCabinetOpenPose } from '../../world/PropsAndFurnitureBuilder';
import {
  computeArchBlockObstacleBox,
  computeFloorSnapY,
  computeNearestWallSnap,
  computeSyncedObstacleBox,
  getBedVariantMeta,
  getCabinetVariantMeta,
  getDecorVariantMeta,
  recomputeDerivedAnchors,
  snapAngleRad,
  snapValue,
} from '../ObjectSyncEngine';
import { r3, type EditorHostInternal } from './EditorTypes';

export function finalizeActiveGizmoDragOp(h: EditorHostInternal): void {
  const kind = h.pendingDragKind, id = h.pendingDragId;
  h.pendingDragKind = null; h.pendingDragId = null;
  if (kind === 'object' && id) {
    const rec = h.getRecordById(id);
    if (rec) h.syncObjectToRuntime(rec, false, false);
  } else if (kind === 'arch' && id) {
    const arch = h.getArchBlockById(id), target = h.getTargetObject3D(id, 'arch');
    if (arch) {
      if (target && (target.scale.x !== 1 || target.scale.y !== 1 || target.scale.z !== 1)) {
        arch.sizeX = r3(Math.max(0.1, Math.min(36, arch.sizeX * target.scale.x)));
        arch.sizeY = r3(Math.max(0.1, Math.min(12, arch.sizeY * target.scale.y)));
        arch.sizeZ = r3(Math.max(0.1, Math.min(36, arch.sizeZ * target.scale.z)));
        target.scale.set(1, 1, 1);
        h.bridge.worldGeom.spawnArchBlock(arch);
        if (h.selectedId === arch.id && h.selectedKind === 'arch') h.refreshSelectionAttachment();
      }
      h.syncArchToRuntime(arch, false, false);
    }
  } else if (kind === 'subtraction' && id) {
    if (h.getSubtractionById(id)) h.rebuildCsgLive();
  }
  h.scheduleStorageSave(40);
  h.emitStateImmediate();
}

export function handleGizmoObjectChangeOp(h: EditorHostInternal): void {
  const dragging = h.isGizmoDragging;
  if (h.selectedKind === 'subtraction') {
    const sub = h.getSubtractionById(h.selectedId), target = h.getTargetObject3D(h.selectedId, 'subtraction');
    if (!sub || !target) return;
    if (h.gizmoMode === 'translate') {
      sub.x = r3(dragging ? target.position.x : snapValue(target.position.x, h.snap.gridStep));
      sub.z = r3(dragging ? target.position.z : snapValue(target.position.z, h.snap.gridStep));
      if (h.snap.autoFloor) { sub.y = r3(getFloorHeightAt(sub.x, sub.z)); target.position.y = sub.y; }
      else sub.y = r3(target.position.y);
    } else if (h.gizmoMode === 'rotate') {
      sub.yaw = r3(dragging ? target.rotation.y : snapAngleRad(target.rotation.y, h.snap.angleStepDeg));
    } else if (h.gizmoMode === 'scale') {
      sub.sizeX = r3(Math.max(0.25, Math.min(16, target.scale.x)));
      sub.sizeY = r3(Math.max(0.25, Math.min(8, target.scale.y)));
      sub.sizeZ = r3(Math.max(0.25, Math.min(16, target.scale.z)));
    }
    h.pendingDragKind = 'subtraction'; h.pendingDragId = sub.id;
    h.rebuildCsgLive();
    if (!dragging) h.emitStateThrottled();
    return;
  }

  if (h.selectedKind === 'arch') {
    const arch = h.getArchBlockById(h.selectedId), target = h.getTargetObject3D(h.selectedId, 'arch');
    if (!arch || !target) return;
    if (h.gizmoMode === 'translate') {
      arch.x = r3(dragging ? target.position.x : snapValue(target.position.x, h.snap.gridStep));
      arch.z = r3(dragging ? target.position.z : snapValue(target.position.z, h.snap.gridStep));
      if (h.snap.autoFloor) {
        const baseFloor = getFloorHeightAt(arch.x, arch.z);
        arch.y = r3(arch.group === 'ceiling' ? baseFloor + WALL_HEIGHT : baseFloor);
        target.position.y = arch.y;
      } else arch.y = r3(target.position.y);
    } else if (h.gizmoMode === 'rotate') {
      arch.yaw = r3(dragging ? target.rotation.y : snapAngleRad(target.rotation.y, h.snap.angleStepDeg));
    }
    if (dragging) { h.pendingDragKind = 'arch'; h.pendingDragId = arch.id; }
    h.syncArchToRuntime(arch, false, dragging);
    if (!dragging) h.emitStateThrottled();
    return;
  }

  const rec = h.getRecordById(h.selectedId), target = h.getTargetObject3D(h.selectedId, 'object');
  if (!rec || !target) return;
  if (h.gizmoMode === 'translate') {
    rec.x = r3(dragging ? target.position.x : snapValue(target.position.x, h.snap.gridStep));
    rec.z = r3(dragging ? target.position.z : snapValue(target.position.z, h.snap.gridStep));
    if (h.snap.autoFloor) { rec.y = r3(computeFloorSnapY(rec)); target.position.y = rec.y; }
    else rec.y = r3(target.position.y);
  } else if (h.gizmoMode === 'rotate') {
    rec.yaw = r3(dragging ? target.rotation.y : snapAngleRad(target.rotation.y, h.snap.angleStepDeg));
  } else if (h.gizmoMode === 'scale') {
    if (rec.kind === 'spawn' || rec.kind === 'patrol') target.scale.set(1, 1, 1);
    else {
      rec.scale.x = r3(Math.max(0.25, Math.min(4.0, target.scale.x)));
      rec.scale.y = r3(Math.max(0.25, Math.min(4.0, target.scale.y)));
      rec.scale.z = r3(Math.max(0.25, Math.min(4.0, target.scale.z)));
    }
  }
  if (dragging) { h.pendingDragKind = 'object'; h.pendingDragId = rec.id; }
  h.syncObjectToRuntime(rec, false, dragging);
  if (!dragging) h.emitStateThrottled();
}

export function updateSelectedVariantOp(h: EditorHostInternal, partial: NonNullable<SceneObjectRecord['variant']>): void {
  const rec = h.getRecordById(h.selectedId);
  if (!rec) return;
  const prevVariant = rec.variant ?? {};
  rec.variant = { ...prevVariant, ...partial };
  if (rec.type === 'bed' && partial.bedStyle && partial.bedStyle !== prevVariant.bedStyle) {
    const meta = getBedVariantMeta(partial.bedStyle);
    if (rec.collider.autoSync) rec.collider = { ...meta.collider };
    if (rec.trigger.autoSync) rec.trigger = { ...meta.trigger };
  } else if (rec.type === 'cabinet' && partial.cabinetStyle && partial.cabinetStyle !== prevVariant.cabinetStyle) {
    const meta = getCabinetVariantMeta(partial.cabinetStyle);
    if (rec.collider.autoSync) rec.collider = { ...meta.collider };
    if (rec.trigger.autoSync) rec.trigger = { ...meta.trigger };
    if (partial.cabinetStyle === 'wall_med' && prevVariant.cabinetStyle !== 'wall_med') rec.y = r3(getFloorHeightAt(rec.x, rec.z) + 1.35);
    else if (partial.cabinetStyle !== 'wall_med' && prevVariant.cabinetStyle === 'wall_med') rec.y = r3(getFloorHeightAt(rec.x, rec.z));
  } else if (rec.type === 'decor' && partial.decorStyle && partial.decorStyle !== prevVariant.decorStyle) {
    const meta = getDecorVariantMeta(partial.decorStyle);
    if (rec.collider.autoSync) rec.collider = { ...meta.collider };
    if (rec.trigger.autoSync) rec.trigger = { ...meta.trigger };
  }
  h.syncObjectToRuntime(rec, true);
  h.scheduleStorageSave(180);
  h.emitStateImmediate();
}

export function updateAiNoiseConfigOp(h: EditorHostInternal, partial: Partial<AiNoiseConfig>): void {
  const base = h.bridge.layout.sceneLayout.aiNoiseConfig ?? DEFAULT_AI_NOISE_CONFIG;
  const clamp = (v: number | undefined, lo: number, hi: number, fb: number) => (v !== undefined && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fb);
  const next: AiNoiseConfig = {
    globalNoiseHearing: partial.globalNoiseHearing !== undefined ? Boolean(partial.globalNoiseHearing) : base.globalNoiseHearing,
    sprintNoiseLevel: clamp(partial.sprintNoiseLevel, 10, 150, base.sprintNoiseLevel),
    sprintAlertThreshold: clamp(partial.sprintAlertThreshold, 5, 100, base.sprintAlertThreshold),
    patrolInspectRadius: clamp(partial.patrolInspectRadius, 1.0, 14.0, base.patrolInspectRadius),
    obstacleAvoidanceStrength: clamp(partial.obstacleAvoidanceStrength, 0.25, 2.0, base.obstacleAvoidanceStrength),
  };
  h.bridge.layout.sceneLayout.aiNoiseConfig = next;
  h.bridge.onAiNoiseConfigChange?.(next);
  h.dirty = true;
  h.scheduleStorageSave(180);
  h.emitStateImmediate();
}

export function snapSelectedToFloorOp(h: EditorHostInternal): void {
  if (h.selectedKind === 'subtraction') {
    const sub = h.getSubtractionById(h.selectedId);
    if (!sub) return;
    sub.y = r3(getFloorHeightAt(sub.x, sub.z));
    h.syncSubtractionMesh(sub); h.rebuildCsgLive(); h.scheduleStorageSave(80);
    h.setToast(`Вырез привязан к полу (Y = ${sub.y.toFixed(2)}м)`); h.emitStateImmediate(); return;
  }
  if (h.selectedKind === 'arch') {
    const arch = h.getArchBlockById(h.selectedId);
    if (!arch) return;
    const baseFloor = getFloorHeightAt(arch.x, arch.z);
    arch.y = r3(arch.group === 'ceiling' ? baseFloor + WALL_HEIGHT : baseFloor);
    h.syncArchToRuntime(arch, true, false); h.scheduleStorageSave(80);
    h.setToast(`Блок привязан (Y = ${arch.y.toFixed(2)}м)`); h.emitStateImmediate(); return;
  }
  const rec = h.getRecordById(h.selectedId);
  if (!rec) return;
  rec.y = r3(computeFloorSnapY(rec));
  h.syncObjectToRuntime(rec, true); h.scheduleStorageSave(80);
  h.setToast(`Привязано к полу (Y = ${rec.y.toFixed(2)}м)`); h.emitStateImmediate();
}

export function snapSelectedToWallOp(h: EditorHostInternal): void {
  const rec = h.getRecordById(h.selectedId);
  if (!rec) return;
  const hit = computeNearestWallSnap(rec, h.bridge.layout.grid);
  if (!hit) { h.setToast('Рядом (в пределах 2.6м) нет стены для привязки'); h.emitStateImmediate(); return; }
  rec.x = r3(hit.x); rec.z = r3(hit.z); rec.yaw = r3(hit.yaw);
  if (h.snap.autoFloor) rec.y = r3(computeFloorSnapY(rec));
  h.syncObjectToRuntime(rec, true); h.scheduleStorageSave(80);
  h.setToast('Объект прижат и выровнен вдоль ближайшей стены'); h.emitStateImmediate();
}

export function focusCameraOnSelectedOp(h: EditorHostInternal): void {
  const cam = h.bridge.camera;
  const focusAt = (tx: number, ty: number, tz: number, yaw: number, dist: number, camHeight: number, pitch: number) => {
    cam.position.set(tx + Math.sin(yaw) * dist, ty + camHeight, tz + Math.cos(yaw) * dist);
    h.cameraYaw = Math.atan2(cam.position.x - tx, cam.position.z - tz);
    h.cameraPitch = pitch;
    cam.rotation.set(h.cameraPitch, h.cameraYaw, 0, 'YXZ');
  };
  if (h.selectedKind === 'subtraction') {
    const sub = h.getSubtractionById(h.selectedId);
    if (sub) focusAt(sub.x, sub.y + sub.sizeY * 0.5, sub.z, sub.yaw || 0, Math.max(3.2, Math.max(sub.sizeX, sub.sizeZ) + 1.8), 1.0, -0.28);
    return;
  }
  if (h.selectedKind === 'arch') {
    const arch = h.getArchBlockById(h.selectedId);
    if (arch) focusAt(arch.x, arch.y + (arch.group === 'floor' ? -arch.sizeY * 0.5 : arch.sizeY * 0.5), arch.z, arch.yaw || 0, Math.max(3.6, Math.max(arch.sizeX, arch.sizeZ) + 2.0), 1.1, -0.32);
    return;
  }
  if (h.selectedWallSegmentId) {
    const seg = h.levelWallSegmentsCache.find((w) => w.id === h.selectedWallSegmentId);
    if (seg) {
      const dist = Math.max(4.0, Math.max(seg.sizeX, seg.sizeZ) * 0.65 + 2.4);
      cam.position.set(seg.x + 1.4, seg.y + 1.4, seg.z + (seg.z < 36 ? 1 : -1) * dist);
      h.cameraYaw = Math.atan2(cam.position.x - seg.x, cam.position.z - seg.z);
      h.cameraPitch = -0.24; cam.rotation.set(h.cameraPitch, h.cameraYaw, 0, 'YXZ');
    }
    return;
  }
  const rec = h.getRecordById(h.selectedId);
  if (rec) focusAt(rec.x, (rec.y ?? 0) + 1.0, rec.z, rec.yaw || 0, rec.type === 'exit' || rec.type === 'generator_power' ? 3.8 : 2.8, 1.2, -0.36);
}

export function syncObjectToRuntimeOp(h: EditorHostInternal, rec: SceneObjectRecord, syncThreeTransform: boolean, deferHeavy = false): void {
  rec.anchors = recomputeDerivedAnchors(rec);
  const target = h.getTargetObject3D(rec.id, 'object');
  if (target && syncThreeTransform) {
    target.position.set(rec.x, rec.y ?? 0, rec.z);
    target.rotation.set(0, rec.yaw || 0, 0);
    if (rec.kind !== 'spawn' && rec.kind !== 'patrol') {
      target.scale.set(Math.max(0.25, rec.scale?.x ?? 1), Math.max(0.25, rec.scale?.y ?? 1), Math.max(0.25, rec.scale?.z ?? 1));
    }
  }
  const item = h.bridge.interactableById.get(rec.id);
  if (item) {
    item.label = rec.label; item.sublabel = rec.sublabel;
    item.x = rec.x; item.y = rec.y; item.z = rec.z; item.facingAngle = rec.yaw;
    if (rec.variant) {
      if (rec.variant.lootType !== undefined) item.lootType = rec.variant.lootType;
      if (rec.variant.isLocked !== undefined) item.isLocked = rec.variant.isLocked;
      if (rec.variant.isOpen !== undefined) item.isOpen = rec.variant.isOpen;
      if (rec.variant.noteTitle !== undefined) item.noteTitle = rec.variant.noteTitle;
      if (rec.variant.noteAuthor !== undefined) item.noteAuthor = rec.variant.noteAuthor;
      if (rec.variant.noteBody !== undefined) item.noteBody = rec.variant.noteBody;
    }
  }
  if (rec.type === 'locker') {
    const l = h.bridge.worldGeom.lockers.get(rec.id);
    if (l) { l.worldPos.set(rec.x, rec.y ?? 0, rec.z); l.facingAngle = rec.yaw || 0; l.scaleZ = Math.max(0.25, rec.scale?.z ?? 1); }
  } else if (rec.type === 'door' || rec.type === 'basement_door') {
    const d = h.bridge.worldGeom.doors.get(rec.id);
    if (d) {
      d.worldPos.set(rec.x, rec.y ?? 0, rec.z); d.facingAngle = rec.yaw || 0;
      if (rec.variant?.isLocked !== undefined) {
        d.isLocked = rec.variant.isLocked; d.lockProgress = d.isLocked ? 1 : 0; applyDoorPadlockPose(d, 1, 0);
        d.lockLedMat.color.setHex(d.isLocked ? (d.isBasementEntry ? 0xf59e0b : 0xef4444) : 0x22c55e);
        d.lockLedMat.emissive.setHex(d.isLocked ? (d.isBasementEntry ? 0xd97706 : 0xef4444) : 0x16a34a);
      }
      if (rec.variant?.isOpen !== undefined) {
        d.isOpen = rec.variant.isOpen; d.targetAngle = d.isOpen ? Math.PI * 0.48 : 0;
        d.currentAngle = d.targetAngle; d.doorPivot.rotation.y = d.currentAngle;
      }
      h.bridge.layout.upsertDynamicDoorCollider(rec, d.isOpen);
    }
  } else if (rec.type === 'bed') {
    if (syncThreeTransform) {
      h.bridge.worldGeom.spawnSceneObject(rec, null);
      if (h.selectedId === rec.id && h.selectedKind === 'object') h.refreshSelectionAttachment();
    }
  } else if (rec.type === 'decor') {
    const nextDecorItem = h.bridge.layout.recordToInteractableItem(rec);
    if (nextDecorItem) {
      h.bridge.interactableById.set(rec.id, nextDecorItem);
      const idx = h.bridge.interactables.findIndex((i) => i.id === rec.id);
      if (idx !== -1) h.bridge.interactables[idx] = nextDecorItem; else h.bridge.interactables.push(nextDecorItem);
    } else {
      h.bridge.interactableById.delete(rec.id);
      const idx = h.bridge.interactables.findIndex((i) => i.id === rec.id);
      if (idx !== -1) h.bridge.interactables.splice(idx, 1);
    }
    if (syncThreeTransform) {
      h.bridge.worldGeom.spawnSceneObject(rec, nextDecorItem);
      if (h.selectedId === rec.id && h.selectedKind === 'object') h.refreshSelectionAttachment();
    }
  } else if (rec.type === 'cabinet') {
    const desiredStyle = rec.variant?.cabinetStyle ?? 'hinged', cab = h.bridge.worldGeom.cabinets.get(rec.id);
    if (cab && cab.style !== desiredStyle) {
      h.bridge.worldGeom.spawnSceneObject(rec, item ?? null);
      if (h.selectedId === rec.id && h.selectedKind === 'object') h.refreshSelectionAttachment();
    } else if (cab) {
      cab.setLootType(rec.variant?.lootType);
      if (rec.variant?.isOpen !== undefined) { cab.targetOpen = rec.variant.isOpen ? 1 : 0; cab.currentOpen = cab.targetOpen; applyCabinetOpenPose(cab); }
    }
  } else if (rec.type === 'generator_power') {
    h.bridge.layout.generatorSpot = { x: rec.x, z: rec.z };
    const lightsItem = h.bridge.interactableById.get('gen_btn_lights');
    if (lightsItem && rec.anchors.buttonLightsPoint) {
      lightsItem.x = rec.anchors.buttonLightsPoint.x; lightsItem.y = rec.y;
      lightsItem.z = rec.anchors.buttonLightsPoint.z; lightsItem.facingAngle = rec.yaw;
    }
  } else if (rec.type === 'exit' && rec.variant?.planksCount !== undefined) {
    const count = Math.max(0, Math.min(3, rec.variant.planksCount));
    h.bridge.worldGeom.mainDoorPlanks.forEach((p, idx) => { p.visible = idx < count; });
  }
  h.bridge.worldGeom.syncTriggerHit(rec);
  if (rec.kind === 'patrol') h.updatePatrolRouteLine();
  if (!deferHeavy) {
    h.bridge.layout.upsertStaticObstacle(computeSyncedObstacleBox(rec), rec.type === 'generator_power' ? 'generator_unit' : rec.id);
    h.bridge.layout.syncLayoutMetadataFromSceneData(h.bridge.layout.sceneLayout);
    h.bridge.pathfinder.invalidateCache();
    h.rebuildObstacleOverviewGeometry();
  }
  h.updateSelectedHelperVisuals();
  h.dirty = true;
}

export function syncArchToRuntimeOp(h: EditorHostInternal, arch: SceneArchBlockRecord, syncThreeTransform: boolean, deferHeavy: boolean): void {
  const target = h.getTargetObject3D(arch.id, 'arch');
  if (target && syncThreeTransform) { target.position.set(arch.x, arch.y, arch.z); target.rotation.set(0, arch.yaw || 0, 0); }
  if (!deferHeavy) {
    h.bridge.layout.upsertStaticObstacle(computeArchBlockObstacleBox(arch), `arch_${arch.id}`);
    h.bridge.pathfinder.invalidateCache();
    h.rebuildObstacleOverviewGeometry();
  }
  h.updateSelectedHelperVisuals();
  h.dirty = true;
}

export function buildEditorStateSnapshot(h: EditorHostInternal): DebugEditorState {
  const objects: SceneObjectSummary[] = h.bridge.layout.sceneLayout.objects.map((o) => ({
    id: o.id, kind: o.kind, type: o.type, label: o.label, x: o.x, y: o.y, z: o.z,
    bedStyle: o.variant?.bedStyle, cabinetStyle: o.variant?.cabinetStyle, decorStyle: o.variant?.decorStyle,
    lootType: o.variant?.lootType, hasInspect: Boolean(o.variant?.inspectText?.trim()),
  }));
  const selectedObj = h.selectedKind === 'object' ? h.getRecordById(h.selectedId) : null;
  const selectedSub = h.selectedKind === 'subtraction' ? h.getSubtractionById(h.selectedId) : null;
  const selectedArch = h.selectedKind === 'arch' ? h.getArchBlockById(h.selectedId) : null;
  return {
    active: h.active, noclip: h.noclip, freezeEnemy: h.freezeEnemy, brightLight: h.brightLight, showHelpers: h.showHelpers,
    gizmoMode: h.gizmoMode, snap: { ...h.snap }, selectedId: h.selectedId, selectedKind: h.selectedKind,
    selectedWallSegmentId: h.selectedWallSegmentId, layoutSource: h.bridge.layout.layoutSource, dirty: h.dirty,
    csgDirty: h.csgDirty, lastCsgMs: h.lastCsgMs, objects, subtractions: h.getSubtractions().map((s) => ({ ...s })),
    archBlocks: h.getArchBlocks().map((a) => ({ ...a })), levelWallSegments: h.levelWallSegmentsCache,
    selectedObject: selectedObj ? (JSON.parse(JSON.stringify(selectedObj)) as SceneObjectRecord) : null,
    selectedSubtraction: selectedSub ? { ...selectedSub } : null,
    selectedArchBlock: selectedArch ? { ...selectedArch } : null,
    aiNoiseConfig: { ...DEFAULT_AI_NOISE_CONFIG, ...(h.bridge.layout.sceneLayout.aiNoiseConfig ?? {}) },
    surfaceMaterials: { ...(h.bridge.layout.sceneLayout.surfaceMaterials ?? {}) },
    statusToast: h.toastMessage,
  };
}
