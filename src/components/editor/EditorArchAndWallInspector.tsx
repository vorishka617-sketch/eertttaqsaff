import React from 'react';
import { ArrowDownToLine, Copy, LocateFixed, Scissors, Trash2 } from 'lucide-react';
import type {
  LevelWallSegmentSummary,
  RoomGroupId,
  SceneArchBlockRecord,
  SceneArchMaterial,
} from '../../types/editor';
import { blurControl, degToRad, formatNumInput } from './EditorSharedHelpers';

interface EditorArchBlockInspectorProps {
  selectedArch: SceneArchBlockRecord;
  yawDeg: number;
  onUpdateArchBlock: (partial: Partial<Omit<SceneArchBlockRecord, 'id' | 'group'>>) => void;
  onSnapToFloor: () => void;
  onFocusSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
}

export const EditorArchBlockInspector: React.FC<EditorArchBlockInspectorProps> = ({
  selectedArch,
  yawDeg,
  onUpdateArchBlock,
  onSnapToFloor,
  onFocusSelected,
  onDuplicateSelected,
  onDeleteSelected,
}) => (
  <div className="flex-1 overflow-y-auto p-2 space-y-2">
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-1 text-[9px] text-zinc-400">
        <span className="font-mono-tech truncate">{selectedArch.id}</span>
        <span className="rounded border border-cyan-500/40 bg-cyan-950/60 px-1 py-0.5 text-cyan-200 shrink-0">
          {selectedArch.group}
        </span>
      </div>
      <input
        type="text"
        value={selectedArch.label}
        onChange={(e) => onUpdateArchBlock({ label: e.target.value })}
        className="w-full rounded border border-white/12 bg-zinc-950 px-2 py-1 text-[10px] font-medium text-zinc-100 outline-none focus:border-cyan-400/60"
      />
    </div>

    <div className="grid grid-cols-2 gap-1">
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
    </div>

    <div className="space-y-1.5 rounded border border-cyan-500/30 bg-zinc-950/75 p-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-cyan-300">
        Габариты блока (м)
      </div>
      {(
        [
          { key: 'sizeX', label: 'W (X)', val: selectedArch.sizeX, min: 0.1, max: 24 },
          { key: 'sizeY', label: 'H (Y)', val: selectedArch.sizeY, min: 0.1, max: 8 },
          { key: 'sizeZ', label: 'D (Z)', val: selectedArch.sizeZ, min: 0.1, max: 24 },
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
                if (Number.isFinite(v)) onUpdateArchBlock({ [dim.key]: v });
              }}
              className="font-mono-tech tabular-nums w-14 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 text-right outline-none"
            />
          </div>
          <input
            type="range"
            min={dim.min}
            max={dim.max}
            step="0.05"
            value={Math.min(dim.max, Math.max(dim.min, dim.val))}
            onChange={(e) => onUpdateArchBlock({ [dim.key]: Number(e.target.value) })}
            onPointerUp={blurControl}
            onMouseUp={blurControl}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </div>
      ))}
    </div>

    <div className="space-y-1 rounded border border-white/10 bg-zinc-950/70 p-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
        Позиция (м)
      </div>
      {(
        [
          { axis: 'x', label: 'X', val: selectedArch.x, color: 'text-red-400' },
          { axis: 'y', label: 'Y', val: selectedArch.y, color: 'text-emerald-400' },
          { axis: 'z', label: 'Z', val: selectedArch.z, color: 'text-sky-400' },
        ] as const
      ).map((row) => (
        <div key={row.axis} className="flex items-center gap-1">
          <span className={`font-mono-tech w-3 text-[10px] font-bold ${row.color}`}>{row.label}</span>
          <button
            type="button"
            onClick={(e) => {
              onUpdateArchBlock({ [row.axis]: row.val - 0.1 });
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
              if (Number.isFinite(num)) onUpdateArchBlock({ [row.axis]: num });
            }}
            className="font-mono-tech tabular-nums min-w-0 flex-1 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none focus:border-cyan-400/60"
          />
          <button
            type="button"
            onClick={(e) => {
              onUpdateArchBlock({ [row.axis]: row.val + 0.1 });
              blurControl(e);
            }}
            className="rounded border border-white/10 bg-zinc-900 px-1 py-0.5 font-mono-tech text-[9px] text-zinc-300 hover:bg-zinc-800"
          >
            +0.1
          </button>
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
        onChange={(e) => onUpdateArchBlock({ yaw: degToRad(Number(e.target.value)) })}
        onPointerUp={blurControl}
        onMouseUp={blurControl}
        className="w-full accent-amber-400 cursor-pointer"
      />
      <div className="flex items-center gap-1">
        {[0, 90, 180, 270].map((d) => (
          <button
            key={d}
            type="button"
            onClick={(e) => {
              onUpdateArchBlock({ yaw: degToRad(d) });
              blurControl(e);
            }}
            className="font-mono-tech flex-1 rounded border border-white/10 bg-zinc-900 py-0.5 text-[9px] text-zinc-300 hover:bg-zinc-800"
          >
            {d}°
          </button>
        ))}
      </div>
    </div>

    <div className="space-y-1.5 rounded border border-white/10 bg-zinc-950/70 p-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
        Текстура и коллизия
      </div>
      <select
        aria-label="Материал блока"
        value={selectedArch.material}
        onChange={(e) => {
          onUpdateArchBlock({ material: e.target.value as SceneArchMaterial });
          blurControl(e);
        }}
        className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
      >
        <option value="upper_wall">Стена (Верх. этаж)</option>
        <option value="basement_wall">Стена (Подвал)</option>
        <option value="upper_floor">Пол (Плитка этажа)</option>
        <option value="basement_floor">Пол (Сырой бетон подвала)</option>
        <option value="ceiling">Потолок (Акуст. плиты)</option>
        <option value="partition">Перегородка (Крашеная)</option>
      </select>
      {selectedArch.group === 'wall' && (
        <label className="flex items-center gap-1.5 text-[10px] text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={selectedArch.collide}
            onChange={(e) => {
              onUpdateArchBlock({ collide: e.target.checked });
              blurControl(e);
            }}
            className="accent-cyan-400"
          />
          <span>Твёрдая коллизия (OBB)</span>
        </label>
      )}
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

interface EditorLevelWallInspectorProps {
  selectedWallSeg: LevelWallSegmentSummary;
  onConvertWallSegment: (segmentId?: string | null) => void;
  onSelectWallSegment: (segmentId: string | null, focus?: boolean) => void;
  onJumpToWallTexture: (room: RoomGroupId) => void;
}

export const EditorLevelWallInspector: React.FC<EditorLevelWallInspectorProps> = ({
  selectedWallSeg,
  onConvertWallSegment,
  onSelectWallSegment,
  onJumpToWallTexture,
}) => (
  <div className="flex-1 overflow-y-auto p-2 space-y-2">
    <div className="rounded border border-cyan-400/50 bg-cyan-950/35 p-2 space-y-1.5">
      <div className="flex items-center justify-between gap-1 text-[9px] text-cyan-300">
        <span className="font-mono-tech truncate">{selectedWallSeg.id}</span>
        <span className="rounded border border-cyan-400/40 bg-cyan-900/50 px-1 py-0.5 shrink-0">
          {selectedWallSeg.tier === 'basement'
            ? 'Подвал'
            : selectedWallSeg.tier === 'shared'
              ? 'Шахта'
              : 'Этаж'}
        </span>
      </div>
      <div className="text-[11px] font-semibold text-zinc-100">{selectedWallSeg.label}</div>
      <div className="font-mono-tech tabular-nums text-[9px] text-zinc-400">
        Размер: {selectedWallSeg.sizeX.toFixed(1)} × {selectedWallSeg.sizeY.toFixed(1)} ×{' '}
        {selectedWallSeg.sizeZ.toFixed(1)} м ({selectedWallSeg.cellsCount} кл.)
      </div>
      <div className="font-mono-tech tabular-nums text-[9px] text-zinc-400">
        Центр: X {selectedWallSeg.x.toFixed(2)}, Y {selectedWallSeg.y.toFixed(2)}, Z{' '}
        {selectedWallSeg.z.toFixed(2)}
      </div>
      <div className="rounded border border-amber-500/25 bg-amber-950/30 px-1.5 py-1 text-[9px] text-amber-200/90 leading-snug">
        Статическая стена карты. Переведите её в двигаемый блок, чтобы перемещать гизмо [G/R/S] с пересчётом CSG и коллизий.
      </div>
    </div>
    <button
      type="button"
      onClick={(e) => {
        onConvertWallSegment(selectedWallSeg.id);
        blurControl(e);
      }}
      className="flex w-full items-center justify-center gap-1.5 rounded border border-amber-400/60 bg-amber-950/75 px-2.5 py-1.5 text-[10px] font-semibold text-amber-100 hover:bg-amber-900"
    >
      <Scissors className="h-3.5 w-3.5 text-amber-300" />
      <span>Конвертировать в двигаемый блок</span>
    </button>
    <div className="grid grid-cols-2 gap-1">
      <button
        type="button"
        onClick={(e) => {
          onSelectWallSegment(selectedWallSeg.id, true);
          blurControl(e);
        }}
        className="flex items-center justify-center gap-1 rounded border border-white/15 bg-zinc-900 px-2 py-1 text-[10px] font-medium text-zinc-200 hover:bg-zinc-800"
      >
        <LocateFixed className="h-3 w-3 text-cyan-300" />
        <span>Фокус [F]</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          onJumpToWallTexture(selectedWallSeg.room);
          blurControl(e);
        }}
        className="rounded border border-cyan-400/55 bg-cyan-950/70 px-2 py-1 text-[10px] font-semibold text-cyan-100 hover:bg-cyan-900"
      >
        К текстуре →
      </button>
    </div>
  </div>
);
