import React from 'react';
import { LocateFixed, Scissors } from 'lucide-react';
import {
  DEFAULT_AI_NOISE_CONFIG,
  type AiNoiseConfig,
  type DebugEditorState,
} from '../../types/editor';
import { blurControl, formatNumInput } from './EditorSharedHelpers';

interface EditorLeftSubtractionsTabProps {
  state: DebugEditorState;
  onAddSubtraction: () => void;
  onSelectSubtraction: (id: string | null) => void;
  onFocusSelected: () => void;
}

export const EditorLeftSubtractionsTab: React.FC<EditorLeftSubtractionsTabProps> = ({
  state,
  onAddSubtraction,
  onSelectSubtraction,
  onFocusSelected,
}) => (
  <div className="flex flex-1 flex-col overflow-hidden">
    <div className="border-b border-white/10 p-1.5 space-y-1">
      <button
        type="button"
        onClick={(e) => {
          onAddSubtraction();
          blurControl(e);
        }}
        className="flex w-full items-center justify-center gap-1 rounded border border-rose-400/60 bg-rose-950/75 px-2 py-1 text-[10px] font-semibold text-rose-100 hover:bg-rose-900"
      >
        <Scissors className="h-3 w-3 text-rose-300" />
        <span>Добавить вырез CSG</span>
      </button>
    </div>
    <div className="flex-1 overflow-y-auto p-1 space-y-0.5">
      {state.subtractions.map((sub) => {
        const isSel = state.selectedKind === 'subtraction' && sub.id === state.selectedId;
        return (
          <div
            key={sub.id}
            onClick={() => onSelectSubtraction(sub.id)}
            className={`flex items-center justify-between gap-1 rounded border px-1.5 py-1 cursor-pointer transition-colors ${
              isSel
                ? 'border-rose-400/75 bg-rose-950/60 text-rose-100'
                : 'border-transparent bg-zinc-950/60 text-zinc-300 hover:border-white/12 hover:bg-zinc-900'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span
                  className={`h-1.5 w-1.5 rounded-sm shrink-0 ${
                    sub.enabled ? 'bg-rose-400' : 'bg-zinc-600'
                  }`}
                />
                <span className="truncate text-[10px] font-medium">{sub.label}</span>
              </div>
              <div className="font-mono-tech tabular-nums text-[9px] text-zinc-500">
                {sub.sizeX.toFixed(1)}×{sub.sizeY.toFixed(1)}×{sub.sizeZ.toFixed(1)}м ·{' '}
                {sub.x.toFixed(1)}, {sub.z.toFixed(1)}
              </div>
            </div>
            {isSel && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFocusSelected();
                  blurControl(e);
                }}
                title="Подлететь [F]"
                className="rounded p-0.5 text-rose-300 hover:bg-rose-900/60 shrink-0"
              >
                <LocateFixed className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
      {state.subtractions.length === 0 && (
        <div className="py-6 px-2 text-center text-[10px] text-zinc-500">
          Нажмите «+ Вырез» напротив стены
        </div>
      )}
    </div>
  </div>
);

interface EditorLeftAiTabProps {
  aiNoiseConfig?: AiNoiseConfig;
  onUpdateAiNoiseConfig: (partial: Partial<AiNoiseConfig>) => void;
}

export const EditorLeftAiTab: React.FC<EditorLeftAiTabProps> = ({
  aiNoiseConfig,
  onUpdateAiNoiseConfig,
}) => {
  const aiCfg = aiNoiseConfig ?? DEFAULT_AI_NOISE_CONFIG;
  return (
    <div className="flex-1 overflow-y-auto p-2 space-y-2.5">
      <div className="rounded border border-rose-500/30 bg-rose-950/25 p-2 space-y-2">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">
          Слух и ИИ Г. Морозова
        </div>
        <label className="flex items-center gap-1.5 text-[10px] text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={aiCfg.globalNoiseHearing}
            onChange={(e) => {
              onUpdateAiNoiseConfig({ globalNoiseHearing: e.target.checked });
              blurControl(e);
            }}
            className="accent-rose-400"
          />
          <span>Глобальный слух по всей карте</span>
        </label>
        {(
          [
            {
              key: 'sprintNoiseLevel',
              label: 'Уровень шума бега (Space)',
              val: aiCfg.sprintNoiseLevel,
              min: 20,
              max: 140,
              step: 5,
            },
            {
              key: 'sprintAlertThreshold',
              label: 'Порог глобальной тревоги ИИ',
              val: aiCfg.sprintAlertThreshold,
              min: 10,
              max: 100,
              step: 5,
            },
            {
              key: 'patrolInspectRadius',
              label: 'Осмотр вокруг точки патруля (м)',
              val: aiCfg.patrolInspectRadius,
              min: 1.0,
              max: 10.0,
              step: 0.2,
            },
            {
              key: 'obstacleAvoidanceStrength',
              label: 'Обход препятствий усами ИИ',
              val: aiCfg.obstacleAvoidanceStrength,
              min: 0.4,
              max: 2.0,
              step: 0.1,
            },
          ] as const
        ).map((item) => (
          <div key={item.key} className="space-y-0.5">
            <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-300">
              <span className="truncate">{item.label}</span>
              <input
                type="number"
                min={item.min}
                max={item.max}
                step={item.step}
                value={formatNumInput(item.val, 2)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) onUpdateAiNoiseConfig({ [item.key]: v });
                }}
                className="font-mono-tech tabular-nums w-14 rounded border border-white/12 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-100 text-right outline-none"
              />
            </div>
            <input
              type="range"
              min={item.min}
              max={item.max}
              step={item.step}
              value={Math.min(item.max, Math.max(item.min, item.val))}
              onChange={(e) => onUpdateAiNoiseConfig({ [item.key]: Number(e.target.value) })}
              onPointerUp={blurControl}
              onMouseUp={blurControl}
              className="w-full accent-rose-400 cursor-pointer"
            />
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={(e) => {
          onUpdateAiNoiseConfig({ ...DEFAULT_AI_NOISE_CONFIG });
          blurControl(e);
        }}
        className="w-full rounded border border-white/12 bg-zinc-900 px-2 py-1 text-[10px] font-medium text-zinc-300 hover:bg-zinc-800"
      >
        Сбросить параметры ИИ
      </button>
    </div>
  );
};
