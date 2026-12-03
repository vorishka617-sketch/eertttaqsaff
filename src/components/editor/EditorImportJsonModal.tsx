import React, { useRef } from 'react';
import { FileUp, X } from 'lucide-react';
import { stopCanvasLeak } from './EditorSharedHelpers';

interface EditorImportJsonModalProps {
  open: boolean;
  importText: string;
  importError: string | null;
  onChangeText: (val: string) => void;
  onClearError: () => void;
  onClose: () => void;
  onSubmit: () => void;
}

export const EditorImportJsonModal: React.FC<EditorImportJsonModalProps> = ({
  open,
  importText,
  importError,
  onChangeText,
  onClearError,
  onClose,
  onSubmit,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      onChangeText(content);
      onClearError();
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      onPointerDown={stopCanvasLeak}
      onWheel={stopCanvasLeak}
      className="pointer-events-auto fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#0a0f0e] p-4 text-zinc-100 shadow-2xl space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-100">Импорт раскладки JSON</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span>Выбрать .json файл</span>
          </button>
          <span className="text-[11px] text-zinc-400">
            или вставьте содержимое scene-layout.json ниже
          </span>
        </div>

        <textarea
          rows={10}
          value={importText}
          onChange={(e) => {
            onChangeText(e.target.value);
            onClearError();
          }}
          placeholder='{ "version": 1, "objects": [...] }'
          className="font-mono-tech w-full rounded-lg border border-white/12 bg-zinc-950 p-2.5 text-[11px] text-zinc-100 outline-none focus:border-amber-400/60"
        />

        {importError && (
          <div className="rounded border border-red-500/45 bg-red-950/70 px-2.5 py-1.5 text-[11px] text-red-200">
            {importError}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={!importText.trim()}
            className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-45"
          >
            Применить раскладку
          </button>
        </div>
      </div>
    </div>
  );
};
