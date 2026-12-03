import React from 'react';
import { ChevronDown, ChevronRight, LocateFixed } from 'lucide-react';
import type {
  DebugEditorState,
  SceneArchBlockRecord,
  SceneArchGroup,
  SceneObjectSummary,
} from '../../types/editor';
import {
  blurControl,
  getBedStyleTag,
  getCabinetStyleTag,
  getLootShortTag,
  renderNodeClassIcon,
} from './EditorSharedHelpers';

export const SceneObjectRow: React.FC<{
  obj: SceneObjectSummary;
  state: DebugEditorState;
  onSelectObject: (id: string | null) => void;
  onFocusSelected: () => void;
}> = ({ obj, state, onSelectObject, onFocusSelected }) => {
  const isSel = state.selectedKind === 'object' && obj.id === state.selectedId;
  const bedTag = obj.type === 'bed' ? getBedStyleTag(obj.bedStyle) : null;
  const cabStyleTag = obj.type === 'cabinet' ? getCabinetStyleTag(obj.cabinetStyle) : null;
  const cabLootTag = obj.type === 'cabinet' ? getLootShortTag(obj.lootType) : null;
  const hasCabLoot = obj.type === 'cabinet' && obj.lootType && obj.lootType !== 'empty';
  return (
    <div
      onClick={() => onSelectObject(obj.id)}
      className={`group flex items-center justify-between gap-1 rounded border px-1.5 py-0.5 transition-colors cursor-pointer ${
        isSel
          ? 'border-amber-400/75 bg-amber-950/60 text-amber-100'
          : 'border-transparent bg-zinc-900/55 text-zinc-300 hover:border-white/12 hover:bg-zinc-900'
      }`}
    >
      <div className="flex items-start gap-1.5 min-w-0 flex-1">
        <span className="mt-0.5">{renderNodeClassIcon(obj)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 min-w-0">
            <span className="truncate text-[10px] font-medium">{obj.label}</span>
            {bedTag && (
              <span className="rounded bg-amber-950/80 border border-amber-500/35 px-1 text-[8px] text-amber-200 shrink-0">
                {bedTag}
              </span>
            )}
            {obj.hasInspect && (
              <span className="rounded bg-emerald-950/80 border border-emerald-500/35 px-1 text-[8px] text-emerald-200 shrink-0">
                [E]
              </span>
            )}
          </div>
          <div className="font-mono-tech tabular-nums flex items-center gap-1 text-[9px] text-zinc-500">
            {obj.type === 'cabinet' ? (
              <>
                <span className="text-cyan-300/85">{cabStyleTag}</span>
                <span>·</span>
                <span className={hasCabLoot ? 'text-emerald-300 font-semibold' : 'text-zinc-500'}>
                  {cabLootTag}
                </span>
              </>
            ) : (
              <>
                <span className="truncate">{obj.type}</span>
                <span>·</span>
                <span>
                  {obj.x.toFixed(1)}, {obj.z.toFixed(1)}
                </span>
              </>
            )}
          </div>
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
};

export interface SceneObjectBranchDef {
  key: string;
  modalBranch: string;
  title: string;
  items: SceneObjectSummary[];
  accent: string;
  filterMatch: boolean;
}

export const SceneObjectSection: React.FC<{
  sec: SceneObjectBranchDef;
  state: DebugEditorState;
  collapsedGroups: Record<string, boolean>;
  onToggleGroup: (key: string) => void;
  onOpenCreateNode: (branch?: string | null) => void;
  onSelectObject: (id: string | null) => void;
  onFocusSelected: () => void;
}> = ({
  sec,
  state,
  collapsedGroups,
  onToggleGroup,
  onOpenCreateNode,
  onSelectObject,
  onFocusSelected,
}) => {
  if (!sec.filterMatch) return null;
  const isCollapsed = Boolean(collapsedGroups[sec.key]);
  return (
    <div className="rounded border border-white/10 bg-zinc-950/65">
      <div className="flex items-center justify-between px-1.5 py-1">
        <button
          type="button"
          onClick={(e) => {
            onToggleGroup(sec.key);
            blurControl(e);
          }}
          className="flex items-center gap-1 text-[10px] font-semibold text-zinc-200 hover:text-white min-w-0"
        >
          {isCollapsed ? (
            <ChevronRight className="h-3 w-3 text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="h-3 w-3 text-zinc-400 shrink-0" />
          )}
          <span className={`truncate ${sec.accent}`}>{sec.title}</span>
          <span className="font-mono-tech text-[9px] text-zinc-500">({sec.items.length})</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenCreateNode(sec.modalBranch);
            blurControl(e);
          }}
          title={`Добавить в «${sec.title}»`}
          className="rounded border border-emerald-500/40 bg-emerald-950/60 px-1 text-[9px] text-emerald-200 hover:bg-emerald-900"
        >
          +
        </button>
      </div>
      {!isCollapsed && (
        <div className="ml-2 border-l border-white/10 pl-1 pr-1 pb-1 space-y-0.5">
          {sec.items.map((obj) => (
            <SceneObjectRow
              key={obj.id}
              obj={obj}
              state={state}
              onSelectObject={onSelectObject}
              onFocusSelected={onFocusSelected}
            />
          ))}
          {sec.items.length === 0 && (
            <div className="px-1.5 py-0.5 text-[9px] text-zinc-600">Пусто — нажмите +</div>
          )}
        </div>
      )}
    </div>
  );
};

export const SceneArchSection: React.FC<{
  state: DebugEditorState;
  collapsedGroups: Record<string, boolean>;
  archByGroup: {
    wall: SceneArchBlockRecord[];
    floor: SceneArchBlockRecord[];
    ceiling: SceneArchBlockRecord[];
  };
  onToggleGroup: (key: string) => void;
  onAddArchBlock: (group: SceneArchGroup) => void;
  onSelectArchBlock: (id: string | null) => void;
  onFocusSelected: () => void;
}> = ({
  state,
  collapsedGroups,
  archByGroup,
  onToggleGroup,
  onAddArchBlock,
  onSelectArchBlock,
  onFocusSelected,
}) => (
  <div className="rounded border border-white/10 bg-zinc-950/65">
    <button
      type="button"
      onClick={(e) => {
        onToggleGroup('root_arch');
        blurControl(e);
      }}
      className="flex w-full items-center justify-between px-1.5 py-1 text-[10px] font-semibold text-cyan-300 hover:text-cyan-200"
    >
      <span className="flex items-center gap-1 min-w-0">
        {collapsedGroups['root_arch'] ? (
          <ChevronRight className="h-3 w-3 text-zinc-400 shrink-0" />
        ) : (
          <ChevronDown className="h-3 w-3 text-zinc-400 shrink-0" />
        )}
        <span>Архитектура</span>
      </span>
      <span className="font-mono-tech text-[9px] text-zinc-500">
        ({archByGroup.wall.length + archByGroup.floor.length + archByGroup.ceiling.length})
      </span>
    </button>

    {!collapsedGroups['root_arch'] && (
      <div className="ml-2 border-l border-white/10 pl-1 pb-1 space-y-1">
        {(
          [
            { key: 'arch_wall', title: 'Стены', group: 'wall' as SceneArchGroup, items: archByGroup.wall, accent: 'text-cyan-300' },
            { key: 'arch_floor', title: 'Полы', group: 'floor' as SceneArchGroup, items: archByGroup.floor, accent: 'text-teal-300' },
            { key: 'arch_ceiling', title: 'Потолки', group: 'ceiling' as SceneArchGroup, items: archByGroup.ceiling, accent: 'text-sky-300' },
          ] as const
        ).map((sec) => {
          const isCollapsed = Boolean(collapsedGroups[sec.key]);
          return (
            <div key={sec.key}>
              <div className="flex items-center justify-between px-1 py-0.5">
                <button
                  type="button"
                  onClick={(e) => {
                    onToggleGroup(sec.key);
                    blurControl(e);
                  }}
                  className="flex items-center gap-1 text-[10px] font-medium text-zinc-200 hover:text-white min-w-0"
                >
                  {isCollapsed ? <ChevronRight className="h-2.5 w-2.5 text-zinc-400 shrink-0" /> : <ChevronDown className="h-2.5 w-2.5 text-zinc-400 shrink-0" />}
                  <span className={sec.accent}>{sec.title}</span>
                  <span className="font-mono-tech text-[9px] text-zinc-500">({sec.items.length})</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddArchBlock(sec.group);
                    blurControl(e);
                  }}
                  title={`Добавить: ${sec.title}`}
                  className="rounded border border-cyan-500/40 bg-cyan-950/60 px-1 py-0 text-[9px] text-cyan-200 hover:bg-cyan-900"
                >
                  +
                </button>
              </div>
              {!isCollapsed && sec.items.length > 0 && (
                <div className="ml-2 border-l border-white/10 pl-1 space-y-0.5">
                  {sec.items.map((arch) => {
                    const isSel = state.selectedKind === 'arch' && arch.id === state.selectedId;
                    return (
                      <div
                        key={arch.id}
                        onClick={() => onSelectArchBlock(arch.id)}
                        className={`flex items-center justify-between gap-1 rounded border px-1.5 py-0.5 cursor-pointer ${
                          isSel
                            ? 'border-cyan-400/75 bg-cyan-950/60 text-cyan-100'
                            : 'border-transparent bg-zinc-900/60 text-zinc-300 hover:border-white/10'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[10px] font-medium">{arch.label}</div>
                          <div className="font-mono-tech tabular-nums text-[9px] text-zinc-500">
                            {arch.sizeX.toFixed(1)}×{arch.sizeY.toFixed(1)}×{arch.sizeZ.toFixed(1)} · {arch.x.toFixed(1)}, {arch.z.toFixed(1)}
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
                            className="rounded p-0.5 text-cyan-300 hover:bg-cyan-900/60 shrink-0"
                          >
                            <LocateFixed className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    )}
  </div>
);
