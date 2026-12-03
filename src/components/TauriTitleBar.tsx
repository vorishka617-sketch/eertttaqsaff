import React, { useEffect, useState } from 'react';
import { Copy, Maximize2, Minimize2, Minus, Square, X } from 'lucide-react';
import {
  closeDesktopWindow,
  isDesktopWindowMaximized,
  isTauriRuntime,
  minimizeDesktopWindow,
  startDesktopWindowDrag,
  toggleMaximizeDesktopWindow,
} from '../utils/tauriBridge';

interface TauriTitleBarProps {
  visible: boolean;
  subtitle?: string;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const TauriTitleBar: React.FC<TauriTitleBarProps> = ({
  visible,
  subtitle,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!visible || !isTauriRuntime()) return;
    let active = true;
    const syncMax = () => {
      void isDesktopWindowMaximized().then((m) => {
        if (active) setMaximized(m);
      });
    };
    syncMax();
    window.addEventListener('resize', syncMax);
    return () => {
      active = false;
      window.removeEventListener('resize', syncMax);
    };
  }, [visible, isFullscreen]);

  if (!visible || isFullscreen) return null;

  const handleDragMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;
    if (e.detail === 2) {
      void toggleMaximizeDesktopWindow().then(setMaximized);
      return;
    }
    void startDesktopWindowDrag();
  };

  return (
    <div
      data-tauri-drag-region
      onMouseDown={handleDragMouseDown}
      className="fixed inset-x-0 top-0 z-[100] flex h-8 items-center justify-between border-b border-white/10 bg-[#060808]/96 pl-3 pr-0.5 text-[11px] text-zinc-300 select-none"
    >
      {/* Drag Area & Brand Title */}
      <div
        data-tauri-drag-region
        className="flex min-w-0 flex-1 items-center gap-2 pr-2"
      >
        <span
          data-tauri-drag-region
          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-red-500/45 bg-red-950/60"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        </span>
        <span
          data-tauri-drag-region
          className="font-display text-[13px] font-bold tracking-wide text-zinc-100 whitespace-nowrap truncate"
        >
          Deadbolt: The Asylum Shift
        </span>
        {subtitle && (
          <span
            data-tauri-drag-region
            className="hidden sm:inline-block rounded border border-white/10 bg-zinc-900/90 px-1.5 py-0.5 font-mono-tech text-[9px] text-zinc-400 whitespace-nowrap truncate"
          >
            {subtitle}
          </span>
        )}
      </div>

      {/* Window Action Controls */}
      <div className="flex h-full items-center shrink-0">
        <button
          type="button"
          onClick={onToggleFullscreen}
          title="Полный экран [F11]"
          aria-label="Полный экран"
          className="flex h-full w-9 items-center justify-center text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => void minimizeDesktopWindow()}
          title="Свернуть"
          aria-label="Свернуть окно"
          className="flex h-full w-9 items-center justify-center text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => void toggleMaximizeDesktopWindow().then(setMaximized)}
          title={maximized ? 'Восстановить размер' : 'Развернуть окно'}
          aria-label={maximized ? 'Восстановить размер' : 'Развернуть окно'}
          className="flex h-full w-9 items-center justify-center text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100"
        >
          {maximized ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
        </button>

        <button
          type="button"
          onClick={() => void closeDesktopWindow()}
          title="Закрыть игру"
          aria-label="Закрыть окно"
          className="flex h-full w-10 items-center justify-center text-zinc-400 transition-colors hover:bg-red-700 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
