import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Flashlight,
  Footprints,
  Volume2,
  ZoomIn,
} from 'lucide-react';
import { GAME_IMAGES } from '../../assets/itemIcons';
import type { HudSnapshot, InventorySlotItem } from '../../types/game';
import { KeyCap, renderCustomItemSvg, renderSlotIcon } from './HudItemIcons';

interface HudBottomDockProps {
  hud: HudSnapshot;
  isMobilePreset: boolean;
  lowBattery: boolean;
  selectedItem: InventorySlotItem | null;
  slotIndices: number[];
  wasdTone: 'emerald' | 'amber' | 'sky';
  noiseBars: number;
  noiseLabel: string;
  eyeProgressPct: number;
  onSelectSlot: (index: number) => void;
  onScrollInventory: (dir: 1 | -1) => void;
  onToggleEyeVision: () => void;
  onToggleFlashlight: () => void;
  onToggleZoom: () => void;
  onFightBack: () => void;
}

export const HudBottomDock: React.FC<HudBottomDockProps> = ({
  hud,
  isMobilePreset,
  lowBattery,
  selectedItem,
  slotIndices,
  wasdTone,
  noiseBars,
  noiseLabel,
  eyeProgressPct,
  onSelectSlot,
  onScrollInventory,
  onToggleEyeVision,
  onToggleFlashlight,
  onToggleZoom,
  onFightBack,
}) => {
  if (hud.wakeUpActive || hud.jumpscareActive || hud.electrocuteFlash || hud.endingMode !== 'none') {
    return null;
  }

  if (isMobilePreset) {
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex flex-col items-center gap-1 px-2">
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/12 bg-[#060908]/94 p-1">
          <button
            type="button"
            onClick={() => onScrollInventory(-1)}
            aria-label="Предыдущий слот"
            className="flex h-9 w-5 items-center justify-center rounded text-zinc-400 hover:text-zinc-100"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          {slotIndices.map((idx) => {
            const slot = hud.inventory[idx];
            const active = idx === hud.selectedSlotIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSlot(idx)}
                className={`relative flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-lg border overflow-hidden transition-all ${
                  active
                    ? 'border-amber-400 bg-amber-950/65 ring-1 ring-amber-400/50'
                    : slot
                      ? 'border-white/20 bg-zinc-900/90'
                      : 'border-white/10 bg-black/55 opacity-60'
                }`}
              >
                <span
                  className={`font-mono-tech absolute top-0.5 left-1 z-10 text-[9px] font-bold ${
                    active ? 'text-amber-300' : 'text-zinc-300'
                  }`}
                >
                  {idx + 1}
                </span>
                {slot ? renderSlotIcon(slot.id, true) : null}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onScrollInventory(1)}
            aria-label="Следующий слот"
            className="flex h-9 w-5 items-center justify-center rounded text-zinc-400 hover:text-zinc-100"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-2.5 z-20 flex items-end justify-between gap-2 px-2.5 sm:px-4">
      {!hud.eyeVisionActive ? (
        <aside className="flex items-end gap-1.5 xl:gap-2 shrink-0">
          <div className="flex flex-col items-center gap-1 rounded-xl border border-white/12 bg-[#060908]/94 p-1.5 xl:p-2">
            <KeyCap label="W" active={hud.inputKeys.w} tone={wasdTone} size="key" />
            <div className="flex items-center gap-1">
              <KeyCap label="A" active={hud.inputKeys.a} tone={wasdTone} size="key" />
              <KeyCap label="S" active={hud.inputKeys.s} tone={wasdTone} size="key" />
              <KeyCap label="D" active={hud.inputKeys.d} tone={wasdTone} size="key" />
            </div>
            <div className="flex items-center gap-1 border-t border-white/10 pt-1">
              <KeyCap label="ЛКМ" active={hud.inputKeys.lmb} tone="crimson" size="xs" />
              <KeyCap label="E" active={hud.inputKeys.interactE} tone="amber" size="xs" />
              <KeyCap label="G" active={Boolean(hud.carriedItem)} tone="sky" size="xs" />
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-white/12 bg-[#060908]/94 p-2">
            <div className="flex items-center gap-1.5">
              <KeyCap label="Shift" active={hud.inputKeys.crouch} tone="sky" size="xs" />
              <span
                className={`flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                  hud.inputKeys.crouch ? 'text-sky-300' : 'text-zinc-400'
                }`}
              >
                <EyeOff className="h-3 w-3" />
                Присед
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <KeyCap label="Space" active={hud.inputKeys.sprint} tone="amber" size="xs" />
              <span
                className={`flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                  hud.inputKeys.sprint ? 'text-amber-300' : 'text-zinc-400'
                }`}
              >
                <Footprints className="h-3 w-3" />
                Бег
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-1">
              <span className="flex items-center gap-1 text-[10px] text-zinc-400 whitespace-nowrap">
                <Volume2
                  className={`h-3 w-3 ${
                    hud.noiseLevel > 0.65
                      ? 'text-red-400'
                      : hud.noiseLevel > 0.15
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }`}
                />
                {noiseLabel}
              </span>
              <div className="flex items-end gap-0.5 h-3">
                {[1, 2, 3, 4].map((bar) => (
                  <span
                    key={bar}
                    className={`w-1 rounded-sm transition-colors ${
                      bar <= noiseBars
                        ? hud.noiseLevel > 0.65
                          ? 'bg-red-400'
                          : hud.noiseLevel > 0.25
                            ? 'bg-amber-300'
                            : 'bg-emerald-400'
                        : 'bg-zinc-700'
                    }`}
                    style={{ height: `${bar * 25}%` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </aside>
      ) : (
        <div className="shrink-0" />
      )}

      <div className="flex flex-col items-center gap-1 min-w-0 shrink">
        {selectedItem && (
          <div className="rounded-lg border border-white/12 bg-[#060908]/94 px-2.5 py-0.5 text-[11px] text-zinc-200 text-center max-w-[260px] xl:max-w-[380px] truncate">
            <span className="font-semibold text-amber-300">{selectedItem.name}</span>
            <span className="hidden xl:inline text-zinc-400"> · {selectedItem.description}</span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/12 bg-[#060908]/94 p-1">
          {slotIndices.map((idx) => {
            const slot = hud.inventory[idx];
            const active = idx === hud.selectedSlotIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSlot(idx)}
                title={slot ? `${slot.name}: ${slot.description}` : `Слот ${idx + 1} (пусто)`}
                className={`relative flex h-10 w-10 xl:h-12 xl:w-12 items-center justify-center rounded-lg border overflow-hidden transition-all ${
                  active
                    ? slot
                      ? 'border-amber-400 bg-amber-950/70 ring-1 ring-amber-400/50 -translate-y-0.5'
                      : 'border-amber-400/80 bg-zinc-900/95 ring-1 ring-amber-400/40 -translate-y-0.5'
                    : slot
                      ? 'border-white/20 bg-zinc-900/90 hover:bg-zinc-800'
                      : 'border-white/10 bg-black/55 opacity-60 hover:opacity-90 hover:border-white/25'
                }`}
              >
                <span
                  className={`font-mono-tech absolute top-0.5 left-1 z-10 text-[9px] font-bold drop-shadow ${
                    active ? 'text-amber-300' : 'text-zinc-300'
                  }`}
                >
                  {idx + 1}
                </span>
                {slot ? renderSlotIcon(slot.id, false) : null}
              </button>
            );
          })}
        </div>
      </div>

      <aside className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
        {(hud.hasWeapon || hud.hasBrokenAxe || hud.doctorRespawnSeconds > 0) && (
          <button
            type="button"
            onClick={onFightBack}
            disabled={!hud.hasWeapon}
            title="Ударить врача топором [ЛКМ]"
            className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
              hud.canStrikeDoctor
                ? 'border-red-300 bg-red-700 text-white shadow-lg shadow-red-950/70'
                : hud.hasWeapon
                  ? 'border-red-500/45 bg-[#120708]/94 text-red-100 hover:bg-red-950/70'
                  : hud.doctorRespawnSeconds > 0
                    ? 'border-emerald-500/40 bg-emerald-950/92 text-emerald-200'
                    : 'border-amber-500/40 bg-[#120d06]/94 text-amber-200'
            }`}
          >
            {hud.hasWeapon ? (
              <>
                <img src={GAME_IMAGES.fireAxe} alt="Пожарный топор" referrerPolicy="no-referrer" className="h-6 w-6 rounded object-cover shrink-0" />
                <span>{hud.canStrikeDoctor ? 'УДАР!' : 'Топор <2м'}</span>
                <KeyCap label="ЛКМ" active={hud.canStrikeDoctor} tone="crimson" size="xs" />
              </>
            ) : hud.doctorRespawnSeconds > 0 ? (
              <span>Врач вырублен · {hud.doctorRespawnSeconds}с</span>
            ) : (
              <>
                {renderCustomItemSvg('broken_axe', 'h-5 w-5 shrink-0')}
                <span>Разбит · Витрина Морга</span>
              </>
            )}
          </button>
        )}

        <div className="flex items-stretch gap-1 rounded-xl border border-white/12 bg-[#060908]/94 p-1">
          <button
            type="button"
            onClick={onToggleFlashlight}
            title="Фонарик [F]"
            className={`flex min-w-[56px] xl:min-w-[66px] flex-col items-center justify-between gap-1 rounded-lg border px-1.5 xl:px-2 py-1.5 transition-colors ${
              hud.flashlightOn
                ? 'border-amber-400/70 bg-amber-950/55 text-amber-100'
                : hud.flashlightRecharging
                  ? 'border-emerald-400/45 bg-emerald-950/40 text-emerald-200'
                  : 'border-white/12 bg-zinc-900/85 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-1">
              <Flashlight className="h-3.5 w-3.5 xl:h-4 xl:w-4 shrink-0" />
              <KeyCap label="F" active={hud.flashlightOn} tone="amber" size="xs" />
            </div>
            <div className="w-full space-y-0.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-mono-tech font-semibold">{hud.battery}%</span>
                {hud.flashlightUpgraded && (
                  <span className="font-mono-tech text-[9px] text-sky-300">МК2</span>
                )}
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-black/60">
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.flashlightRecharging ? 'bg-emerald-400' : lowBattery ? 'bg-red-400' : 'bg-amber-300'
                  }`}
                  style={{ width: `${hud.battery}%` }}
                />
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleZoom}
            title="Фокус / Зум [ПКМ или Z] — колёсико меняет дальность"
            className={`flex min-w-[58px] xl:min-w-[68px] flex-col items-center justify-between gap-1 rounded-lg border px-1.5 xl:px-2 py-1.5 transition-colors ${
              hud.zoomActive
                ? 'border-sky-300/80 bg-sky-950/70 text-sky-100'
                : 'border-white/12 bg-zinc-900/85 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-1">
              <ZoomIn className="h-3.5 w-3.5 xl:h-4 xl:w-4 shrink-0" />
              <KeyCap label="Z" active={hud.zoomActive} tone="sky" size="xs" />
            </div>
            <span className="font-mono-tech text-[10px] font-medium whitespace-nowrap">
              {hud.zoomActive ? `×${hud.zoomLevel.toFixed(1)}` : 'ПКМ · Зум'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleEyeVision}
            disabled={!hud.eyeVisionActive && hud.eyeCharges <= 0}
            title="Препарат «Глаз» — видеть глазами врача [V]"
            className={`relative flex min-w-[82px] xl:min-w-[92px] flex-col justify-between gap-1 rounded-lg border px-1.5 xl:px-2 py-1.5 transition-all ${
              hud.eyeVisionActive
                ? 'border-rose-400 bg-rose-950/90 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.35)]'
                : hud.eyeCharges > 0
                  ? 'border-rose-500/45 bg-[#15080d]/94 text-rose-100 hover:border-rose-400 hover:bg-rose-950/60'
                  : 'border-white/10 bg-zinc-950/75 text-zinc-500 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <div
                className={`relative h-7 w-7 xl:h-8 xl:w-8 shrink-0 overflow-hidden rounded-full border ${
                  hud.eyeVisionActive
                    ? 'border-rose-300'
                    : hud.eyeCharges > 0
                      ? 'border-rose-400/70'
                      : 'border-white/15 grayscale opacity-50'
                }`}
              >
                <img src={GAME_IMAGES.monsterEye} alt="Препарат Глаз" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              </div>
              <div className="flex flex-col items-start leading-tight">
                <span className="text-[11px] font-semibold whitespace-nowrap">
                  {hud.eyeVisionActive ? 'Выход' : 'Глаз'}
                </span>
                <div className="flex items-center gap-1 mt-0.5">
                  <KeyCap label="V" active={hud.eyeVisionActive || hud.eyeCharges > 0} tone="rose" size="xs" />
                  <span className="font-mono-tech text-[10px] font-bold">
                    {hud.eyeVisionActive ? `${hud.eyeVisionSeconds}с` : `×${hud.eyeCharges}`}
                  </span>
                </div>
              </div>
            </div>
            {hud.eyeVisionActive && (
              <div className="h-1 w-full overflow-hidden rounded-full bg-black/60">
                <div className="h-full bg-rose-400 transition-all duration-100" style={{ width: `${eyeProgressPct}%` }} />
              </div>
            )}
          </button>
        </div>
      </aside>
    </footer>
  );
};
