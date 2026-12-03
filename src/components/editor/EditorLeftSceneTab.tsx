import React from 'react';
import { ChevronDown, ChevronRight, Plus, Search, X } from 'lucide-react';
import type {
  DebugEditorState,
  SceneArchBlockRecord,
  SceneArchGroup,
  SceneObjectSummary,
} from '../../types/editor';
import { blurControl, type ListFilter } from './EditorSharedHelpers';
import {
  SceneArchSection,
  SceneObjectRow,
  SceneObjectSection,
  type SceneObjectBranchDef,
} from './EditorSceneTreeRows';

interface ObjectsByGroup {
  furniture: SceneObjectSummary[];
  cabinets: SceneObjectSummary[];
  decorAll: SceneObjectSummary[];
  decorFlora: SceneObjectSummary[];
  decorMedtech: SceneObjectSummary[];
  decorEveryday: SceneObjectSummary[];
  doors: SceneObjectSummary[];
  loot: SceneObjectSummary[];
  ai: SceneObjectSummary[];
}

interface EditorLeftSceneTabProps {
  state: DebugEditorState;
  search: string;
  categoryFilter: ListFilter;
  collapsedGroups: Record<string, boolean>;
  filteredObjects: SceneObjectSummary[];
  archByGroup: {
    wall: SceneArchBlockRecord[];
    floor: SceneArchBlockRecord[];
    ceiling: SceneArchBlockRecord[];
  };
  objectsByGroup: ObjectsByGroup;
  onChangeSearch: (q: string) => void;
  onChangeFilter: (f: ListFilter) => void;
  onToggleGroup: (key: string) => void;
  onOpenCreateNode: (branch?: string | null) => void;
  onAddArchBlock: (group: SceneArchGroup) => void;
  onSelectArchBlock: (id: string | null) => void;
  onSelectObject: (id: string | null) => void;
  onFocusSelected: () => void;
}

export const EditorLeftSceneTab: React.FC<EditorLeftSceneTabProps> = ({
  state,
  search,
  categoryFilter,
  collapsedGroups,
  filteredObjects,
  archByGroup,
  objectsByGroup,
  onChangeSearch,
  onChangeFilter,
  onToggleGroup,
  onOpenCreateNode,
  onAddArchBlock,
  onSelectArchBlock,
  onSelectObject,
  onFocusSelected,
}) => {
  const headBranches: SceneObjectBranchDef[] = [
    {
      key: 'obj_furn',
      modalBranch: 'furniture',
      title: 'Мебель и Койки',
      items: objectsByGroup.furniture,
      accent: 'text-amber-300',
      filterMatch: categoryFilter === 'all' || categoryFilter === 'furniture',
    },
    {
      key: 'obj_cabinets',
      modalBranch: 'cabinets',
      title: 'Шкафы и Контейнеры',
      items: objectsByGroup.cabinets,
      accent: 'text-cyan-300',
      filterMatch: categoryFilter === 'all' || categoryFilter === 'cabinets',
    },
  ];
  const tailBranches: SceneObjectBranchDef[] = [
    {
      key: 'obj_doors',
      modalBranch: 'doors',
      title: 'Двери и Выход',
      items: objectsByGroup.doors,
      accent: 'text-orange-300',
      filterMatch: categoryFilter === 'all' || categoryFilter === 'doors',
    },
    {
      key: 'obj_loot',
      modalBranch: 'loot',
      title: 'Предметы и Записки',
      items: objectsByGroup.loot,
      accent: 'text-lime-300',
      filterMatch: categoryFilter === 'all' || categoryFilter === 'loot',
    },
    {
      key: 'obj_ai',
      modalBranch: 'ai',
      title: 'Навигация ИИ и Спавны',
      items: objectsByGroup.ai,
      accent: 'text-rose-300',
      filterMatch: categoryFilter === 'all' || categoryFilter === 'ai',
    },
  ];

  const decorVisible = categoryFilter === 'all' || categoryFilter === 'decor';
  const decorCollapsed = Boolean(collapsedGroups['obj_decor']);

  return (
    <>
      <div className="space-y-1.5 border-b border-white/10 p-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              onOpenCreateNode(null);
              blurControl(e);
            }}
            className="flex flex-1 items-center justify-center gap-1 rounded border border-emerald-400/60 bg-emerald-600/90 px-2 py-1 text-[10px] font-semibold text-zinc-950 hover:bg-emerald-500 whitespace-nowrap"
          >
            <Plus className="h-3 w-3" />
            <span>Добавить узел</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              onAddArchBlock('wall');
              blurControl(e);
            }}
            title="Быстро добавить стену"
            className="rounded border border-cyan-500/45 bg-cyan-950/60 px-1.5 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-900 whitespace-nowrap"
          >
            +Стена
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Фильтр узлов (койка, шкаф, фикус)..."
            className="w-full rounded border border-white/12 bg-zinc-950 py-0.5 pr-5 pl-6 text-[10px] text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-emerald-400/60"
          />
          {search && (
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

        <div className="flex flex-wrap gap-0.5">
          {(
            [
              { id: 'all', label: 'Все' },
              { id: 'arch', label: 'Арх' },
              { id: 'furniture', label: 'Мебель' },
              { id: 'cabinets', label: 'Шкафы' },
              { id: 'decor', label: 'Декор' },
              { id: 'doors', label: 'Двери' },
              { id: 'loot', label: 'Лут' },
              { id: 'ai', label: 'ИИ' },
            ] as { id: ListFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={(e) => {
                onChangeFilter(tab.id);
                blurControl(e);
              }}
              className={`rounded border px-1.5 py-0.5 text-[9px] font-medium whitespace-nowrap ${
                categoryFilter === tab.id
                  ? 'border-emerald-400/65 bg-emerald-950/65 text-emerald-200'
                  : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1 space-y-1">
        {(categoryFilter === 'all' || categoryFilter === 'arch') && (
          <SceneArchSection
            state={state}
            collapsedGroups={collapsedGroups}
            archByGroup={archByGroup}
            onToggleGroup={onToggleGroup}
            onAddArchBlock={onAddArchBlock}
            onSelectArchBlock={onSelectArchBlock}
            onFocusSelected={onFocusSelected}
          />
        )}

        {headBranches.map((sec) => (
          <SceneObjectSection
            key={sec.key}
            sec={sec}
            state={state}
            collapsedGroups={collapsedGroups}
            onToggleGroup={onToggleGroup}
            onOpenCreateNode={onOpenCreateNode}
            onSelectObject={onSelectObject}
            onFocusSelected={onFocusSelected}
          />
        ))}

        {decorVisible && (
          <div className="rounded border border-white/10 bg-zinc-950/65">
            <div className="flex items-center justify-between px-1.5 py-1">
              <button
                type="button"
                onClick={(e) => {
                  onToggleGroup('obj_decor');
                  blurControl(e);
                }}
                className="flex items-center gap-1 text-[10px] font-semibold text-zinc-200 hover:text-white min-w-0"
              >
                {decorCollapsed ? <ChevronRight className="h-3 w-3 text-zinc-400 shrink-0" /> : <ChevronDown className="h-3 w-3 text-zinc-400 shrink-0" />}
                <span className="text-emerald-300">Декор (3 группы)</span>
                <span className="font-mono-tech text-[9px] text-zinc-500">({objectsByGroup.decorAll.length})</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCreateNode('decor');
                  blurControl(e);
                }}
                title="Добавить декор"
                className="rounded border border-emerald-500/40 bg-emerald-950/60 px-1 text-[9px] text-emerald-200 hover:bg-emerald-900"
              >
                +
              </button>
            </div>
            {!decorCollapsed && (
              <div className="ml-2 border-l border-white/10 pl-1 pr-1 pb-1 space-y-1">
                {(
                  [
                    { key: 'decor_flora', title: 'Флора (горшки)', items: objectsByGroup.decorFlora, accent: 'text-emerald-300' },
                    { key: 'decor_medtech', title: 'Медтехника', items: objectsByGroup.decorMedtech, accent: 'text-sky-300' },
                    { key: 'decor_everyday', title: 'Быт и Хлам', items: objectsByGroup.decorEveryday, accent: 'text-amber-200' },
                  ] as const
                ).map((sub) => {
                  const subCol = Boolean(collapsedGroups[sub.key]);
                  return (
                    <div key={sub.key}>
                      <div className="flex items-center justify-between px-1 py-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            onToggleGroup(sub.key);
                            blurControl(e);
                          }}
                          className="flex items-center gap-1 text-[10px] font-medium text-zinc-200 hover:text-white min-w-0"
                        >
                          {subCol ? <ChevronRight className="h-2.5 w-2.5 text-zinc-400 shrink-0" /> : <ChevronDown className="h-2.5 w-2.5 text-zinc-400 shrink-0" />}
                          <span className={sub.accent}>{sub.title}</span>
                          <span className="font-mono-tech text-[9px] text-zinc-500">({sub.items.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenCreateNode(sub.key);
                            blurControl(e);
                          }}
                          title={`Добавить в «${sub.title}»`}
                          className="rounded border border-emerald-500/40 bg-emerald-950/60 px-1 text-[9px] text-emerald-200 hover:bg-emerald-900"
                        >
                          +
                        </button>
                      </div>
                      {!subCol && (
                        <div className="ml-2 border-l border-white/10 pl-1 space-y-0.5">
                          {sub.items.map((obj) => (
                            <SceneObjectRow
                              key={obj.id}
                              obj={obj}
                              state={state}
                              onSelectObject={onSelectObject}
                              onFocusSelected={onFocusSelected}
                            />
                          ))}
                          {sub.items.length === 0 && (
                            <div className="px-1.5 py-0.5 text-[9px] text-zinc-600">Пусто — нажмите +</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tailBranches.map((sec) => (
          <SceneObjectSection
            key={sec.key}
            sec={sec}
            state={state}
            collapsedGroups={collapsedGroups}
            onToggleGroup={onToggleGroup}
            onOpenCreateNode={onOpenCreateNode}
            onSelectObject={onSelectObject}
            onFocusSelected={onFocusSelected}
          />
        ))}

        {filteredObjects.length === 0 &&
          archByGroup.wall.length === 0 &&
          archByGroup.floor.length === 0 &&
          archByGroup.ceiling.length === 0 && (
            <div className="py-5 text-center text-[10px] text-zinc-500">Ничего не найдено</div>
          )}
      </div>
    </>
  );
};
