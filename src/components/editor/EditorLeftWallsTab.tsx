import React from 'react';
import { ChevronDown, ChevronRight, LocateFixed, Search, X } from 'lucide-react';
import { getRoomGroupForWorldPos } from '../../game/map/HospitalLayout';
import {
  ROOM_GROUP_META,
  type DebugEditorState,
  type LevelWallSegmentSummary,
  type RoomGroupId,
  type SceneArchGroup,
  type SurfaceChannelKind,
} from '../../types/editor';
import { blurControl } from './EditorSharedHelpers';

interface EditorLeftWallsTabProps {
  state: DebugEditorState;
  wallSearch: string;
  wallFloorFilter: 'all' | 'upper' | 'basement';
  collapsedGroups: Record<string, boolean>;
  surfaceScopeRoom: 'global' | RoomGroupId;
  surfaceChannel: SurfaceChannelKind;
  rightTab: 'object' | 'textures';
  onChangeSearch: (q: string) => void;
  onChangeFloorFilter: (f: 'all' | 'upper' | 'basement') => void;
  onToggleGroup: (key: string) => void;
  onAddArchBlock: (group: SceneArchGroup) => void;
  onSelectWallSegment: (segmentId: string | null, focus?: boolean) => void;
  onSelectArchBlock: (id: string | null) => void;
  onFocusSelected: () => void;
  onOpenRoomTextures: (room: RoomGroupId) => void;
  onOpenWallInspector: (room: RoomGroupId) => void;
}

export const EditorLeftWallsTab: React.FC<EditorLeftWallsTabProps> = ({
  state,
  wallSearch,
  wallFloorFilter,
  collapsedGroups,
  surfaceScopeRoom,
  surfaceChannel,
  rightTab,
  onChangeSearch,
  onChangeFloorFilter,
  onToggleGroup,
  onAddArchBlock,
  onSelectWallSegment,
  onSelectArchBlock,
  onFocusSelected,
  onOpenRoomTextures,
  onOpenWallInspector,
}) => {
  const customWalls = state.archBlocks.filter((a) => a.group === 'wall');
  const q = wallSearch.trim().toLowerCase();

  const grouped = ROOM_GROUP_META.map((rg) => {
    const builtIn = state.levelWallSegments.filter((seg) => {
      if (seg.room !== rg.id) return false;
      if (wallFloorFilter === 'upper' && seg.tier === 'basement') return false;
      if (wallFloorFilter === 'basement' && seg.tier === 'upper') return false;
      if (!q) return true;
      return (
        seg.label.toLowerCase().includes(q) ||
        rg.label.toLowerCase().includes(q) ||
        seg.id.toLowerCase().includes(q)
      );
    });
    const custom = customWalls.filter((arch) => {
      const room = getRoomGroupForWorldPos(arch.x, arch.y, arch.z, arch.material);
      if (room !== rg.id) return false;
      const isBsm = arch.y < -1.0 || arch.material === 'basement_wall';
      if (wallFloorFilter === 'upper' && isBsm) return false;
      if (wallFloorFilter === 'basement' && !isBsm) return false;
      if (!q) return true;
      return (
        arch.label.toLowerCase().includes(q) ||
        rg.label.toLowerCase().includes(q) ||
        arch.id.toLowerCase().includes(q)
      );
    });
    return { rg, builtIn, custom, total: builtIn.length + custom.length };
  }).filter((g) => g.total > 0 || !q);

  const totalShown = grouped.reduce((acc, g) => acc + g.total, 0);

  return (
    <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
      <div className="space-y-1.5 border-b border-white/10 p-1.5 shrink-0">
        <div className="flex items-center gap-1">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={wallSearch}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Комната, ряд, стена..."
              className="w-full rounded border border-white/12 bg-zinc-950 py-0.5 pr-5 pl-6 text-[10px] text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-cyan-400/60"
            />
            {wallSearch && (
              <button
                type="button"
                onClick={(e) => {
                  onChangeSearch('');
                  blurControl(e);
                }}
                className="absolute top-1/2 right-1.5 -translate-y-1/2 text-zinc-400 hover:text-zinc-100"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              onAddArchBlock('wall');
              blurControl(e);
            }}
            title="Добавить новую стену перед камерой"
            className="rounded border border-cyan-500/50 bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-900 whitespace-nowrap shrink-0"
          >
            + Стена
          </button>
        </div>

        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5">
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'upper', label: 'Этаж' },
                { id: 'basement', label: 'Подвал' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={(e) => {
                  onChangeFloorFilter(f.id);
                  blurControl(e);
                }}
                className={`rounded border px-1.5 py-0.5 text-[9px] font-medium whitespace-nowrap ${
                  wallFloorFilter === f.id
                    ? 'border-cyan-400/70 bg-cyan-950/70 text-cyan-100'
                    : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="font-mono-tech tabular-nums text-[9px] text-zinc-400">
            {totalShown} сегм.
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1 space-y-1">
        {grouped.map(({ rg, builtIn, custom, total }) => {
          const grpKey = `walls_room_${rg.id}`;
          const isCollapsed = Boolean(collapsedGroups[grpKey]);
          const isRoomScoped = surfaceScopeRoom === rg.id && surfaceChannel === 'wall';
          return (
            <div key={rg.id} className="rounded border border-white/10 bg-zinc-950/70">
              <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                <button
                  type="button"
                  onClick={(e) => {
                    onToggleGroup(grpKey);
                    blurControl(e);
                  }}
                  className="flex items-center gap-1 min-w-0 flex-1 text-left"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-3 w-3 text-zinc-400 shrink-0" />
                  ) : (
                    <ChevronDown className="h-3 w-3 text-zinc-400 shrink-0" />
                  )}
                  <span
                    className={`truncate text-[10px] font-semibold ${
                      rg.isBasement ? 'text-amber-300' : 'text-cyan-200'
                    }`}
                  >
                    {rg.label}
                  </span>
                  <span className="font-mono-tech tabular-nums text-[9px] text-zinc-500 shrink-0">
                    ({total})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenRoomTextures(rg.id);
                    blurControl(e);
                  }}
                  title={`Настроить PBR текстуры стен зоны «${rg.label}»`}
                  className={`rounded border px-1.5 py-0.5 text-[9px] font-medium whitespace-nowrap shrink-0 ${
                    isRoomScoped && rightTab === 'textures'
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                      : 'border-white/12 bg-zinc-900 text-zinc-300 hover:border-cyan-400/50 hover:text-cyan-200'
                  }`}
                >
                  Текстуры
                </button>
              </div>

              {!isCollapsed && (
                <div className="ml-2 border-l border-white/10 pl-1 pr-1 pb-1 space-y-0.5">
                  {builtIn.map((seg: LevelWallSegmentSummary) => {
                    const isSel = state.selectedWallSegmentId === seg.id;
                    const isConverted = state.subtractions.some(
                      (s) => s.enabled && s.id === `sub_wall_${seg.id}`,
                    );
                    return (
                      <div
                        key={seg.id}
                        onClick={() => {
                          onSelectWallSegment(seg.id, false);
                          onOpenWallInspector(seg.room);
                        }}
                        className={`flex items-center justify-between gap-1 rounded border px-1.5 py-0.5 cursor-pointer transition-colors ${
                          isSel
                            ? 'border-cyan-400/75 bg-cyan-950/70 text-cyan-100'
                            : 'border-transparent bg-zinc-900/45 text-zinc-300 hover:border-white/12 hover:bg-zinc-900'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="truncate text-[10px] font-medium">{seg.label}</span>
                            {isConverted && (
                              <span className="rounded border border-amber-500/40 bg-amber-950/70 px-1 text-[8px] text-amber-200 shrink-0">
                                блок
                              </span>
                            )}
                          </div>
                          <div className="font-mono-tech tabular-nums text-[8px] text-zinc-500">
                            X {seg.x.toFixed(1)} · Y {seg.y.toFixed(1)} · Z {seg.z.toFixed(1)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectWallSegment(seg.id, true);
                            onOpenWallInspector(seg.room);
                            blurControl(e);
                          }}
                          title="Подлететь к стене [F]"
                          className="rounded p-0.5 text-cyan-300/80 hover:bg-cyan-900/60 hover:text-cyan-100 shrink-0"
                        >
                          <LocateFixed className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                  {custom.map((arch) => {
                    const isSel = state.selectedKind === 'arch' && arch.id === state.selectedId;
                    return (
                      <div
                        key={arch.id}
                        onClick={() => {
                          onSelectArchBlock(arch.id);
                          onOpenWallInspector(rg.id);
                        }}
                        className={`flex items-center justify-between gap-1 rounded border px-1.5 py-0.5 cursor-pointer transition-colors ${
                          isSel
                            ? 'border-amber-400/75 bg-amber-950/60 text-amber-100'
                            : 'border-transparent bg-zinc-900/45 text-zinc-300 hover:border-white/12 hover:bg-zinc-900'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className="rounded border border-amber-500/40 bg-amber-950/60 px-1 text-[8px] text-amber-200 shrink-0">
                              блок
                            </span>
                            <span className="truncate text-[10px] font-medium">{arch.label}</span>
                          </div>
                          <div className="font-mono-tech tabular-nums text-[8px] text-zinc-500">
                            {arch.sizeX.toFixed(1)}×{arch.sizeY.toFixed(1)}×{arch.sizeZ.toFixed(1)}м
                          </div>
                        </div>
                        {isSel && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onFocusSelected();
                              blurControl(e);
                            }}
                            title="Подлететь [F]"
                            className="rounded p-0.5 text-amber-300 hover:bg-amber-900/60 shrink-0"
                          >
                            <LocateFixed className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {total === 0 && (
                    <div className="px-1.5 py-0.5 text-[9px] text-zinc-600">
                      Нет стен в этом фильтре
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {totalShown === 0 && (
          <div className="py-6 text-center text-[10px] text-zinc-500">Стены не найдены</div>
        )}
      </div>
    </div>
  );
};
