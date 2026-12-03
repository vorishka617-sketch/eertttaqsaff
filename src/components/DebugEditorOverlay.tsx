import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, PanelRightClose, PanelRightOpen, Scissors } from 'lucide-react';
import type { SoundAssetKey } from '../game/assets/AssetRegistry';
import type { PbrSlotKey, RoomGroupId, SceneArchBlockRecord, SurfaceChannelKind } from '../types/editor';
import { GodotCreateNodeModal } from './GodotCreateNodeModal';
import { EditorArchBlockInspector, EditorLevelWallInspector } from './editor/EditorArchAndWallInspector';
import { EditorImportJsonModal } from './editor/EditorImportJsonModal';
import { EditorLeftAssetsTab } from './editor/EditorLeftAssetsTab';
import { EditorLeftSceneTab } from './editor/EditorLeftSceneTab';
import { EditorLeftAiTab, EditorLeftSubtractionsTab } from './editor/EditorLeftSubAiTabs';
import { EditorLeftWallsTab } from './editor/EditorLeftWallsTab';
import { EditorRightObjectInspector } from './editor/EditorRightObjectInspector';
import { EditorRightTexturesTab } from './editor/EditorRightTexturesTab';
import {
  ANCHOR_LABELS,
  blurControl,
  getDecorCategory,
  getObjectFilterCategory,
  NON_DELETABLE_TYPES,
  radToDegNormalized,
  stopCanvasLeak,
  type DebugEditorOverlayProps,
  type LeftTabId,
  type ListFilter,
} from './editor/EditorSharedHelpers';
import { EditorSubtractionInspector } from './editor/EditorSubtractionInspector';
import { EditorTopToolbar } from './editor/EditorTopToolbar';

export const DebugEditorOverlay: React.FC<DebugEditorOverlayProps> = ({
  state,
  onExit,
  onSelectObject,
  onSelectSubtraction,
  onAddSubtraction,
  onUpdateSubtraction,
  onSelectArchBlock,
  onSelectWallSegment,
  onConvertWallSegment,
  onAddArchBlock,
  onUpdateArchBlock,
  onBakeCsg,
  onSaveAll,
  onSetGizmoMode,
  onSetSnap,
  onSetToggles,
  onUpdateTransform,
  onUpdateVariant,
  onUpdateCollider,
  onUpdateTrigger,
  onUpdateAiNoiseConfig,
  onSnapToFloor,
  onSnapToWall,
  onFocusSelected,
  onAddFromTemplate,
  onDuplicateSelected,
  onDeleteSelected,
  onExportJson,
  onImportJson,
  onResetToDefault,
  onUpdateSurfaceMaterial,
  onResetSurfaceMaterial,
  onResetAllSurfaceMaterials,
  onUploadSurfacePbr,
  getPbrAssetThumbnails,
  onPreviewSoundAsset,
  onStopPreviewSound,
}) => {
  const [leftOpen, setLeftOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1180 : false,
  );
  const [rightOpen, setRightOpen] = useState<boolean>(true);
  const [rightTab, setRightTab] = useState<'object' | 'textures'>('object');
  const [leftTab, setLeftTab] = useState<LeftTabId>('scene');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createModalBranch, setCreateModalBranch] = useState<string | null>(null);
  const [assetsSubTab, setAssetsSubTab] = useState<'textures' | 'sounds'>('textures');
  const [assetsSearch, setAssetsSearch] = useState('');
  const [activePreviewKey, setActivePreviewKey] = useState<SoundAssetKey | null>(null);
  const [copiedAssetStem, setCopiedAssetStem] = useState<string | null>(null);
  const [wallSearch, setWallSearch] = useState('');
  const [wallFloorFilter, setWallFloorFilter] = useState<'all' | 'upper' | 'basement'>('all');
  const [surfaceScopeRoom, setSurfaceScopeRoom] = useState<'global' | RoomGroupId>('global');
  const [surfaceChannel, setSurfaceChannel] = useState<SurfaceChannelKind>('wall');
  const [surfaceUploadError, setSurfaceUploadError] = useState<string | null>(null);
  const [surfaceUploadOkMsg, setSurfaceUploadOkMsg] = useState<string | null>(null);
  const [surfaceUploadingSlot, setSurfaceUploadingSlot] = useState<PbrSlotKey | null>(null);
  const [dragOverBulk, setDragOverBulk] = useState(false);
  const [dragOverSlot, setDragOverSlot] = useState<PbrSlotKey | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ListFilter>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [copiedFlash, setCopiedFlash] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const openCreateNode = (branch: string | null = null) => {
    setCreateModalBranch(branch);
    setCreateModalOpen(true);
  };
  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (state.selectedId) {
      setRightOpen(true);
      setRightTab('object');
    }
  }, [state.selectedId]);

  useEffect(() => {
    if (!state.selectedWallSegmentId) return;
    const seg = state.levelWallSegments.find((w) => w.id === state.selectedWallSegmentId);
    if (seg) {
      setSurfaceScopeRoom(seg.room);
      setSurfaceChannel('wall');
      setSurfaceUploadError(null);
      setRightOpen(true);
      setRightTab('object');
    }
  }, [state.selectedWallSegmentId, state.levelWallSegments]);

  useEffect(() => () => {
    onStopPreviewSound?.();
  }, [onStopPreviewSound]);

  useEffect(() => {
    if ((leftTab !== 'assets' || !leftOpen) && activePreviewKey) {
      onStopPreviewSound?.();
      setActivePreviewKey(null);
    }
  }, [leftTab, leftOpen, activePreviewKey, onStopPreviewSound]);

  const selected = state.selectedKind === 'object' ? state.selectedObject : null;
  const selectedSub = state.selectedKind === 'subtraction' ? state.selectedSubtraction : null;
  const selectedArch = state.selectedKind === 'arch' ? state.selectedArchBlock : null;
  const selectedWallSeg = useMemo(
    () =>
      state.selectedWallSegmentId
        ? state.levelWallSegments.find((w) => w.id === state.selectedWallSegmentId) ?? null
        : null,
    [state.selectedWallSegmentId, state.levelWallSegments],
  );

  const filteredObjects = useMemo(() => {
    if (categoryFilter === 'arch') return [];
    const q = search.trim().toLowerCase();
    return state.objects.filter((o) => {
      if (categoryFilter !== 'all' && getObjectFilterCategory(o.type, o.kind) !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.label.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        o.type.toLowerCase().includes(q) ||
        (o.bedStyle ?? '').toLowerCase().includes(q) ||
        (o.cabinetStyle ?? '').toLowerCase().includes(q) ||
        (o.decorStyle ?? '').toLowerCase().includes(q) ||
        (o.lootType ?? '').toLowerCase().includes(q)
      );
    });
  }, [state.objects, search, categoryFilter]);

  const archByGroup = useMemo(() => {
    if (categoryFilter !== 'all' && categoryFilter !== 'arch') {
      return { wall: [], floor: [], ceiling: [] };
    }
    const q = search.trim().toLowerCase();
    const match = (a: SceneArchBlockRecord) =>
      !q || a.label.toLowerCase().includes(q) || a.id.toLowerCase().includes(q);
    return {
      wall: state.archBlocks.filter((a) => a.group === 'wall' && match(a)),
      floor: state.archBlocks.filter((a) => a.group === 'floor' && match(a)),
      ceiling: state.archBlocks.filter((a) => a.group === 'ceiling' && match(a)),
    };
  }, [state.archBlocks, search, categoryFilter]);

  const objectsByGroup = useMemo(() => {
    const decorAll = filteredObjects.filter((o) => getObjectFilterCategory(o.type, o.kind) === 'decor');
    return {
      furniture: filteredObjects.filter((o) => getObjectFilterCategory(o.type, o.kind) === 'furniture'),
      cabinets: filteredObjects.filter((o) => getObjectFilterCategory(o.type, o.kind) === 'cabinets'),
      decorAll,
      decorFlora: decorAll.filter((o) => getDecorCategory(o.decorStyle) === 'flora'),
      decorMedtech: decorAll.filter((o) => getDecorCategory(o.decorStyle) === 'medtech'),
      decorEveryday: decorAll.filter((o) => getDecorCategory(o.decorStyle) === 'everyday'),
      doors: filteredObjects.filter((o) => getObjectFilterCategory(o.type, o.kind) === 'doors'),
      loot: filteredObjects.filter((o) => getObjectFilterCategory(o.type, o.kind) === 'loot'),
      ai: filteredObjects.filter((o) => getObjectFilterCategory(o.type, o.kind) === 'ai'),
    };
  }, [filteredObjects]);

  const anchorEntries = useMemo(() => {
    if (!selected?.anchors) return [];
    const pairs: { key: string; label: string; vec: { x: number; y: number; z: number } }[] = [];
    for (const [k, v] of Object.entries(selected.anchors)) {
      if (v && typeof v === 'object' && 'x' in v && k !== 'hingeOffset') {
        pairs.push({ key: k, label: ANCHOR_LABELS[k] ?? k, vec: v as { x: number; y: number; z: number } });
      }
    }
    return pairs;
  }, [selected]);

  const handleCopyJson = async () => {
    const json = onExportJson();
    try {
      await navigator.clipboard.writeText(json);
      setCopiedFlash(true);
      window.setTimeout(() => setCopiedFlash(false), 1800);
    } catch {
      setImportText(json);
      setImportError(null);
      setImportOpen(true);
    }
  };

  const handleDownloadJson = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scene-layout.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    const res = onImportJson(importText);
    if (!res.ok) {
      setImportError(res.error ?? 'Ошибка импорта JSON');
      return;
    }
    setImportError(null);
    setImportOpen(false);
    setImportText('');
  };

  const handleResetClick = () => {
    if (!resetArmed) {
      setResetArmed(true);
      window.setTimeout(() => setResetArmed(false), 3200);
      return;
    }
    setResetArmed(false);
    onResetToDefault();
  };

  const yawDeg = selected
    ? radToDegNormalized(selected.yaw || 0)
    : selectedSub
      ? radToDegNormalized(selectedSub.yaw || 0)
      : selectedArch
        ? radToDegNormalized(selectedArch.yaw || 0)
        : 0;
  const isDeletable = selected ? !NON_DELETABLE_TYPES.has(selected.type) : false;
  const isSpawnOrPatrol = selected ? selected.kind === 'spawn' || selected.kind === 'patrol' : false;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-30 flex flex-col justify-between text-xs text-zinc-100 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <EditorTopToolbar
        state={state}
        copiedFlash={copiedFlash}
        resetArmed={resetArmed}
        onSetGizmoMode={onSetGizmoMode}
        onSetSnap={onSetSnap}
        onSetToggles={onSetToggles}
        onAddArchBlock={onAddArchBlock}
        onAddSubtractionAndFocusTab={() => {
          onAddSubtraction();
          setLeftTab('subtractions');
        }}
        onBakeCsg={onBakeCsg}
        onSaveAll={onSaveAll}
        onCopyJson={() => void handleCopyJson()}
        onDownloadJson={handleDownloadJson}
        onOpenImport={() => {
          setImportError(null);
          setImportOpen(true);
        }}
        onResetClick={handleResetClick}
        onExit={onExit}
      />

      <div className="relative flex flex-1 items-start justify-between overflow-hidden p-2 gap-2">
        <div onPointerDown={stopCanvasLeak} onWheel={stopCanvasLeak} className="pointer-events-auto flex items-start gap-1 max-h-full">
          {leftOpen ? (
            <aside className={`flex max-h-[calc(100vh-92px-var(--tauri-bar-h,0px))] ${leftTab === 'assets' ? 'w-80' : 'w-[280px]'} flex-col rounded-lg border border-white/12 bg-[#090d0c]/95 shadow-2xl overflow-hidden transition-[width] duration-150`}>
              <div className="flex items-center justify-between border-b border-white/10 bg-[#0c1210] px-1.5 py-1 gap-1">
                <div className="flex items-center gap-0.5 min-w-0 overflow-x-auto">
                  {(
                    [
                      { id: 'scene' as LeftTabId, label: `Сцена (${state.objects.length})`, cls: 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/45' },
                      { id: 'walls' as LeftTabId, label: 'Стены', cls: 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40' },
                    ] as const
                  ).map((t) => (
                    <button key={t.id} type="button" onClick={(e) => { setLeftTab(t.id); blurControl(e); }} className={`rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${leftTab === t.id ? t.cls : 'text-zinc-400 hover:text-zinc-200'}`}>
                      {t.label}
                    </button>
                  ))}
                  <button type="button" onClick={(e) => { setLeftTab('subtractions'); blurControl(e); }} className={`flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${leftTab === 'subtractions' ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40' : 'text-zinc-400 hover:text-zinc-200'}`}>
                    <Scissors className="h-2.5 w-2.5" />
                    <span>({state.subtractions.length})</span>
                  </button>
                  <button type="button" onClick={(e) => { setLeftTab('ai'); blurControl(e); }} className={`rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${leftTab === 'ai' ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40' : 'text-zinc-400 hover:text-zinc-200'}`}>ИИ</button>
                  <button type="button" onClick={(e) => { setLeftTab('assets'); blurControl(e); }} className={`rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${leftTab === 'assets' ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40' : 'text-zinc-400 hover:text-zinc-200'}`}>Ассеты</button>
                </div>
                <button type="button" onClick={(e) => { setLeftOpen(false); blurControl(e); }} aria-label="Свернуть дерево сцены" className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 shrink-0">
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              {leftTab === 'scene' ? (
                <EditorLeftSceneTab
                  state={state} search={search} categoryFilter={categoryFilter} collapsedGroups={collapsedGroups}
                  filteredObjects={filteredObjects} archByGroup={archByGroup} objectsByGroup={objectsByGroup}
                  onChangeSearch={setSearch} onChangeFilter={setCategoryFilter} onToggleGroup={toggleGroup}
                  onOpenCreateNode={openCreateNode} onAddArchBlock={onAddArchBlock}
                  onSelectArchBlock={onSelectArchBlock} onSelectObject={onSelectObject} onFocusSelected={onFocusSelected}
                />
              ) : leftTab === 'subtractions' ? (
                <EditorLeftSubtractionsTab state={state} onAddSubtraction={onAddSubtraction} onSelectSubtraction={onSelectSubtraction} onFocusSelected={onFocusSelected} />
              ) : leftTab === 'ai' ? (
                <EditorLeftAiTab aiNoiseConfig={state.aiNoiseConfig} onUpdateAiNoiseConfig={onUpdateAiNoiseConfig} />
              ) : leftTab === 'walls' ? (
                <EditorLeftWallsTab
                  state={state} wallSearch={wallSearch} wallFloorFilter={wallFloorFilter} collapsedGroups={collapsedGroups}
                  surfaceScopeRoom={surfaceScopeRoom} surfaceChannel={surfaceChannel} rightTab={rightTab}
                  onChangeSearch={setWallSearch} onChangeFloorFilter={setWallFloorFilter} onToggleGroup={toggleGroup}
                  onAddArchBlock={onAddArchBlock} onSelectWallSegment={onSelectWallSegment} onSelectArchBlock={onSelectArchBlock}
                  onFocusSelected={onFocusSelected}
                  onOpenRoomTextures={(room) => { setSurfaceScopeRoom(room); setSurfaceChannel('wall'); setSurfaceUploadError(null); setRightOpen(true); setRightTab('textures'); }}
                  onOpenWallInspector={(room) => { setSurfaceScopeRoom(room); setSurfaceChannel('wall'); setRightOpen(true); setRightTab('object'); }}
                />
              ) : (
                <EditorLeftAssetsTab
                  assetsSubTab={assetsSubTab} assetsSearch={assetsSearch} activePreviewKey={activePreviewKey} copiedAssetStem={copiedAssetStem}
                  onChangeSubTab={setAssetsSubTab} onChangeSearch={setAssetsSearch}
                  onCopyStem={(stem) => { navigator.clipboard.writeText(stem); setCopiedAssetStem(stem); setTimeout(() => setCopiedAssetStem(null), 1500); }}
                  onTogglePreviewSound={(key, isPlaying) => {
                    if (isPlaying) { onStopPreviewSound?.(); setActivePreviewKey(null); }
                    else { onPreviewSoundAsset?.(key); setActivePreviewKey(key); }
                  }}
                />
              )}
            </aside>
          ) : (
            <button type="button" onClick={(e) => { setLeftOpen(true); blurControl(e); }} className="flex items-center gap-1 rounded-md border border-white/15 bg-[#090d0c]/90 px-2 py-1 text-[10px] font-medium text-zinc-200 hover:bg-zinc-900 shadow-lg">
              <ChevronRight className="h-3.5 w-3.5" />
              <span>Список ({state.objects.length})</span>
            </button>
          )}
        </div>

        <div onPointerDown={stopCanvasLeak} onWheel={stopCanvasLeak} className="pointer-events-auto flex items-start gap-1 max-h-full">
          {rightOpen ? (
            <aside className={`flex max-h-[calc(100vh-92px-var(--tauri-bar-h,0px))] ${rightTab === 'textures' ? 'w-[300px]' : 'w-[268px]'} flex-col rounded-lg border border-white/12 bg-[#090d0c]/95 shadow-2xl overflow-hidden transition-[width] duration-150`}>
              <div className="flex items-center justify-between border-b border-white/10 bg-[#0c1210] px-1.5 py-1 gap-1">
                <div className="flex items-center gap-1 min-w-0">
                  <button type="button" onClick={(e) => { setRightTab('object'); blurControl(e); }} className={`rounded px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${rightTab === 'object' ? 'bg-amber-500/20 text-amber-200 border border-amber-400/45' : 'text-zinc-400 hover:text-zinc-200'}`}>Объект</button>
                  <button type="button" onClick={(e) => { setRightTab('textures'); blurControl(e); }} className={`rounded px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${rightTab === 'textures' ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/45' : 'text-zinc-400 hover:text-zinc-200'}`}>Текстуры</button>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {(selected || selectedSub || selectedArch || selectedWallSeg) && (
                    <button type="button" onClick={(e) => { onSelectObject(null); onSelectWallSegment(null); blurControl(e); }} title="Снять выделение" className="rounded px-1.5 py-0.5 text-[10px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">Снять</button>
                  )}
                  <button type="button" onClick={(e) => { setRightOpen(false); blurControl(e); }} aria-label="Свернуть инспектор" className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
                    <PanelRightClose className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {rightTab === 'textures' ? (
                <EditorRightTexturesTab
                  state={state} selectedWallSeg={selectedWallSeg} surfaceScopeRoom={surfaceScopeRoom} surfaceChannel={surfaceChannel}
                  surfaceUploadError={surfaceUploadError} surfaceUploadOkMsg={surfaceUploadOkMsg} surfaceUploadingSlot={surfaceUploadingSlot}
                  dragOverBulk={dragOverBulk} dragOverSlot={dragOverSlot} onSetScopeRoom={setSurfaceScopeRoom} onSetChannel={setSurfaceChannel}
                  onSetUploadError={setSurfaceUploadError} onSetUploadOkMsg={setSurfaceUploadOkMsg} onSetUploadingSlot={setSurfaceUploadingSlot}
                  onSetDragOverBulk={setDragOverBulk} onSetDragOverSlot={setDragOverSlot} onConvertWallSegment={onConvertWallSegment}
                  onSelectWallSegment={onSelectWallSegment} onUpdateSurfaceMaterial={onUpdateSurfaceMaterial}
                  onResetSurfaceMaterial={onResetSurfaceMaterial} onResetAllSurfaceMaterials={onResetAllSurfaceMaterials}
                  onUploadSurfacePbr={onUploadSurfacePbr} getPbrAssetThumbnails={getPbrAssetThumbnails}
                />
              ) : selectedSub ? (
                <EditorSubtractionInspector state={state} selectedSub={selectedSub} yawDeg={yawDeg} onUpdateSubtraction={onUpdateSubtraction} onSnapToFloor={onSnapToFloor} onFocusSelected={onFocusSelected} onBakeCsg={onBakeCsg} onDuplicateSelected={onDuplicateSelected} onDeleteSelected={onDeleteSelected} />
              ) : selectedArch ? (
                <EditorArchBlockInspector selectedArch={selectedArch} yawDeg={yawDeg} onUpdateArchBlock={onUpdateArchBlock} onSnapToFloor={onSnapToFloor} onFocusSelected={onFocusSelected} onDuplicateSelected={onDuplicateSelected} onDeleteSelected={onDeleteSelected} />
              ) : selected ? (
                <EditorRightObjectInspector
                  selected={selected} yawDeg={yawDeg} isDeletable={isDeletable} isSpawnOrPatrol={isSpawnOrPatrol} anchorEntries={anchorEntries}
                  onSnapToFloor={onSnapToFloor} onSnapToWall={onSnapToWall} onFocusSelected={onFocusSelected} onUpdateTransform={onUpdateTransform}
                  onUpdateVariant={onUpdateVariant} onUpdateCollider={onUpdateCollider} onUpdateTrigger={onUpdateTrigger}
                  onDuplicateSelected={onDuplicateSelected} onDeleteSelected={onDeleteSelected}
                />
              ) : selectedWallSeg ? (
                <EditorLevelWallInspector
                  selectedWallSeg={selectedWallSeg} onConvertWallSegment={onConvertWallSegment} onSelectWallSegment={onSelectWallSegment}
                  onJumpToWallTexture={(room) => { setSurfaceScopeRoom(room); setSurfaceChannel('wall'); setRightTab('textures'); }}
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-4 text-center space-y-2.5">
                  <div className="text-[10px] text-zinc-400 leading-relaxed">
                    Выберите объект, дверь, шкаф или блок на сцене (ЛКМ), либо переключитесь во вкладку{' '}
                    <span className="text-cyan-300 font-medium">Текстуры</span> для настройки PBR-материалов.
                  </div>
                  <button type="button" onClick={(e) => { setRightTab('textures'); blurControl(e); }} className="rounded border border-cyan-500/50 bg-cyan-950/70 px-3 py-1 text-[10px] font-semibold text-cyan-100 hover:bg-cyan-900">
                    Открыть «Текстуры (D&D)»
                  </button>
                </div>
              )}
            </aside>
          ) : (
            <button type="button" onClick={(e) => { setRightOpen(true); blurControl(e); }} className="flex items-center gap-1 rounded-md border border-amber-400/40 bg-[#090d0c]/90 px-2 py-1 text-[10px] font-medium text-amber-200 hover:bg-zinc-900 shadow-lg">
              <PanelRightOpen className="h-3.5 w-3.5" />
              <span>Инспектор</span>
            </button>
          )}
        </div>
      </div>

      <div className="pointer-events-none flex flex-col items-center gap-1 pb-2 px-3">
        {(state.statusToast || state.dirty || state.csgDirty) && (
          <div className="rounded border border-white/15 bg-[#090d0c]/92 px-2.5 py-0.5 text-[10px] font-medium text-amber-200 shadow-lg">
            {state.statusToast ?? (state.csgDirty ? 'CSG не запечено в коллизию — нажмите «Запечь» или [Ctrl+S]' : 'Есть несохранённые изменения — [Ctrl+S]')}
          </div>
        )}
        <div className="rounded border border-white/10 bg-[#090d0c]/85 px-2.5 py-0.5 text-[10px] text-zinc-400 shadow">
          <span className="text-zinc-200 font-medium">ПКМ + мышь</span> обзор ·{' '}
          <span className="text-zinc-200 font-medium">Колёсико</span> ближе/дальше ·{' '}
          <span className="text-zinc-200 font-medium">WASD + E/Q (Space/C)</span> полёт ·{' '}
          <span className="text-zinc-200 font-medium">Shift</span> быстро ·{' '}
          <span className="text-zinc-200 font-medium">ЛКМ</span> выбор/гизмо ·{' '}
          <span className="text-emerald-300 font-medium">Ctrl+S</span> сохранить
        </div>
      </div>

      <EditorImportJsonModal
        open={importOpen} importText={importText} importError={importError}
        onChangeText={setImportText} onClearError={() => setImportError(null)}
        onClose={() => setImportOpen(false)} onSubmit={handleImportSubmit}
      />
      <GodotCreateNodeModal
        open={createModalOpen} initialBranch={createModalBranch} onClose={() => setCreateModalOpen(false)}
        onCreate={(type, templateId, variantOverride) => onAddFromTemplate(type, templateId, variantOverride)}
      />
    </div>
  );
};
