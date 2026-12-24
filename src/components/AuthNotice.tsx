'use client';

import { useAuthStore } from '@/store/useAuthStore';

export function AuthNotice() {
  const { authNotice, clearAuthNotice } = useAuthStore();

  if (!authNotice) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-[200] w-[min(92vw,32rem)] -translate-x-1/2 rounded-2xl border border-primary/40 bg-surface-dark px-4 py-3 shadow-2xl">
      <div className="flex items-start gap-3">
        <p className="flex-1 text-xs font-mono leading-relaxed text-text-main">{authNotice}</p>
        <button
          onClick={clearAuthNotice}
          className="text-[10px] font-mono uppercase tracking-widest text-primary hover:text-primary-hover"
        >
          Close
        </button>
      </div>
    </div>
  );
}
