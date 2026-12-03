import React from 'react';
import { ArrowDownToLine, Copy, Hammer, LocateFixed, Trash2 } from 'lucide-react';
import type { DebugEditorState, SceneSubtractionRecord } from '../../types/editor';
import { blurControl, degToRad, formatNumInput } from './EditorSharedHelpers';

interface EditorSubtractionInspectorProps {
  state: DebugEditorState;
  selectedSub: SceneSubtractionRecord;
  yawDeg: number;
  onUpdateSubtraction: (partial: Partial<Omit<SceneSubtractionRecord, 'id'>>) => void;
  onSnapToFloor: () => void;
  onFocusSelected: () => void;
  onBakeCsg: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
}

export const EditorSubtractionInspector: React.FC<EditorSubtractionInspectorProps> = ({
  state,
  selectedSub,
  yawDeg,
  onUpdateSubtraction,
  onSnapToFloor,
  onFocusSelected,
  onBakeCsg,
  onDuplicateSelected,
  onDeleteSelected,
}) => (
  <div className="flex-1 overflow-y-auto p-2 space-y-2">
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-1 text-[9px] text-zinc-400">
        <span className="font-mono-tech truncate">{selectedSub.id}</span>
        <span className="font-mono-tech rounded border border-rose-400/40 bg-rose-950/60 px-1 py-0.5 text-rose-200 shrink-0">
          {state.lastCsgMs.toFixed(1)} мс
        </span>
      </div>
      <input
        type="text"
        value={selectedSub.label}
        onChange={(e) => onUpdateSubtraction({ label: e.target.value })}
        className="w-full rounded border border-white/12 bg-zinc-950 px-2 py-1 text-[10px] font-medium text-zinc-100 outline-none focus:border-rose-400/60"
      />
    </div>

    <div className="grid grid-cols-3 gap-1">
      <button
        type="button"
        onClick={(e) => {
          onSnapToFloor();
          blurControl(e);
        }}
        className="flex items-center justify-center gap-1 rounded border border-white/12 bg-zinc-900 px-1 py-1 text-[10px] text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
      >
        <ArrowDownToLine className="h-3 w-3 text-emerald-400" />
        <span>К полу</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          onFocusSelected();
          blurControl(e);
        }}
        title="Подлететь [F]"
        className="flex items-center justify-center gap-1 rounded border border-white/12 bg-zinc-900 px-1 py-1 text-[10px] text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
      >
        <LocateFixed className="h-3 w-3 text-sky-400" />
        <span>Фокус</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          onBakeCsg();
          blurControl(e);
        }}
        className={`flex items-center justify-center gap-1 rounded border px-1 py-1 text-[10px] font-semibold whitespace-nowrap ${
          state.csgDirty
            ? 'border-amber-400 bg-amber-500 text-zinc-950 hover:bg-amber-400'
            : 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70'
        }`}
      >
        <Hammer className="h-3 w-3" />
        <span>{state.csgDirty ? 'Запечь*' : 'Готово'}</span>
      </button>
    </div>

    <div className="grid grid-cols-2 gap-1">
      <button
        type="button"
        onClick={(e) => {
          onUpdateSubtraction({ sizeX: 1.8, sizeY: 2.35, sizeZ: 3.4 });
          blurControl(e);
        }}
        className="rounded border border-white/10 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-200 hover:bg-zinc-800"
      >
        Дверь (1.8×2.35)
      </button>
      <button
        type="button"
        onClick={(e) => {
          onUpdateSubtraction({ sizeX: 2.8, sizeY: 2.65, sizeZ: 3.4 });
          blurControl(e);
        }}
        className="rounded border border-white/10 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-200 hover:bg-zinc-800"
      >
        Проход (2.8×2.65)
      </button>
      <button
        type="button"
        onClick={(e) => {
          onUpdateSubtraction({ sizeX: 1.5, sizeY: 1.15, sizeZ: 1.4 });
          blurControl(e);
        }}
        className="rounded border border-white/10 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-200 hover:bg-zinc-800"
      >
        Окно (1.5×1.15)
      </button>
      <button
        type="button"
        onClick={(e) => {
          onUpdateSubtraction({ sizeX: 2.2, sizeY: 1.4, sizeZ: 2.2 });
          blurControl(e);
        }}
        className="rounded border border-white/10 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-200 hover:bg-zinc-800"
      >
        Люк (2.2×1.4)
      </button>
    </div>

    <div className="space-y-1.5 rounded border border-rose-500/30 bg-zinc-950/75 p-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-rose-300">
        Размер (м)
      </div>
      {(
        [
          { key: 'sizeX', label: 'W', val: selectedSub.sizeX, min: 0.25, max: 12 },
          { key: 'sizeY', label: 'H', val: selectedSub.sizeY, min: 0.25, max: 6 },
          { key: 'sizeZ', label: 'D', val: selectedSub.sizeZ, min: 0.25, max: 12 },
        ] as const
      ).map((dim) => (
        <div key={dim.key} className="space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] text-zinc-300">{dim.label}</span>
            <input
              type="number"
              min={dim.min}
              max={dim.max}
              step="0.05"
              value={formatNumInput(dim.val, 2)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) onUpdateSubtraction({ [dim.key]: v });
              }}
              className="font-mono-tech tabular-nums w-14 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 text-right outline-none"
            />
          </div>
          <input
            type="range"
            min={dim.min}
            max={dim.max}
            step="0.05"
            value={dim.val}
            onChange={(e) => onUpdateSubtraction({ [dim.key]: Number(e.target.value) })}
            onPointerUp={blurControl}
            onMouseUp={blurControl}
            className="w-full accent-rose-400 cursor-pointer"
          />
        </div>
      ))}
    </div>

    <div className="space-y-1.5 rounded border border-white/10 bg-zinc-950/70 p-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
        Позиция (м)
      </div>
      {(
        [
          { axis: 'x', label: 'X', val: selectedSub.x, min: 0, max: 66, color: 'text-red-400' },
          { axis: 'y', label: 'Y', val: selectedSub.y, min: -4.5, max: 5.5, color: 'text-emerald-400' },
          { axis: 'z', label: 'Z', val: selectedSub.z, min: 0, max: 72, color: 'text-sky-400' },
        ] as const
      ).map((row) => (
        <div key={row.axis} className="space-y-0.5">
          <div className="flex items-center gap-1">
            <span className={`font-mono-tech w-3 text-[10px] font-bold ${row.color}`}>{row.label}</span>
            <button
              type="button"
              onClick={(e) => {
                onUpdateSubtraction({ [row.axis]: row.val - 0.1 });
                blurControl(e);
              }}
              className="rounded border border-white/10 bg-zinc-900 px-1 py-0.5 font-mono-tech text-[9px] text-zinc-300 hover:bg-zinc-800"
            >
              -0.1
            </button>
            <input
              type="number"
              step="0.05"
              value={formatNumInput(row.val, 3)}
              onChange={(e) => {
                const num = Number(e.target.value);
                if (Number.isFinite(num)) onUpdateSubtraction({ [row.axis]: num });
              }}
              className="font-mono-tech tabular-nums min-w-0 flex-1 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none focus:border-rose-400/60"
            />
            <button
              type="button"
              onClick={(e) => {
                onUpdateSubtraction({ [row.axis]: row.val + 0.1 });
                blurControl(e);
              }}
              className="rounded border border-white/10 bg-zinc-900 px-1 py-0.5 font-mono-tech text-[9px] text-zinc-300 hover:bg-zinc-800"
            >
              +0.1
            </button>
          </div>
          <input
            type="range"
            min={row.min}
            max={row.max}
            step="0.05"
            value={Math.max(row.min, Math.min(row.max, row.val))}
            onChange={(e) => onUpdateSubtraction({ [row.axis]: Number(e.target.value) })}
            onPointerUp={blurControl}
            onMouseUp={blurControl}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </div>
      ))}
    </div>

    <div className="space-y-1 rounded border border-white/10 bg-zinc-950/70 p-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
          Поворот (Yaw)
        </span>
        <span className="font-mono-tech tabular-nums text-[10px] text-amber-300">{yawDeg}°</span>
      </div>
      <input
        type="range"
        min="0"
        max="360"
        step="1"
        value={yawDeg}
        onChange={(e) => onUpdateSubtraction({ yaw: degToRad(Number(e.target.value)) })}
        onPointerUp={blurControl}
        onMouseUp={blurControl}
        className="w-full accent-amber-400 cursor-pointer"
      />
      <div className="flex items-center gap-1">
        {[0, 45, 90, 180, 270].map((d) => (
          <button
            key={d}
            type="button"
            onClick={(e) => {
              onUpdateSubtraction({ yaw: degToRad(d) });
              blurControl(e);
            }}
            className="font-mono-tech flex-1 rounded border border-white/10 bg-zinc-900 py-0.5 text-[9px] text-zinc-300 hover:bg-zinc-800"
          >
            {d}°
          </button>
        ))}
      </div>
    </div>

    <div className="space-y-1 rounded border border-white/10 bg-zinc-950/70 p-1.5">
      <label className="flex items-center gap-1.5 text-[10px] text-zinc-200 cursor-pointer">
        <input
          type="checkbox"
          checked={selectedSub.enabled}
          onChange={(e) => {
            onUpdateSubtraction({ enabled: e.target.checked });
            blurControl(e);
          }}
          className="accent-rose-400"
        />
        <span>Вырез активен</span>
      </label>
      <label className="flex items-center gap-1.5 text-[10px] text-zinc-200 cursor-pointer">
        <input
          type="checkbox"
          checked={selectedSub.carveCollision}
          onChange={(e) => {
            onUpdateSubtraction({ carveCollision: e.target.checked });
            blurControl(e);
          }}
          className="accent-amber-400"
        />
        <span>Вырезать коллизию и путь ИИ</span>
      </label>
    </div>

    <div className="flex items-center gap-1.5 pt-0.5">
      <button
        type="button"
        onClick={(e) => {
          onDuplicateSelected();
          blurControl(e);
        }}
        className="flex flex-1 items-center justify-center gap-1 rounded border border-white/15 bg-zinc-900 px-2 py-1 text-[10px] font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
      >
        <Copy className="h-3 w-3 text-sky-400" />
        <span>Дубль</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          onDeleteSelected();
          blurControl(e);
        }}
        className="flex flex-1 items-center justify-center gap-1 rounded border border-red-500/45 bg-red-950/55 px-2 py-1 text-[10px] font-medium text-red-200 hover:bg-red-900/60 whitespace-nowrap"
      >
        <Trash2 className="h-3 w-3" />
        <span>Удалить</span>
      </button>
    </div>
  </div>
);
