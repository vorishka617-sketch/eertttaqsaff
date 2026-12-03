import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import type {
  AiNoiseConfig, DebugEditorState, EditorGizmoMode, EditorSnapSettings, LevelWallSegmentSummary,
  SceneArchBlockRecord, SceneArchGroup, SceneLayoutData, SceneObjectRecord, SceneObjectType,
  SceneSubtractionRecord, SceneVariantSpec, SurfaceMaterialConfig, SurfaceScopeKey,
} from '../../types/editor';
import { buildLevelWallSegments } from '../map/HospitalLayout';
import { resetSceneLayoutStorage, saveSceneLayoutToStorage, serializeSceneLayoutJson } from './SceneLayoutStore';
import { createEditorInputController } from './debug/EditorInputAndPick';
import {
  addArchBlockOp, addFromTemplateOp, addSubtractionOp, applyLayoutDataOp,
  convertWallSegmentToArchBlockOp, deleteSelectedOp, duplicateSelectedOp, updateSelectedSubtractionOp,
} from './debug/EditorMutationOps';
import {
  buildEditorStateSnapshot, finalizeActiveGizmoDragOp, focusCameraOnSelectedOp, handleGizmoObjectChangeOp,
  snapSelectedToFloorOp, snapSelectedToWallOp, syncArchToRuntimeOp, syncObjectToRuntimeOp,
  updateAiNoiseConfigOp, updateSelectedVariantOp,
} from './debug/EditorRuntimeSync';
import { type DebugEditorEngineBridge, type EditorHostInternal, type EditorVisualBundle, r3 } from './debug/EditorTypes';
import {
  createEditorVisualResources, disposeEditorVisualResources, rebuildMarkersImpl,
  rebuildObstacleOverviewGeometryImpl, rebuildSubtractionMeshesImpl, syncSubtractionMeshImpl,
  updatePatrolRouteLineImpl, updateSelectedHelperVisualsImpl,
} from './debug/EditorVisualResources';

export type { DebugEditorEngineBridge };

export class DebugSceneEditor {
  public active = false;
  public noclip = true;
  public freezeEnemy = true;
  public brightLight = true;
  public showHelpers = true;
  public gizmoMode: EditorGizmoMode = 'translate';
  public snap: EditorSnapSettings = { gridStep: 0.25, angleStepDeg: 15, autoFloor: false };
  public selectedId: string | null = null;
  public selectedKind: 'object' | 'subtraction' | 'arch' | null = null;
  public selectedWallSegmentId: string | null = null;
  public levelWallSegmentsCache: LevelWallSegmentSummary[] = [];
  public dirty = false;
  public csgDirty = false;
  public lastCsgMs = 0;
  public isGizmoDragging = false;
  public pendingDragKind: 'object' | 'subtraction' | 'arch' | null = null;
  public pendingDragId: string | null = null;
  public cameraYaw = 0;
  public cameraPitch = 0;
  public toastMessage: string | null = null;
  public transformControls: TransformControls;
  public gizmoHelper: THREE.Object3D;
  public visuals: EditorVisualBundle;

  private saveTimer: number | null = null;
  private uiEmitTimer: number | null = null;
  private toastTimer: number | null = null;
  private inputCtrl: ReturnType<typeof createEditorInputController>;

  constructor(public readonly bridge: DebugEditorEngineBridge) {
    this.transformControls = new TransformControls(bridge.camera, bridge.renderer.domElement);
    this.transformControls.setSize(0.85);
    this.gizmoHelper = this.transformControls.getHelper();
    this.gizmoHelper.visible = false;
    bridge.scene.add(this.gizmoHelper);
    this.visuals = createEditorVisualResources(bridge.scene);
    this.levelWallSegmentsCache = buildLevelWallSegments(bridge.layout.grid);

    this.inputCtrl = createEditorInputController(this.asHost(), {
      setGizmoMode: (m) => this.setGizmoMode(m),
      duplicateSelected: () => this.duplicateSelected(),
      deleteSelected: () => this.deleteSelected(),
      saveAllNow: () => this.saveAllNow(),
    });

    this.transformControls.addEventListener('dragging-changed', (event) => {
      this.isGizmoDragging = Boolean((event as { value?: boolean }).value);
      if (!this.isGizmoDragging) finalizeActiveGizmoDragOp(this.asHost());
    });
    this.transformControls.addEventListener('objectChange', () => handleGizmoObjectChangeOp(this.asHost()));

    this.applyTransformControlsSnap();
    this.rebuildMarkers();
    this.rebuildSubtractionMeshes();
    this.rebuildObstacleOverviewGeometry();
    this.applyGizmoMode();
  }

  private asHost(): EditorHostInternal {
    return this as unknown as EditorHostInternal;
  }

  public clearInputState(): void { this.inputCtrl.clearInputState(); }

  public setActive(nextActive: boolean, playerYaw: number, playerPitch: number): void {
    if (this.active === nextActive) return;
    this.active = nextActive;
    this.clearInputState();
    this.isGizmoDragging = false;
    if (nextActive) {
      this.noclip = true; this.freezeEnemy = true; this.brightLight = true; this.showHelpers = true;
      this.cameraYaw = playerYaw; this.cameraPitch = playerPitch;
      this.visuals.markersGroup.visible = true; this.visuals.helpersGroup.visible = this.showHelpers;
      this.visuals.subtractionsGroup.visible = true;
      this.visuals.wallHighlightGroup.visible = Boolean(this.selectedWallSegmentId);
      this.rebuildMarkers(); this.rebuildSubtractionMeshes(); this.rebuildObstacleOverviewGeometry();
      this.refreshSelectionAttachment(); this.inputCtrl.attachDomEvents();
      this.setToast('Редактор включён: ПКМ — обзор · Колесо — зум · WASD+E/Q — полёт');
    } else {
      this.inputCtrl.detachDomEvents();
      this.transformControls.detach(); this.gizmoHelper.visible = false;
      this.visuals.markersGroup.visible = false; this.visuals.helpersGroup.visible = false;
      this.visuals.subtractionsGroup.visible = false; this.visuals.wallHighlightGroup.visible = false;
      if (this.csgDirty) this.bakeSubtractions(false);
      this.flushPendingSave();
    }
    this.emitStateImmediate();
  }

  public updateCameraNoclip(dt: number): void { this.inputCtrl.updateCameraNoclip(dt); }

  public getSubtractions(): SceneSubtractionRecord[] {
    if (!this.bridge.layout.sceneLayout.subtractions) this.bridge.layout.sceneLayout.subtractions = [];
    return this.bridge.layout.sceneLayout.subtractions;
  }
  public getArchBlocks(): SceneArchBlockRecord[] {
    if (!this.bridge.layout.sceneLayout.archBlocks) this.bridge.layout.sceneLayout.archBlocks = [];
    return this.bridge.layout.sceneLayout.archBlocks;
  }
  public getRecordById(id: string | null): SceneObjectRecord | null {
    return id ? this.bridge.layout.sceneLayout.objects.find((o) => o.id === id) ?? null : null;
  }
  public getSubtractionById(id: string | null): SceneSubtractionRecord | null {
    return id ? this.getSubtractions().find((s) => s.id === id) ?? null : null;
  }
  public getArchBlockById(id: string | null): SceneArchBlockRecord | null {
    return id ? this.getArchBlocks().find((a) => a.id === id) ?? null : null;
  }
  public getTargetObject3D(id: string | null, kind = this.selectedKind): THREE.Object3D | null {
    if (!id) return null;
    if (kind === 'subtraction') return this.visuals.subtractionMeshes.get(id) ?? null;
    if (kind === 'arch') return this.bridge.worldGeom.archBlockGroups.get(id) ?? null;
    return this.bridge.worldGeom.sceneObjectGroups.get(id) ?? this.visuals.markerGroups.get(id) ?? null;
  }

  public selectById(id: string | null): void {
    this.selectedId = id; this.selectedKind = id ? 'object' : null;
    this.selectedWallSegmentId = null; this.visuals.wallHighlightGroup.visible = false;
    this.refreshSelectionAttachment(); this.emitStateImmediate();
  }
  public selectSubtractionById(id: string | null): void {
    this.selectedId = id; this.selectedKind = id ? 'subtraction' : null;
    this.selectedWallSegmentId = null; this.visuals.wallHighlightGroup.visible = false;
    this.refreshSelectionAttachment(); this.emitStateImmediate();
  }
  public selectArchById(id: string | null): void {
    this.selectedId = id; this.selectedKind = id ? 'arch' : null;
    this.selectedWallSegmentId = null; this.visuals.wallHighlightGroup.visible = false;
    this.refreshSelectionAttachment(); this.emitStateImmediate();
  }
  public selectWallSegmentById(segmentId: string | null, focus = false): void {
    this.selectedId = null; this.selectedKind = null; this.selectedWallSegmentId = segmentId;
    this.refreshSelectionAttachment();
    const seg = segmentId ? this.levelWallSegmentsCache.find((w) => w.id === segmentId) ?? null : null;
    if (seg) {
      this.visuals.wallHighlightGroup.position.set(seg.x, seg.y, seg.z);
      this.visuals.wallHighlightGroup.scale.set(seg.sizeX + 0.05, seg.sizeY + 0.05, seg.sizeZ + 0.05);
      this.visuals.wallHighlightGroup.visible = this.active;
      if (focus) this.focusCameraOnSelected();
    } else {
      this.selectedWallSegmentId = null; this.visuals.wallHighlightGroup.visible = false;
    }
    this.emitStateImmediate();
  }

  public setGizmoMode(mode: EditorGizmoMode): void { this.gizmoMode = mode; this.applyGizmoMode(); this.emitStateImmediate(); }
  private applyGizmoMode(): void {
    const tc = this.transformControls;
    tc.setMode(this.gizmoMode);
    if (this.gizmoMode === 'rotate') { tc.showX = false; tc.showY = true; tc.showZ = false; tc.setSpace('world'); }
    else if (this.gizmoMode === 'scale') { tc.showX = true; tc.showY = true; tc.showZ = true; tc.setSpace('local'); }
    else { tc.showX = true; tc.showY = true; tc.showZ = true; tc.setSpace('world'); }
  }
  private applyTransformControlsSnap(): void {
    this.transformControls.setTranslationSnap(this.snap.gridStep);
    this.transformControls.setRotationSnap(this.snap.angleStepDeg ? THREE.MathUtils.degToRad(this.snap.angleStepDeg) : null);
  }
  public setSnapSettings(partial: Partial<EditorSnapSettings>): void {
    this.snap = { ...this.snap, ...partial }; this.applyTransformControlsSnap(); this.emitStateImmediate();
  }
  public setToggles(partial: { noclip?: boolean; freezeEnemy?: boolean; brightLight?: boolean; showHelpers?: boolean }): void {
    if (partial.noclip !== undefined) {
      this.noclip = partial.noclip;
      if (this.noclip) { this.cameraYaw = this.bridge.camera.rotation.y; this.cameraPitch = this.bridge.camera.rotation.x; }
    }
    if (partial.freezeEnemy !== undefined) this.freezeEnemy = partial.freezeEnemy;
    if (partial.brightLight !== undefined) this.brightLight = partial.brightLight;
    if (partial.showHelpers !== undefined) {
      this.showHelpers = partial.showHelpers; this.visuals.helpersGroup.visible = this.active && this.showHelpers;
    }
    this.emitStateImmediate();
  }

  public refreshSelectionAttachment(): void {
    const target = this.getTargetObject3D(this.selectedId);
    if (this.active && target) { this.transformControls.attach(target); this.gizmoHelper.visible = true; }
    else { this.transformControls.detach(); this.gizmoHelper.visible = false; }
    this.updateSelectedHelperVisuals();
  }

  public updateSelectedTransform(partial: { x?: number; y?: number; z?: number; yaw?: number; scaleX?: number; scaleY?: number; scaleZ?: number; label?: string; sublabel?: string }): void {
    const rec = this.getRecordById(this.selectedId);
    if (!rec) return;
    if (partial.x !== undefined && Number.isFinite(partial.x)) rec.x = r3(partial.x);
    if (partial.y !== undefined && Number.isFinite(partial.y)) rec.y = r3(partial.y);
    if (partial.z !== undefined && Number.isFinite(partial.z)) rec.z = r3(partial.z);
    if (partial.yaw !== undefined && Number.isFinite(partial.yaw)) rec.yaw = r3(partial.yaw);
    if (partial.scaleX !== undefined && Number.isFinite(partial.scaleX)) rec.scale.x = r3(Math.max(0.25, Math.min(4.0, partial.scaleX)));
    if (partial.scaleY !== undefined && Number.isFinite(partial.scaleY)) rec.scale.y = r3(Math.max(0.25, Math.min(4.0, partial.scaleY)));
    if (partial.scaleZ !== undefined && Number.isFinite(partial.scaleZ)) rec.scale.z = r3(Math.max(0.25, Math.min(4.0, partial.scaleZ)));
    if (partial.label !== undefined) rec.label = partial.label;
    if (partial.sublabel !== undefined) rec.sublabel = partial.sublabel;
    this.syncObjectToRuntime(rec, true); this.scheduleStorageSave(180); this.emitStateImmediate();
  }

  public updateSelectedVariant(partial: NonNullable<SceneObjectRecord['variant']>): void { updateSelectedVariantOp(this.asHost(), partial); }
  public updateSelectedCollider(partial: Partial<SceneObjectRecord['collider']>): void {
    const rec = this.getRecordById(this.selectedId);
    if (!rec) return;
    rec.collider = { ...rec.collider, ...partial };
    this.syncObjectToRuntime(rec, true); this.scheduleStorageSave(180); this.emitStateImmediate();
  }
  public updateSelectedTrigger(partial: Partial<SceneObjectRecord['trigger']>): void {
    const rec = this.getRecordById(this.selectedId);
    if (!rec) return;
    rec.trigger = { ...rec.trigger, ...partial };
    this.syncObjectToRuntime(rec, true); this.scheduleStorageSave(180); this.emitStateImmediate();
  }
  public updateAiNoiseConfig(partial: Partial<AiNoiseConfig>): void { updateAiNoiseConfigOp(this.asHost(), partial); }
  public snapSelectedToFloor(): void { snapSelectedToFloorOp(this.asHost()); }
  public snapSelectedToWall(): void { snapSelectedToWallOp(this.asHost()); }
  public focusCameraOnSelected(): void { focusCameraOnSelectedOp(this.asHost()); }
  public addFromTemplate(type: SceneObjectType, templateId?: string, variantOverride?: SceneVariantSpec): void { addFromTemplateOp(this.asHost(), type, templateId, variantOverride); }
  public addSubtraction(): void { addSubtractionOp(this.asHost()); }
  public updateSelectedSubtraction(partial: Partial<Omit<SceneSubtractionRecord, 'id'>>): void { updateSelectedSubtractionOp(this.asHost(), partial); }
  public addArchBlock(group: SceneArchGroup): void { addArchBlockOp(this.asHost(), group); }
  public convertWallSegmentToArchBlock(segmentId?: string | null): SceneArchBlockRecord | null { return convertWallSegmentToArchBlockOp(this.asHost(), segmentId); }

  public rebuildCsgLive(): void {
    const res = this.bridge.worldGeom.rebuildCsgArchitecture(this.getSubtractions(), false);
    this.lastCsgMs = res.csgMs; this.csgDirty = true; this.dirty = true;
  }
  public bakeSubtractions(showToast = true): void {
    const res = this.bridge.worldGeom.rebuildCsgArchitecture(this.getSubtractions(), true);
    this.lastCsgMs = res.csgMs; this.csgDirty = false;
    this.bridge.pathfinder.invalidateCache(); this.rebuildObstacleOverviewGeometry();
    if (showToast) this.setToast(`CSG запечено за ${res.csgMs} мс (${res.colliders.length} коллизий стен)`);
    this.emitStateImmediate();
  }
  public updateSelectedArch(partial: Partial<Omit<SceneArchBlockRecord, 'id' | 'group'>>): void {
    const arch = this.getArchBlockById(this.selectedId);
    if (!arch) return;
    let needsMeshRebuild = false;
    if (partial.x !== undefined && Number.isFinite(partial.x)) arch.x = r3(partial.x);
    if (partial.y !== undefined && Number.isFinite(partial.y)) arch.y = r3(partial.y);
    if (partial.z !== undefined && Number.isFinite(partial.z)) arch.z = r3(partial.z);
    if (partial.yaw !== undefined && Number.isFinite(partial.yaw)) arch.yaw = r3(partial.yaw);
    if (partial.sizeX !== undefined && Number.isFinite(partial.sizeX)) { arch.sizeX = r3(Math.max(0.1, Math.min(36, partial.sizeX))); needsMeshRebuild = true; }
    if (partial.sizeY !== undefined && Number.isFinite(partial.sizeY)) { arch.sizeY = r3(Math.max(0.1, Math.min(12, partial.sizeY))); needsMeshRebuild = true; }
    if (partial.sizeZ !== undefined && Number.isFinite(partial.sizeZ)) { arch.sizeZ = r3(Math.max(0.1, Math.min(36, partial.sizeZ))); needsMeshRebuild = true; }
    if (partial.material !== undefined && partial.material !== arch.material) { arch.material = partial.material; needsMeshRebuild = true; }
    if (partial.label !== undefined) arch.label = partial.label;
    if (partial.collide !== undefined) arch.collide = partial.collide;
    if (needsMeshRebuild) {
      this.bridge.worldGeom.spawnArchBlock(arch);
      if (this.selectedId === arch.id && this.selectedKind === 'arch') this.refreshSelectionAttachment();
    }
    this.syncArchToRuntime(arch, !needsMeshRebuild, false); this.scheduleStorageSave(150); this.emitStateImmediate();
  }

  public syncObjectToRuntime(rec: SceneObjectRecord, syncThreeTransform: boolean, deferHeavy = false): void { syncObjectToRuntimeOp(this.asHost(), rec, syncThreeTransform, deferHeavy); }
  public syncArchToRuntime(arch: SceneArchBlockRecord, syncThreeTransform: boolean, deferHeavy: boolean): void { syncArchToRuntimeOp(this.asHost(), arch, syncThreeTransform, deferHeavy); }
  public duplicateSelected(): void { duplicateSelectedOp(this.asHost()); }
  public deleteSelected(): void { deleteSelectedOp(this.asHost()); }
  public applyLayoutData(nextData: SceneLayoutData, source: 'default' | 'localStorage' | 'imported', persistToStorage = true): void { applyLayoutDataOp(this.asHost(), nextData, source, persistToStorage); }
  public resetToDefaultLayout(): void { const def = resetSceneLayoutStorage(); this.applyLayoutData(def, 'default', false); this.setToast('Раскладка сброшена к defaultSceneLayout.json'); this.emitStateImmediate(); }

  public saveAllNow(): void {
    if (this.csgDirty) this.bakeSubtractions(false);
    if (this.saveTimer !== null) { window.clearTimeout(this.saveTimer); this.saveTimer = null; }
    const ok = saveSceneLayoutToStorage(this.bridge.layout.sceneLayout);
    const objCount = this.bridge.layout.sceneLayout.objects.length, archCount = this.getArchBlocks().length, subCount = this.getSubtractions().length;
    if (ok) { this.bridge.layout.layoutSource = 'localStorage'; this.dirty = false; this.setToast(`Сохранено: ${objCount} объектов, ${archCount} блоков, ${subCount} вырезов [Ctrl+S]`); }
    else this.setToast('Ошибка сохранения в localStorage (проверьте квоту браузера)');
    this.emitStateImmediate();
    void fetch('/api/scene-layout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: serializeSceneLayoutJson(this.bridge.layout.sceneLayout) })
      .then((res) => { if (res.ok) { this.setToast(`Сохранено на сервер + localStorage (${objCount} объектов, ${archCount} блоков, ${subCount} вырезов)`); this.emitStateImmediate(); } })
      .catch(() => {});
  }

  public updateSurfaceMaterial(scopeKey: SurfaceScopeKey, partial: Partial<SurfaceMaterialConfig>): void {
    const map = { ...(this.bridge.layout.sceneLayout.surfaceMaterials ?? {}) };
    const prev: SurfaceMaterialConfig = map[scopeKey] ?? { triplanar: true, tileScale: 0.3333, roughness: 0.85, metalness: 0.04, normalScale: 1.0 };
    map[scopeKey] = { ...prev, ...partial }; this.bridge.layout.sceneLayout.surfaceMaterials = map;
    this.dirty = true; this.scheduleStorageSave(120); this.bridge.onSurfaceMaterialsChange?.(map as Record<string, SurfaceMaterialConfig>); this.emitStateImmediate();
  }
  public resetSurfaceMaterial(scopeKey: SurfaceScopeKey): void {
    const map = { ...(this.bridge.layout.sceneLayout.surfaceMaterials ?? {}) };
    if (scopeKey in map) { delete map[scopeKey]; this.bridge.layout.sceneLayout.surfaceMaterials = map; this.dirty = true; this.scheduleStorageSave(120); this.bridge.onSurfaceMaterialsChange?.(map as Record<string, SurfaceMaterialConfig>); this.emitStateImmediate(); }
  }
  public resetAllSurfaceMaterials(): void {
    this.bridge.layout.sceneLayout.surfaceMaterials = {}; this.dirty = true; this.scheduleStorageSave(120);
    this.bridge.onSurfaceMaterialsChange?.({}); this.setToast('Материалы стен, полов и потолков сброшены к базовым'); this.emitStateImmediate();
  }

  public rebuildMarkers(): void { rebuildMarkersImpl(this.asHost()); }
  public updatePatrolRouteLine(): void { updatePatrolRouteLineImpl(this.asHost()); }
  public rebuildSubtractionMeshes(): void { rebuildSubtractionMeshesImpl(this.asHost()); }
  public syncSubtractionMesh(sub: SceneSubtractionRecord): void { syncSubtractionMeshImpl(this.asHost(), sub); }
  public rebuildObstacleOverviewGeometry(): void { rebuildObstacleOverviewGeometryImpl(this.asHost()); }
  public updateSelectedHelperVisuals(): void { updateSelectedHelperVisualsImpl(this.asHost()); }

  public setToast(msg: string): void {
    this.toastMessage = msg;
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { this.toastMessage = null; this.emitStateImmediate(); }, 3000);
  }
  public scheduleStorageSave(delayMs = 200): void {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => { this.saveTimer = null; saveSceneLayoutToStorage(this.bridge.layout.sceneLayout); this.bridge.layout.layoutSource = 'localStorage'; this.dirty = false; }, delayMs);
  }
  public flushPendingSave(): void {
    if (this.saveTimer !== null) { window.clearTimeout(this.saveTimer); this.saveTimer = null; saveSceneLayoutToStorage(this.bridge.layout.sceneLayout); this.bridge.layout.layoutSource = 'localStorage'; this.dirty = false; }
  }
  public emitStateThrottled(): void {
    if (this.uiEmitTimer !== null) return;
    this.uiEmitTimer = window.setTimeout(() => { this.uiEmitTimer = null; this.emitStateImmediate(); }, 65);
  }
  public emitStateImmediate(): void { this.bridge.onEditorStateChange(this.getStateSnapshot()); }
  public getStateSnapshot(): DebugEditorState { return buildEditorStateSnapshot(this.asHost()); }

  public dispose(): void {
    this.inputCtrl.detachDomEvents();
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    if (this.uiEmitTimer !== null) window.clearTimeout(this.uiEmitTimer);
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.transformControls.detach();
    this.bridge.scene.remove(this.gizmoHelper);
    this.transformControls.dispose();
    disposeEditorVisualResources(this.bridge.scene, this.visuals);
  }
}
