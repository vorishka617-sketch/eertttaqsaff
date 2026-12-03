import React from 'react';
import {
  Battery,
  BatteryCharging,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Eye,
  Hammer,
  Lightbulb,
  LightbulbOff,
  Mouse,
  Navigation,
  Pause,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import { MAP_DESTINATIONS } from '../../game/map/HospitalLayout';
import type { HudSnapshot } from '../../types/game';
import { PerfMetricsBadge } from '../PerfMetricsBadge';
import { formatTime, KeyCap, renderPotionHudIcon } from './HudItemIcons';

interface HudTopBarProps {
  hud: HudSnapshot;
  isMobilePreset: boolean;
  lowBattery: boolean;
  floorShort: string;
  showRadar: boolean;
  radarIntensity: number;
  leftActive: boolean;
  rightActive: boolean;
  centerActive: boolean;
  onPause: () => void;
  onOpenMap: () => void;
  onSelectNavTarget: (id: string | null) => void;
  onToggleEyeVision: () => void;
  onOpenDebugEditor?: () => void;
}

export const HudTopBar: React.FC<HudTopBarProps> = ({
  hud,
  isMobilePreset,
  lowBattery,
  floorShort,
  showRadar,
  radarIntensity,
  leftActive,
  rightActive,
  centerActive,
  onPause,
  onOpenMap,
  onSelectNavTarget,
  onToggleEyeVision,
  onOpenDebugEditor,
}) => {
  if (hud.endingMode !== 'none' || hud.wakeUpActive) return null;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-[var(--tauri-bar-h,0px)] z-20 flex flex-col gap-1.5 p-2.5 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2 max-w-[78vw] sm:max-w-xl">
          <PerfMetricsBadge />
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-white/12 bg-[#060908]/94 px-3 py-1.5 text-[11px] text-zinc-200">
              <span className="font-semibold text-emerald-300 truncate max-w-[140px] sm:max-w-none">
                {hud.zoneName}
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="font-mono-tech text-zinc-400">{floorShort}</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span
                className={`inline-flex items-center gap-1 font-mono-tech font-medium ${
                  hud.powerCut && hud.electricalPanelBypassed
                    ? 'text-emerald-300'
                    : hud.powerCut || hud.electricalPanelBypassed
                      ? 'text-amber-300'
                      : 'text-sky-300'
                }`}
              >
                <Zap className="h-3 w-3" />
                {hud.powerCut && hud.electricalPanelBypassed
                  ? 'Ток снят'
                  : hud.powerCut
                    ? '380В · Щиток'
                    : hud.electricalPanelBypassed
                      ? '380В · Генератор'
                      : '380В'}
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span
                className={`inline-flex items-center gap-1 font-mono-tech ${
                  hud.hospitalLightsOn ? 'text-zinc-300' : 'text-amber-300 font-medium'
                }`}
              >
                {hud.hospitalLightsOn ? (
                  <Lightbulb className="h-3 w-3 text-amber-200/80" />
                ) : (
                  <LightbulbOff className="h-3 w-3 text-amber-300" />
                )}
                {hud.hospitalLightsOn ? 'Свет' : `Тьма ${hud.lightsRestoreSeconds}с`}
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="inline-flex items-center gap-1 font-mono-tech text-zinc-200">
                <Hammer className="h-3 w-3 text-zinc-400" />
                Доски {3 - hud.planksRemaining}/3
              </span>
              {isMobilePreset && (
                <>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono-tech font-medium ${
                      hud.flashlightRecharging
                        ? 'text-emerald-300'
                        : lowBattery
                          ? 'text-red-300'
                          : 'text-zinc-200'
                    }`}
                  >
                    {hud.flashlightRecharging ? (
                      <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Battery className="h-3.5 w-3.5" />
                    )}
                    {hud.battery}%
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-col gap-1 rounded-lg border border-white/10 bg-[#060908]/94 px-3 py-1.5">
              <div className="flex items-center gap-2.5">
                <span className="text-[11px] font-semibold text-zinc-100 truncate max-w-[190px] sm:max-w-[290px]">
                  {hud.questTitle}
                </span>
                <div className="h-1.5 flex-1 min-w-[56px] overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hud.stamina < 25 ? 'bg-red-400' : 'bg-emerald-400/85'
                    }`}
                    style={{ width: `${hud.stamina}%` }}
                  />
                </div>
                <span className="font-mono-tech text-[10px] text-zinc-400 shrink-0">
                  {hud.stamina}%
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          {!isMobilePreset && (
            <>
              <div
                className={`hidden md:flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium whitespace-nowrap ${
                  hud.pointerLocked
                    ? 'border-emerald-500/30 bg-[#060908]/88 text-emerald-300'
                    : 'border-amber-400/40 bg-amber-950/60 text-amber-200'
                }`}
              >
                <Mouse className="h-3.5 w-3.5 shrink-0" />
                <span>{hud.pointerLocked ? 'Мышь: обзор' : 'ЛКМ — захват мыши'}</span>
              </div>

              <div className="hidden sm:flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#060908]/88 px-2.5">
                <Clock className="h-3.5 w-3.5 text-zinc-400" />
                <span className="font-mono-tech text-xs text-zinc-200">
                  {formatTime(hud.elapsedSeconds)}
                </span>
              </div>
            </>
          )}

          {hud.hasMap && (
            <button
              type="button"
              onClick={onOpenMap}
              title="Карта корпуса Б [M]"
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors active:scale-95 whitespace-nowrap shrink-0 ${
                hud.navTarget
                  ? 'border-amber-400/70 bg-amber-950/80 text-amber-200 hover:bg-amber-900/80'
                  : 'border-white/15 bg-[#060908]/92 text-amber-100 hover:bg-zinc-900'
              }`}
            >
              <Compass className="h-4 w-4 text-amber-300" />
              {!isMobilePreset && (
                <>
                  <span className="hidden sm:inline">Карта</span>
                  <KeyCap label="M" active={Boolean(hud.navTarget)} tone="amber" size="xs" />
                </>
              )}
            </button>
          )}

          {onOpenDebugEditor && (
            <button
              type="button"
              onClick={onOpenDebugEditor}
              title="Редактор сцены и расстановки [F2]"
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-amber-500/35 bg-[#060908]/92 px-2 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-950/60 active:scale-95 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300" />
              {!isMobilePreset && (
                <>
                  <span className="hidden lg:inline">Редактор</span>
                  <KeyCap label="F2" tone="amber" size="xs" />
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onPause}
            aria-label="Пауза"
            className="flex h-9 min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#060908]/92 px-2.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-900 active:scale-95 whitespace-nowrap shrink-0"
          >
            <Pause className="h-4 w-4" />
            {!isMobilePreset && (
              <>
                <span className="hidden sm:inline">Пауза</span>
                <KeyCap label="Esc" size="xs" />
              </>
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1 px-2">
        {hud.navTarget && !hud.jumpscareActive && !hud.eyeVisionActive && (
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-amber-400/55 bg-[#0a0f0d]/92 px-2 py-1 text-xs shadow-lg">
            <button
              type="button"
              aria-label="Предыдущая комната маршрута"
              onClick={() => {
                const idx = MAP_DESTINATIONS.findIndex((d) => d.id === hud.navTarget?.id);
                const nextIdx = (idx - 1 + MAP_DESTINATIONS.length) % MAP_DESTINATIONS.length;
                onSelectNavTarget(MAP_DESTINATIONS[nextIdx].id);
              }}
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-zinc-900 text-zinc-300 hover:text-white"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <button type="button" onClick={onOpenMap} className="flex items-center gap-2 px-1 text-left" title="Открыть карту">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-amber-400/60 bg-amber-500/20 text-amber-300"
                style={{ transform: `rotate(${Math.round((hud.navTarget.arrowAngleRad * 180) / Math.PI)}deg)` }}
              >
                <Navigation className="h-3.5 w-3.5 fill-current" />
              </span>
              <div className="leading-tight">
                <div className="text-[11px] font-bold text-amber-200 max-w-[165px] sm:max-w-[230px] truncate">
                  {hud.navTarget.name}
                </div>
                <div className="font-mono-tech text-[10px] text-zinc-400">
                  {hud.navTarget.floor === 'basement' ? 'Подвал -3.4м' : '1 этаж'} · {hud.navTarget.distanceMeters}м
                </div>
              </div>
            </button>

            <button
              type="button"
              aria-label="Следующая комната маршрута"
              onClick={() => {
                const idx = MAP_DESTINATIONS.findIndex((d) => d.id === hud.navTarget?.id);
                const nextIdx = (idx + 1) % MAP_DESTINATIONS.length;
                onSelectNavTarget(MAP_DESTINATIONS[nextIdx].id);
              }}
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-zinc-900 text-zinc-300 hover:text-white"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              aria-label="Сбросить маршрут"
              onClick={() => onSelectNavTarget(null)}
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-zinc-900 text-zinc-400 hover:text-red-300"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {hud.eyeVisionActive && !hud.jumpscareActive && (
          <button
            type="button"
            onClick={onToggleEyeVision}
            className="pointer-events-auto flex items-center gap-2 rounded-lg border border-rose-400/65 bg-[#19050e]/92 px-3 py-1.5 text-xs font-semibold text-rose-100 shadow-lg shadow-rose-950/40"
          >
            <Eye className="h-3.5 w-3.5 text-rose-300" />
            <span>Взгляд Г. Морозова · {hud.eyeVisionSeconds}с</span>
            {!isMobilePreset && <KeyCap label="V" active tone="rose" size="xs" />}
            <span className="text-rose-300">Очнуться</span>
          </button>
        )}

        {showRadar && (
          <div
            className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-[#080506]/88 px-2.5 py-0.5 text-[10px] font-medium"
            style={{ opacity: Math.min(1, 0.45 + radarIntensity * 0.55) }}
          >
            <span className={`flex items-center gap-0.5 font-mono-tech ${leftActive ? 'text-red-400 font-bold' : 'text-zinc-600'}`}>
              <ChevronLeft className="h-3 w-3" />
              СЛЕВА
            </span>
            <span className="text-zinc-600">·</span>
            <span className={`font-mono-tech ${centerActive ? 'text-red-300 font-semibold' : 'text-zinc-300'}`}>
              ПИЛА {Math.round(hud.doctorDistance)}м
            </span>
            <span className="text-zinc-600">·</span>
            <span className={`flex items-center gap-0.5 font-mono-tech ${rightActive ? 'text-red-400 font-bold' : 'text-zinc-600'}`}>
              СПРАВА
              <ChevronRight className="h-3 w-3" />
            </span>
          </div>
        )}

        {hud.doctorEnragedSpeech && !hud.jumpscareActive && (
          <div className="rounded-lg border border-red-500/70 bg-[#1a0508]/95 px-3.5 py-1 text-center shadow-lg">
            <span className="text-xs font-semibold text-red-100">
              Г. Морозов Алексеевич: «{hud.doctorEnragedSpeech}»
            </span>
          </div>
        )}

        {hud.doctorRespawnSeconds > 0 && (
          <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/88 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
            Врач вырублен: {hud.doctorRespawnSeconds}с
          </div>
        )}

        {hud.doorBreachSeconds > 0 && (
          <div className="rounded-lg border border-amber-500/50 bg-amber-950/88 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
            Замок под ударом (~{hud.doorBreachSeconds}с)
          </div>
        )}

        {hud.statusMessage && !hud.jumpscareActive && (
          <div className="rounded-lg border border-white/12 bg-[#070908]/92 px-3 py-1 text-center text-[11px] sm:text-xs font-medium text-zinc-100 max-w-md">
            {hud.statusMessage}
          </div>
        )}

        {(hud.potion.activeEffect !== 'none' || hud.potion.primerColor !== null) && !hud.jumpscareActive && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hud.potion.activeEffect !== 'none' && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 shadow-lg ${
                  hud.potion.activeEffect === 'invisibility_nv'
                    ? 'border-emerald-400/65 bg-[#051814]/94 text-emerald-100'
                    : hud.potion.activeEffect === 'speed'
                      ? 'border-sky-400/65 bg-[#051420]/94 text-sky-100'
                      : hud.potion.activeEffect === 'dizziness'
                        ? 'border-amber-400/65 bg-[#1b1004]/94 text-amber-100'
                        : 'border-purple-400/65 bg-[#160721]/94 text-purple-100'
                }`}
              >
                {renderPotionHudIcon(hud.potion.activeEffect, hud.potion.primerColor, 'h-6 w-6 shrink-0')}
                <div className="flex flex-col min-w-[130px] max-w-[240px]">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="truncate">{hud.potion.effectLabel}</span>
                    <span className="font-mono-tech tabular-nums text-[11px] font-bold shrink-0">
                      {hud.potion.remainingSeconds.toFixed(1)}с
                    </span>
                  </div>
                  {hud.potion.effectHint && (
                    <span className="text-[10px] opacity-80 truncate">{hud.potion.effectHint}</span>
                  )}
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-sm bg-black/60">
                    <div
                      className={`h-full transition-all duration-100 ${
                        hud.potion.activeEffect === 'invisibility_nv'
                          ? 'bg-emerald-400'
                          : hud.potion.activeEffect === 'speed'
                            ? 'bg-sky-400'
                            : hud.potion.activeEffect === 'dizziness'
                              ? 'bg-amber-400'
                              : 'bg-purple-400'
                      }`}
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(
                            100,
                            hud.potion.durationSeconds > 0
                              ? (hud.potion.remainingSeconds / hud.potion.durationSeconds) * 100
                              : 0,
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {hud.potion.primerColor !== null && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 shadow-lg ${
                  hud.potion.primerColor === 'black'
                    ? 'border-zinc-400/55 bg-[#0c0d10]/94 text-zinc-100'
                    : 'border-blue-400/60 bg-[#071326]/94 text-blue-100'
                }`}
              >
                {renderPotionHudIcon('none', hud.potion.primerColor, 'h-5 w-5 shrink-0')}
                <div className="flex flex-col leading-tight">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                    <span>{hud.potion.primerColor === 'black' ? 'Чёрная основа' : 'Синяя основа'}</span>
                    <span className="font-mono-tech tabular-nums text-amber-300">
                      {hud.potion.primerRemainingSeconds.toFixed(1)}с
                    </span>
                  </div>
                  <span className="text-[9px] text-zinc-300">
                    {hud.potion.primerColor === 'black'
                      ? 'Выпейте Синее -> Невидимость'
                      : 'Выпейте Чёрное -> Ускорение'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
