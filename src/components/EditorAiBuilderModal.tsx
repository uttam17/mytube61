'use client';

import { useState } from 'react';
import { EditorModal } from '@/components/EditorModal';
import {
  AI_BUILDER_DEFAULT_COUNT,
  AI_BUILDER_STARTER_PROMPTS,
  generatePowerHour,
  getGeminiApiKey,
  type AiBuilderResult,
} from '@/lib/aiBuilder';
import { applyImportedClips, type ImportMode } from '@/lib/slotFill';
import { usePowerHourStore } from '@/store/usePowerHourStore';

interface EditorAiBuilderModalProps {
  open: boolean;
  onClose: () => void;
}

export function EditorAiBuilderModal({ open, onClose }: EditorAiBuilderModalProps) {
  const { clips, setClips } = usePowerHourStore();
  const [prompt, setPrompt] = useState('90s pop sing-alongs');
  const [clipCount, setClipCount] = useState(AI_BUILDER_DEFAULT_COUNT);
  const [mode, setMode] = useState<ImportMode>('replace');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiBuilderResult | null>(null);
  const geminiReady = Boolean(getGeminiApiKey());

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const generated = await generatePowerHour(prompt, clipCount);
      setResult(generated);
    } catch (generateError) {
      setError(generateError instanceof Error ? generateError.message : 'Could not generate a power hour.');
    } finally {
      setBusy(false);
    }
  };

  const handleApply = () => {
    if (!result) return;
    const filled = applyImportedClips(clips, result.clips, mode);
    setClips(filled.clips);
    onClose();
  };

  return (
    <EditorModal title="AI Builder" open={open} onClose={onClose}>
      <div className="flex flex-col gap-4 min-w-0" data-testid="ai-builder-modal">
        <p className="text-xs text-text-muted leading-relaxed">
          Describe a vibe and generate a 61-clip hour from the verified MyTube61 catalog.
          {geminiReady
            ? ' Gemini is available and will fall back to the local curator if a request fails.'
            : ' Running in Local Verified Catalog mode. Add NEXT_PUBLIC_GEMINI_API_KEY to upgrade to Gemini.'}
        </p>

        <div className="flex flex-wrap gap-2">
          {AI_BUILDER_STARTER_PROMPTS.map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => setPrompt(starter)}
              className="min-h-11 px-3 rounded-full border border-surface-light text-[10px] font-mono uppercase tracking-widest text-text-muted hover:border-primary hover:text-primary"
            >
              {starter}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-2 min-w-0">
          <span className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Vibe prompt</span>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            rows={3}
            className="w-full min-w-0 bg-surface border border-surface-light rounded-lg px-3 py-2 text-sm outline-none focus:border-primary"
            placeholder="2000s college tailgate with hip-hop and pop-punk"
          />
        </label>

        <label className="flex flex-col gap-2 max-w-[10rem]">
          <span className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Clip count</span>
          <input
            type="number"
            min={1}
            max={61}
            value={clipCount}
            onChange={(event) => setClipCount(Number(event.target.value))}
            className="min-h-11 w-full bg-surface border border-surface-light rounded-lg px-3 font-mono text-sm outline-none focus:border-primary"
          />
        </label>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={busy}
          className="min-h-11 px-4 rounded-xl bg-primary text-black font-black uppercase tracking-widest text-xs disabled:opacity-50"
        >
          {busy ? 'Generating…' : 'Generate Power Hour'}
        </button>

        {error && <p className="text-xs text-red-400">{error}</p>}

        {result && (
          <div className="flex flex-col gap-3 min-w-0" data-testid="ai-builder-preview">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2 py-1 rounded-full border border-primary/40 text-[10px] font-mono uppercase tracking-widest text-primary"
                data-testid="ai-builder-mode"
              >
                {result.mode === 'gemini' ? 'Gemini' : 'Local Verified Catalog'}
              </span>
              <span className="text-xs font-bold truncate">{result.title}</span>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">{result.vibeSummary}</p>
            <ol className="max-h-56 overflow-y-auto overflow-x-hidden border border-surface-light rounded-lg divide-y divide-surface-light">
              {result.clips.map((clip, index) => (
                <li key={clip.videoId} className="flex items-center gap-2 p-2 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={clip.thumbnail}
                    alt=""
                    className="w-14 h-8 object-cover rounded shrink-0 bg-surface"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono text-text-muted">{index + 1}</div>
                    <div className="text-xs font-bold truncate">{clip.title}</div>
                    <div className="text-[10px] text-text-muted truncate">{clip.channel}</div>
                  </div>
                </li>
              ))}
            </ol>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMode('fill-empty')}
                className={`min-h-11 px-3 rounded-lg border text-[10px] font-mono uppercase tracking-widest ${
                  mode === 'fill-empty' ? 'border-primary text-primary' : 'border-surface-light text-text-muted'
                }`}
              >
                Fill empty slots
              </button>
              <button
                type="button"
                onClick={() => setMode('replace')}
                className={`min-h-11 px-3 rounded-lg border text-[10px] font-mono uppercase tracking-widest ${
                  mode === 'replace' ? 'border-primary text-primary' : 'border-surface-light text-text-muted'
                }`}
              >
                Replace from clip #1
              </button>
            </div>

            <button
              type="button"
              onClick={handleApply}
              className="min-h-11 px-4 rounded-xl bg-primary text-black font-black uppercase tracking-widest text-xs"
            >
              Apply to Editor
            </button>
          </div>
        )}
      </div>
    </EditorModal>
  );
}
