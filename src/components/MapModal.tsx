import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import {
  BASEMENT_DOOR_COL,
  BASEMENT_DOOR_ROW,
  BASEMENT_START_ROW,
  CELL_SIZE,
  MAP_COLS,
  MAP_DESTINATIONS,
  MAP_ROWS,
  RAW_MAP,
  STAIR_END_ROW,
  STAIR_START_ROW,
} from '../game/map/HospitalLayout';
import type { MapDestination } from '../types/game';

interface MapModalProps {
  playerPos: { x: number; z: number; yaw: number };
  activeTargetId: string | null;
  basementUnlocked: boolean;
  onSelectTarget: (id: string | null) => void;
  onClose: () => void;
}

const WALKABLE_SET = new Set(['.', 'P', 'S', 'D']);

function computeGridPath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): Array<{ col: number; row: number }> {
  const startC = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(fromX / CELL_SIZE)));
  const startR = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(fromZ / CELL_SIZE)));
  const goalC = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(toX / CELL_SIZE)));
  const goalR = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(toZ / CELL_SIZE)));

  const total = MAP_COLS * MAP_ROWS;
  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const startIdx = startR * MAP_COLS + startC;
  const goalIdx = goalR * MAP_COLS + goalC;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  const dc = [1, -1, 0, 0];
  const dr = [0, 0, 1, -1];
  let found = false;

  while (head < tail) {
    const curr = queue[head++];
    if (curr === goalIdx) {
      found = true;
      break;
    }
    const cr = Math.floor(curr / MAP_COLS);
    const cc = curr % MAP_COLS;
    for (let i = 0; i < 4; i++) {
      const nc = cc + dc[i];
      const nr = cr + dr[i];
      if (nc < 0 || nc >= MAP_COLS || nr < 0 || nr >= MAP_ROWS) continue;
      const nIdx = nr * MAP_COLS + nc;
      if (visited[nIdx]) continue;
      const ch = RAW_MAP[nr]?.[nc] ?? '#';
      if (!WALKABLE_SET.has(ch)) continue;
      visited[nIdx] = 1;
      parent[nIdx] = curr;
      queue[tail++] = nIdx;
    }
  }

  if (!found) return [];
  const pts: Array<{ col: number; row: number }> = [];
  let cur = goalIdx;
  while (cur !== -1) {
    pts.push({ col: cur % MAP_COLS, row: Math.floor(cur / MAP_COLS) });
    cur = parent[cur];
  }
  pts.reverse();
  return pts;
}

const StaticMapGrid = React.memo(() => (
  <>
    {RAW_MAP.map((rowStr, r) =>
      rowStr.split('').map((ch, c) => {
        if (ch === ' ') return null;
        const isWall = ch === '#';
        const isDoor = ch === 'P';
        const isObstacle = ch === 'B';
        const isStairs = r >= STAIR_START_ROW && r <= STAIR_END_ROW && !isWall;
        const isBasement = r >= BASEMENT_START_ROW && !isWall;

        let fill = '#0f1c18';
        if (isWall) fill = '#050807';
        else if (isBasement) fill = '#0b1620';
        else if (isStairs) fill = '#1e2518';
        else if (isDoor) fill = '#3b2e19';
        else if (isObstacle) fill = '#182420';

        return (
          <rect
            key={`${r}-${c}`}
            x={c * 10}
            y={r * 10}
            width={10}
            height={10}
            fill={fill}
            stroke={isWall ? '#09100d' : '#1b312a'}
            strokeWidth={0.45}
          />
        );
      }),
    )}
  </>
));

export const MapModal: React.FC<MapModalProps> = ({
  playerPos,
  activeTargetId,
  basementUnlocked,
  onSelectTarget,
  onClose,
}) => {
  const initialIndex = useMemo(() => {
    if (activeTargetId) {
      const found = MAP_DESTINATIONS.findIndex((d) => d.id === activeTargetId);
      if (found >= 0) return found;
    }
    return 1; // Default highlight Guard/Lab/Basement next
  }, [activeTargetId]);

  const [cursorIndex, setCursorIndex] = useState<number>(initialIndex);
  const selectedDest: MapDestination = MAP_DESTINATIONS[cursorIndex] ?? MAP_DESTINATIONS[0];
  const selectedDestIdRef = useRef<string>(selectedDest.id);
  selectedDestIdRef.current = selectedDest.id;

  const cycle = (delta: number) => {
    setCursorIndex((prev) => (prev + delta + MAP_DESTINATIONS.length) % MAP_DESTINATIONS.length);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowUp' || e.code === 'KeyA' || e.code === 'KeyW') {
        e.preventDefault();
        cycle(-1);
      } else if (
        e.code === 'ArrowRight' ||
        e.code === 'ArrowDown' ||
        e.code === 'KeyD' ||
        e.code === 'KeyS'
      ) {
        e.preventDefault();
        cycle(1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onSelectTarget(selectedDestIdRef.current);
        onClose();
      } else if (e.code === 'KeyM' || e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSelectTarget, onClose]);

  const pathPoints = useMemo(
    () => computeGridPath(playerPos.x, playerPos.z, selectedDest.x, selectedDest.z),
    [playerPos.x, playerPos.z, selectedDest.x, selectedDest.z],
  );

  const svgPathD = useMemo(() => {
    if (pathPoints.length < 2) return '';
    return pathPoints
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.col + 0.5) * 10} ${(p.row + 0.5) * 10}`)
      .join(' ');
  }, [pathPoints]);

  const distMeters = Math.max(
    1,
    Math.round(Math.hypot(selectedDest.x - playerPos.x, selectedDest.z - playerPos.z)),
  );
  const playerSvgX = (playerPos.x / CELL_SIZE) * 10;
  const playerSvgY = (playerPos.z / CELL_SIZE) * 10;
  const playerDeg = (-playerPos.yaw * 180) / Math.PI;

  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5">
      <div className="flex w-full max-w-4xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-[#090d0c] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0d1311] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-950/60 text-amber-300">
              <Compass className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-amber-100 truncate">
                План корпуса Б · Навигация
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                Стрелки [◀ / ▶] или WASD — выбор комнаты · [Enter] — проложить маршрут
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть карту"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Content */}
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-4 overflow-y-auto p-4">
          {/* Interactive Blueprint Map */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-500/20 bg-[#050b09] p-3">
            <svg
              viewBox={`0 0 ${MAP_COLS * 10} ${MAP_ROWS * 10}`}
              className="w-full max-w-[360px] sm:max-w-[400px] h-auto select-none"
              role="img"
              aria-label="Схема психиатрической больницы, корпус Б"
            >
              {/* Grid cells */}
              <StaticMapGrid />

              {/* Basement Lock Indicator on Stairs Door */}
              <rect
                x={BASEMENT_DOOR_COL * 10 + 1}
                y={BASEMENT_DOOR_ROW * 10 + 2}
                width={8}
                height={6}
                rx={1}
                fill={basementUnlocked ? '#22c55e' : '#ef4444'}
                opacity={0.85}
              />

              {/* Computed Route Polyline */}
              {svgPathD && (
                <path
                  d={svgPathD}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth={2.2}
                  strokeDasharray="3.5 2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Room Destination Pins */}
              {MAP_DESTINATIONS.map((dest, idx) => {
                const dx = (dest.x / CELL_SIZE) * 10;
                const dy = (dest.z / CELL_SIZE) * 10;
                const isSelected = idx === cursorIndex;
                const isActive = dest.id === activeTargetId;
                return (
                  <g
                    key={dest.id}
                    className="cursor-pointer"
                    onClick={() => setCursorIndex(idx)}
                  >
                    {isSelected && (
                      <circle
                        cx={dx}
                        cy={dy}
                        r={8.5}
                        fill="rgba(251,191,36,0.22)"
                        stroke="#fbbf24"
                        strokeWidth={1.3}
                      />
                    )}
                    <circle
                      cx={dx}
                      cy={dy}
                      r={isSelected ? 4.2 : 3.2}
                      fill={
                        isSelected
                          ? '#fbbf24'
                          : isActive
                            ? '#34d399'
                            : dest.floor === 'basement'
                              ? '#38bdf8'
                              : '#a1a1aa'
                      }
                      stroke="#050807"
                      strokeWidth={1}
                    />
                  </g>
                );
              })}

              {/* Player Heading Marker */}
              <g transform={`translate(${playerSvgX}, ${playerSvgY}) rotate(${playerDeg})`}>
                <circle r={5.2} fill="rgba(52,211,153,0.25)" />
                <polygon
                  points="0,-5.5 3.8,4.2 0,2 -3.8,4.2"
                  fill="#34d399"
                  stroke="#052e16"
                  strokeWidth={0.9}
                />
              </g>
            </svg>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-[10px] text-zinc-400">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400" /> Вы
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" /> Выбор
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" /> Подвал (-3.4м)
              </span>
              <span className="flex items-center gap-1">
                <span
                  className={`inline-block h-2 w-3 rounded-sm ${
                    basementUnlocked ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />{' '}
                Дверь подвала
              </span>
            </div>
          </div>

          {/* Arrow Selector + Room Details */}
          <div className="flex flex-col justify-between gap-3">
            <div className="space-y-3">
              {/* Arrow Navigation Bar */}
              <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-[#111715] p-2">
                <button
                  type="button"
                  onClick={() => cycle(-1)}
                  aria-label="Предыдущая комната"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 active:scale-95"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <div className="min-w-0 flex-1 text-center px-1">
                  <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono-tech uppercase tracking-wider text-amber-300/90">
                    <span>
                      {cursorIndex + 1} / {MAP_DESTINATIONS.length}
                    </span>
                    <span>·</span>
                    <span>
                      {selectedDest.floor === 'basement' ? 'Подвал -3.4м' : '1 этаж'}
                    </span>
                    <span>·</span>
                    <span>{distMeters}м</span>
                  </div>
                  <div className="truncate text-sm sm:text-base font-bold text-white">
                    {selectedDest.name}
                  </div>
                  <div className="truncate text-[11px] text-zinc-400">{selectedDest.subtitle}</div>
                </div>

                <button
                  type="button"
                  onClick={() => cycle(1)}
                  aria-label="Следующая комната"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 active:scale-95"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Quick Room List */}
              <div className="grid grid-cols-1 gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                {MAP_DESTINATIONS.map((dest, idx) => {
                  const selected = idx === cursorIndex;
                  const active = dest.id === activeTargetId;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => setCursorIndex(idx)}
                      onDoubleClick={() => {
                        onSelectTarget(dest.id);
                        onClose();
                      }}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-amber-400/80 bg-amber-950/45 text-white'
                          : 'border-white/10 bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800/90'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <MapPin
                          className={`h-3.5 w-3.5 shrink-0 ${
                            selected
                              ? 'text-amber-300'
                              : dest.floor === 'basement'
                                ? 'text-sky-400'
                                : 'text-zinc-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold">{dest.name}</div>
                          <div className="truncate text-[10px] text-zinc-400">{dest.subtitle}</div>
                        </div>
                      </div>
                      <span
                        className={`font-mono-tech shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          active
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : dest.floor === 'basement'
                              ? 'bg-sky-500/15 text-sky-300'
                              : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {active ? 'АКТИВНО' : dest.floor === 'basement' ? '-3.4м' : '1 эт'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Footer */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  onSelectTarget(selectedDest.id);
                  onClose();
                }}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-zinc-950 hover:bg-amber-400 active:scale-98"
              >
                <Navigation className="h-4 w-4" />
                <span>Проложить маршрут</span>
              </button>
              {activeTargetId && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectTarget(null);
                    onClose();
                  }}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
                >
                  Сбросить
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
