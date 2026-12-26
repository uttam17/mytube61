'use client';

import { useState } from 'react';
import { ClipboardPaste, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { EditorAiBuilderModal } from '@/components/EditorAiBuilderModal';
import { EditorClipCheck } from '@/components/EditorClipCheck';
import { EditorImportModal } from '@/components/EditorImportModal';
import { EditorSearchModal } from '@/components/EditorSearchModal';
import { usePowerHourStore } from '@/store/usePowerHourStore';

export function EditorTools() {
  const canEdit = usePowerHourStore((state) => state.canEdit);
  const unavailableCount = usePowerHourStore((state) => state.unavailableSlotIndexes.length);
  const [importOpen, setImportOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [checkOpen, setCheckOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  if (!canEdit) return null;

  return (
    <>
      <div className="w-full max-w-5xl mx-auto min-w-0" data-testid="editor-tools">
        <div className="flex flex-wrap gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="min-h-11 flex-1 sm:flex-none px-3 rounded-lg bg-surface border border-surface-light hover:border-primary text-text-main font-mono text-[10px] uppercase tracking-widest flex items-center justify-center gap-2"
          >
            <ClipboardPaste size={14} />
            Bulk Add
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            className="min-h-11 flex-1 sm:flex-none px-3 rounded-lg bg-surface border border-surface-light hover:border-primary text-text-main font-mono text-[10px] uppercase tracking-widest flex items-center justify-center gap-2"
          >
            <Search size={14} />
            Search
          </button>
          <button
            type="button"
            onClick={() => setCheckOpen(true)}
            className="min-h-11 flex-1 sm:flex-none px-3 rounded-lg bg-surface border border-surface-light hover:border-primary text-text-main font-mono text-[10px] uppercase tracking-widest flex items-center justify-center gap-2"
          >
            <ShieldCheck size={14} />
            Check Clips
            {unavailableCount > 0 && (
              <span className="bg-red-500 text-white rounded-full px-1.5 text-[9px]">{unavailableCount}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            className="min-h-11 flex-1 sm:flex-none px-3 rounded-lg bg-surface border border-surface-light hover:border-primary text-text-main font-mono text-[10px] uppercase tracking-widest flex items-center justify-center gap-2"
          >
            <Sparkles size={14} />
            AI Builder
          </button>
        </div>
      </div>
      <EditorImportModal open={importOpen} onClose={() => setImportOpen(false)} />
      <EditorSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <EditorClipCheck open={checkOpen} onClose={() => setCheckOpen(false)} />
      <EditorAiBuilderModal open={aiOpen} onClose={() => setAiOpen(false)} />
    </>
  );
}
