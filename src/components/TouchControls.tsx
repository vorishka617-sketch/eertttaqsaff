import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  EyeOff,
  Flashlight,
  Footprints,
  Hand,
  Lock,
  LockOpen,
  PackagePlus,
  ZoomIn,
} from 'lucide-react';
import { GAME_IMAGES } from '../assets/itemIcons';
import type { HudSnapshot, TouchInputState } from '../types/game';
import { GRABBABLE_INTERACTABLE_TYPES } from './hud/HudItemIcons';

interface TouchControlsProps {
  hud: HudSnapshot;
  isPaused: boolean;
  onTouchInputChange: (partial: Partial<TouchInputState>) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onToggleFlashlight: () => void;
  onInteract: () => void;
  onGrabOrDrop: () => void;
  onStowCarried: () => void;
  onFightBack: () => void;
  onToggleEyeVision: () => void;
  onToggleZoom: () => void;
  onToggleDoorLock: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = React.memo(
  ({
    hud,
    isPaused,
    onTouchInputChange,
    onLookDelta,
    onToggleFlashlight,
    onInteract,
    onGrabOrDrop,
    onStowCarried,
    onFightBack,
    onToggleEyeVision,
    onToggleZoom,
    onToggleDoorLock,
  }) => {
    const movePadRef = useRef<HTMLDivElement | null>(null);
    const movePointerId = useRef<number | null>(null);
    const lookPointerId = useRef<number | null>(null);
    const lastLookPos = useRef({ x: 0, y: 0 });

    const [moveKnob, setMoveKnob] = useState({ x: 0, y: 0, active: false });
    const [sprinting, setSprinting] = useState(false);
    const [crouching, setCrouching] = useState(false);
    const maxMoveRadius = 34;

    const resetAllPointers = useCallback(() => {
      movePointerId.current = null;
      lookPointerId.current = null;
      setMoveKnob({ x: 0, y: 0, active: false });
      onTouchInputChange({ moveX: 0, moveY: 0, sprint: false, crouch: false });
      setSprinting(false);
      setCrouching(false);
    }, [onTouchInputChange]);

    useEffect(() => {
      if (
        hud.eyeVisionActive ||
        hud.jumpscareActive ||
        hud.electrocuteFlash ||
        hud.endingMode !== 'none' ||
        isPaused
      ) {
        movePointerId.current = null;
        lookPointerId.current = null;
        setMoveKnob({ x: 0, y: 0, active: false });
        onTouchInputChange({ moveX: 0, moveY: 0 });
      }
    }, [hud.eyeVisionActive, hud.jumpscareActive, hud.electrocuteFlash, hud.endingMode, isPaused, onTouchInputChange]);

    useEffect(() => {
      const handleBlur = () => resetAllPointers();
      window.addEventListener('blur', handleBlur);
      return () => {
        window.removeEventListener('blur', handleBlur);
        onTouchInputChange({ moveX: 0, moveY: 0, sprint: false, crouch: false });
      };
    }, [resetAllPointers, onTouchInputChange]);

    const updateMoveFromClient = (clientX: number, clientY: number) => {
      const el = movePadRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      let dx = clientX - (rect.left + rect.width / 2);
      let dy = clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist > maxMoveRadius) {
        dx = (dx / dist) * maxMoveRadius;
        dy = (dy / dist) * maxMoveRadius;
      }
      setMoveKnob({ x: dx, y: dy, active: true });
      const normX = dx / maxMoveRadius;
      const normY = dy / maxMoveRadius;
      onTouchInputChange(Math.hypot(normX, normY) < 0.14 ? { moveX: 0, moveY: 0 } : { moveX: normX, moveY: normY });
    };

    const handleMovePointerDown = (e: React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (movePointerId.current !== null) return;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      movePointerId.current = e.pointerId;
      updateMoveFromClient(e.clientX, e.clientY);
    };

    const handleMovePointerMove = (e: React.PointerEvent) => {
      if (movePointerId.current === e.pointerId) updateMoveFromClient(e.clientX, e.clientY);
    };

    const handleMovePointerEnd = (e: React.PointerEvent) => {
      if (movePointerId.current !== null && movePointerId.current !== e.pointerId) return;
      movePointerId.current = null;
      setMoveKnob({ x: 0, y: 0, active: false });
      onTouchInputChange({ moveX: 0, moveY: 0 });
    };

    const handleLookPointerDown = (e: React.PointerEvent) => {
      if (lookPointerId.current !== null) return;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      lookPointerId.current = e.pointerId;
      lastLookPos.current = { x: e.clientX, y: e.clientY };
    };

    const handleLookPointerMove = (e: React.PointerEvent) => {
      if (lookPointerId.current !== e.pointerId) return;
      const dx = e.clientX - lastLookPos.current.x;
      const dy = e.clientY - lastLookPos.current.y;
      lastLookPos.current = { x: e.clientX, y: e.clientY };
      onLookDelta(dx * 1.45, dy * 1.25);
    };

    const handleLookPointerEnd = (e: React.PointerEvent) => {
      if (lookPointerId.current !== null && lookPointerId.current !== e.pointerId) return;
      lookPointerId.current = null;
    };

    const handleSprintToggle = (e: React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      const next = !sprinting;
      setSprinting(next);
      if (next && crouching) {
        setCrouching(false);
        onTouchInputChange({ sprint: true, crouch: false });
      } else {
        onTouchInputChange({ sprint: next });
      }
    };

    const handleCrouchToggle = (e: React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      const next = !crouching;
      setCrouching(next);
      if (next && sprinting) {
        setSprinting(false);
        onTouchInputChange({ crouch: true, sprint: false });
      } else {
        onTouchInputChange({ crouch: next });
      }
    };

    const canInteract = Boolean(hud.crosshairTarget) && !hud.eyeVisionActive;
    const isTargetingDoor = hud.crosshairTarget?.type === 'door' && !hud.eyeVisionActive;
    const isDoorLocked = Boolean(hud.crosshairTarget?.isDoorLocked);
    const canToggleEye = hud.eyeVisionActive || hud.eyeCharges > 0;
    const canGrabTarget =
      !hud.eyeVisionActive &&
      !hud.carriedItem &&
      Boolean(hud.crosshairTarget) &&
      GRABBABLE_INTERACTABLE_TYPES.has(hud.crosshairTarget!.type);
    const showGrabOrDrop = !hud.eyeVisionActive && (Boolean(hud.carriedItem) || canGrabTarget);

    return (
      <>
        {!hud.eyeVisionActive && (
          <div
            onPointerDown={handleLookPointerDown}
            onPointerMove={handleLookPointerMove}
            onPointerUp={handleLookPointerEnd}
            onPointerCancel={handleLookPointerEnd}
            onLostPointerCapture={handleLookPointerEnd}
            aria-label="Сенсорный обзор 3D камеры"
            className="touch-surface pointer-events-auto fixed right-0 top-14 bottom-28 left-[35%] z-15"
          />
        )}

        <div className="pointer-events-none fixed inset-0 z-25">

        {!hud.eyeVisionActive && (
          <div className="pointer-events-none absolute bottom-3 left-2.5 sm:bottom-5 sm:left-5 pb-[env(safe-area-inset-bottom)]">
            <div
              ref={movePadRef}
              onPointerDown={handleMovePointerDown}
              onPointerMove={handleMovePointerMove}
              onPointerUp={handleMovePointerEnd}
              onPointerCancel={handleMovePointerEnd}
              onLostPointerCapture={handleMovePointerEnd}
              aria-label="Джойстик движения"
              className="touch-surface pointer-events-auto relative flex h-22 w-22 sm:h-26 sm:w-26 items-center justify-center rounded-full border border-white/15 bg-black/52"
            >
              <div className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-white/10" />
              <div
                className={`pointer-events-none h-9 w-9 sm:h-10 sm:w-10 rounded-full border transition-colors duration-100 ${
                  moveKnob.active ? 'border-emerald-300/75 bg-emerald-950/90' : 'border-white/25 bg-zinc-900/85'
                }`}
                style={{ transform: `translate3d(${moveKnob.x}px, ${moveKnob.y}px, 0)` }}
              />
            </div>
          </div>
        )}

        <div className="pointer-events-auto absolute bottom-3 right-2.5 sm:bottom-5 sm:right-5 flex flex-col items-end gap-1.5 pb-[env(safe-area-inset-bottom)]">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {hud.carriedItem && !hud.eyeVisionActive && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onStowCarried();
                }}
                aria-label="Убрать предмет в слот"
                className="touch-surface flex h-11 items-center gap-1 rounded-xl border border-emerald-400/75 bg-emerald-950/90 px-2.5 text-[11px] font-semibold text-emerald-100 whitespace-nowrap transition-transform active:scale-95"
              >
                <PackagePlus className="h-4 w-4 shrink-0" />
                <span>В слот</span>
              </button>
            )}

            {showGrabOrDrop && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onGrabOrDrop();
                }}
                aria-label={hud.carriedItem ? 'Бросить предмет' : 'Взять в руки'}
                className={`touch-surface flex h-11 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold whitespace-nowrap transition-transform active:scale-95 ${
                  hud.carriedItem
                    ? 'border-cyan-400/75 bg-cyan-950/90 text-cyan-100'
                    : 'border-sky-400/75 bg-sky-950/90 text-sky-100'
                }`}
              >
                <Hand className="h-4 w-4 shrink-0" />
                <span>{hud.carriedItem ? 'Бросить' : 'Взять'}</span>
              </button>
            )}

            {hud.hasWeapon && !hud.eyeVisionActive && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onFightBack();
                }}
                aria-label="Дать отпор"
                className={`touch-surface flex h-11 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-bold whitespace-nowrap transition-transform active:scale-95 ${
                  hud.canStrikeDoctor ? 'border-red-300 bg-red-700 text-white' : 'border-red-500/45 bg-red-950/85 text-red-100'
                }`}
              >
                <img src={GAME_IMAGES.fireAxe} alt="Топор" className="h-6 w-6 rounded object-cover shrink-0" />
                <span>{hud.canStrikeDoctor ? 'УДАР!' : 'Отпор'}</span>
              </button>
            )}

            {isTargetingDoor && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onToggleDoorLock();
                }}
                aria-label="Замок двери"
                className={`touch-surface flex h-11 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold whitespace-nowrap transition-transform active:scale-95 ${
                  isDoorLocked ? 'border-red-400/80 bg-red-950/90 text-red-100' : 'border-emerald-400/75 bg-emerald-950/90 text-emerald-100'
                }`}
              >
                {isDoorLocked ? <LockOpen className="h-4 w-4 shrink-0" /> : <Lock className="h-4 w-4 shrink-0" />}
                <span>{isDoorLocked ? `${hud.crosshairTarget?.doorLockSeconds ?? 0}с` : 'Замок'}</span>
              </button>
            )}

            {canInteract && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onInteract();
                }}
                aria-label="Взаимодействовать"
                className="touch-surface flex h-11 items-center gap-1.5 rounded-xl border border-amber-400/75 bg-amber-950/90 px-3 text-[11px] font-semibold text-amber-100 whitespace-nowrap transition-transform active:scale-95"
              >
                <Hand className="h-4 w-4 shrink-0" />
                <span className="max-w-[115px] truncate">{hud.crosshairTarget?.actionText}</span>
              </button>
            )}
          </div>

          {!hud.eyeVisionActive ? (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={!canToggleEye}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  if (canToggleEye) onToggleEyeVision();
                }}
                aria-label="Принять препарат Глаз"
                className={`touch-surface relative flex h-11 w-11 items-center justify-center rounded-full border transition-transform active:scale-95 ${
                  hud.eyeCharges > 0 ? 'border-rose-400/75 bg-rose-950/90 text-rose-100' : 'border-white/10 bg-black/50 opacity-45'
                }`}
              >
                <img src={GAME_IMAGES.monsterEye} alt="Глаз" className="h-7 w-7 rounded-full object-cover" />
                <span className="font-mono-tech absolute -top-1 -right-1 rounded-full bg-black/90 border border-white/15 px-1 text-[9px] font-bold text-rose-200">
                  {hud.eyeCharges}
                </span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onToggleZoom();
                }}
                aria-label="Зум"
                className={`touch-surface flex h-11 w-11 flex-col items-center justify-center rounded-full border transition-transform active:scale-95 ${
                  hud.zoomActive ? 'border-sky-300/80 bg-sky-950/90 text-sky-100' : 'border-white/15 bg-black/62 text-zinc-300'
                }`}
              >
                <ZoomIn className="h-4 w-4" />
                <span className="text-[8px] font-medium leading-none mt-0.5">ЗУМ</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onToggleFlashlight();
                }}
                aria-label="Фонарик"
                className={`touch-surface flex h-11 w-11 flex-col items-center justify-center rounded-full border transition-transform active:scale-95 ${
                  hud.flashlightOn ? 'border-amber-300/75 bg-amber-950/85 text-amber-100' : 'border-white/15 bg-black/62 text-zinc-400'
                }`}
              >
                <Flashlight className="h-4 w-4" />
                <span className="text-[8px] font-medium leading-none mt-0.5">СВЕТ</span>
              </button>

              <div aria-hidden="true" className="h-11 w-11 pointer-events-none" />

              <button
                type="button"
                onPointerDown={handleCrouchToggle}
                aria-label="Присед"
                className={`touch-surface flex h-11 w-11 flex-col items-center justify-center rounded-full border transition-transform active:scale-95 ${
                  crouching ? 'border-emerald-400/85 bg-emerald-950/90 text-emerald-200' : 'border-white/15 bg-black/62 text-zinc-300'
                }`}
              >
                <EyeOff className="h-4 w-4" />
                <span className="text-[8px] font-medium leading-none mt-0.5">ТИХО</span>
              </button>

              <button
                type="button"
                onPointerDown={handleSprintToggle}
                aria-label="Бег"
                className={`touch-surface flex h-11 w-11 flex-col items-center justify-center rounded-full border transition-transform active:scale-95 ${
                  sprinting ? 'border-red-400/75 bg-red-950/85 text-red-100' : 'border-white/15 bg-black/62 text-zinc-300'
                }`}
              >
                <Footprints className="h-4 w-4" />
                <span className="text-[8px] font-medium leading-none mt-0.5">БЕГ</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onToggleEyeVision();
              }}
              className="touch-surface flex h-11 items-center gap-2 rounded-xl border border-rose-400 bg-rose-950/90 px-3 text-xs font-semibold text-rose-100"
            >
              <span>Очнуться ({hud.eyeVisionSeconds}с)</span>
            </button>
          )}
        </div>
      </div>
      </>
    );
  },
);
