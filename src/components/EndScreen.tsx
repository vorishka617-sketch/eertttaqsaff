import React, { useEffect, useState } from 'react';
import { Home, RotateCcw, Zap } from 'lucide-react';
import { GAME_IMAGES } from '../assets/itemIcons';
import type { DeathCause } from '../types/game';

interface EndScreenProps {
  outcome: 'DEAD' | 'ESCAPED';
  deathCause: DeathCause;
  elapsedSeconds: number;
  powerCut: boolean;
  planksBroken: number;
  onRestart: () => void;
  onReturnMenu: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} мин ${String(s).padStart(2, '0')} сек`;
}

export const EndScreen: React.FC<EndScreenProps> = ({
  outcome,
  deathCause,
  elapsedSeconds,
  powerCut,
  planksBroken,
  onRestart,
  onReturnMenu,
}) => {
  const isWin = outcome === 'ESCAPED';
  const isShock = !isWin && deathCause === 'electrocuted';
  const [autoMenuSec, setAutoMenuSec] = useState(8);

  // Automatic smooth return countdown to Main Menu after ending title
  useEffect(() => {
    const id = window.setInterval(() => {
      setAutoMenuSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (autoMenuSec <= 0) {
      onReturnMenu();
    }
  }, [autoMenuSec, onReturnMenu]);

  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-50 flex items-center justify-center bg-[#040506] p-4">
      {!isWin && !isShock && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-35">
          <img
            src={GAME_IMAGES.doctorJumpscare}
            alt="Г. Морозов Алексеевич"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040506] via-[#040506]/65 to-[#040506]" />
        </div>
      )}

      {isShock && (
        <div className="pointer-events-none absolute inset-0 bg-radial from-sky-900/35 via-[#040506] to-[#040506]" />
      )}

      <div className="relative z-10 w-full max-w-md rounded-xl border border-white/15 bg-[#0a0d0c]/94 p-6 sm:p-8 text-center space-y-6">
        <div className="space-y-2">
          <p
            className={`font-mono-tech text-xs tracking-widest uppercase ${
              isWin ? 'text-emerald-400' : isShock ? 'text-sky-400' : 'text-red-500'
            }`}
          >
            {isWin ? 'THE END · ПОБЕГ' : isShock ? 'YOU LOST · 380В' : 'YOU LOST'}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-zinc-100 flex items-center justify-center gap-2">
            {isShock && <Zap className="h-7 w-7 text-sky-400 shrink-0" />}
            <span>
              {isWin
                ? 'Вы вырвались на свободу'
                : isShock
                  ? 'Вас убило током 380В'
                  : 'Г. Морозов Алексеевич настиг вас'}
            </span>
          </h2>
          <p className="text-sm leading-relaxed text-zinc-300">
            {isWin
              ? 'Питание 380В снято на подвальном генераторе, доски сорваны, а Мастер-ключ из сейфа открыл Главную дверь корпуса Б.'
              : isShock
                ? 'Главная дверь была под напряжением! Сначала спуститесь в подвал (-3.4м), заправьте генератор и нажмите Кнопку А.'
                : 'Скрежет костной пилы оборвал ваш побег в тёмном коридоре лечебницы Св. Варфоломея.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/10 bg-black/50 p-4 text-left">
          <div>
            <span className="block text-[11px] text-zinc-400">Время в отделении</span>
            <span className="font-mono-tech text-sm font-semibold text-zinc-100">
              {formatDuration(elapsedSeconds)}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-zinc-400">Главная дверь</span>
            <span className="font-mono-tech text-sm font-semibold text-zinc-100">
              {isWin
                ? 'Открыта!'
                : `${powerCut ? 'Ток снят' : 'Ток 380В'} · Доски ${planksBroken}/3`}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-600 whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Играть снова</span>
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800 whitespace-nowrap"
          >
            <Home className="h-4 w-4" />
            <span>Главное меню ({autoMenuSec}с)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
