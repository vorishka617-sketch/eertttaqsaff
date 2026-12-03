import React, { useRef } from 'react';
import {
  SURFACE_PRESET_META,
  type PbrSlotKey,
  type SurfaceMaterialConfig,
  type SurfaceScopeKey,
} from '../../types/editor';
import { blurControl, type DebugEditorOverlayProps } from './EditorSharedHelpers';

export const SLOT_DEFS: {
  slot: PbrSlotKey;
  field: keyof SurfaceMaterialConfig;
  label: string;
  hint: string;
}[] = [
  { slot: 'albedo', field: 'albedoAssetId', label: 'Albedo (Цвет)', hint: '_albedo / _diff' },
  { slot: 'roughness', field: 'roughnessAssetId', label: 'Roughness (Шерох.)', hint: '_rough' },
  { slot: 'metalness', field: 'metalnessAssetId', label: 'Metalness (Металл)', hint: '_metal' },
  { slot: 'normal', field: 'normalAssetId', label: 'Normal (Рельеф)', hint: '_normal / _nrm' },
];

export const EditorPbrSlotsPanel: React.FC<{
  activeScopeKey: SurfaceScopeKey;
  effectiveCfg: SurfaceMaterialConfig;
  thumbnails: ReturnType<DebugEditorOverlayProps['getPbrAssetThumbnails']>;
  surfaceUploadingSlot: PbrSlotKey | null;
  dragOverSlot: PbrSlotKey | null;
  onSetDragOverSlot: React.Dispatch<React.SetStateAction<PbrSlotKey | null>>;
  onUploadSlot: (slot: PbrSlotKey, file: File) => Promise<boolean>;
  onUpdateSurfaceMaterial: DebugEditorOverlayProps['onUpdateSurfaceMaterial'];
}> = ({
  activeScopeKey,
  effectiveCfg,
  thumbnails,
  surfaceUploadingSlot,
  dragOverSlot,
  onSetDragOverSlot,
  onUploadSlot,
  onUpdateSurfaceMaterial,
}) => {
  const pbrFileInputRefs = useRef<Partial<Record<PbrSlotKey, HTMLInputElement | null>>>({});

  return (
    <>
      <div className="rounded border border-white/12 bg-zinc-950/75 p-1.5 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
            Слоты PBR (1024×1024 · D&D в слот)
          </span>
          <span className="font-mono-tech text-[9px] text-cyan-300">PNG/JPG/WebP</span>
        </div>

        <div className="space-y-1.5">
          {SLOT_DEFS.map((s) => {
            const assetId = effectiveCfg[s.field] as string | null | undefined;
            const thumb = assetId ? thumbnails[assetId] : undefined;
            const isUploading = surfaceUploadingSlot === s.slot;
            const isSlotDragOver = dragOverSlot === s.slot;
            return (
              <div
                key={s.slot}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSetDragOverSlot(s.slot);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSetDragOverSlot((prev) => (prev === s.slot ? null : prev));
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSetDragOverSlot(null);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void onUploadSlot(s.slot, file);
                }}
                className={`flex items-center justify-between gap-1.5 rounded border p-1 transition-colors ${
                  isSlotDragOver ? 'border-cyan-400 bg-cyan-950/60' : 'border-white/10 bg-zinc-900/80'
                }`}
              >
                <input
                  ref={(el) => {
                    pbrFileInputRefs.current[s.slot] = el;
                  }}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void onUploadSlot(s.slot, file);
                  }}
                  className="hidden"
                />
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <div className="h-8 w-8 shrink-0 overflow-hidden rounded border border-white/15 bg-black flex items-center justify-center">
                    {thumb?.thumbnailDataUrl ? (
                      <img src={thumb.thumbnailDataUrl} alt={s.label} className="h-full w-full object-cover" />
                    ) : (
                      <span className="font-mono-tech text-[8px] text-zinc-600">D&D</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-medium text-zinc-200 truncate">{s.label}</span>
                      <span className="font-mono-tech text-[8px] text-zinc-500 shrink-0">{s.hint}</span>
                    </div>
                    <div className="font-mono-tech tabular-nums text-[9px] text-zinc-400 truncate">
                      {isUploading
                        ? 'Загрузка...'
                        : isSlotDragOver
                          ? 'Отпустите файл для загрузки'
                          : thumb
                            ? `${thumb.width}×${thumb.height} · ${thumb.name}`
                            : assetId
                              ? 'Загруженная карта'
                              : 'Перетащите файл или Импорт'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      pbrFileInputRefs.current[s.slot]?.click();
                      blurControl(e);
                    }}
                    className="rounded border border-cyan-500/45 bg-cyan-950/60 px-1.5 py-0.5 text-[9px] font-medium text-cyan-200 hover:bg-cyan-900"
                  >
                    Импорт
                  </button>
                  {assetId && (
                    <button
                      type="button"
                      title="Очистить слот"
                      onClick={(e) => {
                        onUpdateSurfaceMaterial(activeScopeKey, { [s.field]: null });
                        blurControl(e);
                      }}
                      className="rounded border border-white/12 bg-zinc-950 px-1 py-0.5 text-[9px] text-zinc-400 hover:text-red-300"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded border border-white/12 bg-zinc-950/75 p-1.5 space-y-1">
        <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
          Пресет больницы (1024 px)
        </div>
        <div className="grid grid-cols-1 gap-1">
          {SURFACE_PRESET_META.map((preset) => {
            const activePreset = effectiveCfg.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={(e) => {
                  onUpdateSurfaceMaterial(activeScopeKey, {
                    presetId: activePreset ? undefined : preset.id,
                  });
                  blurControl(e);
                }}
                className={`flex items-center justify-between rounded border px-1.5 py-1 text-left text-[10px] transition-colors ${
                  activePreset
                    ? 'border-cyan-400/75 bg-cyan-950/60 text-cyan-100 font-semibold'
                    : 'border-white/10 bg-zinc-900/75 text-zinc-300 hover:border-white/25'
                }`}
              >
                <span className="truncate">{preset.label}</span>
                <span className="font-mono-tech text-[9px] text-zinc-500 shrink-0">
                  {preset.channelHint === 'wall' ? 'стена' : preset.channelHint === 'floor' ? 'пол' : 'пот.'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
