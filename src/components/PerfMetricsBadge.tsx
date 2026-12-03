import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { PerfMetricsStore } from '../game/core/PerfMetricsStore';

const RING_RADIUS = 17;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const PerfMetricsBadge: React.FC = React.memo(() => {
  const snap = useSyncExternalStore(PerfMetricsStore.subscribe, PerfMetricsStore.getSnapshot);
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const refFps = snap.targetFps > 0 ? snap.targetFps : Math.max(60, snap.fps);
  const fpsRatio = Math.max(0.06, Math.min(1, snap.fps / Math.min(120, refFps)));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - fpsRatio);

  const ringColor = snap.contextLost
    ? '#ef4444'
    : snap.fps >= 50
      ? '#34d399'
      : snap.fps >= 30
        ? '#fbbf24'
        : '#f87171';

  const textColorClass = snap.contextLost
    ? 'text-red-400'
    : snap.fps >= 50
      ? 'text-emerald-300'
      : snap.fps >= 30
        ? 'text-amber-300'
        : 'text-red-300';

  const showPopover = open || hovered;

  return (
    <div
      ref={containerRef}
      className="pointer-events-auto relative shrink-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`FPS ${snap.fps}, нажмите для подробностей производительности`}
        aria-expanded={open}
        title="Метрики производительности (FPS / пулы / загрузка)"
        className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#060908]/94 shadow-lg transition-colors hover:border-white/30 active:scale-95"
      >
        <svg viewBox="0 0 42 42" className="h-10 w-10 -rotate-90" aria-hidden="true">
          <circle
            cx="21"
            cy="21"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.10)"
            strokeWidth="2.8"
          />
          <circle
            cx="21"
            cy="21"
            r={RING_RADIUS}
            fill="none"
            stroke={ringColor}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            className="transition-[stroke-dashoffset,stroke] duration-200"
          />
        </svg>
        <span
          className={`font-mono-tech tabular-nums absolute text-[11px] font-bold leading-none ${textColorClass}`}
        >
          {snap.contextLost ? 'GL!' : snap.fps}
        </span>
      </button>

      {showPopover && (
        <div className="absolute left-0 top-12 z-40 min-w-[236px] rounded-xl border border-white/15 bg-[#060908]/96 p-3 text-[11px] text-zinc-200 shadow-2xl space-y-2">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-semibold text-zinc-100">Производительность 3D</span>
            <span className={`font-mono-tech tabular-nums font-bold ${textColorClass}`}>
              {snap.fps} FPS · {snap.frameMs.toFixed(1)} мс
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
            <span className="text-zinc-400">Лимит / V-Sync</span>
            <span className="font-mono-tech tabular-nums text-right text-amber-200">
              {snap.targetFps === 0 ? '∞' : snap.targetFps} · {snap.vsync ? 'V-Sync' : 'NoSync'}
            </span>

            <span className="text-zinc-400">Эффекты / туман</span>
            <span className="font-mono-tech tabular-nums text-right text-zinc-100">
              {snap.effectScale}x
            </span>

            <span className="text-zinc-400">Пулы частиц</span>
            <span className="font-mono-tech tabular-nums text-right text-zinc-100">
              {snap.activePooled} / {snap.poolCapacity}
            </span>

            <span className="text-zinc-400">Загрузка карты</span>
            <span className="font-mono-tech tabular-nums text-right text-zinc-100">
              {snap.mapLoadMs.toFixed(1)} мс
            </span>

            <span className="text-zinc-400">Рендерер</span>
            <span className="font-mono-tech text-right text-zinc-300">
              {snap.rendererMode === 'offscreen'
                ? 'Worker WebGL2'
                : snap.rendererMode === 'main'
                  ? 'Main WebGL'
                  : 'Инициализация'}
            </span>

            <span className="text-zinc-400">Шейдеры</span>
            <span
              className={`font-mono-tech text-right ${
                snap.contextLost
                  ? 'text-red-400'
                  : snap.prewarmed
                    ? 'text-emerald-300'
                    : 'text-amber-300'
              }`}
            >
              {snap.contextLost
                ? 'Восстановление GL'
                : snap.prewarmed
                  ? 'Прогреты'
                  : 'Прогрев...'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
});
