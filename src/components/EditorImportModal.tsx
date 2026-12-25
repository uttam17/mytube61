'use client';

import { useMemo, useState } from 'react';
import { EditorModal } from '@/components/EditorModal';
import { fetchYoutubeMetaMap } from '@/lib/youtubeMeta';
import { applyImportedClips, type ImportMode, type ImportableClip } from '@/lib/slotFill';
import { extractPlaylistId, parseBulkClipPaste } from '@/lib/youtubeParse';
import { fetchPlaylistItems, getYoutubeApiKey } from '@/lib/youtubeDataApi';
import { usePowerHourStore } from '@/store/usePowerHourStore';

type ImportTab = 'paste' | 'playlist';

interface EditorImportModalProps {
  open: boolean;
  onClose: () => void;
}

export function EditorImportModal({ open, onClose }: EditorImportModalProps) {
  const { clips, setClips } = usePowerHourStore();
  const [tab, setTab] = useState<ImportTab>('paste');
  const [pasteText, setPasteText] = useState('');
  const [playlistText, setPlaylistText] = useState('');
  const [mode, setMode] = useState<ImportMode>('fill-empty');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playlistClips, setPlaylistClips] = useState<ImportableClip[] | null>(null);

  const parsed = useMemo(() => parseBulkClipPaste(pasteText), [pasteText]);
  const apiKey = getYoutubeApiKey();
  const emptySlots = clips.filter((clip) => !clip.url).length;
  const filledSlots = 61 - emptySlots;

  const resetAndClose = () => {
    setError(null);
    setBusy(false);
    onClose();
  };

  const resolveMeta = async (items: ImportableClip[]): Promise<ImportableClip[]> => {
    const missing = items.filter((item) => !item.title).map((item) => item.videoId);
    if (missing.length === 0) return items;
    const metaMap = await fetchYoutubeMetaMap(missing);
    return items.map((item) => {
      const meta = metaMap[item.videoId];
      return {
        ...item,
        title: item.title || meta?.title,
        channel: item.channel || meta?.channel,
      };
    });
  };

  const applyItems = async (items: ImportableClip[]) => {
    setBusy(true);
    setError(null);
    try {
      const resolved = await resolveMeta(items);
      const result = applyImportedClips(clips, resolved, mode);
      setClips(result.clips);
      resetAndClose();
    } catch (applyError) {
      setError(applyError instanceof Error ? applyError.message : 'Import failed.');
      setBusy(false);
    }
  };

  const handlePlaylistPreview = async () => {
    const playlistId = extractPlaylistId(playlistText)
      || parseBulkClipPaste(playlistText).playlistIds[0]
      || (/^[A-Za-z0-9_-]{10,}$/.test(playlistText.trim()) ? playlistText.trim() : '');
    if (!apiKey) return;
    if (!playlistId) {
      setError('Paste a YouTube playlist URL that includes list=...');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const items = await fetchPlaylistItems(playlistId, apiKey, 61);
      setPlaylistClips(items);
    } catch (playlistError) {
      setError(playlistError instanceof Error ? playlistError.message : 'Playlist import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <EditorModal title="Import clips" open={open} onClose={resetAndClose}>
      <div className="flex flex-col gap-4 min-w-0">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('paste')}
            className={`flex-1 min-h-11 rounded-lg font-mono text-[10px] uppercase tracking-widest border ${
              tab === 'paste' ? 'bg-primary text-black border-primary' : 'border-surface-light text-text-muted'
            }`}
          >
            Bulk Paste
          </button>
          <button
            type="button"
            onClick={() => setTab('playlist')}
            className={`flex-1 min-h-11 rounded-lg font-mono text-[10px] uppercase tracking-widest border ${
              tab === 'playlist' ? 'bg-primary text-black border-primary' : 'border-surface-light text-text-muted'
            }`}
          >
            Playlist
          </button>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Import mode</legend>
          <label className="flex items-start gap-2 text-xs font-mono text-text-main">
            <input
              type="radio"
              name="import-mode"
              checked={mode === 'fill-empty'}
              onChange={() => setMode('fill-empty')}
              className="mt-0.5 accent-primary"
            />
            <span>Fill empty slots (keeps {filledSlots} existing clip{filledSlots === 1 ? '' : 's'})</span>
          </label>
          <label className="flex items-start gap-2 text-xs font-mono text-text-main">
            <input
              type="radio"
              name="import-mode"
              checked={mode === 'replace'}
              onChange={() => setMode('replace')}
              className="mt-0.5 accent-primary"
            />
            <span>Replace from clip #1 ({filledSlots} current clip{filledSlots === 1 ? '' : 's'} will be overwritten)</span>
          </label>
        </fieldset>

        {tab === 'paste' && (
          <div className="flex flex-col gap-3 min-w-0">
            <label className="text-[10px] font-mono uppercase tracking-widest text-text-muted" htmlFor="bulk-paste-input">
              Paste up to 61 YouTube URLs or IDs
            </label>
            <textarea
              id="bulk-paste-input"
              value={pasteText}
              onChange={(event) => setPasteText(event.target.value)}
              rows={7}
              placeholder={'https://youtu.be/dQw4w9WgXcQ\nhttps://www.youtube.com/watch?v=oHg5SJYRHA0&t=42s'}
              className="w-full min-w-0 bg-surface border border-surface-light rounded-lg p-3 font-mono text-xs text-text-main outline-none focus:border-primary resize-y"
            />
            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono uppercase tracking-widest text-text-muted">
              <div className="bg-surface rounded-lg p-2 border border-surface-light">Parsed {parsed.clips.length}</div>
              <div className="bg-surface rounded-lg p-2 border border-surface-light">Duplicates {parsed.duplicatesSkipped}</div>
              <div className="bg-surface rounded-lg p-2 border border-surface-light">Invalid {parsed.invalidIgnored}</div>
              <div className="bg-surface rounded-lg p-2 border border-surface-light">Capped {parsed.capped}</div>
            </div>
            {parsed.clips.length > 0 && (
              <ol className="max-h-32 overflow-y-auto text-[11px] font-mono text-text-muted space-y-1">
                {parsed.clips.slice(0, 8).map((clip) => (
                  <li key={clip.videoId} className="truncate">
                    {clip.videoId}{clip.start ? ` @ ${clip.start}s` : ''}
                  </li>
                ))}
                {parsed.clips.length > 8 && <li>+{parsed.clips.length - 8} more</li>}
              </ol>
            )}
            <button
              type="button"
              disabled={busy || parsed.clips.length === 0}
              onClick={() => void applyItems(parsed.clips)}
              className="min-h-11 rounded-lg bg-primary text-black font-black uppercase tracking-widest text-xs disabled:opacity-50"
            >
              {busy ? 'Resolving titles…' : `Apply ${parsed.clips.length} clip${parsed.clips.length === 1 ? '' : 's'}`}
            </button>
          </div>
        )}

        {tab === 'playlist' && (
          <div className="flex flex-col gap-3 min-w-0">
            {!apiKey ? (
              <div className="bg-surface border border-surface-light rounded-lg p-3 text-xs font-mono text-text-muted leading-relaxed">
                Direct playlist URL import activates once a free Google YouTube Data API key is set as
                {' '}<span className="text-text-main">NEXT_PUBLIC_YOUTUBE_API_KEY</span>.
                You can still paste individual video URLs right now.
                <button
                  type="button"
                  onClick={() => setTab('paste')}
                  className="mt-3 w-full min-h-11 rounded-lg border border-primary text-primary uppercase tracking-widest text-[10px]"
                >
                  Switch to Bulk Paste
                </button>
              </div>
            ) : (
              <>
                <label className="text-[10px] font-mono uppercase tracking-widest text-text-muted" htmlFor="playlist-import-input">
                  YouTube playlist URL
                </label>
                <input
                  id="playlist-import-input"
                  value={playlistText}
                  onChange={(event) => {
                    setPlaylistText(event.target.value);
                    setPlaylistClips(null);
                  }}
                  placeholder="https://www.youtube.com/playlist?list=..."
                  className="w-full min-w-0 bg-surface border border-surface-light rounded-lg p-3 font-mono text-xs outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={busy || !playlistText.trim()}
                  onClick={() => void handlePlaylistPreview()}
                  className="min-h-11 rounded-lg border border-surface-light text-text-main font-mono text-[10px] uppercase tracking-widest disabled:opacity-50"
                >
                  {busy ? 'Loading playlist…' : 'Preview playlist'}
                </button>
                {playlistClips && (
                  <div className="text-[11px] font-mono text-text-muted">
                    Found {playlistClips.length} playable clip{playlistClips.length === 1 ? '' : 's'} (max 61).
                  </div>
                )}
                <button
                  type="button"
                  disabled={busy || !playlistClips?.length}
                  onClick={() => playlistClips && void applyItems(playlistClips)}
                  className="min-h-11 rounded-lg bg-primary text-black font-black uppercase tracking-widest text-xs disabled:opacity-50"
                >
                  Apply playlist
                </button>
              </>
            )}
          </div>
        )}

        {error && <p className="text-xs font-mono text-red-400">{error}</p>}
      </div>
    </EditorModal>
  );
}
