import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronRight,
  Hammer,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  CABINET_LOOT_OPTIONS,
  EDITOR_TEMPLATES,
  type ObjectTemplateSpec,
  type SceneObjectType,
  type SceneVariantSpec,
} from '../types/editor';
import type { InteractableItem } from '../types/game';
import {
  buildGodotTreeBranches,
  getTemplateIcon,
  getTemplateSpecs,
  type TreeBranch,
} from './editor/GodotNodeTreeData';

interface GodotCreateNodeModalProps {
  open: boolean;
  initialBranch?: string | null;
  onClose: () => void;
  onCreate: (
    type: SceneObjectType,
    templateId?: string,
    variantOverride?: SceneVariantSpec,
  ) => void;
}

export const GodotCreateNodeModal: React.FC<GodotCreateNodeModalProps> = ({
  open,
  initialBranch,
  onClose,
  onCreate,
}) => {
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [selectedKey, setSelectedKey] = useState<string>('bed_bunk');
  const [cabinetLoot, setCabinetLoot] = useState<NonNullable<InteractableItem['lootType']>>('empty');
  const [noteTitle, setNoteTitle] = useState('Записка');
  const [noteBody, setNoteBody] = useState('Запись найдена в шкафчике...');

  const tplKey = (t: ObjectTemplateSpec) => t.id ?? t.type;

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return EDITOR_TEMPLATES;
    return EDITOR_TEMPLATES.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.defaultName.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q) ||
        (t.id ?? '').toLowerCase().includes(q) ||
        (t.summary ?? '').toLowerCase().includes(q),
    );
  }, [search]);

  const branches: TreeBranch[] = useMemo(
    () => buildGodotTreeBranches(filteredTemplates),
    [filteredTemplates],
  );

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setCabinetLoot('empty');
    if (initialBranch) {
      const matchBranch = branches.find(
        (b) => b.id === initialBranch || b.subBranches?.some((sb) => sb.id === initialBranch),
      );
      if (matchBranch) {
        const nextCol: Record<string, boolean> = {};
        for (const b of branches) {
          if (b.id !== matchBranch.id) nextCol[b.id] = false;
        }
        setCollapsed(nextCol);
        const targetSub = matchBranch.subBranches?.find((sb) => sb.id === initialBranch);
        const firstTpl = targetSub?.items[0] ?? matchBranch.items[0] ?? matchBranch.subBranches?.[0]?.items[0];
        if (firstTpl) setSelectedKey(tplKey(firstTpl));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialBranch]);

  const selectedTemplate = useMemo(
    () =>
      EDITOR_TEMPLATES.find((t) => tplKey(t) === selectedKey) ??
      filteredTemplates[0] ??
      EDITOR_TEMPLATES[0],
    [selectedKey, filteredTemplates],
  );

  const handleConfirmCreate = (tpl: ObjectTemplateSpec = selectedTemplate) => {
    if (!tpl) return;
    let override: SceneVariantSpec | undefined = tpl.defaultVariant
      ? { ...tpl.defaultVariant }
      : undefined;
    if (tpl.type === 'cabinet') {
      override = {
        ...(override ?? {}),
        lootType: cabinetLoot,
        ...(cabinetLoot === 'note'
          ? {
              noteTitle: noteTitle.trim() || 'Записка',
              noteAuthor: 'Персонал',
              noteBody: noteBody.trim() || 'Запись найдена в шкафчике.',
            }
          : {}),
      };
    }
    onCreate(tpl.type, tpl.id, override);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const specs = getTemplateSpecs(selectedTemplate);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-50 flex items-center justify-center bg-black/75 p-3"
    >
      <div className="flex h-[min(560px,calc(100vh-80px-var(--tauri-bar-h,0px)))] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#2c3c35] bg-[#0a0f0e] text-zinc-100 shadow-2xl">
        {/* Godot-style Window Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0d1412] px-3 py-2">
          <div className="flex items-center gap-2">
            <Hammer className="h-4 w-4 text-emerald-400" />
            <h3 className="text-xs font-semibold tracking-wide text-zinc-100">
              Создать узел (Create Node)
            </h3>
            <span className="font-mono-tech rounded border border-emerald-500/35 bg-emerald-950/60 px-1.5 py-0.5 text-[9px] text-emerald-300">
              Node3D · {EDITOR_TEMPLATES.length} классов
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="border-b border-white/10 bg-[#090d0c] px-3 py-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск узла (например: двухъярусная, аптечка, фикус, ЭКГ, лом, ключ)..."
              className="w-full rounded border border-white/15 bg-zinc-950 py-1.5 pr-7 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-emerald-400/70"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-zinc-400 hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Split Body: Class Tree + Node Spec Inspector */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <div className="w-[56%] overflow-y-auto border-r border-white/10 bg-[#080c0b] p-2 space-y-1">
            <div className="flex items-center gap-1.5 px-1.5 py-1 text-[10px] font-mono-tech text-zinc-400">
              <Box className="h-3 w-3 text-zinc-500" />
              <span>HospitalSceneRoot (Node3D)</span>
            </div>

            {branches.map((br) => {
              const totalCount =
                br.items.length +
                (br.subBranches?.reduce((acc, s) => acc + s.items.length, 0) ?? 0);
              if (totalCount === 0) return null;
              const isCol = Boolean(collapsed[br.id]) && !search.trim();

              return (
                <div key={br.id} className="pl-2 space-y-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsed((prev) => ({ ...prev, [br.id]: !prev[br.id] }))
                    }
                    className="flex w-full items-center justify-between rounded px-1.5 py-1 text-[11px] font-semibold hover:bg-white/5"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      {isCol ? (
                        <ChevronRight className="h-3 w-3 text-zinc-500 shrink-0" />
                      ) : (
                        <ChevronDown className="h-3 w-3 text-zinc-500 shrink-0" />
                      )}
                      {br.icon}
                      <span className={`truncate ${br.accent}`}>{br.label}</span>
                    </span>
                    <span className="font-mono-tech text-[9px] text-zinc-500">{totalCount}</span>
                  </button>

                  {!isCol && (
                    <div className="ml-2.5 border-l border-white/10 pl-2 space-y-0.5">
                      {br.items.map((tpl) => {
                        const key = tplKey(tpl);
                        const isSel = tplKey(selectedTemplate) === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedKey(key)}
                            onDoubleClick={() => handleConfirmCreate(tpl)}
                            className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1 text-left text-[11px] transition-colors ${
                              isSel
                                ? 'border-emerald-400/75 bg-emerald-950/60 text-emerald-100'
                                : 'border-transparent text-zinc-300 hover:bg-zinc-900/70'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              {getTemplateIcon(tpl)}
                              <span className="truncate font-medium">{tpl.label}</span>
                            </span>
                            <span className="font-mono-tech text-[9px] text-zinc-500 shrink-0">
                              {key}
                            </span>
                          </button>
                        );
                      })}

                      {br.subBranches?.map((sb) => {
                        if (sb.items.length === 0) return null;
                        const subCol = Boolean(collapsed[sb.id]) && !search.trim();
                        return (
                          <div key={sb.id} className="space-y-0.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsed((prev) => ({ ...prev, [sb.id]: !prev[sb.id] }))
                              }
                              className="flex w-full items-center justify-between rounded px-1.5 py-0.5 text-[10px] font-semibold hover:bg-white/5"
                            >
                              <span className="flex items-center gap-1 min-w-0">
                                {subCol ? (
                                  <ChevronRight className="h-3 w-3 text-zinc-500 shrink-0" />
                                ) : (
                                  <ChevronDown className="h-3 w-3 text-zinc-500 shrink-0" />
                                )}
                                {sb.icon}
                                <span className={sb.accent}>{sb.label}</span>
                              </span>
                              <span className="font-mono-tech text-[9px] text-zinc-500">
                                {sb.items.length}
                              </span>
                            </button>
                            {!subCol && (
                              <div className="ml-2.5 border-l border-white/10 pl-2 space-y-0.5">
                                {sb.items.map((tpl) => {
                                  const key = tplKey(tpl);
                                  const isSel = tplKey(selectedTemplate) === key;
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={() => setSelectedKey(key)}
                                      onDoubleClick={() => handleConfirmCreate(tpl)}
                                      className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1 text-left text-[11px] transition-colors ${
                                        isSel
                                          ? 'border-emerald-400/75 bg-emerald-950/60 text-emerald-100'
                                          : 'border-transparent text-zinc-300 hover:bg-zinc-900/70'
                                      }`}
                                    >
                                      <span className="flex items-center gap-1.5 min-w-0">
                                        {getTemplateIcon(tpl)}
                                        <span className="truncate font-medium">{tpl.label}</span>
                                      </span>
                                      <span className="font-mono-tech text-[9px] text-zinc-500 shrink-0">
                                        {key}
                                      </span>
                                    </button>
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
            })}

            {filteredTemplates.length === 0 && (
              <div className="py-10 text-center text-xs text-zinc-500">
                Узлы по запросу «{search}» не найдены
              </div>
            )}
          </div>

          <div className="flex w-[44%] flex-col justify-between overflow-y-auto bg-[#0b100f] p-3 space-y-3">
            <div className="space-y-3">
              <div className="rounded-lg border border-white/12 bg-zinc-950/80 p-2.5 space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded border border-white/12 bg-zinc-900">
                    {getTemplateIcon(selectedTemplate)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-zinc-100 truncate">
                      {selectedTemplate.label}
                    </div>
                    <div className="font-mono-tech text-[10px] text-zinc-400">
                      class: {selectedTemplate.type} · {tplKey(selectedTemplate)}
                    </div>
                  </div>
                </div>
                {selectedTemplate.summary && (
                  <p className="text-[11px] leading-snug text-zinc-300 pt-1">
                    {selectedTemplate.summary}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-white/10 bg-zinc-950/60 p-2.5 space-y-1.5">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
                  Встроенные компоненты узла
                </div>
                <div className="space-y-1 text-[10px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400">Коллизия</span>
                    <span className="font-mono-tech text-amber-300">{specs.collider}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400">Триггер</span>
                    <span className="font-mono-tech text-emerald-300">{specs.trigger}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400">Анимация</span>
                    <span className="font-mono-tech text-cyan-300">{specs.animation}</span>
                  </div>
                </div>
              </div>

              {selectedTemplate.type === 'cabinet' && (
                <div className="rounded-lg border border-cyan-500/35 bg-cyan-950/20 p-2.5 space-y-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                    Предмет внутри шкафа (при спавне)
                  </div>
                  <select
                    aria-label="Лут при спавне шкафа"
                    value={cabinetLoot}
                    onChange={(e) =>
                      setCabinetLoot(e.target.value as NonNullable<InteractableItem['lootType']>)
                    }
                    className="w-full rounded border border-white/15 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-100 outline-none focus:border-cyan-400"
                  >
                    {CABINET_LOOT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {cabinetLoot === 'note' && (
                    <div className="space-y-1.5 pt-1">
                      <input
                        type="text"
                        value={noteTitle}
                        onChange={(e) => setNoteTitle(e.target.value)}
                        placeholder="Заголовок записки"
                        className="w-full rounded border border-white/15 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-100 outline-none"
                      />
                      <textarea
                        rows={2}
                        value={noteBody}
                        onChange={(e) => setNoteBody(e.target.value)}
                        placeholder="Текст записки..."
                        className="w-full rounded border border-white/15 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-100 outline-none resize-none"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="text-[10px] text-zinc-500 leading-tight">
              Двойной клик по классу слева сразу создаёт узел перед камерой (или на стене для настенной аптечки).
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-[#0d1412] px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={() => handleConfirmCreate(selectedTemplate)}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Создать узел</span>
          </button>
        </div>
      </div>
    </div>
  );
};
