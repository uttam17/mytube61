'use client';

import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface EditorModalProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  labelledBy?: string;
}

export function EditorModal({ title, open, onClose, children }: EditorModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label={`Close ${title}`}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative z-10 w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[86dvh] overflow-hidden bg-surface-dark border border-primary/30 sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col outline-none"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-surface-light shrink-0">
          <h2 id={titleId} className="text-sm md:text-base font-black italic uppercase tracking-tight text-primary truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-11 w-11 rounded-full flex items-center justify-center text-text-muted hover:text-primary hover:bg-surface"
            aria-label={`Close ${title}`}
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto overflow-x-hidden p-4 min-w-0">
          {children}
        </div>
      </div>
    </div>
  );
}
