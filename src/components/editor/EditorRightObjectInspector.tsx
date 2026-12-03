import React from 'react';
import { ArrowDownToLine, Copy, LocateFixed, Trash2 } from 'lucide-react';
import type { SceneObjectRecord } from '../../types/editor';
import { EditorObjectVariantFields } from './EditorObjectVariantFields';
import {
  blurControl,
  degToRad,
  formatNumInput,
  type DebugEditorOverlayProps,
} from './EditorSharedHelpers';

interface EditorRightObjectInspectorProps {
  selected: SceneObjectRecord;
  yawDeg: number;
  isDeletable: boolean;
  isSpawnOrPatrol: boolean;
  anchorEntries: { key: string; label: string; vec: { x: number; y: number; z: number } }[];
  onSnapToFloor: () => void;
  onSnapToWall: () => void;
  onFocusSelected: () => void;
  onUpdateTransform: DebugEditorOverlayProps['onUpdateTransform'];
  onUpdateVariant: DebugEditorOverlayProps['onUpdateVariant'];
  onUpdateCollider: DebugEditorOverlayProps['onUpdateCollider'];
  onUpdateTrigger: DebugEditorOverlayProps['onUpdateTrigger'];
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
}

export const EditorRightObjectInspector: React.FC<EditorRightObjectInspectorProps> = ({
  selected,
  yawDeg,
  isDeletable,
  isSpawnOrPatrol,
  anchorEntries,
  onSnapToFloor,
  onSnapToWall,
  onFocusSelected,
  onUpdateTransform,
  onUpdateVariant,
  onUpdateCollider,
  onUpdateTrigger,
  onDuplicateSelected,
  onDeleteSelected,
}) => (
  <div className="flex-1 overflow-y-auto p-2 space-y-2">
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-1 text-[9px] text-zinc-400">
        <span className="font-mono-tech truncate">{selected.id}</span>
        <span className="rounded border border-white/10 bg-zinc-900 px-1 py-0.5 text-zinc-300 shrink-0">
          {selected.type}
        </span>
      </div>
      <input
        type="text"
        value={selected.label}
        onChange={(e) => onUpdateTransform({ label: e.target.value })}
        className="w-full rounded border border-white/12 bg-zinc-950 px-2 py-1 text-[10px] font-medium text-zinc-100 outline-none focus:border-amber-400/60"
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
          onSnapToWall();
          blurControl(e);
        }}
        className="flex items-center justify-center gap-1 rounded border border-white/12 bg-zinc-900 px-1 py-1 text-[10px] text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
      >
        <span>К стене</span>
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

    <div className="space-y-1 rounded border border-white/10 bg-zinc-950/70 p-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
        Позиция (м)
      </div>
      {(
        [
          { axis: 'x', label: 'X', val: selected.x, color: 'text-red-400' },
          { axis: 'y', label: 'Y', val: selected.y, color: 'text-emerald-400' },
          { axis: 'z', label: 'Z', val: selected.z, color: 'text-sky-400' },
        ] as const
      ).map((row) => (
        <div key={row.axis} className="flex items-center gap-1">
          <span className={`font-mono-tech w-3 text-[10px] font-bold ${row.color}`}>{row.label}</span>
          <button
            type="button"
            onClick={(e) => {
              onUpdateTransform({ [row.axis]: row.val - 0.1 });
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
              if (Number.isFinite(num)) onUpdateTransform({ [row.axis]: num });
            }}
            className="font-mono-tech tabular-nums min-w-0 flex-1 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none focus:border-amber-400/60"
          />
          <button
            type="button"
            onClick={(e) => {
              onUpdateTransform({ [row.axis]: row.val + 0.1 });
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
        onChange={(e) => onUpdateTransform({ yaw: degToRad(Number(e.target.value)) })}
        onPointerUp={blurControl}
        onMouseUp={blurControl}
        className="w-full accent-amber-400 cursor-pointer"
      />
      <div className="flex items-center gap-1">
        <input
          type="number"
          step="5"
          value={yawDeg}
          onChange={(e) => {
            const num = Number(e.target.value);
            if (Number.isFinite(num)) onUpdateTransform({ yaw: degToRad(num) });
          }}
          className="font-mono-tech tabular-nums w-14 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
        />
        {[0, 90, 180, 270].map((d) => (
          <button
            key={d}
            type="button"
            onClick={(e) => {
              onUpdateTransform({ yaw: degToRad(d) });
              blurControl(e);
            }}
            className="font-mono-tech flex-1 rounded border border-white/10 bg-zinc-900 py-0.5 text-[9px] text-zinc-300 hover:bg-zinc-800"
          >
            {d}°
          </button>
        ))}
      </div>
    </div>

    {!isSpawnOrPatrol && (
      <div className="space-y-1 rounded border border-white/10 bg-zinc-950/70 p-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
            Масштаб
          </span>
          <button
            type="button"
            onClick={(e) => {
              onUpdateTransform({ scaleX: 1, scaleY: 1, scaleZ: 1 });
              blurControl(e);
            }}
            className="text-[9px] text-zinc-400 hover:text-zinc-200"
          >
            1:1:1
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { key: 'scaleX', label: 'X', val: selected.scale.x },
              { key: 'scaleY', label: 'Y', val: selected.scale.y },
              { key: 'scaleZ', label: 'Z', val: selected.scale.z },
            ] as const
          ).map((s) => (
            <div key={s.key} className="space-y-0.5">
              <span className="font-mono-tech block text-[9px] text-zinc-400">{s.label}</span>
              <input
                type="number"
                min="0.25"
                max="4"
                step="0.05"
                value={formatNumInput(s.val, 2)}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  if (Number.isFinite(num)) onUpdateTransform({ [s.key]: num });
                }}
                className="font-mono-tech tabular-nums w-full rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
              />
            </div>
          ))}
        </div>
      </div>
    )}

    <EditorObjectVariantFields selected={selected} onUpdateVariant={onUpdateVariant} />

    {!isSpawnOrPatrol && (
      <div className="space-y-1 rounded border border-white/10 bg-zinc-950/70 p-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-amber-300/90">
            Коллизия (OBB)
          </span>
          <label className="flex items-center gap-1 text-[10px] text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={selected.collider.enabled}
              onChange={(e) => {
                onUpdateCollider({ enabled: e.target.checked });
                blurControl(e);
              }}
              className="accent-amber-400"
            />
            <span>Вкл</span>
          </label>
        </div>
        {selected.collider.enabled && (
          <>
            <label className="flex items-center gap-1 text-[9px] text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={selected.collider.autoSync}
                onChange={(e) => {
                  onUpdateCollider({ autoSync: e.target.checked });
                  blurControl(e);
                }}
                className="accent-amber-400"
              />
              <span>Масштабировать с объектом</span>
            </label>
            <div className="grid grid-cols-2 gap-1">
              <div>
                <span className="font-mono-tech text-[9px] text-zinc-400">halfW</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  value={formatNumInput(selected.collider.halfW, 2)}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0.05) onUpdateCollider({ halfW: v });
                  }}
                  className="font-mono-tech tabular-nums w-full rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <span className="font-mono-tech text-[9px] text-zinc-400">halfD</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  value={formatNumInput(selected.collider.halfD, 2)}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0.05) onUpdateCollider({ halfD: v });
                  }}
                  className="font-mono-tech tabular-nums w-full rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
                />
              </div>
            </div>
          </>
        )}
      </div>
    )}

    {(selected.kind === 'interactable' ||
      (selected.type === 'decor' && Boolean(selected.variant?.inspectText?.trim()))) && (
      <div className="space-y-1 rounded border border-white/10 bg-zinc-950/70 p-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-emerald-300/90">
            Триггер [E]
          </span>
          <label className="flex items-center gap-1 text-[9px] text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={selected.trigger.autoSync}
              onChange={(e) => {
                onUpdateTrigger({ autoSync: e.target.checked });
                blurControl(e);
              }}
              className="accent-emerald-400"
            />
            <span>Авто</span>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <div>
            <span className="font-mono-tech text-[9px] text-zinc-500">W</span>
            <input
              type="number"
              step="0.05"
              min="0.1"
              value={formatNumInput(selected.trigger.sizeX, 2)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0.1) onUpdateTrigger({ sizeX: v });
              }}
              className="font-mono-tech tabular-nums w-full rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
            />
          </div>
          <div>
            <span className="font-mono-tech text-[9px] text-zinc-500">H</span>
            <input
              type="number"
              step="0.05"
              min="0.1"
              value={formatNumInput(selected.trigger.sizeY, 2)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0.1) onUpdateTrigger({ sizeY: v });
              }}
              className="font-mono-tech tabular-nums w-full rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
            />
          </div>
          <div>
            <span className="font-mono-tech text-[9px] text-zinc-500">D</span>
            <input
              type="number"
              step="0.05"
              min="0.1"
              value={formatNumInput(selected.trigger.sizeZ, 2)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0.1) onUpdateTrigger({ sizeZ: v });
              }}
              className="font-mono-tech tabular-nums w-full rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 outline-none"
            />
          </div>
        </div>
      </div>
    )}

    {anchorEntries.length > 0 && (
      <div className="space-y-0.5 rounded border border-white/10 bg-zinc-950/70 p-1.5">
        <div className="text-[9px] font-semibold uppercase tracking-wider text-rose-300/90">
          Опорные точки
        </div>
        {anchorEntries.map((a) => (
          <div key={a.key} className="flex items-center justify-between gap-1 text-[9px]">
            <span className="text-zinc-400 truncate">{a.label}</span>
            <span className="font-mono-tech tabular-nums text-zinc-200 shrink-0">
              {a.vec.x.toFixed(1)}, {a.vec.z.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
    )}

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
        disabled={!isDeletable}
        title={
          isDeletable
            ? 'Удалить [Del]'
            : 'Ключевой объект игры нельзя удалить — только переместить'
        }
        className={`flex flex-1 items-center justify-center gap-1 rounded border px-2 py-1 text-[10px] font-medium whitespace-nowrap ${
          isDeletable
            ? 'border-red-500/45 bg-red-950/55 text-red-200 hover:bg-red-900/60'
            : 'border-white/10 bg-zinc-900/50 text-zinc-600 cursor-not-allowed'
        }`}
      >
        <Trash2 className="h-3 w-3" />
        <span>Удалить</span>
      </button>
    </div>
  </div>
);
