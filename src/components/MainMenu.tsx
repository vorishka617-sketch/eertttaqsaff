import React, { useState } from 'react';
import {
  CloudFog,
  Gamepad2,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  Power,
  Settings,
  Shield,
  Skull,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Volume2,
} from 'lucide-react';
import {
  TARGET_FPS_OPTIONS,
  type DifficultyMode,
  type EffectResolutionScale,
  type GameSettings,
  type UiPreset,
} from '../types/game';
import { MenuHospitalBackground3D } from './MenuHospitalBackground3D';

interface MainMenuProps {
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  onStartGame: () => void;
  onOpenSettingsModal: () => void;
  onUnlockAudio: () => void;
  isDesktop?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onExitApp?: () => void;
}

type MenuTab = 'play' | 'settings' | 'controls';

export const MainMenu: React.FC<MainMenuProps> = ({
  settings,
  onChangeSettings,
  onStartGame,
  onOpenSettingsModal,
  onUnlockAudio,
  isDesktop = false,
  isFullscreen = false,
  onToggleFullscreen,
  onExitApp,
}) => {
  const [activeTab, setActiveTab] = useState<MenuTab>('play');

  const setPreset = (uiPreset: UiPreset) => {
    onUnlockAudio();
    onChangeSettings({ ...settings, uiPreset });
  };

  const setDifficulty = (difficulty: DifficultyMode) => {
    onUnlockAudio();
    onChangeSettings({ ...settings, difficulty });
  };

  const updateSetting = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChangeSettings({ ...settings, [key]: value });
  };

  return (
    <div
      onPointerDown={onUnlockAudio}
      className="relative flex h-full w-full flex-col justify-between overflow-y-auto bg-[#040605] pt-[var(--tauri-bar-h,0px)] text-[#e4e4e0]"
    >
      {/* Full-Viewport 3D Flickering Corridor + Г. Морозов Алексеевич */}
      <MenuHospitalBackground3D
        difficulty={settings.difficulty}
        targetFps={settings.targetFps}
        vsync={settings.vsync}
      />

      {/* Subtle directional gradient scrim & CRT scanlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-1"
        style={{
          background:
            'linear-gradient(95deg, rgba(4,6,5,0.92) 0%, rgba(4,6,5,0.72) 45%, rgba(4,6,5,0.18) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-1 opacity-15"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 4px)',
        }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 border-b border-white/10 bg-black/35 px-5 py-3.5 sm:px-10">
        <span className="text-xs font-medium tracking-wide text-zinc-300 whitespace-nowrap shrink-0">
          Лечебница Св. Варфоломея · Корпус Б
        </span>

        <nav className="hidden sm:flex items-center gap-6 text-xs font-medium">
          {(
            [
              ['play', 'Вход', Play],
              ['settings', 'Настройки', SlidersHorizontal],
              ['controls', 'Инструкция', Gamepad2],
            ] as [MenuTab, string, typeof Play][]
          ).map(([tab, label, Icon]) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                onUnlockAudio();
                setActiveTab(tab);
              }}
              className={`flex items-center gap-1.5 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab
                  ? 'text-zinc-100 border-b border-red-500'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                onToggleFullscreen();
              }}
              title="Переключить полноэкранный режим [F11]"
              className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-black/75 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-900 whitespace-nowrap shrink-0"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-zinc-300" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-zinc-300" />
              )}
              <span className="hidden md:inline">
                {isFullscreen ? 'В окно' : 'Полный экран'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onOpenSettingsModal();
            }}
            className="flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-black/75 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <Settings className="h-4 w-4 text-zinc-300" />
            <span>Параметры</span>
          </button>
        </div>
      </header>

      {/* Main Content Over Live 3D Hospital Backdrop */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-6 px-5 py-5 sm:px-10 lg:grid-cols-12">
        <div className="lg:col-span-6 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="font-mono-tech text-red-400">02:47</span>
              <span aria-hidden="true">·</span>
              <span>Изолятор №407 · Подвал -3.4м</span>
            </div>
            <h1
              className="font-display text-4xl font-bold leading-[1.03] tracking-tight text-zinc-100 sm:text-5xl drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]"
              style={{ textWrap: 'balance' }}
            >
              Deadbolt: The Asylum Shift
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-zinc-300">
              Сразитесь с Г. Морозовым Алексеевичем ради ключа от подвала, разбейте витрину в
              Морге, запустите дизель-генератор и вырубите свет во всём здании, чтобы ускользнуть.
            </p>
          </div>

          {/* Mobile Tabs */}
          <div className="flex sm:hidden items-center gap-1 rounded-lg border border-white/12 bg-black/80 p-1">
            {(
              [
                ['play', 'Вход'],
                ['settings', 'Настройки'],
                ['controls', 'Инструкция'],
              ] as [MenuTab, string][]
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`flex-1 min-h-[38px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'play' && (
            <div className="space-y-4">
              {/* UI Preset */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-zinc-300">
                  Пресет управления и HUD
                </span>
                <div className="grid grid-cols-2 gap-2 max-w-md">
                  <button
                    type="button"
                    onClick={() => setPreset('pc')}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      settings.uiPreset === 'pc'
                        ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                        : 'border-white/15 bg-black/75 text-zinc-300 hover:bg-zinc-900'
                    }`}
                  >
                    <Monitor className="h-4 w-4 shrink-0" />
                    <span>ПК (Мышь + WASD)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreset('mobile')}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      settings.uiPreset === 'mobile'
                        ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                        : 'border-white/15 bg-black/75 text-zinc-300 hover:bg-zinc-900'
                    }`}
                  >
                    <Smartphone className="h-4 w-4 shrink-0" />
                    <span>Телефон (Сенсор)</span>
                  </button>
                </div>
              </div>

              {/* Difficulty */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-zinc-300">Режим сложности</span>
                <div className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/75 p-1">
                  <button
                    type="button"
                    onClick={() => setDifficulty('normal')}
                    className={`flex min-h-[38px] items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      settings.difficulty === 'normal'
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>Обычный</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDifficulty('nightmare')}
                    className={`flex min-h-[38px] items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      settings.difficulty === 'nightmare'
                        ? 'bg-red-700 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Skull className="h-3.5 w-3.5" />
                    <span>Кошмар (Кровь)</span>
                  </button>
                </div>
              </div>

              {/* Primary CTA */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onUnlockAudio();
                    onStartGame();
                  }}
                  className="flex min-h-[50px] items-center justify-center gap-2.5 rounded-lg border border-red-400/40 bg-red-700 px-8 py-3 text-sm font-bold tracking-wide text-white shadow-xl shadow-red-950/60 transition-colors hover:bg-red-600 active:scale-[0.99] whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>ВОЙТИ В КОРПУС</span>
                </button>
                {isDesktop && onExitApp && (
                  <button
                    type="button"
                    onClick={onExitApp}
                    className="flex min-h-[50px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-black/75 px-5 py-3 text-xs font-semibold text-zinc-300 transition-colors hover:border-red-500/40 hover:bg-red-950/40 hover:text-red-200 whitespace-nowrap"
                  >
                    <Power className="h-4 w-4" />
                    <span>Выход</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="rounded-xl border border-white/15 bg-[#070a09]/92 p-4 sm:p-5 space-y-3.5 max-w-md">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-200">
                    <Sun className="h-3.5 w-3.5 text-amber-300" />
                    Яркость 3D
                  </span>
                  <span className="font-mono-tech text-zinc-400">
                    {settings.brightness.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={2.0}
                  max={10.0}
                  step={0.25}
                  value={settings.brightness}
                  onChange={(e) => updateSetting('brightness', parseFloat(e.target.value))}
                  className="w-full accent-red-600 h-2 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-200">
                    <CloudFog className="h-3.5 w-3.5 text-emerald-300" />
                    Туман коридоров
                  </span>
                  <span className="font-mono-tech text-zinc-400">
                    {settings.fogDensity.toFixed(3)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.005}
                  max={0.055}
                  step={0.005}
                  value={settings.fogDensity}
                  onChange={(e) => updateSetting('fogDensity', parseFloat(e.target.value))}
                  className="w-full accent-red-600 h-2 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-200">
                    <Volume2 className="h-3.5 w-3.5 text-red-400" />
                    Громкость звука
                  </span>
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
                  onChange={(e) => updateSetting('masterVolume', parseFloat(e.target.value))}
                  className="w-full accent-red-600 h-2 cursor-pointer"
                />
              </label>

              <div className="space-y-1.5 pt-0.5">
                <span className="block text-xs text-zinc-200">
                  Разрешение эффектов (Туман / Постпроцесс)
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      [0.5, '0.5x'],
                      [0.75, '0.75x'],
                      [1.0, '1.0x'],
                    ] as [EffectResolutionScale, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateSetting('effectScale', val)}
                      className={`min-h-[38px] rounded-lg border px-2 py-1 text-xs font-mono-tech font-medium transition-colors whitespace-nowrap ${
                        settings.effectScale === val
                          ? 'border-emerald-500/70 bg-emerald-950/60 text-white'
                          : 'border-white/12 bg-zinc-900/80 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-200">Частота кадров (FPS) и V-Sync</span>
                  <button
                    type="button"
                    onClick={() => updateSetting('vsync', !settings.vsync)}
                    className={`rounded border px-2 py-0.5 text-[11px] font-mono-tech font-medium transition-colors ${
                      settings.vsync
                        ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200'
                        : 'border-white/15 bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    V-Sync: {settings.vsync ? 'Вкл' : 'Выкл'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {TARGET_FPS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateSetting('targetFps', opt.value)}
                      className={`min-h-[34px] rounded-lg border px-1.5 py-1 text-[11px] font-mono-tech font-medium transition-colors whitespace-nowrap ${
                        settings.targetFps === opt.value
                          ? 'border-amber-500/70 bg-amber-950/55 text-amber-100'
                          : 'border-white/12 bg-zinc-900/80 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {opt.value === 0 ? '∞' : opt.value}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenSettingsModal}
                className="w-full min-h-[42px] rounded-lg border border-white/15 bg-zinc-900/90 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                Открыть полные настройки графики и звука
              </button>
            </div>
          )}

          {activeTab === 'controls' && (
            <div className="rounded-xl border border-white/15 bg-[#070a09]/92 p-4 sm:p-5 space-y-3 max-w-md text-xs text-zinc-300 leading-relaxed">
              <p>
                <strong className="text-zinc-100">1. Топор и Подвал:</strong> Возьмите Пожарный
                топор и ударьте Г. Морозова Алексеевича вплотную [ЛКМ]. Из него выпадет Ключ от
                подвала, а Разбитым топором разбейте витрину в Морге ради Ключа от сейфа.
              </p>
              <p>
                <strong className="text-zinc-100">2. Генератор (Кнопки А / Б):</strong> Найдите
                Дизель (Хозблок) и АКБ (Пост охраны). В подвале (-3.4м) Кнопка А снимет 380В, а
                Кнопка Б вырубит свет во всём здании — без фонаря [F] и в приседе [Shift] врач
                слепнет до 0.5–1м!
              </p>
              <p>
                <strong className="text-zinc-100">3. Побег:</strong> Откройте Сейф за Мастер-ключом,
                сорвите 3 доски Ломом и выходите через Главную дверь.
              </p>
              <div className="border-t border-white/10 pt-2.5 text-[11px] text-zinc-400">
                <strong className="text-zinc-200 block mb-1">Управление на ПК:</strong>
                WASD — шаг · Shift — присед (вкл/выкл) · Space — бег · E — действие · R — засов ·
                ЛКМ — удар топором · F — фонарь · V — «Глаз» · ПКМ / Z — зум · Колёсико / СКМ /
                1–5 — инвентарь
              </div>
            </div>
          )}
        </div>

        {/* Right spacer letting the live 3D Doctor & Flickering Corridor Lamps breathe visually */}
        <div className="hidden lg:flex lg:col-span-6 h-full items-end justify-end pb-4">
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/65 px-3 py-1.5 text-[11px] text-zinc-300">
            <Volume2 className="h-3.5 w-3.5 text-red-500" />
            <span>Г. Морозов Алексеевич патрулирует коридор</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 flex items-center justify-between border-t border-white/10 bg-black/45 px-5 py-3 text-xs text-zinc-400 sm:px-10">
        <span>Корпус Б · 2 уровня (0м и подвал -3.4м)</span>
        <span>Пресет: {settings.uiPreset === 'pc' ? 'ПК' : 'Телефон'}</span>
      </footer>
    </div>
  );
};
