import React, { useRef } from 'react';
import { Upload } from 'lucide-react';
import {
  ROOM_GROUP_META,
  type DebugEditorState,
  type LevelWallSegmentSummary,
  type PbrSlotKey,
  type RoomGroupId,
  type SurfaceChannelKind,
  type SurfaceMaterialConfig,
  type SurfaceScopeKey,
} from '../../types/editor';
import {
  blurControl,
  detectPbrSlotFromFilename,
  formatNumInput,
  type DebugEditorOverlayProps,
} from './EditorSharedHelpers';
import { EditorPbrSlotsPanel } from './EditorPbrSlotsPanel';

interface EditorRightTexturesTabProps {
  state: DebugEditorState;
  selectedWallSeg: LevelWallSegmentSummary | null;
  surfaceScopeRoom: 'global' | RoomGroupId;
  surfaceChannel: SurfaceChannelKind;
  surfaceUploadError: string | null;
  surfaceUploadOkMsg: string | null;
  surfaceUploadingSlot: PbrSlotKey | null;
  dragOverBulk: boolean;
  dragOverSlot: PbrSlotKey | null;
  onSetScopeRoom: (room: 'global' | RoomGroupId) => void;
  onSetChannel: (ch: SurfaceChannelKind) => void;
  onSetUploadError: (err: string | null) => void;
  onSetUploadOkMsg: (msg: string | null) => void;
  onSetUploadingSlot: (slot: PbrSlotKey | null) => void;
  onSetDragOverBulk: (over: boolean) => void;
  onSetDragOverSlot: React.Dispatch<React.SetStateAction<PbrSlotKey | null>>;
  onConvertWallSegment: (segmentId?: string | null) => void;
  onSelectWallSegment: (segmentId: string | null, focus?: boolean) => void;
  onUpdateSurfaceMaterial: DebugEditorOverlayProps['onUpdateSurfaceMaterial'];
  onResetSurfaceMaterial: DebugEditorOverlayProps['onResetSurfaceMaterial'];
  onResetAllSurfaceMaterials: DebugEditorOverlayProps['onResetAllSurfaceMaterials'];
  onUploadSurfacePbr: DebugEditorOverlayProps['onUploadSurfacePbr'];
  getPbrAssetThumbnails: DebugEditorOverlayProps['getPbrAssetThumbnails'];
}

export const EditorRightTexturesTab: React.FC<EditorRightTexturesTabProps> = ({
  state,
  selectedWallSeg,
  surfaceScopeRoom,
  surfaceChannel,
  surfaceUploadError,
  surfaceUploadOkMsg,
  surfaceUploadingSlot,
  dragOverBulk,
  dragOverSlot,
  onSetScopeRoom,
  onSetChannel,
  onSetUploadError,
  onSetUploadOkMsg,
  onSetUploadingSlot,
  onSetDragOverBulk,
  onSetDragOverSlot,
  onConvertWallSegment,
  onSelectWallSegment,
  onUpdateSurfaceMaterial,
  onResetSurfaceMaterial,
  onResetAllSurfaceMaterials,
  onUploadSurfacePbr,
  getPbrAssetThumbnails,
}) => {
  const bulkPbrInputRef = useRef<HTMLInputElement | null>(null);

  const activeScopeKey = `${surfaceScopeRoom}_${surfaceChannel}` as SurfaceScopeKey;
  const globalFallbackKey = `global_${surfaceChannel}` as SurfaceScopeKey;
  const rawRoomCfg = state.surfaceMaterials[activeScopeKey];
  const globalCfg = state.surfaceMaterials[globalFallbackKey];
  const isOverridden =
    surfaceScopeRoom === 'global'
      ? Boolean(rawRoomCfg)
      : Boolean(state.surfaceMaterials[activeScopeKey]);
  const effectiveCfg: SurfaceMaterialConfig = rawRoomCfg ??
    globalCfg ?? {
      triplanar: true,
      tileScale: 0.3333,
      roughness: 0.85,
      metalness: 0.05,
      normalScale: 0.85,
    };
  const thumbnails = getPbrAssetThumbnails();

  const handleUploadSlot = async (slot: PbrSlotKey, file: File) => {
    onSetUploadError(null);
    onSetUploadOkMsg(null);
    onSetUploadingSlot(slot);
    const res = await onUploadSurfacePbr(activeScopeKey, slot, file);
    onSetUploadingSlot(null);
    if (!res.ok) {
      onSetUploadError(res.error);
      return false;
    }
    onSetUploadOkMsg(`Загружен слот ${slot.toUpperCase()}: ${res.name}`);
    return true;
  };

  const handleBulkFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    onSetUploadError(null);
    onSetUploadOkMsg(null);
    const loaded: string[] = [];
    for (const file of files) {
      const detectedSlot = detectPbrSlotFromFilename(file.name);
      onSetUploadingSlot(detectedSlot);
      const res = await onUploadSurfacePbr(activeScopeKey, detectedSlot, file);
      if (!res.ok) {
        onSetUploadingSlot(null);
        onSetUploadError(`${file.name}: ${res.error}`);
        return;
      }
      loaded.push(`${detectedSlot}: ${res.name}`);
    }
    onSetUploadingSlot(null);
    onSetUploadOkMsg(`Импортировано (${loaded.length}): ${loaded.join(', ')}`);
  };

  return (
    <div className="flex-1 overflow-y-auto p-2 space-y-2">
      {selectedWallSeg && (
        <div className="flex items-center justify-between gap-1 rounded border border-cyan-400/50 bg-cyan-950/50 px-2 py-1 text-[9px] text-cyan-100">
          <span className="truncate">Стена: {selectedWallSeg.label}</span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                onConvertWallSegment(selectedWallSeg.id);
                blurControl(e);
              }}
              title="Вырезать статическую стену CSG и создать двигаемый блок с гизмо"
              className="rounded border border-amber-400/50 bg-amber-950/70 px-1.5 py-0.5 text-[9px] font-semibold text-amber-100 hover:bg-amber-900"
            >
              В блок
            </button>
            <button
              type="button"
              onClick={(e) => {
                onSelectWallSegment(selectedWallSeg.id, true);
                blurControl(e);
              }}
              title="Подлететь к выделенной стене [F]"
              className="rounded border border-cyan-400/40 bg-cyan-900/60 px-1 py-0.5 text-[9px] text-cyan-100 hover:bg-cyan-800"
            >
              Фокус
            </button>
          </div>
        </div>
      )}

      <div className="rounded border border-cyan-500/35 bg-cyan-950/20 p-1.5 space-y-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
            Зона и канал PBR
          </span>
          {surfaceScopeRoom !== 'global' && (
            <span className="font-mono-tech text-[9px] text-zinc-400">
              {isOverridden ? 'Свой материал' : 'От глобала'}
            </span>
          )}
        </div>
        <select
          aria-label="Группа комнат"
          value={surfaceScopeRoom}
          onChange={(e) => {
            onSetScopeRoom(e.target.value as 'global' | RoomGroupId);
            onSetUploadError(null);
            onSetUploadOkMsg(null);
            blurControl(e);
          }}
          className="w-full rounded border border-white/15 bg-zinc-900 px-1.5 py-1 text-[10px] font-medium text-zinc-100 outline-none focus:border-cyan-400"
        >
          <option value="global">Вся больница (глобально)</option>
          {ROOM_GROUP_META.map((rg) => (
            <option key={rg.id} value={rg.id}>
              {rg.label}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { ch: 'wall', label: 'Стены' },
              { ch: 'floor', label: 'Полы' },
              { ch: 'ceiling', label: 'Потолки' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.ch}
              type="button"
              onClick={(e) => {
                onSetChannel(tab.ch);
                onSetUploadError(null);
                onSetUploadOkMsg(null);
                blurControl(e);
              }}
              className={`rounded border py-1 text-[10px] font-semibold transition-colors ${
                surfaceChannel === tab.ch
                  ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                  : 'border-white/12 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSetDragOverBulk(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSetDragOverBulk(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSetDragOverBulk(false);
          if (e.dataTransfer.files?.length) {
            void handleBulkFiles(e.dataTransfer.files);
          }
        }}
        onClick={() => bulkPbrInputRef.current?.click()}
        className={`cursor-pointer rounded-md border-2 border-dashed p-2 text-center transition-colors ${
          dragOverBulk
            ? 'border-cyan-400 bg-cyan-950/60 text-cyan-100'
            : 'border-white/20 bg-zinc-950/75 text-zinc-300 hover:border-cyan-400/60 hover:bg-cyan-950/20'
        }`}
      >
        <input
          ref={bulkPbrInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleBulkFiles(e.target.files);
            }
            e.target.value = '';
          }}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-1">
          <Upload className="h-4 w-4 text-cyan-300" />
          <div className="text-[10px] font-semibold text-zinc-100">
            Перетащите PBR-карты сюда (D&D)
          </div>
          <div className="text-[9px] text-zinc-400 leading-tight">
            Авторазбор по имени: <code className="text-cyan-300">_albedo</code>,{' '}
            <code className="text-cyan-300">_rough</code>,{' '}
            <code className="text-cyan-300">_metal</code>,{' '}
            <code className="text-cyan-300">_normal</code>
          </div>
        </div>
      </div>

      {surfaceUploadError && (
        <div className="rounded border border-red-500/60 bg-red-950/75 px-2 py-1 text-[10px] text-red-200 leading-snug">
          {surfaceUploadError}
        </div>
      )}
      {surfaceUploadOkMsg && !surfaceUploadError && (
        <div className="rounded border border-emerald-500/50 bg-emerald-950/65 px-2 py-1 text-[10px] text-emerald-200 leading-snug">
          {surfaceUploadOkMsg}
        </div>
      )}

      <EditorPbrSlotsPanel
        activeScopeKey={activeScopeKey}
        effectiveCfg={effectiveCfg}
        thumbnails={thumbnails}
        surfaceUploadingSlot={surfaceUploadingSlot}
        dragOverSlot={dragOverSlot}
        onSetDragOverSlot={onSetDragOverSlot}
        onUploadSlot={handleUploadSlot}
        onUpdateSurfaceMaterial={onUpdateSurfaceMaterial}
      />

      <div className="rounded border border-white/12 bg-zinc-950/75 p-1.5 space-y-1.5">
        <label className="flex items-center justify-between gap-2 text-[10px] font-medium text-zinc-200 cursor-pointer">
          <span>Triplanar Mapping (без швов)</span>
          <input
            type="checkbox"
            checked={effectiveCfg.triplanar}
            onChange={(e) => {
              onUpdateSurfaceMaterial(activeScopeKey, { triplanar: e.target.checked });
              blurControl(e);
            }}
            className="accent-cyan-400"
          />
        </label>

        {(
          [
            { key: 'tileScale', label: 'Масштаб тайлинга', val: effectiveCfg.tileScale, min: 0.1, max: 1.5, step: 0.05 },
            { key: 'roughness', label: 'Roughness (множитель)', val: effectiveCfg.roughness, min: 0.05, max: 1.0, step: 0.05 },
            { key: 'metalness', label: 'Metalness', val: effectiveCfg.metalness, min: 0.0, max: 1.0, step: 0.05 },
            { key: 'normalScale', label: 'Normal сила рельефа', val: effectiveCfg.normalScale, min: 0.0, max: 2.5, step: 0.05 },
          ] as const
        ).map((sl) => (
          <div key={sl.key} className="space-y-0.5">
            <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-300">
              <span className="truncate">{sl.label}</span>
              <input
                type="number"
                min={sl.min}
                max={sl.max}
                step={sl.step}
                value={formatNumInput(sl.val, 2)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) onUpdateSurfaceMaterial(activeScopeKey, { [sl.key]: v });
                }}
                className="font-mono-tech tabular-nums w-14 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 text-right outline-none"
              />
            </div>
            <input
              type="range"
              min={sl.min}
              max={sl.max}
              step={sl.step}
              value={Math.min(sl.max, Math.max(sl.min, sl.val))}
              onChange={(e) => onUpdateSurfaceMaterial(activeScopeKey, { [sl.key]: Number(e.target.value) })}
              onPointerUp={blurControl}
              onMouseUp={blurControl}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={(e) => {
            onResetSurfaceMaterial(activeScopeKey);
            onSetUploadError(null);
            onSetUploadOkMsg(null);
            blurControl(e);
          }}
          className="rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] font-medium text-zinc-300 hover:bg-zinc-800"
        >
          Сбросить зону
        </button>
        <button
          type="button"
          onClick={(e) => {
            onResetAllSurfaceMaterials();
            onSetUploadError(null);
            onSetUploadOkMsg(null);
            blurControl(e);
          }}
          className="rounded border border-red-500/40 bg-red-950/50 px-1.5 py-1 text-[10px] font-medium text-red-200 hover:bg-red-900/60"
        >
          Сбросить все
        </button>
      </div>
    </div>
  );
};
