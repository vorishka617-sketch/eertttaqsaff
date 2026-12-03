import React from 'react';
import { FileText, X } from 'lucide-react';
import type { NoteDocument } from '../types/game';

interface NoteModalProps {
  note: NoteDocument;
  onClose: () => void;
}

export const NoteModal: React.FC<NoteModalProps> = ({ note, onClose }) => {
  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--tauri-bar-h,0px)] z-50 flex items-center justify-center bg-black/88 p-4">
      <div className="w-full max-w-md rounded-xl border border-amber-900/40 bg-[#14120f] p-6 text-zinc-100 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-amber-400/90">
              <FileText className="h-4 w-4" />
              <span>Найденный документ</span>
            </div>
            <h2 className="font-display text-2xl font-bold leading-tight text-amber-50">
              {note.title}
            </h2>
            <p className="font-mono-tech text-[11px] text-zinc-400">{note.author}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть записку"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-zinc-300 hover:bg-black/70"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-zinc-300">{note.body}</p>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg bg-amber-100 px-5 py-2 text-xs font-semibold text-zinc-950 hover:bg-white"
          >
            Вернуться в темноту
          </button>
        </div>
      </div>
    </div>
  );
};
