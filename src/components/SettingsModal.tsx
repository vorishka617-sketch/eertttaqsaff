import React from 'react';
import {
  CloudFog,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  SlidersHorizontal,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import {
  TARGET_FPS_OPTIONS,
  type EffectResolutionScale,
  type GameSettings,
  type ShaderQuality,
  type UiPreset,
} from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#0a0d0c] p-5 sm:p-6 text-zinc-100 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-red-400" />
            <h2 className="font-display text-2xl font-bold">Настройки 3D и Звука</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* UI/UX + HUD Preset */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-zinc-400">
            Пресет интерфейса и управления (UI/UX + HUD)
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['pc', 'ПК (Клавиатура и мышь)', Monitor],
                ['mobile', 'Телефон (Сенсор и HUD)', Smartphone],
              ] as [UiPreset, string, typeof Monitor][]
            ).map(([val, label, Icon]) => (
              <button
                key={val}
                type="button"
                onClick={() => update('uiPreset', val)}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  settings.uiPreset === val
                    ? 'border-emerald-500/70 bg-emerald-950/60 text-white'
                    : 'border-white/10 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {onToggleFullscreen && (
            <div className="flex items-center justify-between pt-2">
              <div>
                <span className="block text-xs font-medium text-zinc-200">
                  Режим экрана [F11]
                </span>
                <span className="text-[11px] text-zinc-500">
                  Переключение между окном и полным экраном
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isFullscreen
                    ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200'
                    : 'border-white/15 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Оконный</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Полный экран</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* 3D WebGL Lighting & Fog */}
        <div className="space-y-4 border-t border-white/10 pt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-zinc-400">
            <Sun className="h-3.5 w-3.5 text-amber-300" />
            Графика 3D, Яркость и Туман
          </h3>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>Яркость (тёмный полумрак WebGL)</span>
              <span className="font-mono-tech text-zinc-300">
                {settings.brightness.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={2.0}
              max={10.0}
              step={0.25}
              value={settings.brightness}
              onChange={(e) => update('brightness', parseFloat(e.target.value))}
              className="w-full accent-red-600 h-2 cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1.5">
                <CloudFog className="h-3.5 w-3.5 text-emerald-300" />
                Туман коридоров (пробивается фонарём)
              </span>
              <span className="font-mono-tech text-zinc-300">
                {settings.fogDensity.toFixed(3)}
              </span>
            </div>
            <input
              type="range"
              min={0.005}
              max={0.055}
              step={0.005}
              value={settings.fogDensity}
              onChange={(e) => update('fogDensity', parseFloat(e.target.value))}
              className="w-full accent-red-600 h-2 cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>Чувствительность 3D-камеры</span>
              <span className="font-mono-tech text-zinc-300">
                {settings.lookSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.lookSensitivity}
              onChange={(e) => update('lookSensitivity', parseFloat(e.target.value))}
              className="w-full accent-red-600 h-2 cursor-pointer"
            />
          </label>
        </div>

        {/* Audio Mixer */}
        <div className="space-y-4 border-t border-white/10 pt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-zinc-400">
            <Volume2 className="h-3.5 w-3.5 text-red-400" />
            Звуковой микшер (Web Audio)
          </h3>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>Общая громкость</span>
              <span className="font-mono-tech text-zinc-400">
                {Math.round(settings.masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => update('masterVolume', parseFloat(e.target.value))}
              className="w-full accent-red-600 h-2 cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>Эмбиент и гул лечебницы</span>
              <span className="font-mono-tech text-zinc-400">
                {Math.round(settings.ambientVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.ambientVolume}
              onChange={(e) => update('ambientVolume', parseFloat(e.target.value))}
              className="w-full accent-red-600 h-2 cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>Шаги, скример и сердцебиение</span>
              <span className="font-mono-tech text-zinc-400">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => update('sfxVolume', parseFloat(e.target.value))}
              className="w-full accent-red-600 h-2 cursor-pointer"
            />
          </label>
        </div>

        {/* WebGL Mixer Quality */}
        <div className="space-y-2 border-t border-white/10 pt-4">
          <span className="block text-xs font-semibold text-zinc-400">
            Качество WebGL-шейдеров
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['high', 'Высокое (Шейдеры + VHS + Глитч)'],
                ['performance', 'Производительность (Без шейдеров, +FPS)'],
              ] as [ShaderQuality, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => update('shaderQuality', val)}
                className={`min-h-[44px] rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  settings.shaderQuality === val
                    ? 'border-red-500/70 bg-red-950/60 text-white'
                    : 'border-white/10 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="pt-2 space-y-1.5">
            <span className="block text-xs font-semibold text-zinc-400">
              Разрешение эффектов (Туман / Постобработка)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  [0.5, '0.5x (Макс. FPS)'],
                  [0.75, '0.75x (Баланс)'],
                  [1.0, '1.0x (Полное)'],
                ] as [EffectResolutionScale, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => update('effectScale', val)}
                  className={`min-h-[44px] rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.effectScale === val
                      ? 'border-emerald-500/70 bg-emerald-950/60 text-white'
                      : 'border-white/10 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* FPS & V-Sync */}
          <div className="pt-2 space-y-2.5 border-t border-white/10">
            <div className="flex items-center justify-between gap-3 pt-1">
              <div>
                <span className="block text-xs font-semibold text-zinc-200">
                  Вертикальная синхронизация (V-Sync)
                </span>
                <span className="text-[11px] text-zinc-500">
                  Синхронизация с частотой экрана (убирает разрывы кадра)
                </span>
              </div>
              <button
                type="button"
                onClick={() => update('vsync', !settings.vsync)}
                className={`min-h-[40px] min-w-[74px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  settings.vsync
                    ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200'
                    : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {settings.vsync ? 'Вкл' : 'Выкл'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-400">
                  Ограничение частоты кадров (FPS)
                </span>
                <span className="font-mono-tech text-zinc-300">
                  {settings.targetFps === 0 ? '∞ Без лимита' : `${settings.targetFps} FPS`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {TARGET_FPS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => update('targetFps', opt.value)}
                    className={`min-h-[38px] rounded-lg border px-2 py-1.5 text-xs font-mono-tech font-medium transition-colors whitespace-nowrap ${
                      settings.targetFps === opt.value
                        ? 'border-amber-500/75 bg-amber-950/55 text-amber-100'
                        : 'border-white/10 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.value === 0 ? '∞' : opt.value}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Vibration */}
        <div className="flex items-center justify-between border-t border-white/10 pt-4">
          <div>
            <span className="block text-xs font-medium text-zinc-200">
              Вибрация при скримере (Android)
            </span>
            <span className="text-[11px] text-zinc-500">Тактильный удар при поимке</span>
          </div>
          <button
            type="button"
            onClick={() => update('vibration', !settings.vibration)}
            className={`min-h-[40px] min-w-[68px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              settings.vibration
                ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200'
                : 'border-white/10 bg-zinc-900 text-zinc-400'
            }`}
          >
            {settings.vibration ? 'Вкл' : 'Выкл'}
          </button>
        </div>

        <div className="flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg bg-zinc-100 px-5 py-2 text-xs font-semibold text-zinc-950 hover:bg-white"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
