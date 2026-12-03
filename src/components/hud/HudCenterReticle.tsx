import React from 'react';
import { AlertTriangle, Hand, Lock, LockOpen, PackagePlus, ZoomIn } from 'lucide-react';
import type { HudSnapshot } from '../../types/game';
import { GRABBABLE_INTERACTABLE_TYPES, KeyCap } from './HudItemIcons';

interface HudCenterReticleProps {
  hud: HudSnapshot;
  isMobilePreset: boolean;
  onFightBack: () => void;
  onInteract: () => void;
  onToggleDoorLock: () => void;
  onOpenMap: () => void;
  onGrabOrDrop: () => void;
  onStowCarried: () => void;
}

export const HudCenterReticle: React.FC<HudCenterReticleProps> = ({
  hud,
  isMobilePreset,
  onFightBack,
  onInteract,
  onToggleDoorLock,
  onOpenMap,
  onGrabOrDrop,
  onStowCarried,
}) => {
  if (
    hud.wakeUpActive ||
    hud.jumpscareActive ||
    hud.electrocuteFlash ||
    hud.eyeVisionActive ||
    hud.endingMode !== 'none'
  ) {
    return null;
  }

  const canGrabTarget =
    !hud.carriedItem &&
    Boolean(hud.crosshairTarget) &&
    GRABBABLE_INTERACTABLE_TYPES.has(hud.crosshairTarget!.type);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
      <div className="relative flex flex-col items-center">
        {hud.canStrikeDoctor && !isMobilePreset && (
          <button
            type="button"
            onClick={onFightBack}
            className="pointer-events-auto mb-3 flex items-center gap-2 rounded-lg border border-red-400 bg-red-950/92 px-3 py-1 text-xs font-bold text-red-100 shadow-lg shadow-red-950/60 whitespace-nowrap"
          >
            <KeyCap label="ЛКМ" active tone="crimson" size="xs" />
            <span>УДАРИТЬ ТОПОРОМ!</span>
          </button>
        )}

        {/* Carried Physical Item Status Above Reticle */}
        {hud.carriedItem && (
          <div
            className={`mb-3 flex flex-col items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] shadow-lg whitespace-nowrap ${
              hud.carriedItem.isBlockedByObstacle
                ? 'border-red-400/80 bg-red-950/92 text-red-100'
                : 'border-cyan-400/60 bg-[#051014]/92 text-cyan-100'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {hud.carriedItem.isBlockedByObstacle ? (
                <AlertTriangle className="h-3.5 w-3.5 text-red-300 shrink-0" />
              ) : (
                <Hand className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              )}
              <span>
                {hud.carriedItem.isBlockedByObstacle
                  ? `Препятствие! (${hud.carriedItem.label})`
                  : `В руках: ${hud.carriedItem.label} · ${hud.carriedItem.weightKg.toFixed(1)} кг`}
              </span>
            </div>
            {!isMobilePreset && (
              <div className="pointer-events-auto flex items-center gap-2 text-[10px] text-zinc-300">
                <button
                  type="button"
                  onClick={onGrabOrDrop}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <KeyCap label="G" active tone="amber" size="xs" />
                  <span>Бросить</span>
                </button>
                <span className="text-zinc-600">·</span>
                <button
                  type="button"
                  onClick={onStowCarried}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <KeyCap label="Q" active tone="emerald" size="xs" />
                  <PackagePlus className="h-3 w-3 text-emerald-300" />
                  <span>В слот</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Precision Reticle */}
        <div
          className={`h-1.5 w-1.5 rounded-full transition-transform duration-100 ${
            hud.canStrikeDoctor
              ? 'scale-175 bg-red-400 ring-2 ring-red-500/60'
              : hud.handReachActive
                ? 'scale-175 bg-cyan-300 ring-4 ring-cyan-400/50'
                : hud.crosshairTarget
                  ? 'scale-150 bg-amber-300 ring-2 ring-amber-400/40'
                  : hud.zoomActive
                    ? 'scale-125 bg-sky-300 ring-2 ring-sky-400/45'
                    : 'bg-white/65'
          }`}
        />

        {hud.zoomActive && !isMobilePreset && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-md border border-sky-400/45 bg-[#040b10]/85 px-2 py-0.5 text-[10px] font-medium text-sky-200 whitespace-nowrap">
            <ZoomIn className="h-3 w-3 text-sky-300" />
            <span className="font-mono-tech font-bold">×{hud.zoomLevel.toFixed(1)}</span>
            <span className="text-sky-300/75">· Колёсико +/-</span>
          </div>
        )}

        {hud.crosshairTarget && !isMobilePreset && (
          <div className="mt-3.5 flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={onInteract}
              className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-[#080a09]/92 px-2.5 py-1 text-xs font-medium text-amber-100 whitespace-nowrap shadow-lg"
            >
              <KeyCap label="E" active tone="amber" size="xs" />
              {!hud.isHiding && hud.crosshairTarget.type !== 'locker' && (
                <>
                  <span className="font-mono-tech text-[10px] text-zinc-400">/ ЛКМ</span>
                  {(hud.crosshairTarget.type === 'door' ||
                    hud.crosshairTarget.type === 'basement_door') && (
                    <span className="font-mono-tech text-[10px] text-sky-300/90">/ ПКМ</span>
                  )}
                </>
              )}
              <span>{hud.crosshairTarget.actionText}</span>
            </button>

            {canGrabTarget && (
              <button
                type="button"
                onClick={onGrabOrDrop}
                className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-cyan-400/55 bg-[#041115]/92 px-2.5 py-1 text-[11px] font-medium text-cyan-100 whitespace-nowrap shadow-lg"
              >
                <KeyCap label="G" active tone="sky" size="xs" />
                <Hand className="h-3 w-3 text-cyan-300" />
                <span>Взять в руки (физика)</span>
              </button>
            )}

            {(hud.crosshairTarget.type === 'door' ||
              (hud.crosshairTarget.type === 'basement_door' && hud.basementUnlocked)) && (
              <button
                type="button"
                onClick={onToggleDoorLock}
                className={`pointer-events-auto flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  hud.crosshairTarget.isDoorLocked
                    ? 'border-red-400/60 bg-red-950/90 text-red-100'
                    : 'border-emerald-400/45 bg-[#08120d]/90 text-emerald-200'
                }`}
              >
                <KeyCap
                  label="R"
                  active={Boolean(hud.crosshairTarget.isDoorLocked)}
                  tone={hud.crosshairTarget.isDoorLocked ? 'crimson' : 'emerald'}
                  size="xs"
                />
                {hud.crosshairTarget.isDoorOpen ? (
                  <>
                    <Lock className="h-3 w-3" />
                    <span>Захлопнуть и запереть</span>
                  </>
                ) : hud.crosshairTarget.isDoorLocked ? (
                  <>
                    <LockOpen className="h-3 w-3" />
                    <span>Открыть замок ({hud.crosshairTarget.doorLockSeconds}с)</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    <span>Запереть на замок</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {!hud.crosshairTarget &&
          hud.selectedItemId === 'flashlight_mod' &&
          !isMobilePreset && (
            <button
              type="button"
              onClick={onInteract}
              className="pointer-events-auto mt-3.5 flex items-center gap-1.5 rounded-lg border border-sky-400/55 bg-[#041016]/92 px-3 py-1 text-xs font-medium text-sky-100 whitespace-nowrap shadow-lg"
            >
              <KeyCap label="ПКМ" active tone="sky" size="xs" />
              <span className="font-mono-tech text-[10px] text-zinc-400">/</span>
              <KeyCap label="E" active tone="amber" size="xs" />
              <span>Установить Оптику МК-II на фонарик</span>
            </button>
          )}

        {!hud.crosshairTarget &&
          hud.selectedItemId === 'hospital_map' &&
          !isMobilePreset && (
            <button
              type="button"
              onClick={onOpenMap}
              className="pointer-events-auto mt-3.5 flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-[#120e05]/92 px-3 py-1 text-xs font-medium text-amber-100 whitespace-nowrap shadow-lg"
            >
              <KeyCap label="E" active tone="amber" size="xs" />
              <span className="font-mono-tech text-[10px] text-zinc-400">/</span>
              <KeyCap label="ПКМ" active tone="sky" size="xs" />
              <span>Открыть Карту корпуса Б</span>
            </button>
          )}
      </div>
    </div>
  );
};
