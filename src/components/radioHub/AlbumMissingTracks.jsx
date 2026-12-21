import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
  HardDriveDownload,
  KeyRound,
  RefreshCw,
  BookmarkPlus,
  BookmarkCheck,
  X
} from 'lucide-react';
import {
  downloadSoulseekTrack,
  downloadSoulseekFolder,
  fetchSoulseekJobs,
  fetchSoulseekWishlist,
  addSoulseekWishlist,
  getStoredMediaServerApiKey,
  setStoredMediaServerApiKey
} from '../../services/musicMediaServerService';
import { formatDuration } from './musicUtils';

function normalizeTrackToken(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^\s*\d{1,3}[\s._-]+/, '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '—';
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileExtension(filename) {
  const match = String(filename || '').match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toUpperCase() : 'AUDIO';
}

function getCleanDisplayTitle(baseName, filename) {
  const raw = baseName || String(filename || '').split(/[\\/]/).pop() || '';
  return raw.replace(/\.[a-z0-9]{2,5}$/i, '').trim() || raw;
}

export default function AlbumMissingTracks({
  album,
  existingTracks = [],
  state,
  baseUrl,
  online,
  onSelectFolderIdx,
  onRetrySearch,
  onOpenSoulseek,
  onLibraryUpdated,
  onDismiss,
  onToast
}) {
  const [jobs, setJobs] = useState([]);
  const [enqueuingKey, setEnqueuingKey] = useState('');
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredMediaServerApiKey());
  const [localError, setLocalError] = useState('');
  const [wishlistStatus, setWishlistStatus] = useState('idle'); // 'idle' | 'saving' | 'saved'

  const completedIdsRef = useRef(new Set());
  const failedIdsRef = useRef(new Set());
  const jobsInitializedRef = useRef(false);

  const loadJobs = useCallback(async () => {
    if (!baseUrl || !online) return;
    try {
      const data = await fetchSoulseekJobs({ baseUrl });
      const list = Array.isArray(data?.jobs) ? data.jobs : [];
      setJobs(list);

      if (!jobsInitializedRef.current) {
        jobsInitializedRef.current = true;
        for (const job of list) {
          if (job.status === 'completed') completedIdsRef.current.add(job.id);
          if (job.status === 'failed') failedIdsRef.current.add(job.id);
        }
        return;
      }

      let newlyCompleted = false;
      for (const job of list) {
        if (job.status === 'completed' && !completedIdsRef.current.has(job.id)) {
          completedIdsRef.current.add(job.id);
          newlyCompleted = true;
          onToast?.(`Descargado: ${job.label}`);
        } else if (job.status === 'failed' && !failedIdsRef.current.has(job.id)) {
          failedIdsRef.current.add(job.id);
          onToast?.(`Error al descargar ${job.label}: ${job.error || 'Fallo en Soulseek'}`);
        }
      }
      if (newlyCompleted && onLibraryUpdated) {
        setTimeout(() => onLibraryUpdated(), 600);
      }
    } catch (err) {
      if (err?.status === 401) {
        setNeedsApiKey(true);
      }
    }
  }, [baseUrl, online, onLibraryUpdated, onToast]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const hasActiveJobs = jobs.some((j) => j.status === 'queued' || j.status === 'downloading');

  useEffect(() => {
    if (!hasActiveJobs) return undefined;
    const timer = setInterval(() => {
      loadJobs();
    }, 1200);
    return () => clearInterval(timer);
  }, [hasActiveJobs, loadJobs]);

  const existingTokens = useMemo(() => {
    return existingTracks.map((t) => ({
      title: normalizeTrackToken(t.title),
      file: normalizeTrackToken(t.fileName)
    }));
  }, [existingTracks]);

  const folders = state?.folders || [];
  const selectedIdx = Math.min(state?.selectedFolderIdx || 0, Math.max(0, folders.length - 1));
  const selectedFolder = folders[selectedIdx] || null;

  const albumWishlistQuery = useMemo(() => {
    const artist =
      album?.artist && album.artist !== 'Artista desconocido' ? album.artist.trim() : '';
    return [artist, album?.album].filter(Boolean).join(' - ').trim();
  }, [album?.artist, album?.album]);

  useEffect(() => {
    if (!baseUrl || !online || !state || state.loading || state.error || folders.length > 0 || !albumWishlistQuery) {
      return undefined;
    }
    let cancelled = false;
    const targetNorm = normalizeTrackToken(albumWishlistQuery);
    fetchSoulseekWishlist({ baseUrl })
      .then((data) => {
        if (cancelled) return;
        const items = Array.isArray(data?.items) ? data.items : [];
        const exists = items.some((it) => normalizeTrackToken(it.query) === targetNorm);
        setWishlistStatus(exists ? 'saved' : 'idle');
      })
      .catch(() => {
        // Ignore silent status check errors
      });
    return () => {
      cancelled = true;
    };
  }, [baseUrl, online, state, folders.length, albumWishlistQuery]);

  const handleAddToWishlist = async () => {
    if (!albumWishlistQuery || !baseUrl || !online) return;
    setWishlistStatus('saving');
    setLocalError('');
    try {
      const res = await addSoulseekWishlist({
        query: albumWishlistQuery,
        source: album?.album || 'Try my luck',
        type: 'album',
        baseUrl
      });
      setWishlistStatus('saved');
      if (res?.alreadyExists) {
        onToast?.('Ya estaba en Wishlist (not_found_master.md).');
      } else {
        onToast?.('Agregado a Wishlist — Weekly Retry lo rebuscará en Soulseek.');
      }
    } catch (err) {
      setWishlistStatus('idle');
      if (err?.status === 401) setNeedsApiKey(true);
      setLocalError(err?.message || 'No se pudo agregar a Wishlist.');
    }
  };

  const missingFiles = useMemo(() => {
    if (!selectedFolder?.files) return [];
    return selectedFolder.files.filter((file) => {
      if (file.inLibrary) return false;
      const remoteTok = normalizeTrackToken(file.baseName || file.filename);
      if (!remoteTok) return true;
      const matchedLocally = existingTokens.some((tok) => {
        if (tok.file && tok.file === remoteTok) return true;
        if (tok.title && tok.title.length >= 4 && remoteTok.includes(tok.title)) return true;
        if (tok.title && tok.title.length >= 4 && tok.title === remoteTok) return true;
        return false;
      });
      return !matchedLocally;
    });
  }, [selectedFolder, existingTokens]);

  const jobByFilename = useMemo(() => {
    const map = new Map();
    for (const job of jobs) {
      if (job.type === 'track' && job.filename && !map.has(job.filename)) {
        map.set(job.filename, job);
      }
    }
    return map;
  }, [jobs]);

  const handleDownloadTrack = async (file) => {
    if (!selectedFolder) return;
    const key = `${selectedFolder.username}:${file.filename}`;
    setEnqueuingKey(key);
    setLocalError('');
    try {
      const folderHint =
        selectedFolder.folderName ||
        [album?.artist, album?.album].filter(Boolean).join(' - ') ||
        'Soulseek';
      const res = await downloadSoulseekTrack({
        username: selectedFolder.username,
        filename: file.filename,
        size: file.size,
        folderName: folderHint,
        baseUrl
      });
      if (res?.job) {
        setJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
      }
      onToast?.(`En cola: ${getCleanDisplayTitle(file.baseName, file.filename)}`);
      await loadJobs();
    } catch (err) {
      if (err?.status === 401) setNeedsApiKey(true);
      setLocalError(err?.message || 'Error al encolar la descarga.');
    } finally {
      setEnqueuingKey('');
    }
  };

  const handleDownloadAllMissing = async () => {
    if (!selectedFolder || missingFiles.length === 0) return;
    const key = `folder:${selectedFolder.username}:${selectedFolder.folder}`;
    setEnqueuingKey(key);
    setLocalError('');
    try {
      const folderHint =
        selectedFolder.folderName ||
        [album?.artist, album?.album].filter(Boolean).join(' - ') ||
        'Soulseek Album';
      const res = await downloadSoulseekFolder({
        username: selectedFolder.username,
        files: missingFiles.map((f) => ({ filename: f.filename, size: f.size })),
        folderName: folderHint,
        baseUrl
      });
      if (res?.job) {
        setJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
      }
      onToast?.(`En cola: ${missingFiles.length} pistas faltantes`);
      await loadJobs();
    } catch (err) {
      if (err?.status === 401) setNeedsApiKey(true);
      setLocalError(err?.message || 'Error al encolar las pistas faltantes.');
    } finally {
      setEnqueuingKey('');
    }
  };

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    setStoredMediaServerApiKey(apiKeyInput);
    setNeedsApiKey(false);
    setLocalError('');
    loadJobs();
  };

  if (!state) return null;

  return (
    <div className="border-t-2 border-dashed border-[#1c1c19]/30 bg-[#f6f3ee]/70">
      {/* Sub-header */}
      <div className="px-3 sm:px-4 py-2.5 bg-[#efece6] border-b border-[#1c1c19]/15 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <HardDriveDownload className="w-4 h-4 text-[#5c5a53] shrink-0" />
          <span className="text-[11px] font-black uppercase tracking-wider text-[#5c5a53]">
            Try my luck · Soulseek
          </span>
          {selectedFolder && (
            <span className="text-[11px] font-bold text-[#7a776e] truncate">
              · {missingFiles.length} faltante{missingFiles.length === 1 ? '' : 's'} · Peer:{' '}
              <span className="text-[#1c1c19]">{selectedFolder.username}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {folders.length > 1 && (
            <select
              value={selectedIdx}
              onChange={(e) => onSelectFolderIdx?.(Number(e.target.value))}
              className="bg-white border border-[#1c1c19]/40 px-2 py-1 text-[11px] font-bold text-[#1c1c19] outline-none max-w-[240px]"
              title="Cambiar fuente / peer de Soulseek"
            >
              {folders.map((f, idx) => (
                <option key={`${f.username}:${f.folder}`} value={idx}>
                  {f.username} · {f.trackCount} pistas ({(f.formats || []).join('/').toUpperCase()}) ·{' '}
                  {f.missingCount} falt.
                </option>
              ))}
            </select>
          )}

          {missingFiles.length > 0 && !state.loading && (
            <button
              type="button"
              onClick={handleDownloadAllMissing}
              disabled={enqueuingKey === `folder:${selectedFolder?.username}:${selectedFolder?.folder}`}
              className="px-2.5 py-1 bg-[#1c1c19] hover:bg-[#33332e] text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {enqueuingKey === `folder:${selectedFolder?.username}:${selectedFolder?.folder}` ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Download className="w-3 h-3" />
              )}
              Descargar faltantes ({missingFiles.length})
            </button>
          )}

          <button
            type="button"
            onClick={onRetrySearch}
            disabled={state.loading}
            className="p-1 text-[#5c5a53] hover:text-[#1c1c19] disabled:opacity-40"
            title="Volver a buscar en Soulseek"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${state.loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="p-1 text-[#5c5a53] hover:text-[#1c1c19]"
            title="Ocultar sugerencias de Soulseek"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Optional API Key prompt for remote tunnel */}
      {needsApiKey && (
        <form
          onSubmit={handleSaveApiKey}
          className="px-4 py-2.5 bg-[#ffdc73]/60 border-b border-[#1c1c19]/20 flex flex-wrap items-center gap-2"
        >
          <KeyRound className="w-3.5 h-3.5 text-[#1c1c19]" />
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="X-API-Key de Local Server"
            className="flex-1 min-w-[180px] bg-white border border-[#1c1c19] px-2.5 py-1 text-xs font-bold outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1 bg-emerald-400 border border-[#1c1c19] text-[11px] font-black uppercase"
          >
            Guardar
          </button>
        </form>
      )}

      {/* Loading */}
      {state.loading && (
        <div className="px-4 py-5 flex items-center gap-2.5 text-xs font-bold text-[#5c5a53]">
          <Loader2 className="w-4 h-4 animate-spin text-[#1c1c19]" />
          <span>
            Buscando pistas faltantes de &ldquo;{album?.album}&rdquo; en Soulseek (cualquier formato)...
          </span>
        </div>
      )}

      {/* Error */}
      {!state.loading && (state.error || localError) && (
        <div className="px-4 py-3 flex items-center justify-between gap-2 bg-rose-50 text-rose-900 text-xs font-bold">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{state.error || localError}</span>
          </div>
          <button
            type="button"
            onClick={onRetrySearch}
            className="px-2.5 py-1 bg-white border border-rose-300 text-[10px] font-black uppercase"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Empty search result */}
      {!state.loading && !state.error && folders.length === 0 && (
        <div className="px-4 py-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#7a776e]">
          <span>No se encontraron carpetas completas de este álbum en Soulseek.</span>
          <div className="flex flex-wrap items-center gap-2">
            {albumWishlistQuery && (
              <button
                type="button"
                onClick={handleAddToWishlist}
                disabled={wishlistStatus === 'saving' || wishlistStatus === 'saved'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-wider transition disabled:opacity-80 ${
                  wishlistStatus === 'saved'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-[#ffdc73] hover:bg-amber-300 text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] hover:shadow-none'
                }`}
                title="Guardar en not_found_master.md para que Soulseek Weekly Retry lo vuelva a buscar"
              >
                {wishlistStatus === 'saving' ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : wishlistStatus === 'saved' ? (
                  <BookmarkCheck className="w-3 h-3" />
                ) : (
                  <BookmarkPlus className="w-3 h-3" />
                )}
                {wishlistStatus === 'saved' ? 'En Wishlist' : 'Agregar a Wishlist'}
              </button>
            )}
            {onOpenSoulseek && (
              <button
                type="button"
                onClick={onOpenSoulseek}
                className="px-2.5 py-1 bg-white border border-[#1c1c19]/30 text-[#1c1c19] text-[10px] font-black uppercase hover:bg-[#ffdc73]"
              >
                Buscar manualmente en Soulseek
              </button>
            )}
          </div>
        </div>
      )}

      {/* Complete album */}
      {!state.loading && !state.error && folders.length > 0 && missingFiles.length === 0 && (
        <div className="px-4 py-3.5 flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50/70">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Todas las pistas encontradas en esta fuente ya están en tu biblioteca.</span>
        </div>
      )}

      {/* Greyed-out missing tracks */}
      {!state.loading && !state.error && missingFiles.length > 0 && (
        <div className="divide-y divide-[#1c1c19]/10">
          {missingFiles.map((file, idx) => {
            const ext = (file.ext || getFileExtension(file.filename)).replace(/^\./, '').toUpperCase();
            const job = jobByFilename.get(file.filename);
            const isEnqueuing = enqueuingKey === `${selectedFolder?.username}:${file.filename}`;
            const isActive = job && (job.status === 'queued' || job.status === 'downloading');
            const isDone = job && job.status === 'completed';
            const isFailed = job && job.status === 'failed';

            return (
              <div
                key={file.filename}
                className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#f6f3ee]/80 hover:bg-[#ece9e2] text-[#7a776e] transition opacity-80 hover:opacity-100"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-6 text-center text-[11px] font-bold text-[#9a978e] shrink-0">
                    +{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-[#6b685f] truncate">
                      {getCleanDisplayTitle(file.baseName, file.filename)}
                    </p>
                    <p className="text-[11px] font-semibold text-[#8c897f] truncate">
                      {album?.artist || 'Soulseek'} · {formatBytes(file.size)}
                      {file.duration ? ` · ${formatDuration(file.duration)}` : ''}
                      {file.bitrate ? ` · ${file.bitrate} kbps` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-1.5 py-0.5 text-[10px] font-black uppercase bg-[#e5e2dc] text-[#5c5a53] border border-[#1c1c19]/20">
                    {ext}
                  </span>

                  {isActive || isEnqueuing ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#1c1c19]/30 text-[10px] font-black uppercase text-[#5c5a53]">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {job?.status === 'downloading' ? 'Bajando' : 'En cola'}
                    </span>
                  ) : isDone ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-100 border border-emerald-400 text-[10px] font-black uppercase text-emerald-800">
                      <CheckCircle2 className="w-3 h-3" />
                      Listo
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDownloadTrack(file)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-wider transition ${
                        isFailed
                          ? 'bg-rose-100 hover:bg-rose-200 text-rose-900'
                          : 'bg-white hover:bg-[#ffdc73] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] hover:shadow-none'
                      }`}
                      title={isFailed ? `Reintentar (${job?.error || 'error'})` : 'Descargar desde Soulseek'}
                    >
                      <Download className="w-3 h-3" />
                      {isFailed ? 'Reintentar' : 'Descargar'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
