import { useMemo, type MutableRefObject } from 'react';
import type { DebugEditorOverlayProps } from '../components/editor/EditorSharedHelpers';
import type { AudioEngine } from '../game/audio/AudioEngine';
import type { Horror3DEngine } from '../game/core/Horror3DEngine';
import type {
  AiNoiseConfig,
  EditorGizmoMode,
  EditorSnapSettings,
  PbrSlotKey,
  SceneArchBlockRecord,
  SceneArchGroup,
  SceneObjectRecord,
  SceneObjectType,
  SceneSubtractionRecord,
  SurfaceMaterialConfig,
  SurfaceScopeKey,
} from '../types/editor';

export function useDebugEditorHandlers(
  engineRef: MutableRefObject<Horror3DEngine | null>,
  audioRef: MutableRefObject<AudioEngine | null>,
): Omit<DebugEditorOverlayProps, 'state'> {
  return useMemo(
    () => ({
      onExit: () => engineRef.current?.toggleDebugEditor(false),
      onSelectObject: (id: string | null) => engineRef.current?.editorSelectObject(id),
      onSelectSubtraction: (id: string | null) =>
        engineRef.current?.editorSelectSubtraction(id),
      onAddSubtraction: () => engineRef.current?.editorAddSubtraction(),
      onUpdateSubtraction: (partial: Partial<Omit<SceneSubtractionRecord, 'id'>>) =>
        engineRef.current?.editorUpdateSubtraction(partial),
      onSelectArchBlock: (id: string | null) => engineRef.current?.editorSelectArch(id),
      onSelectWallSegment: (segmentId: string | null, focus = false) =>
        engineRef.current?.editorSelectWallSegment(segmentId, focus),
      onConvertWallSegment: (segmentId?: string | null) =>
        engineRef.current?.editorConvertWallToArch(segmentId),
      onAddArchBlock: (group: SceneArchGroup) => engineRef.current?.editorAddArchBlock(group),
      onUpdateArchBlock: (partial: Partial<Omit<SceneArchBlockRecord, 'id' | 'group'>>) =>
        engineRef.current?.editorUpdateArchBlock(partial),
      onBakeCsg: () => engineRef.current?.editorBakeCsg(),
      onSaveAll: () => engineRef.current?.editorSaveAll(),
      onSetGizmoMode: (mode: EditorGizmoMode) => engineRef.current?.editorSetGizmoMode(mode),
      onSetSnap: (partial: Partial<EditorSnapSettings>) => engineRef.current?.editorSetSnap(partial),
      onSetToggles: (partial) => engineRef.current?.editorSetToggles(partial),
      onUpdateTransform: (partial) => engineRef.current?.editorUpdateTransform(partial),
      onUpdateVariant: (partial: NonNullable<SceneObjectRecord['variant']>) =>
        engineRef.current?.editorUpdateVariant(partial),
      onUpdateCollider: (partial: Partial<SceneObjectRecord['collider']>) =>
        engineRef.current?.editorUpdateCollider(partial),
      onUpdateTrigger: (partial: Partial<SceneObjectRecord['trigger']>) =>
        engineRef.current?.editorUpdateTrigger(partial),
      onUpdateAiNoiseConfig: (partial: Partial<AiNoiseConfig>) =>
        engineRef.current?.editorUpdateAiNoiseConfig(partial),
      onSnapToFloor: () => engineRef.current?.editorSnapToFloor(),
      onSnapToWall: () => engineRef.current?.editorSnapToWall(),
      onFocusSelected: () => engineRef.current?.editorFocusSelected(),
      onAddFromTemplate: (
        type: SceneObjectType,
        templateId?: string,
        variantOverride?: Parameters<NonNullable<Horror3DEngine['editorAddFromTemplate']>>[2],
      ) => engineRef.current?.editorAddFromTemplate(type, templateId, variantOverride),
      onDuplicateSelected: () => engineRef.current?.editorDuplicateSelected(),
      onDeleteSelected: () => engineRef.current?.editorDeleteSelected(),
      onExportJson: () =>
        engineRef.current?.editorExportJson() ?? '{\n  "version": 1,\n  "objects": []\n}',
      onImportJson: (raw: string) =>
        engineRef.current?.editorImportJson(raw) ?? {
          ok: false,
          error: 'Движок не инициализирован',
        },
      onResetToDefault: () => engineRef.current?.editorResetToDefault(),
      onUpdateSurfaceMaterial: (
        scopeKey: SurfaceScopeKey,
        partial: Partial<SurfaceMaterialConfig>,
      ) => engineRef.current?.editorUpdateSurfaceMaterial(scopeKey, partial),
      onResetSurfaceMaterial: (scopeKey: SurfaceScopeKey) =>
        engineRef.current?.editorResetSurfaceMaterial(scopeKey),
      onResetAllSurfaceMaterials: () => engineRef.current?.editorResetAllSurfaceMaterials(),
      onUploadSurfacePbr: async (scopeKey: SurfaceScopeKey, slot: PbrSlotKey, file: File) =>
        (await engineRef.current?.editorUploadSurfacePbrFile(scopeKey, slot, file)) ?? {
          ok: false as const,
          error: 'Движок не инициализирован',
        },
      getPbrAssetThumbnails: () => engineRef.current?.editorGetPbrAssetThumbnails() ?? {},
      onPreviewSoundAsset: (key) => audioRef.current?.previewSoundAsset(key),
      onStopPreviewSound: () => audioRef.current?.stopPreviewSound(),
    }),
    [engineRef, audioRef],
  );
}
