import React from 'react';
import {
  CABINET_LOOT_OPTIONS,
  type BedStyle,
  type CabinetStyle,
  type DecorStyle,
  type SceneObjectRecord,
} from '../../types/editor';
import type { InteractableItem } from '../../types/game';
import { blurControl, formatNumInput } from './EditorSharedHelpers';

interface EditorObjectVariantFieldsProps {
  selected: SceneObjectRecord;
  onUpdateVariant: (partial: NonNullable<SceneObjectRecord['variant']>) => void;
}

export const EditorObjectVariantFields: React.FC<EditorObjectVariantFieldsProps> = ({
  selected,
  onUpdateVariant,
}) => {
  const hasVariantSection =
    selected.type === 'bed' ||
    selected.type === 'cabinet' ||
    selected.type === 'decor' ||
    selected.type === 'creaking_floor' ||
    selected.type === 'door' ||
    selected.type === 'basement_door' ||
    selected.type === 'exit' ||
    selected.type === 'note';

  if (!hasVariantSection) return null;

  return (
    <div className="space-y-1.5 rounded border border-white/10 bg-zinc-950/70 p-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
        Параметры узла
      </div>

      {selected.type === 'bed' && (
        <div className="space-y-1">
          <span className="text-[9px] text-zinc-400">Вариация койки</span>
          <select
            aria-label="Вариация койки"
            value={selected.variant?.bedStyle ?? 'standard'}
            onChange={(e) => {
              onUpdateVariant({ bedStyle: e.target.value as BedStyle });
              blurControl(e);
            }}
            className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
          >
            <option value="standard">Стандартная (+штатив)</option>
            <option value="bunk">Двухъярусная койка</option>
            <option value="iron">Старая железная койка</option>
            <option value="gurney">Передвижная каталка</option>
            <option value="restraint">Койка с ремнями фиксации</option>
          </select>
        </div>
      )}

      {selected.type === 'cabinet' && (
        <>
          <div className="space-y-0.5">
            <span className="text-[9px] text-zinc-400">Тип шкафчика</span>
            <select
              aria-label="Стиль шкафа"
              value={selected.variant?.cabinetStyle ?? 'hinged'}
              onChange={(e) => {
                onUpdateVariant({ cabinetStyle: e.target.value as CabinetStyle });
                blurControl(e);
              }}
              className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
            >
              <option value="hinged">Дверца (распашной шкафчик)</option>
              <option value="drawer">Выдвижная тумбочка</option>
              <option value="tall">Высокий шкаф (~2м)</option>
              <option value="wall_med">Настенная аптечка (крест)</option>
              <option value="double_door">Шкаф с 2 дверцами</option>
              <option value="chest_drawer">Комод (3 ящика)</option>
              <option value="pedestal">Тумба-стойка на ножках</option>
            </select>
          </div>

          <div className="space-y-0.5">
            <span className="text-[9px] text-cyan-300">Предмет на спавн внутри</span>
            <select
              aria-label="Лут внутри шкафчика"
              value={selected.variant?.lootType ?? 'empty'}
              onChange={(e) => {
                onUpdateVariant({ lootType: e.target.value as InteractableItem['lootType'] });
                blurControl(e);
              }}
              className="w-full rounded border border-cyan-500/35 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
            >
              {CABINET_LOOT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {selected.variant?.lootType === 'note' && (
            <div className="space-y-1 rounded border border-amber-500/30 bg-amber-950/20 p-1.5">
              <div className="text-[9px] font-semibold text-amber-300">Текст записки внутри</div>
              <input
                type="text"
                value={selected.variant?.noteTitle ?? ''}
                onChange={(e) => onUpdateVariant({ noteTitle: e.target.value })}
                placeholder="Заголовок записки"
                className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
              />
              <input
                type="text"
                value={selected.variant?.noteAuthor ?? ''}
                onChange={(e) => onUpdateVariant({ noteAuthor: e.target.value })}
                placeholder="Автор"
                className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
              />
              <textarea
                rows={2}
                value={selected.variant?.noteBody ?? ''}
                onChange={(e) => onUpdateVariant({ noteBody: e.target.value })}
                placeholder="Текст записки..."
                className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none resize-y"
              />
            </div>
          )}

          <label className="flex items-center gap-1.5 text-[10px] text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(selected.variant?.isOpen)}
              onChange={(e) => {
                onUpdateVariant({ isOpen: e.target.checked });
                blurControl(e);
              }}
              className="accent-amber-400"
            />
            <span>
              {selected.variant?.cabinetStyle === 'drawer' ||
              selected.variant?.cabinetStyle === 'chest_drawer'
                ? 'Ящик выдвинут'
                : selected.variant?.cabinetStyle === 'double_door'
                  ? 'Створки открыты'
                  : 'Дверца открыта'}
            </span>
          </label>
        </>
      )}

      {selected.type === 'decor' && (
        <div className="space-y-1.5">
          <div className="space-y-0.5">
            <span className="text-[9px] text-emerald-300">Тип декора</span>
            <select
              aria-label="Стиль декора"
              value={selected.variant?.decorStyle ?? 'potted_ficus'}
              onChange={(e) => {
                onUpdateVariant({ decorStyle: e.target.value as DecorStyle });
                blurControl(e);
              }}
              className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
            >
              <optgroup label="Флора (горшки)">
                <option value="potted_ficus">Фикус в горшке (аним.)</option>
                <option value="potted_cactus">Кактус в кашпо</option>
              </optgroup>
              <optgroup label="Медтехника">
                <option value="iv_stand">Стойка капельницы</option>
                <option value="ecg_monitor">Монитор ЭКГ (аним.)</option>
                <option value="med_cart">Тележка с инструментами</option>
              </optgroup>
              <optgroup label="Быт и Хлам">
                <option value="chair">Стул палатный</option>
                <option value="desk_lamp">Настольная лампа (аним.)</option>
                <option value="clutter_boxes">Стопка архивных коробок</option>
              </optgroup>
            </select>
          </div>

          <div className="space-y-1 rounded border border-white/10 bg-zinc-900/50 p-1.5">
            <div className="text-[9px] font-semibold text-zinc-400">Осмотр по [E] (опционально)</div>
            <input
              type="text"
              value={selected.variant?.inspectTitle ?? ''}
              onChange={(e) => onUpdateVariant({ inspectTitle: e.target.value })}
              placeholder="Заголовок при осмотре"
              className="w-full rounded border border-white/12 bg-zinc-950 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
            />
            <textarea
              rows={2}
              value={selected.variant?.inspectText ?? ''}
              onChange={(e) => onUpdateVariant({ inspectText: e.target.value })}
              placeholder="Оставьте пустым, если осмотр не нужен..."
              className="w-full rounded border border-white/12 bg-zinc-950 px-1.5 py-1 text-[10px] text-zinc-100 outline-none resize-y"
            />
          </div>
        </div>
      )}

      {selected.type === 'creaking_floor' && (
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-[10px] text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={selected.variant?.isTriggeredByPlayer ?? true}
              onChange={(e) => {
                onUpdateVariant({ isTriggeredByPlayer: e.target.checked });
                blurControl(e);
              }}
              className="accent-amber-400"
            />
            <span>Триггер только для игрока (ИИ игнорирует)</span>
          </label>
          <div className="space-y-0.5">
            <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-300">
              <span>Уровень шума (AI)</span>
              <input
                type="number"
                min={30}
                max={130}
                step={5}
                value={formatNumInput(selected.variant?.creakNoiseLevel ?? 95, 0)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) {
                    onUpdateVariant({ creakNoiseLevel: Math.max(30, Math.min(130, v)) });
                  }
                }}
                className="font-mono-tech tabular-nums w-14 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 text-right outline-none"
              />
            </div>
            <input
              type="range"
              min={30}
              max={130}
              step={5}
              value={Math.min(130, Math.max(30, selected.variant?.creakNoiseLevel ?? 95))}
              onChange={(e) => onUpdateVariant({ creakNoiseLevel: Number(e.target.value) })}
              onPointerUp={blurControl}
              onMouseUp={blurControl}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-300">
              <span>Кулдаун треска (с)</span>
              <input
                type="number"
                min={0.6}
                max={15}
                step={0.5}
                value={formatNumInput(selected.variant?.creakCooldown ?? 3.5, 1)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) {
                    onUpdateVariant({ creakCooldown: Math.max(0.6, Math.min(15, v)) });
                  }
                }}
                className="font-mono-tech tabular-nums w-14 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 text-right outline-none"
              />
            </div>
            <input
              type="range"
              min={0.6}
              max={15}
              step={0.5}
              value={Math.min(15, Math.max(0.6, selected.variant?.creakCooldown ?? 3.5))}
              onChange={(e) => onUpdateVariant({ creakCooldown: Number(e.target.value) })}
              onPointerUp={blurControl}
              onMouseUp={blurControl}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
        </div>
      )}

      {(selected.type === 'door' || selected.type === 'basement_door') && (
        <div className="flex flex-col gap-1">
          <label className="flex items-center gap-1.5 text-[10px] text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(selected.variant?.isLocked)}
              onChange={(e) => {
                onUpdateVariant({ isLocked: e.target.checked });
                blurControl(e);
              }}
              className="accent-amber-400"
            />
            <span>Заперта на засов / замок</span>
          </label>
          <label className="flex items-center gap-1.5 text-[10px] text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(selected.variant?.isOpen)}
              onChange={(e) => {
                onUpdateVariant({ isOpen: e.target.checked });
                blurControl(e);
              }}
              className="accent-amber-400"
            />
            <span>Открыта по умолчанию</span>
          </label>
        </div>
      )}

      {selected.type === 'exit' && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-zinc-300">Досок:</span>
          <select
            value={selected.variant?.planksCount ?? 3}
            onChange={(e) => {
              onUpdateVariant({ planksCount: Number(e.target.value) });
              blurControl(e);
            }}
            className="font-mono-tech rounded border border-white/12 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-100 outline-none"
          >
            <option value={0}>0</option>
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>
        </div>
      )}

      {selected.type === 'note' && (
        <div className="space-y-1">
          <input
            type="text"
            value={selected.variant?.noteTitle ?? ''}
            onChange={(e) => onUpdateVariant({ noteTitle: e.target.value })}
            placeholder="Заголовок записки"
            className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
          />
          <input
            type="text"
            value={selected.variant?.noteAuthor ?? ''}
            onChange={(e) => onUpdateVariant({ noteAuthor: e.target.value })}
            placeholder="Автор"
            className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
          />
          <textarea
            rows={2}
            value={selected.variant?.noteBody ?? ''}
            onChange={(e) => onUpdateVariant({ noteBody: e.target.value })}
            placeholder="Текст записки..."
            className="w-full rounded border border-white/12 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none resize-y"
          />
        </div>
      )}
    </div>
  );
};
