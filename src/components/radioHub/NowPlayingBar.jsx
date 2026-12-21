import React, { useState, useMemo, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  Volume1,
  VolumeX,
  Heart,
  ListMusic,
  ListPlus,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Sparkles,
  Plus,
  AlertTriangle,
  X,
  Trash2,
  Loader2,
  Music,
  Disc3,
  Gift,
  FileText,
  Speaker,
  Smartphone,
  Monitor
} from 'lucide-react';
import { useMusicPlayer } from './MusicPlayerContext';
import { formatDuration, getAccentGradient, getTrackFormat } from './musicUtils';
import CoverArt from './CoverArt';
import { MD_MIME, DROP_POSITION } from '../../utils/listDnd/dndProtocol';
import { useAccessibleDndItem } from '../../utils/listDnd/useAccessibleDnd';
import { fetchSimilarArtists, normalizeMusicText } from '../../services/musicCorrelationService';

function ProgressSlider({ currentTime, duration, onSeek, large = false }) {
  const [draggingValue, setDraggingValue] = useState(null);
  const safeDuration = duration > 0 ? duration : 0;
  const displayTime = draggingValue !== null ? draggingValue : currentTime;
  const percent = safeDuration > 0 ? Math.min(100, Math.max(0, (displayTime / safeDuration) * 100)) : 0;

  return (
    <div className={`w-full flex items-center gap-2.5 select-none ${large ? 'flex-col gap-1.5' : ''}`}>
      {!large && (
        <span className="text-[11px] font-mono font-bold tabular-nums text-[#5c5a53] w-9 text-right shrink-0">
          {formatDuration(displayTime)}
        </span>
      )}

      <div className={`relative w-full flex items-center group ${large ? 'h-8' : 'h-5'}`}>
        <div
          className={`music-dock-progress-track w-full bg-[#e8e3d9] border-2 border-[#1c1c19] overflow-hidden ${
            large ? 'h-3' : 'h-2'
          }`}
        >
          <div
            className="music-dock-progress-fill h-full bg-[#0f4369] group-hover:bg-emerald-500 transition-colors"
            style={{ width: `${percent}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={safeDuration || 100}
          step={0.5}
          value={Math.min(displayTime, safeDuration || 100)}
          disabled={!safeDuration}
          onChange={(e) => setDraggingValue(Number(e.target.value))}
          onMouseUp={(e) => {
            const v = Number(e.currentTarget.value);
            setDraggingValue(null);
            onSeek(v);
          }}
          onTouchEnd={(e) => {
            const v = Number(e.currentTarget.value);
            setDraggingValue(null);
            onSeek(v);
          }}
          onKeyUp={(e) => {
            const v = Number(e.currentTarget.value);
            setDraggingValue(null);
            onSeek(v);
          }}
          aria-label="Progreso de reproducción"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
        />
        <div
          className={`music-dock-progress-thumb pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 bg-[#ffdc73] border-2 border-[#1c1c19] transition-opacity ${
            large ? 'w-4 h-4 opacity-100' : 'w-3.5 h-3.5 opacity-0 group-hover:opacity-100'
          }`}
          style={{ left: `${percent}%` }}
        />
      </div>

      {large ? (
        <div className="w-full flex items-center justify-between text-xs font-mono font-bold tabular-nums text-[#1c1c19]">
          <span>{formatDuration(displayTime)}</span>
          <span>{formatDuration(safeDuration)}</span>
        </div>
      ) : (
        <span className="text-[11px] font-mono font-bold tabular-nums text-[#5c5a53] w-9 shrink-0">
          {formatDuration(safeDuration)}
        </span>
      )}
    </div>
  );
}

function FormatBadge({ track }) {
  const fmt = getTrackFormat(track);
  return (
    <span
      className={`inline-flex items-center px-1 py-[1px] text-[8px] font-black uppercase tracking-wider border shrink-0 leading-none ${
        fmt.isFlac
          ? 'bg-[#0f4369] text-[#ffdc73] border-[#1c1c19]'
          : fmt.isLossless
          ? 'bg-sky-100 text-[#0f4369] border-[#0f4369]/60'
          : 'bg-[#f6f3ee] text-[#5c5a53] border-[#1c1c19]/30'
      }`}
      title={track?.bitrate ? `${fmt.label} · ${track.bitrate} kbps` : fmt.label}
    >
      {fmt.label}
    </span>
  );
}

function QueueItemRow({
  track,
  realIdx,
  canMoveUp,
  canMoveDown,
  tracksById,
  onPlay,
  onMoveUp,
  onMoveDown,
  onRemove,
  onInsertTracks,
  onReorderQueue,
  onOpenAlbum,
  onOpenArtist,
  onShowToast
}) {
  const dndItem = useMemo(
    () => ({
      id: track.id,
      uid: `q_${realIdx}_${track.id}`,
      uri: `md:queue:${realIdx}`,
      type: 'track',
      mimeType: MD_MIME.TRACKS,
      queueIndex: realIdx
    }),
    [track.id, realIdx]
  );

  const allowedDrop = useMemo(
    () => ({
      [DROP_POSITION.BEFORE]: [MD_MIME.TRACKS],
      [DROP_POSITION.AFTER]: [MD_MIME.TRACKS]
    }),
    []
  );

  const { rowRef, isDragging, dropPosition, dragProps, dropProps, dragButtonProps } = useAccessibleDndItem({
    item: dndItem,
    canDrag: true,
    contextUri: 'md:queue',
    allowedMimeTypesByDropPosition: allowedDrop,
    getDragItems: () => [dndItem],
    dragLabelText: () => track.title,
    onDropPayload: ({ payload, position }) => {
      if (!payload) return;
      const insertAt = position === DROP_POSITION.AFTER ? realIdx + 1 : realIdx;

      if (payload.contextUri === 'md:queue' && Array.isArray(payload.itemUris) && payload.itemUris.length === 1) {
        const match = String(payload.itemUris[0]).match(/^md:queue:(\d+)$/);
        if (match) {
          const fromIdx = Number.parseInt(match[1], 10);
          if (Number.isFinite(fromIdx) && fromIdx !== realIdx) {
            const targetIdx = position === DROP_POSITION.AFTER
              ? (fromIdx < realIdx ? realIdx : realIdx + 1)
              : (fromIdx < realIdx ? realIdx - 1 : realIdx);
            onReorderQueue?.(fromIdx, targetIdx);
          }
          return;
        }
      }

      if (payload.rawIds?.length && tracksById) {
        const dropped = payload.rawIds.map((id) => tracksById.get(id)).filter(Boolean);
        if (dropped.length) {
          onInsertTracks?.(dropped, insertAt);
          onShowToast?.(
            `${dropped.length} ${dropped.length === 1 ? 'canción insertada' : 'canciones insertadas'} en la cola`
          );
        }
      }
    }
  });

  return (
    <div
      ref={rowRef}
      {...dragProps}
      {...dropProps}
      onClick={onPlay}
      className={`relative group flex items-center gap-1.5 p-1.5 bg-white border-2 border-[#1c1c19] hover:bg-[#f6f3ee] transition cursor-pointer ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      {dropPosition === DROP_POSITION.BEFORE && (
        <div className="absolute -top-[5px] left-0 right-0 h-[3px] bg-rose-600 z-20 pointer-events-none" />
      )}
      {dropPosition === DROP_POSITION.AFTER && (
        <div className="absolute -bottom-[5px] left-0 right-0 h-[3px] bg-rose-600 z-20 pointer-events-none" />
      )}

      <button
        type="button"
        {...dragButtonProps}
        onClick={(e) => e.stopPropagation()}
        className="p-0.5 text-[#8b877d] hover:text-[#1c1c19] cursor-grab active:cursor-grabbing shrink-0"
        title="Arrastrar para reordenar"
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>

      <div className="w-8 h-8 border border-[#1c1c19] overflow-hidden bg-[#f6f3ee] shrink-0 flex items-center justify-center">
        <CoverArt src={track.coverUrl} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenAlbum?.(track.album, track.artist);
            }}
            className="block min-w-0 text-left text-xs font-bold text-[#1c1c19] hover:text-[#0f4369] hover:underline truncate"
          >
            {track.title}
          </button>
          <FormatBadge track={track} />
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenArtist?.(track.artist);
          }}
          className="block max-w-full text-left text-[11px] text-[#5c5a53] hover:text-[#0f4369] hover:underline truncate"
        >
          {track.artist}
        </button>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        <div className="flex flex-col">
          <button
            type="button"
            disabled={!canMoveUp}
            onClick={(e) => {
              e.stopPropagation();
              onMoveUp?.();
            }}
            className="p-0.5 text-[#5c5a53] hover:text-[#1c1c19] disabled:opacity-20"
            title="Subir en la cola"
          >
            <ChevronUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={!canMoveDown}
            onClick={(e) => {
              e.stopPropagation();
              onMoveDown?.();
            }}
            className="p-0.5 text-[#5c5a53] hover:text-[#1c1c19] disabled:opacity-20"
            title="Bajar en la cola"
          >
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove?.();
          }}
          className="opacity-70 md:opacity-0 group-hover:opacity-100 p-1 text-[#5c5a53] hover:text-rose-600 transition"
          title="Quitar de la cola"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function QueueDrawer({ tracksById = null, onShowToast = null, onOpenAlbum = null, onOpenArtist = null }) {
  const {
    isQueueOpen,
    setIsQueueOpen,
    queue,
    currentIndex,
    currentTrack,
    isPlaying,
    playQueueIndex,
    addToQueue,
    insertIntoQueue,
    moveQueueItem,
    removeFromQueue,
    clearUpcomingQueue,
    hqMode,
    hqStatus,
    toggleHqMode
  } = useMusicPlayer();

  const [showHqWarning, setShowHqWarning] = useState(false);
  const [suggestedTracks, setSuggestedTracks] = useState([]);
  const [suggestedSource, setSuggestedSource] = useState('');
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const seedArtist = useMemo(() => {
    const tailTrack = queue.length > 0 ? queue[queue.length - 1] : currentTrack;
    const raw = tailTrack?.artist || currentTrack?.artist || '';
    return raw && raw !== 'Artista desconocido' ? raw : '';
  }, [queue, currentTrack]);

  // Fetch Last.fm / Deezer similar-artist suggestions and match against local library
  useEffect(() => {
    let cancelled = false;
    if (!isQueueOpen || !seedArtist || !tracksById || tracksById.size === 0) {
      setSuggestedTracks([]);
      return undefined;
    }

    setLoadingSuggestions(true);
    fetchSimilarArtists(seedArtist, { limit: 14 })
      .then((res) => {
        if (cancelled) return;
        setSuggestedSource(res.source === 'lastfm' ? 'Last.fm' : 'Deezer');
        const simArtists = new Set((res.artists || []).map((a) => normalizeMusicText(a.name)));
        const inQueueIds = new Set(queue.map((t) => t.id));
        const allLocal = Array.from(tracksById.values());

        const matched = allLocal.filter(
          (t) => !inQueueIds.has(t.id) && simArtists.has(normalizeMusicText(t.artist))
        );

        // Pick up to 2 per artist for variety, max 8 total
        const perArtist = new Map();
        const picked = [];
        for (const t of matched) {
          const ak = normalizeMusicText(t.artist);
          const count = perArtist.get(ak) || 0;
          if (count >= 2) continue;
          perArtist.set(ak, count + 1);
          picked.push(t);
          if (picked.length >= 8) break;
        }
        setSuggestedTracks(picked);
      })
      .catch(() => {
        if (!cancelled) setSuggestedTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSuggestions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isQueueOpen, seedArtist, tracksById, queue.length]);

  const queueDropItem = useMemo(() => ({ id: 'queue-drawer', uid: 'queue-drawer', type: 'queue' }), []);
  const allowedQueueDrop = useMemo(() => ({ [DROP_POSITION.ON]: [MD_MIME.TRACKS] }), []);
  const { rowRef: queueRef, dropPosition: queueDropPos, dropProps: queueDropProps } = useAccessibleDndItem({
    item: queueDropItem,
    canDrag: false,
    allowedMimeTypesByDropPosition: allowedQueueDrop,
    onDropPayload: ({ payload }) => {
      if (!payload?.rawIds?.length || !tracksById) return;
      const dropped = payload.rawIds.map((id) => tracksById.get(id)).filter(Boolean);
      if (dropped.length) {
        addToQueue(dropped);
        onShowToast?.(`${dropped.length} ${dropped.length === 1 ? 'canción añadida' : 'canciones añadidas'} a la cola`);
      }
    }
  });

  if (!isQueueOpen) return null;

  const upcoming = queue.slice(currentIndex + 1);
  const isQueueDropOn = queueDropPos === DROP_POSITION.ON;

  const handleToggleHqClick = () => {
    if (hqMode) {
      toggleHqMode(false);
      setShowHqWarning(false);
      onShowToast?.('Modo HQ desactivado · archivos temporales eliminados');
    } else {
      setShowHqWarning(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] md:static md:inset-auto md:z-auto flex justify-end bg-[#1c1c19]/50 md:bg-transparent">
      <div
        ref={queueRef}
        {...queueDropProps}
        className={`w-full max-w-sm md:w-80 bg-white border-l-[3px] md:border-2 md:shadow-[4px_4px_0_0_#1c1c19] flex flex-col h-full overflow-hidden transition ${
          isQueueDropOn ? 'border-emerald-400 ring-2 ring-emerald-400' : 'border-[#1c1c19]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#ffdc73] border-b-2 border-[#1c1c19]">
          <h3 className="text-xs font-black uppercase tracking-widest text-[#1c1c19] flex items-center gap-1.5 truncate">
            <ListMusic className="w-4 h-4 shrink-0" />
            Cola
          </h3>
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mini Switch Modo HQ */}
            <button
              type="button"
              onClick={handleToggleHqClick}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 border-2 border-[#1c1c19] text-[10px] font-black uppercase transition ${
                hqMode
                  ? 'bg-[#0f4369] text-[#ffdc73]'
                  : 'bg-white text-[#1c1c19] hover:bg-[#f6f3ee]'
              }`}
              title="Modo HQ temporal: descarga FLAC para la cola y lo borra automáticamente"
            >
              <span
                className={`w-2 h-2 rounded-full border border-current ${
                  hqMode ? 'bg-emerald-400 border-emerald-400' : 'bg-transparent'
                }`}
              />
              HQ
            </button>

            {upcoming.length > 0 && (
              <button
                type="button"
                onClick={clearUpcomingQueue}
                className="px-2 py-0.5 bg-white border-2 border-[#1c1c19] text-[10px] font-black uppercase text-[#1c1c19] hover:bg-rose-100 transition"
              >
                Limpiar
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsQueueOpen(false)}
              className="p-1 bg-white border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-[#1c1c19] hover:text-white transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Advertencia Modo HQ */}
        {showHqWarning && !hqMode && (
          <div className="bg-amber-50 border-b-2 border-[#1c1c19] p-3 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="text-[11px] leading-snug font-semibold text-[#1c1c19]">
                <strong>Modo HQ (FLAC temporal)</strong> es más lento y descarga archivos pesados desde Soulseek.
                No ocupa espacio permanente: se borran solos al cambiar de canción o salir.
              </p>
            </div>
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowHqWarning(false)}
                className="px-2 py-1 bg-white border-2 border-[#1c1c19] text-[10px] font-black uppercase"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowHqWarning(false);
                  toggleHqMode(true);
                  onShowToast?.('Modo HQ activado en la cola');
                }}
                className="px-2 py-1 bg-[#0f4369] text-[#ffdc73] border-2 border-[#1c1c19] text-[10px] font-black uppercase"
              >
                Activar HQ
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-4 bg-[#fcf9f4]">
          {currentTrack && (
            <div>
              <div className="flex items-center justify-between px-1 mb-1.5">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#5c5a53]">
                  Reproduciendo ahora
                </p>
                {hqMode && hqStatus.trackId === currentTrack.id && (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase border border-[#1c1c19] ${
                      hqStatus.status === 'loading'
                        ? 'bg-[#ffdc73] text-[#1c1c19]'
                        : hqStatus.status === 'ready' || hqStatus.status === 'native'
                        ? 'bg-[#0f4369] text-[#ffdc73]'
                        : hqStatus.status === 'error'
                        ? 'bg-rose-100 text-rose-800'
                        : 'hidden'
                    }`}
                    title={hqStatus.error || hqStatus.filename || ''}
                  >
                    {hqStatus.status === 'loading' && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
                    {hqStatus.status === 'loading'
                      ? 'Descargando HQ...'
                      : hqStatus.status === 'ready'
                      ? `HQ FLAC ${hqStatus.sizeFormatted ? `· ${hqStatus.sizeFormatted}` : ''}`
                      : hqStatus.status === 'native'
                      ? 'FLAC nativo'
                      : 'HQ no disp.'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 p-2 bg-emerald-100 border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]">
                <div className="w-10 h-10 border-2 border-[#1c1c19] overflow-hidden bg-white shrink-0 flex items-center justify-center">
                  <CoverArt
                    src={currentTrack.coverUrl}
                    fallback={<Music className="w-4 h-4 text-[#0f4369]" />}
                    loading="eager"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenAlbum?.(currentTrack.album, currentTrack.artist)}
                      className="block min-w-0 text-left text-xs font-black text-[#1c1c19] hover:text-[#0f4369] hover:underline truncate"
                    >
                      {currentTrack.title}
                    </button>
                    <FormatBadge track={currentTrack} />
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenArtist?.(currentTrack.artist)}
                    className="block max-w-full text-left text-[11px] font-semibold text-[#5c5a53] hover:text-[#0f4369] hover:underline truncate"
                  >
                    {currentTrack.artist}
                  </button>
                </div>
                {isPlaying && (
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse shrink-0 border border-[#1c1c19]" />
                )}
              </div>
            </div>
          )}

          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-[#5c5a53] px-1 mb-1.5">
              A continuación ({upcoming.length})
            </p>
            {upcoming.length === 0 ? (
              <p className="text-xs font-medium text-[#5c5a53] px-1 py-4">
                No hay más canciones en la cola. Arrastra canciones aquí.
              </p>
            ) : (
              <div className="space-y-1.5">
                {upcoming.slice(0, 80).map((track, idx) => {
                  const realIdx = currentIndex + 1 + idx;
                  return (
                    <QueueItemRow
                      key={`${track.id}_${realIdx}`}
                      track={track}
                      realIdx={realIdx}
                      canMoveUp={idx > 0}
                      canMoveDown={idx < upcoming.length - 1}
                      tracksById={tracksById}
                      onPlay={() => playQueueIndex(realIdx)}
                      onMoveUp={() => moveQueueItem(realIdx, realIdx - 1)}
                      onMoveDown={() => moveQueueItem(realIdx, realIdx + 1)}
                      onRemove={() => removeFromQueue(realIdx)}
                      onInsertTracks={insertIntoQueue}
                      onReorderQueue={moveQueueItem}
                      onOpenAlbum={onOpenAlbum}
                      onOpenArtist={onOpenArtist}
                      onShowToast={onShowToast}
                    />
                  );
                })}
                {upcoming.length > 80 && (
                  <p className="text-[11px] font-bold text-[#5c5a53] text-center py-2">
                    +{upcoming.length - 80} canciones más en la cola
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Canciones sugeridas al final final de la cola (Last.fm / Deezer) */}
          {(loadingSuggestions || suggestedTracks.length > 0) && (
            <div className="pt-2 border-t-2 border-dashed border-[#1c1c19]/30">
              <div className="flex items-center justify-between px-1 mb-1.5">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#5c5a53] flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#0f4369]" />
                  Sugeridas para continuar
                </p>
                {suggestedSource && (
                  <span className="px-1 py-0.5 text-[8px] font-black uppercase bg-[#ffdc73] border border-[#1c1c19] text-[#1c1c19]">
                    {suggestedSource}
                  </span>
                )}
              </div>
              {loadingSuggestions ? (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5c5a53] px-1 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Buscando sugerencias...
                </div>
              ) : (
                <div className="space-y-1.5">
                  {suggestedTracks.map((track) => (
                    <div
                      key={`sug_${track.id}`}
                      className="flex items-center gap-2 p-1.5 bg-[#f6f3ee] border border-[#1c1c19]/60 hover:border-[#1c1c19] hover:bg-white transition"
                    >
                      <div className="w-8 h-8 border border-[#1c1c19] overflow-hidden bg-white shrink-0 flex items-center justify-center">
                        <CoverArt src={track.coverUrl} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-xs font-bold text-[#1c1c19] truncate">{track.title}</span>
                          <FormatBadge track={track} />
                        </div>
                        <span className="block text-[11px] text-[#5c5a53] truncate">{track.artist}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addToQueue(track);
                          onShowToast?.(`"${track.title}" añadida a la cola`);
                        }}
                        className="p-1 bg-white hover:bg-emerald-300 border border-[#1c1c19] text-[#1c1c19] shrink-0 transition"
                        title="Añadir al final de la cola"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NowPlayingBar({
  tracksById = null,
  onShowToast = null,
  onOpenAddToPlaylist,
  onOpenAlbum,
  onOpenArtist,
  onDedicateTrack,
  onOpenLyrics
}) {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    playbackError,
    shuffle,
    repeat,
    volume,
    isMuted,
    isQueueOpen,
    setIsQueueOpen,
    isMobilePlayerOpen,
    setIsMobilePlayerOpen,
    activeDeviceName,
    isCurrentDeviceActive,
    transferPlaybackHere,
    myDeviceInfo,
    onlineDevices = [],
    targetDeviceId,
    targetDeviceName,
    setTargetDevice,
    refreshOnlineDevices,
    addToQueue,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    toggleShuffle,
    cycleRepeat,
    setVolume,
    toggleMute,
    isFavorite,
    toggleFavorite
  } = useMusicPlayer();

  const [devicePickerOpen, setDevicePickerOpen] = useState(false);
  const liked = currentTrack ? isFavorite(currentTrack.id) : false;
  const effectiveDuration = duration || currentTrack?.duration || 0;
  const miniProgress = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  const queueBtnItem = useMemo(() => ({ id: 'queue-btn', uid: 'queue-btn', type: 'queue' }), []);
  const allowedQueueBtnDrop = useMemo(() => ({ [DROP_POSITION.ON]: [MD_MIME.TRACKS] }), []);
  const {
    rowRef: queueBtnRef,
    dropPosition: queueBtnDropPos,
    dropProps: queueBtnDropProps
  } = useAccessibleDndItem({
    item: queueBtnItem,
    canDrag: false,
    allowedMimeTypesByDropPosition: allowedQueueBtnDrop,
    onLongDragOver: () => setIsQueueOpen(true),
    onDropPayload: ({ payload }) => {
      if (!payload?.rawIds?.length || !tracksById) return;
      const dropped = payload.rawIds.map((id) => tracksById.get(id)).filter(Boolean);
      if (dropped.length) {
        addToQueue(dropped);
        onShowToast?.(`${dropped.length} ${dropped.length === 1 ? 'canción añadida' : 'canciones añadidas'} a la cola`);
      }
    }
  });
  const isQueueBtnDropOn = queueBtnDropPos === DROP_POSITION.ON;

  return (
    <>
      {/* ==================== MOBILE FLOATING MINI-PLAYER ==================== */}
      {currentTrack && (
        <div className="md:hidden fixed left-2.5 right-2.5 bottom-[72px] z-40">
          <div
            onClick={() => setIsMobilePlayerOpen(true)}
            className="music-mobile-dock relative bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] overflow-hidden cursor-pointer active:translate-y-0.5 transition"
          >
            {/* Top progress bar */}
            <div className="music-dock-progress-track h-1 w-full bg-[#e8e3d9]">
              <div
                className="music-dock-progress-fill h-full bg-[#0f4369] transition-[width] duration-200"
                style={{ width: `${miniProgress}%` }}
              />
            </div>

            <div className="flex items-center gap-3 px-3 py-2.5">
              <div className="w-11 h-11 border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] shrink-0 flex items-center justify-center">
                {currentTrack.coverUrl ? (
                  <img src={currentTrack.coverUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Disc3 className="w-5 h-5 text-[#0f4369]" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-[#1c1c19] truncate leading-tight">
                  {currentTrack.title}
                </p>
                <p className="text-xs font-semibold text-[#5c5a53] truncate mt-0.5">
                  {currentTrack.artist}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(currentTrack.id);
                }}
                className={`p-2.5 transition shrink-0 ${
                  liked ? 'text-[#e62020]' : 'text-[#5c5a53]'
                }`}
                aria-label="Me gusta"
              >
                <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlayPause();
                }}
                className="music-dock-play-btn w-11 h-11 bg-emerald-400 border-2 border-[#1c1c19] text-[#1c1c19] flex items-center justify-center shrink-0 shadow-[2px_2px_0_0_#1c1c19] active:shadow-none transition"
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              >
                {isBuffering ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MOBILE FULL-SCREEN NOW PLAYING ==================== */}
      {isMobilePlayerOpen && currentTrack && (
        <div
          className={`md:hidden fixed inset-0 z-[90] ${getAccentGradient(
            currentTrack.album || currentTrack.title
          )} text-[#1c1c19] flex flex-col justify-between px-5 pt-4 pb-7 overflow-y-auto`}
        >
          {/* Top bar */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsMobilePlayerOpen(false)}
              className="p-2.5 bg-white border-2 border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] shrink-0"
              aria-label="Minimizar reproductor"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <div className="text-center min-w-0 flex-1 px-1">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#5c5a53]">
                Reproduciendo del álbum
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsMobilePlayerOpen(false);
                  onOpenAlbum?.(currentTrack.album, currentTrack.artist);
                }}
                className="text-xs font-black text-[#1c1c19] truncate max-w-full block mx-auto underline decoration-2"
              >
                {currentTrack.album}
              </button>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenLyrics?.(currentTrack)}
                className={`p-2.5 border-2 border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] ${
                  currentTrack.hasLyrics ? 'bg-emerald-200' : 'bg-white'
                }`}
                aria-label="Letra de la canción"
                title="Ver o agregar letra"
              >
                <FileText className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onDedicateTrack?.(currentTrack)}
                className="p-2.5 bg-[#ffdc73] border-2 border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]"
                aria-label="Dedicar canción"
                title="Enviar enlace con dedicatoria"
              >
                <Gift className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAddToPlaylist?.([currentTrack])}
                className="p-2.5 bg-white border-2 border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]"
                aria-label="Añadir a playlist"
              >
                <ListPlus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Editorial Framed Cover Art */}
          <div className="my-5 flex items-center justify-center">
            <div className="w-full max-w-[310px] aspect-square bg-white p-2 border-[3px] border-[#1c1c19] shadow-[8px_8px_0_0_#1c1c19]">
              <div className="w-full h-full border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] flex items-center justify-center">
                <CoverArt
                  src={currentTrack.coverUrl}
                  alt={currentTrack.album}
                  fallback={<Disc3 className="w-24 h-24 text-[#0f4369]" />}
                  loading="eager"
                />
              </div>
            </div>
          </div>

          {/* Info + Controls Card */}
          <div className="bg-white border-[3px] border-[#1c1c19] shadow-[6px_6px_0_0_#1c1c19] p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobilePlayerOpen(false);
                    onOpenAlbum?.(currentTrack.album, currentTrack.artist);
                  }}
                  className="block max-w-full text-left text-lg font-black text-[#1c1c19] hover:text-[#0f4369] hover:underline truncate"
                >
                  {currentTrack.title}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobilePlayerOpen(false);
                    onOpenArtist?.(currentTrack.artist);
                  }}
                  className="block max-w-full text-left text-xs font-bold text-[#5c5a53] hover:text-[#0f4369] hover:underline truncate mt-0.5"
                >
                  {currentTrack.artist}
                </button>
              </div>
              <button
                type="button"
                onClick={() => toggleFavorite(currentTrack.id)}
                className={`p-2 border-2 border-[#1c1c19] transition shrink-0 ${
                  liked ? 'bg-rose-100 text-[#e62020]' : 'bg-[#fcf9f4] text-[#5c5a53]'
                }`}
              >
                <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
              </button>
            </div>

            {playbackError && (
              <div className="text-xs font-bold bg-rose-100 border-2 border-rose-700 text-rose-950 px-3 py-2">
                {playbackError}
              </div>
            )}

            <ProgressSlider
              currentTime={currentTime}
              duration={effectiveDuration}
              onSeek={seekTo}
              large
            />

            {/* Main transport buttons */}
            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`w-11 h-11 flex items-center justify-center border-2 border-[#1c1c19] transition ${
                  shuffle ? 'bg-[#ffdc73] text-[#1c1c19]' : 'bg-[#fcf9f4] text-[#5c5a53]'
                }`}
                aria-label="Aleatorio"
              >
                <Shuffle className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={prevTrack}
                className="w-12 h-12 flex items-center justify-center bg-[#fcf9f4] border-2 border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] active:shadow-none transition"
                aria-label="Anterior"
              >
                <SkipBack className="w-6 h-6 fill-current" />
              </button>

              <button
                type="button"
                onClick={togglePlayPause}
                className="w-16 h-16 bg-emerald-400 border-[3px] border-[#1c1c19] text-[#1c1c19] flex items-center justify-center shadow-[4px_4px_0_0_#1c1c19] active:shadow-none transition shrink-0"
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              >
                {isBuffering ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-7 h-7 fill-current" />
                ) : (
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => nextTrack(false)}
                className="w-12 h-12 flex items-center justify-center bg-[#fcf9f4] border-2 border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] active:shadow-none transition"
                aria-label="Siguiente"
              >
                <SkipForward className="w-6 h-6 fill-current" />
              </button>

              <button
                type="button"
                onClick={cycleRepeat}
                className={`w-11 h-11 flex items-center justify-center border-2 border-[#1c1c19] transition ${
                  repeat !== 'off' ? 'bg-[#ffdc73] text-[#1c1c19]' : 'bg-[#fcf9f4] text-[#5c5a53]'
                }`}
                aria-label="Repetir"
              >
                {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
              </button>
            </div>

            {/* Bottom actions */}
            <div className="relative flex items-center justify-between gap-2 pt-2 border-t-2 border-[#1c1c19]/15">
              <button
                type="button"
                onClick={() => {
                  const next = !devicePickerOpen;
                  setDevicePickerOpen(next);
                  if (next) refreshOnlineDevices?.();
                }}
                className={`flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider border border-[#1c1c19] px-2.5 py-1.5 ${
                  !isCurrentDeviceActive || (targetDeviceId && targetDeviceId !== myDeviceInfo?.deviceId)
                    ? 'bg-[#ffdc73] text-[#1c1c19]'
                    : 'bg-emerald-100 text-emerald-900'
                }`}
                title="Elegir dispositivo de reproducción"
              >
                <Speaker className="w-3.5 h-3.5" />
                <span className="truncate max-w-[150px]">
                  {targetDeviceId && targetDeviceId !== myDeviceInfo?.deviceId
                    ? `En: ${targetDeviceName}`
                    : !isCurrentDeviceActive && activeDeviceName
                    ? `En: ${activeDeviceName}`
                    : '2do plano activo'}
                </span>
              </button>

              {devicePickerOpen && (
                <div className="absolute left-0 bottom-full mb-2 w-64 bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] p-2 z-50">
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#5c5a53] px-1.5 pb-1.5 border-b border-[#1c1c19]/15">
                    Reproducir en
                  </p>
                  <div className="mt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetDevice?.(null);
                        setDevicePickerOpen(false);
                      }}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 text-xs font-bold border ${
                        targetDeviceId === myDeviceInfo?.deviceId && isCurrentDeviceActive
                          ? 'bg-emerald-100 border-[#1c1c19] text-[#0f4369]'
                          : 'bg-[#fcf9f4] border-transparent hover:border-[#1c1c19]'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Este dispositivo ({myDeviceInfo?.deviceName || 'Móvil'})</span>
                    </button>
                    {onlineDevices
                      .filter((d) => d.device_id !== myDeviceInfo?.deviceId)
                      .map((dev) => (
                        <button
                          key={dev.device_id}
                          type="button"
                          onClick={() => {
                            setTargetDevice?.(dev);
                            setDevicePickerOpen(false);
                          }}
                          className={`w-full flex items-center gap-2 px-2 py-1.5 text-xs font-bold border ${
                            targetDeviceId === dev.device_id
                              ? 'bg-[#ffdc73] border-[#1c1c19] text-[#1c1c19]'
                              : 'bg-[#fcf9f4] border-transparent hover:border-[#1c1c19]'
                          }`}
                        >
                          {dev.device_type === 'mobile' ? (
                            <Smartphone className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Monitor className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="truncate">{dev.device_name}</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsMobilePlayerOpen(false);
                  setIsQueueOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1 bg-[#1c1c19] text-white text-[11px] font-black uppercase tracking-wider"
              >
                <ListMusic className="w-3.5 h-3.5" />
                Cola
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== DESKTOP BOTTOM PLAYER BAR ==================== */}
      <footer className="music-dock-bar hidden md:grid grid-cols-[minmax(240px,30%)_1fr_minmax(210px,30%)] items-center gap-4 h-[90px] px-5 bg-white border-t-[3px] border-[#1c1c19] shrink-0 select-none">
        {/* Left: Current track info */}
        <div className="flex items-center gap-3 min-w-0">
          {currentTrack ? (
            <>
              <div
                onClick={() => onOpenAlbum?.(currentTrack.album, currentTrack.artist)}
                className="w-14 h-14 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] overflow-hidden bg-[#f6f3ee] shrink-0 flex items-center justify-center cursor-pointer hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition"
              >
                {currentTrack.coverUrl ? (
                  <CoverArt
                    src={currentTrack.coverUrl}
                    fallback={<Disc3 className="w-6 h-6 text-[#0f4369]" />}
                    loading="eager"
                  />
                ) : (
                  <Disc3 className="w-6 h-6 text-[#0f4369]" />
                )}
              </div>
              <div className="min-w-0">
                <button
                  type="button"
                  className="block max-w-full text-left text-sm font-black text-[#1c1c19] truncate hover:text-[#0f4369] hover:underline cursor-pointer"
                  onClick={() => onOpenAlbum?.(currentTrack.album, currentTrack.artist)}
                >
                  {currentTrack.title}
                </button>
                <button
                  type="button"
                  className="block max-w-full text-left text-xs font-semibold text-[#5c5a53] truncate hover:text-[#0f4369] hover:underline cursor-pointer"
                  onClick={() => onOpenArtist?.(currentTrack.artist)}
                >
                  {currentTrack.artist}
                </button>
                {!isCurrentDeviceActive && activeDeviceName && (
                  <button
                    type="button"
                    onClick={transferPlaybackHere}
                    className="block text-[10px] font-black text-[#0f4369] hover:underline truncate"
                    title="Transferir reproducción de audio a este dispositivo"
                  >
                    Conectado a {activeDeviceName} · Reproducir aquí
                  </button>
                )}
                {playbackError && (
                  <p className="text-[10px] font-bold text-rose-700 truncate">{playbackError}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => toggleFavorite(currentTrack.id)}
                className={`p-1.5 border-2 border-[#1c1c19] transition shrink-0 ${
                  liked ? 'bg-rose-100 text-[#e62020]' : 'bg-[#fcf9f4] text-[#5c5a53] hover:text-[#1c1c19]'
                }`}
                title={liked ? 'Quitar de Me Gusta' : 'Añadir a Me Gusta'}
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onOpenAddToPlaylist?.([currentTrack])}
                className="p-1.5 bg-[#fcf9f4] border-2 border-[#1c1c19] text-[#5c5a53] hover:text-[#1c1c19] hover:bg-[#ffdc73] transition shrink-0"
                title="Añadir a playlist"
              >
                <ListPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenLyrics?.(currentTrack)}
                className={`p-1.5 border-2 border-[#1c1c19] transition shrink-0 ${
                  currentTrack.hasLyrics
                    ? 'bg-emerald-200 text-[#0f4369] hover:bg-emerald-300'
                    : 'bg-[#fcf9f4] text-[#5c5a53] hover:text-[#1c1c19] hover:bg-[#ffdc73]'
                }`}
                title={currentTrack.hasLyrics ? 'Ver / editar letra' : 'Agregar letra'}
              >
                <FileText className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onDedicateTrack?.(currentTrack)}
                className="p-1.5 bg-[#ffdc73] border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-amber-300 transition shrink-0"
                title="Enviar link con dedicatoria (solo esta canción)"
              >
                <Gift className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3 text-[#5c5a53]">
              <div className="w-14 h-14 bg-[#f6f3ee] border-2 border-[#1c1c19] flex items-center justify-center">
                <Music className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold uppercase tracking-wider">Selecciona una canción</p>
            </div>
          )}
        </div>

        {/* Center: Transport + Progress */}
        <div className="flex flex-col items-center gap-1.5 max-w-[640px] w-full mx-auto">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`p-1.5 border-2 transition ${
                shuffle
                  ? 'bg-[#ffdc73] border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                  : 'border-transparent text-[#5c5a53] hover:text-[#1c1c19] hover:bg-[#f6f3ee]'
              }`}
              title="Aleatorio"
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={prevTrack}
              disabled={!currentTrack}
              className="p-1.5 text-[#1c1c19] hover:bg-[#f6f3ee] disabled:opacity-30 transition"
              title="Anterior"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              disabled={!currentTrack}
              className="music-dock-play-btn w-10 h-10 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[1px] hover:translate-y-[1px] text-[#1c1c19] flex items-center justify-center disabled:opacity-30 transition"
              title={isPlaying ? 'Pausar (Espacio)' : 'Reproducir (Espacio)'}
            >
              {isBuffering ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => nextTrack(false)}
              disabled={!currentTrack}
              className="p-1.5 text-[#1c1c19] hover:bg-[#f6f3ee] disabled:opacity-30 transition"
              title="Siguiente"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              className={`p-1.5 border-2 transition ${
                repeat !== 'off'
                  ? 'bg-[#ffdc73] border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                  : 'border-transparent text-[#5c5a53] hover:text-[#1c1c19] hover:bg-[#f6f3ee]'
              }`}
              title={
                repeat === 'off'
                  ? 'Repetir: Desactivado'
                  : repeat === 'all'
                  ? 'Repetir: Lista'
                  : 'Repetir: Canción'
              }
            >
              {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          <ProgressSlider
            currentTime={currentTime}
            duration={effectiveDuration}
            onSeek={seekTo}
          />
        </div>

        {/* Right: Device Picker + Queue + Volume */}
        <div className="relative flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              const next = !devicePickerOpen;
              setDevicePickerOpen(next);
              if (next) refreshOnlineDevices?.();
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 border-2 text-[11px] font-black uppercase tracking-wider transition ${
              targetDeviceId && targetDeviceId !== myDeviceInfo?.deviceId
                ? 'bg-[#ffdc73] text-[#1c1c19] border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                : 'bg-[#fcf9f4] text-[#1c1c19] border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] hover:shadow-none'
            }`}
            title={`Reproducir en: ${targetDeviceName || 'Este dispositivo'}`}
          >
            <Speaker className="w-3.5 h-3.5" />
            <span className="hidden xl:inline max-w-[90px] truncate">
              {targetDeviceId && targetDeviceId !== myDeviceInfo?.deviceId ? targetDeviceName : 'Dispositivo'}
            </span>
          </button>

          {devicePickerOpen && (
            <div className="absolute right-0 bottom-full mb-3 w-64 bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] p-2.5 z-50">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#5c5a53] px-1.5 pb-1.5 border-b border-[#1c1c19]/15">
                Reproducir en dispositivo
              </p>
              <div className="mt-1.5 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setTargetDevice?.(null);
                    setDevicePickerOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 text-xs font-bold border ${
                    targetDeviceId === myDeviceInfo?.deviceId && isCurrentDeviceActive
                      ? 'bg-emerald-100 border-[#1c1c19] text-[#0f4369]'
                      : 'bg-[#fcf9f4] border-transparent hover:border-[#1c1c19]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Este dispositivo ({myDeviceInfo?.deviceName || 'Web'})</span>
                </button>
                {onlineDevices
                  .filter((d) => d.device_id !== myDeviceInfo?.deviceId)
                  .map((dev) => (
                    <button
                      key={dev.device_id}
                      type="button"
                      onClick={() => {
                        setTargetDevice?.(dev);
                        setDevicePickerOpen(false);
                      }}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 text-xs font-bold border ${
                        targetDeviceId === dev.device_id
                          ? 'bg-[#ffdc73] border-[#1c1c19] text-[#1c1c19]'
                          : 'bg-[#fcf9f4] border-transparent hover:border-[#1c1c19]'
                      }`}
                    >
                      {dev.device_type === 'mobile' ? (
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Monitor className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{dev.device_name}</span>
                    </button>
                  ))}
                {onlineDevices.filter((d) => d.device_id !== myDeviceInfo?.deviceId).length === 0 && (
                  <p className="text-[11px] text-[#5c5a53] px-2 py-1.5">
                    Abre Music Hub en tu móvil o deck lateral para seleccionarlo.
                  </p>
                )}
              </div>
            </div>
          )}
          <button
            ref={queueBtnRef}
            {...queueBtnDropProps}
            type="button"
            onClick={() => setIsQueueOpen((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 border-2 text-[11px] font-black uppercase tracking-wider transition ${
              isQueueBtnDropOn
                ? 'bg-emerald-400 text-[#1c1c19] border-emerald-400 ring-2 ring-emerald-400 shadow-none'
                : isQueueOpen
                ? 'bg-[#0f4369] text-white border-[#1c1c19] shadow-none'
                : 'bg-[#fcf9f4] text-[#1c1c19] border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] hover:shadow-none'
            }`}
            title="Cola de reproducción (puedes soltar canciones aquí)"
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>{isQueueBtnDropOn ? 'Soltar aquí' : 'Cola'}</span>
          </button>

          <div className="flex items-center gap-2 w-32">
            <button
              type="button"
              onClick={toggleMute}
              className="text-[#1c1c19] hover:text-[#0f4369] transition"
              title={isMuted ? 'Activar sonido (M)' : 'Silenciar (M)'}
            >
              <VolumeIcon className="w-4 h-4" />
            </button>
            <div className="relative flex-1 h-5 flex items-center group">
              <div className="music-dock-volume-track w-full h-2 bg-[#e8e3d9] border-2 border-[#1c1c19] overflow-hidden">
                <div
                  className="music-dock-volume-fill h-full bg-[#1c1c19] group-hover:bg-[#0f4369]"
                  style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volumen"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
