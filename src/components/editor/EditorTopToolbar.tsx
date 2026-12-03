import React from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Hammer,
  Layers,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Scaling,
  Scissors,
  Snowflake,
  Sun,
  UserX,
  Wind,
} from 'lucide-react';
import type {
  DebugEditorState,
  EditorGizmoMode,
  EditorSnapSettings,
  SceneArchGroup,
} from '../../types/editor';
import { blurControl, stopCanvasLeak } from './EditorSharedHelpers';

interface EditorTopToolbarProps {
  state: DebugEditorState;
  copiedFlash: boolean;
  resetArmed: boolean;
  onSetGizmoMode: (mode: EditorGizmoMode) => void;
  onSetSnap: (partial: Partial<EditorSnapSettings>) => void;
  onSetToggles: (partial: {
    noclip?: boolean;
    freezeEnemy?: boolean;
    brightLight?: boolean;
    showHelpers?: boolean;
  }) => void;
  onAddArchBlock: (group: SceneArchGroup) => void;
  onAddSubtractionAndFocusTab: () => void;
  onBakeCsg: () => void;
  onSaveAll: () => void;
  onCopyJson: () => void;
  onDownloadJson: () => void;
  onOpenImport: () => void;
  onResetClick: () => void;
  onExit: () => void;
}

export const EditorTopToolbar: React.FC<EditorTopToolbarProps> = ({
  state,
  copiedFlash,
  resetArmed,
  onSetGizmoMode,
  onSetSnap,
  onSetToggles,
  onAddArchBlock,
  onAddSubtractionAndFocusTab,
  onBakeCsg,
  onSaveAll,
  onCopyJson,
  onDownloadJson,
  onOpenImport,
  onResetClick,
  onExit,
}) => (
  <header
    onPointerDown={stopCanvasLeak}
    onWheel={stopCanvasLeak}
    className="pointer-events-auto flex h-10 items-center justify-between gap-2 overflow-x-auto border-b border-white/12 bg-[#090d0c]/95 px-2.5 shadow-xl"
  >
    <div className="flex items-center gap-1.5 shrink-0">
      <div className="flex items-center gap-1 rounded border border-amber-500/35 bg-amber-950/50 px-1.5 py-0.5">
        <Layers className="h-3.5 w-3.5 text-amber-300 shrink-0" />
        <span className="font-semibold text-[10px] tracking-wide text-amber-200 whitespace-nowrap">
          РЕДАКТОР
        </span>
        <span className="font-mono-tech rounded bg-black/50 px-1 py-0.5 text-[9px] text-zinc-300 whitespace-nowrap">
          {state.layoutSource === 'localStorage'
            ? 'saved'
            : state.layoutSource === 'imported'
              ? 'JSON'
              : 'def'}
        </span>
      </div>

      <div className="flex items-center rounded border border-white/12 bg-zinc-950 p-0.5">
        <button
          type="button"
          onClick={(e) => {
            onSetGizmoMode('translate');
            blurControl(e);
          }}
          title="Перемещение [G]"
          className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
            state.gizmoMode === 'translate'
              ? 'bg-amber-500 text-zinc-950 font-semibold'
              : 'text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <Move className="h-3 w-3" />
          <span>Поз [G]</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            onSetGizmoMode('rotate');
            blurControl(e);
          }}
          title="Поворот по Yaw [R]"
          className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
            state.gizmoMode === 'rotate'
              ? 'bg-amber-500 text-zinc-950 font-semibold'
              : 'text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <RotateCw className="h-3 w-3" />
          <span>Повор [R]</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            onSetGizmoMode('scale');
            blurControl(e);
          }}
          title="Масштаб [T]"
          className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
            state.gizmoMode === 'scale'
              ? 'bg-amber-500 text-zinc-950 font-semibold'
              : 'text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <Scaling className="h-3 w-3" />
          <span>Разм [T]</span>
        </button>
      </div>

      <div className="flex items-center gap-1 rounded border border-white/12 bg-zinc-950 px-1.5 py-0.5">
        <select
          aria-label="Шаг сетки"
          value={state.snap.gridStep === null ? 'off' : String(state.snap.gridStep)}
          onChange={(e) => {
            onSetSnap({ gridStep: e.target.value === 'off' ? null : Number(e.target.value) });
            blurControl(e);
          }}
          className="font-mono-tech rounded border border-white/10 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
        >
          <option value="off">Сетка: Выкл</option>
          <option value="0.1">0.1м</option>
          <option value="0.25">0.25м</option>
          <option value="0.5">0.5м</option>
          <option value="1">1.0м</option>
        </select>

        <select
          aria-label="Шаг угла"
          value={state.snap.angleStepDeg === null ? 'off' : String(state.snap.angleStepDeg)}
          onChange={(e) => {
            onSetSnap({
              angleStepDeg: e.target.value === 'off' ? null : Number(e.target.value),
            });
            blurControl(e);
          }}
          className="font-mono-tech rounded border border-white/10 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
        >
          <option value="off">Угол: Выкл</option>
          <option value="15">15°</option>
          <option value="45">45°</option>
          <option value="90">90°</option>
        </select>

        <button
          type="button"
          onClick={(e) => {
            onSetSnap({ autoFloor: !state.snap.autoFloor });
            blurControl(e);
          }}
          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
            state.snap.autoFloor
              ? 'border-emerald-400/60 bg-emerald-950/75 text-emerald-200'
              : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Пол
        </button>
      </div>
    </div>

    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={(e) => {
          onSetToggles({ noclip: !state.noclip });
          blurControl(e);
        }}
        title="Свободный полёт сквозь стены [WASD + E/Q или Space/C]"
        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
          state.noclip
            ? 'border-sky-400/60 bg-sky-950/70 text-sky-200'
            : 'border-white/12 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <Wind className="h-3 w-3" />
        <span>{state.noclip ? 'Полёт' : 'Пешком'}</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          onSetToggles({ freezeEnemy: !state.freezeEnemy });
          blurControl(e);
        }}
        title="Заморозить ИИ Доктора"
        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
          state.freezeEnemy
            ? 'border-indigo-400/60 bg-indigo-950/70 text-indigo-200'
            : 'border-red-400/50 bg-red-950/60 text-red-200'
        }`}
      >
        {state.freezeEnemy ? <Snowflake className="h-3 w-3" /> : <UserX className="h-3 w-3" />}
        <span>{state.freezeEnemy ? 'ИИ: Стоп' : 'ИИ: Вкл'}</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          onSetToggles({ brightLight: !state.brightLight });
          blurControl(e);
        }}
        title="Яркий рабочий свет без тумана"
        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
          state.brightLight
            ? 'border-amber-400/60 bg-amber-950/70 text-amber-200'
            : 'border-white/12 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <Sun className="h-3 w-3" />
        <span>Свет</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          onSetToggles({ showHelpers: !state.showHelpers });
          blurControl(e);
        }}
        title="Коллизии и триггеры"
        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
          state.showHelpers
            ? 'border-emerald-400/60 bg-emerald-950/70 text-emerald-200'
            : 'border-white/12 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
        }`}
      >
        {state.showHelpers ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
        <span>Рамки</span>
      </button>

      <div className="h-4 w-px bg-white/15 mx-0.5" />

      <button
        type="button"
        onClick={(e) => {
          onAddArchBlock('wall');
          blurControl(e);
        }}
        title="Добавить стену перед камерой"
        className="flex items-center gap-0.5 rounded border border-cyan-500/50 bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-medium text-cyan-100 hover:bg-cyan-900 whitespace-nowrap shrink-0"
      >
        <Plus className="h-2.5 w-2.5 text-cyan-300" />
        <span>Стена</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          onAddArchBlock('floor');
          blurControl(e);
        }}
        title="Добавить плиту пола перед камерой"
        className="flex items-center gap-0.5 rounded border border-cyan-500/50 bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-medium text-cyan-100 hover:bg-cyan-900 whitespace-nowrap shrink-0"
      >
        <Plus className="h-2.5 w-2.5 text-cyan-300" />
        <span>Пол</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          onAddArchBlock('ceiling');
          blurControl(e);
        }}
        title="Добавить плиту потолка перед камерой"
        className="flex items-center gap-0.5 rounded border border-cyan-500/50 bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-medium text-cyan-100 hover:bg-cyan-900 whitespace-nowrap shrink-0"
      >
        <Plus className="h-2.5 w-2.5 text-cyan-300" />
        <span>Потолок</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          onAddSubtractionAndFocusTab();
          blurControl(e);
        }}
        title="Добавить CSG-вырез перед камерой"
        className="flex items-center gap-1 rounded border border-rose-400/60 bg-rose-950/75 px-2 py-0.5 text-[10px] font-semibold text-rose-100 hover:bg-rose-900 whitespace-nowrap shrink-0"
      >
        <Scissors className="h-3 w-3 text-rose-300" />
        <span>+ Вырез</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          onBakeCsg();
          blurControl(e);
        }}
        title="Запечь геометрию вырезов в коллизию и навигацию ИИ"
        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
          state.csgDirty
            ? 'border-amber-400 bg-amber-500/25 text-amber-100 font-semibold hover:bg-amber-500/35'
            : 'border-white/15 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
        }`}
      >
        <Hammer className="h-3 w-3 text-amber-300" />
        <span>{state.csgDirty ? 'Запечь*' : 'Запечь'}</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          onSaveAll();
          blurControl(e);
        }}
        title="Запечь CSG и массово сохранить [Ctrl+S]"
        className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
          state.dirty || state.csgDirty
            ? 'border-emerald-400 bg-emerald-600 text-zinc-950 hover:bg-emerald-500'
            : 'border-emerald-500/50 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900/80'
        }`}
      >
        <Save className="h-3 w-3" />
        <span>Сохранить</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          onCopyJson();
          blurControl(e);
        }}
        title="Копировать JSON в буфер"
        className="flex items-center gap-1 rounded border border-white/15 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-200 hover:bg-zinc-800 whitespace-nowrap shrink-0"
      >
        {copiedFlash ? (
          <Check className="h-3 w-3 text-emerald-400" />
        ) : (
          <Copy className="h-3 w-3 text-zinc-400" />
        )}
        <span>{copiedFlash ? 'Ок' : 'JSON'}</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          onDownloadJson();
          blurControl(e);
        }}
        title="Скачать scene-layout.json"
        className="flex items-center gap-1 rounded border border-white/15 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-200 hover:bg-zinc-800 whitespace-nowrap shrink-0"
      >
        <Download className="h-3 w-3 text-zinc-400" />
      </button>

      <button
        type="button"
        onClick={(e) => {
          onOpenImport();
          blurControl(e);
        }}
        title="Импорт JSON"
        className="flex items-center gap-1 rounded border border-white/15 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-200 hover:bg-zinc-800 whitespace-nowrap shrink-0"
      >
        <FileUp className="h-3 w-3 text-zinc-400" />
      </button>

      <button
        type="button"
        onClick={(e) => {
          onResetClick();
          blurControl(e);
        }}
        title="Сбросить раскладку к дефолтной"
        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
          resetArmed
            ? 'border-red-400 bg-red-700 text-white'
            : 'border-white/15 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
        }`}
      >
        <RotateCcw className="h-3 w-3" />
        {resetArmed && <span>Точно?</span>}
      </button>

      <button
        type="button"
        onClick={(e) => {
          onExit();
          blurControl(e);
        }}
        className="flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-950/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 hover:bg-emerald-900 whitespace-nowrap shrink-0"
      >
        <span>Выход [F2]</span>
      </button>
    </div>
  </header>
);
