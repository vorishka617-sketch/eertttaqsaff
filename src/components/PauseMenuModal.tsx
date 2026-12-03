import React from 'react';
import { Home, Layers, Play, Power, RotateCcw, Settings } from 'lucide-react';
import type { UiPreset } from '../types/game';

interface PauseMenuModalProps {
  zoneName: string;
  uiPreset: UiPreset;
  isTauri: boolean;
  onResume: () => void;
  onOpenDebugEditor: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onReturnMenu: () => void;
  onExitApp: () => void;
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  zoneName,
  uiPreset,
  isTauri,
  onResume,
  onOpenDebugEditor,
  onOpenSettings,
  onRestart,
  onReturnMenu,
  onExitApp,
}) => (
  <div className="fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-40 flex items-center justify-center bg-black/80 p-4">
    <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#0a0d0c] p-6 text-zinc-100 shadow-2xl space-y-5">
      <div className="space-y-1 text-center">
        <h2 className="font-display text-3xl font-bold">Пауза</h2>
        <p className="text-xs text-zinc-400">
          {zoneName} · Пресет: {uiPreset === 'pc' ? 'ПК' : 'Телефон'}
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-600"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Продолжить</span>
        </button>
        <button
          type="button"
          onClick={onOpenDebugEditor}
          className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/45 px-4 py-2.5 text-sm font-medium text-amber-200 hover:bg-amber-900/60"
        >
          <Layers className="h-4 w-4 text-amber-300" />
          <span>Редактор сцены [F2]</span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
        >
          <Settings className="h-4 w-4" />
          <span>Настройки и пресет HUD</span>
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Начать заново</span>
        </button>
        <button
          type="button"
          onClick={onReturnMenu}
          className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/10 bg-black/40 px-4 py-2.5 text-sm font-medium text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
        >
          <Home className="h-4 w-4" />
          <span>Выйти в меню</span>
        </button>
        {isTauri && (
          <button
            type="button"
            onClick={onExitApp}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-red-500/25 bg-red-950/25 px-4 py-2 text-xs font-medium text-red-300 hover:bg-red-950/50 hover:text-red-200"
          >
            <Power className="h-3.5 w-3.5" />
            <span>Выйти из игры</span>
          </button>
        )}
      </div>
    </div>
  </div>
);
