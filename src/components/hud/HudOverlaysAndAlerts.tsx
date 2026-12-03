import React from 'react';
import type { HudSnapshot } from '../../types/game';

interface HudOverlaysAndAlertsProps {
  hud: HudSnapshot;
  edgeAlpha: number;
  vhsPower: number;
  vhsLeftWeight: number;
  vhsRightWeight: number;
}

export const HudOverlaysAndAlerts: React.FC<HudOverlaysAndAlertsProps> = ({
  hud,
  edgeAlpha,
  vhsPower,
  vhsLeftWeight,
  vhsRightWeight,
}) => (
  <>
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-150"
      style={{
        opacity: edgeAlpha,
        background:
          'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 46%, rgba(125,6,12,0.88) 100%)',
      }}
    />

    {hud.endingMode !== 'none' && (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-35 flex items-center justify-center bg-black transition-opacity duration-300"
        style={{
          opacity:
            hud.endingMode === 'escape_walk'
              ? Math.max(0, (hud.endingProgress - 0.55) * 2.2)
              : Math.max(0.25, hud.endingProgress * 0.92),
        }}
      >
        <span
          className={`font-display text-4xl sm:text-6xl font-bold tracking-widest uppercase ${
            hud.endingMode === 'escape_walk' ? 'text-emerald-200' : 'text-red-500'
          }`}
        >
          {hud.endingMode === 'escape_walk' ? 'The End' : 'You Lost'}
        </span>
      </div>
    )}

    {vhsPower > 0.04 && (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-11 transition-opacity duration-100"
        style={{
          opacity: Math.min(0.85, vhsPower),
          backgroundImage: `
            linear-gradient(90deg, rgba(220,25,45,${(0.38 * vhsLeftWeight).toFixed(2)}) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 76%, rgba(220,25,45,${(0.38 * vhsRightWeight).toFixed(2)}) 100%),
            repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px)
          `,
        }}
      />
    )}

    {hud.eyeVisionActive && !hud.jumpscareActive && (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-15 border-2 border-rose-500/35"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(120,18,54,0.08) 38%, rgba(35,4,18,0.74) 100%)',
        }}
      />
    )}

    {hud.electrocuteFlash && (
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 bg-sky-300/65" />
    )}

    {hud.wakeUpActive && hud.endingMode === 'none' && (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-35 overflow-hidden"
        style={{
          backdropFilter: hud.wakeUpBlurPx > 0.15 ? `blur(${hud.wakeUpBlurPx}px)` : undefined,
        }}
      >
        <div
          className="absolute inset-x-0 top-0 bg-black transition-[height] duration-75"
          style={{
            height: `${Math.round(hud.wakeUpBlink * 52)}%`,
            boxShadow: '0 24px 36px rgba(0,0,0,0.92)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 bg-black transition-[height] duration-75"
          style={{
            height: `${Math.round(hud.wakeUpBlink * 52)}%`,
            boxShadow: '0 -24px 36px rgba(0,0,0,0.92)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-12 flex justify-center transition-opacity duration-300"
          style={{ opacity: Math.max(0, 1 - hud.wakeUpProgress * 1.15) }}
        >
          <span className="font-mono-tech text-xs tracking-widest uppercase text-zinc-300/80">
            Изолятор №407 · Пробуждение...
          </span>
        </div>
      </div>
    )}
  </>
);
