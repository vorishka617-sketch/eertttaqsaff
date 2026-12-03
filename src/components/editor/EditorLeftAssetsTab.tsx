import React from 'react';
import { Check, Copy, Image as ImageIcon, Search, Volume2, VolumeX } from 'lucide-react';
import {
  SOUND_ASSET_CATALOG,
  TEXTURE_ASSET_CATALOG,
  type SoundAssetKey,
} from '../../game/assets/AssetRegistry';
import { blurControl } from './EditorSharedHelpers';

interface EditorLeftAssetsTabProps {
  assetsSubTab: 'textures' | 'sounds';
  assetsSearch: string;
  activePreviewKey: SoundAssetKey | null;
  copiedAssetStem: string | null;
  onChangeSubTab: (tab: 'textures' | 'sounds') => void;
  onChangeSearch: (q: string) => void;
  onCopyStem: (stem: string) => void;
  onTogglePreviewSound: (key: SoundAssetKey, isPlaying: boolean) => void;
}

export const EditorLeftAssetsTab: React.FC<EditorLeftAssetsTabProps> = ({
  assetsSubTab,
  assetsSearch,
  activePreviewKey,
  copiedAssetStem,
  onChangeSubTab,
  onChangeSearch,
  onCopyStem,
  onTogglePreviewSound,
}) => {
  const q = assetsSearch.trim().toLowerCase();

  const filteredTextures = TEXTURE_ASSET_CATALOG.filter((item) => {
    if (!q) return true;
    return (
      item.labelRu.toLowerCase().includes(q) ||
      item.stem.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.usageRu.toLowerCase().includes(q)
    );
  });

  const filteredSounds = SOUND_ASSET_CATALOG.filter((item) => {
    if (!q) return true;
    return (
      item.labelRu.toLowerCase().includes(q) ||
      item.stem.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.usageRu.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="space-y-1.5 border-b border-white/10 p-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              onChangeSubTab('textures');
              blurControl(e);
            }}
            className={`flex-1 flex items-center justify-center gap-1 rounded py-1 text-[10px] font-semibold ${
              assetsSubTab === 'textures'
                ? 'bg-purple-500/25 text-purple-200 border border-purple-400/50'
                : 'text-zinc-400 hover:text-zinc-200 bg-zinc-900/60'
            }`}
          >
            <ImageIcon className="h-3 w-3" />
            <span>Текстуры ({TEXTURE_ASSET_CATALOG.length})</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              onChangeSubTab('sounds');
              blurControl(e);
            }}
            className={`flex-1 flex items-center justify-center gap-1 rounded py-1 text-[10px] font-semibold ${
              assetsSubTab === 'sounds'
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                : 'text-zinc-400 hover:text-zinc-200 bg-zinc-900/60'
            }`}
          >
            <Volume2 className="h-3 w-3" />
            <span>Звуки ({SOUND_ASSET_CATALOG.length})</span>
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={assetsSearch}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Поиск по названию или коду..."
            className="w-full rounded border border-white/12 bg-zinc-900/90 py-1 pr-2 pl-7 text-[10px] text-zinc-100 placeholder-zinc-500 outline-none focus:border-purple-400/50"
          />
        </div>

        <div className="rounded border border-purple-500/20 bg-purple-950/20 px-2 py-1 text-[9px] text-purple-200/90 leading-tight">
          <span className="font-semibold text-purple-300">Замена ассетов:</span> файлы лежат в{' '}
          <code className="text-zinc-300 font-mono">src/assets/</code>. Добавьте файл с тем же
          именем, чтобы игра сразу применила его.
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {assetsSubTab === 'textures' ? (
          filteredTextures.length === 0 ? (
            <div className="py-6 text-center text-[10px] text-zinc-500">
              Ничего не найдено по запросу «{assetsSearch}»
            </div>
          ) : (
            filteredTextures.map((tex) => (
              <div
                key={tex.id}
                className="flex gap-2 rounded border border-white/10 bg-zinc-900/60 p-1.5 transition-colors hover:border-purple-500/40"
              >
                {tex.url ? (
                  <img
                    src={tex.url}
                    alt={tex.labelRu}
                    className="h-12 w-12 rounded border border-white/12 object-cover bg-black/60 shrink-0"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded border border-white/12 bg-zinc-950 text-zinc-600 shrink-0">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold text-zinc-100 truncate">
                      {tex.labelRu}
                    </span>
                    <span className="rounded bg-purple-950/70 border border-purple-500/30 px-1 py-0.2 text-[8px] font-medium text-purple-300 shrink-0">
                      {tex.category}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-[9px]">
                    <button
                      type="button"
                      onClick={(e) => {
                        blurControl(e);
                        onCopyStem(tex.stem);
                      }}
                      title="Нажмите, чтобы скопировать имя"
                      className="flex items-center gap-0.5 rounded border border-white/10 bg-zinc-950 px-1 py-0.5 font-mono text-zinc-400 hover:text-zinc-200"
                    >
                      <span>{tex.stem}</span>
                      {copiedAssetStem === tex.stem ? (
                        <Check className="h-2.5 w-2.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 text-zinc-500" />
                      )}
                    </button>
                    <span className="font-mono text-[8px] text-zinc-500 truncate">
                      {tex.activeFileName ?? `${tex.stem}.png`}
                    </span>
                  </div>

                  <p className="text-[9px] text-zinc-400 leading-tight">{tex.usageRu}</p>
                </div>
              </div>
            ))
          )
        ) : filteredSounds.length === 0 ? (
          <div className="py-6 text-center text-[10px] text-zinc-500">
            Ничего не найдено по запросу «{assetsSearch}»
          </div>
        ) : (
          filteredSounds.map((snd) => {
            const isPlaying = activePreviewKey === snd.id;
            return (
              <div
                key={snd.id}
                className={`flex gap-2 rounded border p-1.5 transition-colors ${
                  isPlaying
                    ? 'border-emerald-500/60 bg-emerald-950/20'
                    : 'border-white/10 bg-zinc-900/60 hover:border-emerald-500/30'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    blurControl(e);
                    onTogglePreviewSound(snd.id, isPlaying);
                  }}
                  className={`flex h-11 w-11 flex-col items-center justify-center rounded border shrink-0 transition-colors ${
                    isPlaying
                      ? 'border-rose-400/70 bg-rose-950/70 text-rose-200'
                      : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60'
                  }`}
                  title={isPlaying ? 'Остановить воспроизведение' : 'Прослушать звук'}
                >
                  {isPlaying ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5" />
                      <span className="text-[7px] font-bold uppercase tracking-tight">Стоп</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span className="text-[7px] font-bold uppercase tracking-tight">Тест</span>
                    </>
                  )}
                </button>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold text-zinc-100 truncate">
                      {snd.labelRu}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <span
                        className={`rounded px-1 py-0.2 text-[8px] font-semibold ${
                          snd.isLoop
                            ? 'border border-cyan-500/40 bg-cyan-950/70 text-cyan-300'
                            : 'border border-white/10 bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {snd.isLoop ? 'Loop' : 'SFX'}
                      </span>
                      <span className="rounded border border-amber-500/30 bg-amber-950/60 px-1 py-0.2 text-[8px] font-medium text-amber-300">
                        {snd.category}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-[9px]">
                    <button
                      type="button"
                      onClick={(e) => {
                        blurControl(e);
                        onCopyStem(snd.stem);
                      }}
                      title="Нажмите, чтобы скопировать имя"
                      className="flex items-center gap-0.5 rounded border border-white/10 bg-zinc-950 px-1 py-0.5 font-mono text-zinc-400 hover:text-zinc-200"
                    >
                      <span>{snd.stem}</span>
                      {copiedAssetStem === snd.stem ? (
                        <Check className="h-2.5 w-2.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 text-zinc-500" />
                      )}
                    </button>
                    <span className="font-mono text-[8px] text-zinc-500 truncate">
                      {snd.activeFileName ?? `${snd.stem}.wav`}
                    </span>
                  </div>

                  <p className="text-[9px] text-zinc-400 leading-tight">{snd.usageRu}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
