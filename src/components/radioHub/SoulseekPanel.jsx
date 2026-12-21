import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Download,
  Disc3,
  Music,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  Trash2,
  ChevronDown,
  ChevronUp,
  HardDriveDownload,
  WifiOff
} from 'lucide-react';
import {
  searchSoulseekTracks,
  searchSoulseekAlbums,
  downloadSoulseekTrack,
  downloadSoulseekFolder,
  fetchSoulseekJobs,
  clearSoulseekJobs,
  getStoredMediaServerApiKey,
  setStoredMediaServerApiKey
} from '../../services/musicMediaServerService';
import SpotifyImportPanel from './SpotifyImportPanel';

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

export default function SoulseekPanel({
  baseUrl,
  online,
  initialQuery = '',
  libraryTracks = [],
  onLibraryUpdated
}) {
  const [query, setQuery] = useState(initialQuery);
  const [mode, setMode] = useState('tracks'); // 'tracks' | 'albums'
  const [format, setFormat] = useState('mp3'); // 'mp3' | 'flac' | 'any'
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [trackResults, setTrackResults] = useState([]);
  const [albumResults, setAlbumResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [expandedAlbumKey, setExpandedAlbumKey] = useState(null);

  const [jobs, setJobs] = useState([]);
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredMediaServerApiKey());
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [enqueuingKey, setEnqueuingKey] = useState('');
  const [toast, setToast] = useState(null); // { type: 'info' | 'success' | 'error', text: string }

  const completedIdsRef = useRef(new Set());
  const failedIdsRef = useRef(new Set());
  const jobsInitializedRef = useRef(false);
  const autoSearchedRef = useRef(false);
  const queueSectionRef = useRef(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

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
          showToast('success', `Descargado: ${job.label}`);
        } else if (job.status === 'failed' && !failedIdsRef.current.has(job.id)) {
          failedIdsRef.current.add(job.id);
          showToast('error', `${job.label}: ${job.error || 'Error al descargar'}`);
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
  }, [baseUrl, online, onLibraryUpdated]);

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

  const runSearch = useCallback(
    async (searchText, searchMode = mode, searchFormat = format) => {
      const clean = String(searchText || '').trim();
      if (!clean || !baseUrl || !online) return;

      setIsSearching(true);
      setSearchError('');
      setHasSearched(true);
      setNeedsApiKey(false);

      try {
        if (searchMode === 'albums') {
          const data = await searchSoulseekAlbums({ query: clean, format: searchFormat, baseUrl });
          setAlbumResults(data.folders || []);
          setTrackResults([]);
        } else {
          const data = await searchSoulseekTracks({ query: clean, format: searchFormat, baseUrl });
          setTrackResults(data.results || []);
          setAlbumResults([]);
        }
      } catch (err) {
        if (err?.status === 401) {
          setNeedsApiKey(true);
          setShowKeyForm(true);
        }
        setSearchError(err?.message || 'No se pudo completar la búsqueda en Soulseek.');
      } finally {
        setIsSearching(false);
      }
    },
    [baseUrl, online, mode, format]
  );

  useEffect(() => {
    const clean = initialQuery.trim();
    if (clean && online && baseUrl && !autoSearchedRef.current) {
      autoSearchedRef.current = true;
      setQuery(clean);
      runSearch(clean);
    }
  }, [initialQuery, online, baseUrl, runSearch]);

  const handleSearch = (e) => {
    e?.preventDefault();
    runSearch(query);
  };

  const handleDownloadTrack = async (item) => {
    const key = `${item.username}:${item.filename}`;
    setEnqueuingKey(key);
    setSearchError('');
    try {
      const folderHint = query.trim() ? 'Soulseek' : '';
      const res = await downloadSoulseekTrack({
        username: item.username,
        filename: item.filename,
        size: item.size,
        folderName: folderHint,
        baseUrl
      });
      if (res?.job) {
        setJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
      }
      showToast('info', `En cola: ${item.baseName || item.filename}`);
      await loadJobs();
      setTimeout(() => loadJobs(), 1200);
    } catch (err) {
      if (err?.status === 401) {
        setNeedsApiKey(true);
        setShowKeyForm(true);
      }
      setSearchError(err?.message || 'Error al encolar la descarga.');
    } finally {
      setEnqueuingKey('');
    }
  };

  const handleDownloadAlbum = async (folder, onlyMissing = true) => {
    const filesToDownload = onlyMissing
      ? (folder.files || []).filter((f) => !f.inLibrary)
      : folder.files || [];
    if (filesToDownload.length === 0) return;

    const key = `${folder.username}:${folder.folder}`;
    setEnqueuingKey(key);
    setSearchError('');
    try {
      const res = await downloadSoulseekFolder({
        username: folder.username,
        files: filesToDownload.map((f) => ({ filename: f.filename, size: f.size })),
        folderName: folder.folderName || query.trim() || 'Soulseek Album',
        baseUrl
      });
      if (res?.job) {
        setJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
      }
      showToast('info', `Álbum en cola (${filesToDownload.length} pistas)`);
      await loadJobs();
      setTimeout(() => loadJobs(), 1500);
    } catch (err) {
      if (err?.status === 401) {
        setNeedsApiKey(true);
        setShowKeyForm(true);
      }
      setSearchError(err?.message || 'Error al encolar la descarga del álbum.');
    } finally {
      setEnqueuingKey('');
    }
  };

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    setStoredMediaServerApiKey(apiKeyInput);
    setShowKeyForm(false);
    setNeedsApiKey(false);
    loadJobs();
  };

  const handleClearJobs = async () => {
    try {
      const data = await clearSoulseekJobs({ baseUrl });
      setJobs(data.jobs || []);
    } catch {
      // Ignore clear errors
    }
  };

  if (!online || !baseUrl) {
    return (
      <div className="p-4 sm:p-6">
        <div className="bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] p-6 max-w-xl space-y-2">
          <div className="flex items-center gap-2 text-[#1c1c19]">
            <WifiOff className="w-5 h-5" />
            <h2 className="font-black uppercase tracking-wider text-sm">Local Server desconectado</h2>
          </div>
          <p className="text-xs font-semibold text-[#5c5a53]">
            El buscador de Soulseek corre directamente sobre tu Personal Media Server local. Enciende{' '}
            <code className="px-1 py-0.5 bg-[#f6f3ee] border border-[#1c1c19]/20">Local Server</code> para buscar y
            descargar música.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#ffdc73] border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-widest text-[#1c1c19] mb-2">
            <HardDriveDownload className="w-3.5 h-3.5" />
            Soulseek P2P · Local Server
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#1c1c19] tracking-tight">
            Buscar y descargar música
          </h1>
          <p className="text-xs font-semibold text-[#5c5a53] mt-0.5">
            Descarga directo a tu carpeta de Radio; se indexa automáticamente en tu biblioteca.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowKeyForm((prev) => !prev)}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider border-2 border-[#1c1c19] transition ${
            needsApiKey
              ? 'bg-red-300 text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
              : 'bg-white text-[#1c1c19] hover:bg-[#f6f3ee]'
          }`}
          title="Configurar X-API-Key (solo necesaria si accedes por túnel remoto)"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{needsApiKey ? 'Requiere API Key' : 'API Key'}</span>
        </button>
      </div>

      {/* Optional API Key form (for remote Cloudflare Tunnel access) */}
      {showKeyForm && (
        <form
          onSubmit={handleSaveApiKey}
          className="bg-[#f6f3ee] border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] p-4 flex flex-wrap items-center gap-3 max-w-2xl"
        >
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="X-API-Key de Local Server (solo necesaria en túnel remoto)"
            className="flex-1 min-w-[220px] bg-white border-2 border-[#1c1c19] px-3 py-2 text-xs font-bold outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-emerald-400 border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] text-xs font-black uppercase tracking-wider hover:bg-emerald-300"
          >
            Guardar
          </button>
        </form>
      )}

      {/* Spotify / text / CSV playlist importer */}
      <SpotifyImportPanel
        libraryTracks={libraryTracks}
        onSelectQuery={(q) => setQuery(q)}
      />

      {/* Search Form */}
      <form onSubmit={handleSearch} className="space-y-3 max-w-3xl">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#1c1c19] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'albums'
                  ? 'Ej: Daft Punk Random Access Memories...'
                  : 'Ej: Daft Punk Instant Crush...'
              }
              className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] pl-10 pr-4 py-3 text-sm font-bold outline-none focus:shadow-[4px_4px_0_0_#0f4369] transition"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className="px-5 py-3 bg-[#ffdc73] hover:bg-[#ffe596] disabled:opacity-50 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-xs font-black uppercase tracking-widest text-[#1c1c19] flex items-center justify-center gap-2 transition"
          >
            {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>{isSearching ? 'Buscando...' : 'Buscar'}</span>
          </button>
        </div>

        {/* Mode & Format controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex border-2 border-[#1c1c19] bg-white">
            {[
              { id: 'tracks', label: 'Canciones', icon: Music },
              { id: 'albums', label: 'Álbum completo', icon: Disc3 }
            ].map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider transition ${
                    active ? 'bg-[#1c1c19] text-white' : 'text-[#5c5a53] hover:text-[#1c1c19]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex border-2 border-[#1c1c19] bg-white">
            {[
              { id: 'mp3', label: 'MP3' },
              { id: 'flac', label: 'FLAC' },
              { id: 'any', label: 'Todos' }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormat(f.id)}
                className={`px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wider transition ${
                  format === f.id ? 'bg-emerald-300 text-[#1c1c19]' : 'text-[#5c5a53] hover:text-[#1c1c19]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </form>

      {searchError && (
        <div className="bg-red-100 border-2 border-[#1c1c19] p-3 flex items-center gap-2 text-xs font-bold text-red-900 max-w-3xl">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Download Queue */}
      {jobs.length > 0 && (
        <section
          ref={queueSectionRef}
          className="bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#f6f3ee] border-b-2 border-[#1c1c19]">
            <div className="flex items-center gap-2">
              <Download className="w-4 h-4 text-[#1c1c19]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#1c1c19]">
                Cola de descargas ({jobs.length})
              </h2>
            </div>
            {jobs.some((j) => j.status === 'completed' || j.status === 'failed') && (
              <button
                type="button"
                onClick={handleClearJobs}
                className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#5c5a53] hover:text-[#1c1c19]"
              >
                <Trash2 className="w-3 h-3" />
                Limpiar terminadas
              </button>
            )}
          </div>
          <div className="divide-y divide-[#1c1c19]/15 max-h-60 overflow-y-auto">
            {jobs.map((job) => (
              <div key={job.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex-1">
                  <p className="font-black text-[#1c1c19] truncate">{job.label}</p>
                  <p className="text-[11px] font-semibold text-[#5c5a53] truncate">
                    Peer: {job.username}
                    {job.type === 'folder' && ` · ${job.completedCount}/${job.total} pistas`}
                    {job.currentFile && ` · Bajando: ${job.currentFile}`}
                    {job.error && ` · ${job.error}`}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 border border-[#1c1c19] text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1 ${
                    job.status === 'completed'
                      ? 'bg-emerald-300 text-[#1c1c19]'
                      : job.status === 'failed'
                        ? 'bg-red-200 text-red-900'
                        : 'bg-[#ffdc73] text-[#1c1c19]'
                  }`}
                >
                  {(job.status === 'queued' || job.status === 'downloading') && (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  )}
                  {job.status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
                  {job.status === 'queued'
                    ? 'En cola'
                    : job.status === 'downloading'
                      ? 'Descargando'
                      : job.status === 'completed'
                        ? 'Listo'
                        : 'Error'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Track Results */}
      {mode === 'tracks' && hasSearched && !isSearching && (
        <section className="space-y-3">
          <h2 className="text-xs font-black uppercase tracking-widest text-[#1c1c19]">
            Resultados de canciones ({trackResults.length})
          </h2>
          {trackResults.length === 0 ? (
            <div className="bg-white border-2 border-[#1c1c19] p-6 text-xs font-bold text-[#5c5a53]">
              No se encontraron coincidencias en Soulseek. Prueba con menos palabras o formato "Todos".
            </div>
          ) : (
            <div className="bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] divide-y divide-[#1c1c19]/15">
              {trackResults.map((item, idx) => {
                const key = `${item.username}:${item.filename}`;
                const isEnqueuing = enqueuingKey === key;
                const ext = getFileExtension(item.baseName || item.filename);
                const rowJob = jobs.find(
                  (j) => j.type === 'track' && j.username === item.username && j.filename === item.filename
                );
                const jobActive = rowJob && (rowJob.status === 'queued' || rowJob.status === 'downloading');
                const jobDone = rowJob?.status === 'completed';
                const jobFailed = rowJob?.status === 'failed';
                return (
                  <div
                    key={`${key}-${idx}`}
                    className="p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-[#f6f3ee] transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-black text-[#1c1c19] truncate">
                          {item.baseName || item.filename}
                        </p>
                        {item.inLibrary && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-200 border border-[#1c1c19] text-[10px] font-black uppercase">
                            <CheckCircle2 className="w-3 h-3" />
                            En tu biblioteca
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-[#5c5a53] mt-0.5 truncate">
                        Peer: <span className="text-[#1c1c19] font-bold">{item.username}</span> · {ext}
                        {item.bitrate ? ` ${item.bitrate}kbps` : ''} · {formatBytes(item.size)} ·{' '}
                        {item.freeSlots ? (
                          <span className="text-emerald-700 font-bold">Slot libre</span>
                        ) : (
                          <span>Cola: {item.queueLength ?? '?'}</span>
                        )}
                      </p>
                      {jobFailed && (
                        <p className="text-[11px] font-bold text-red-700 mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{rowJob.error || 'Error al descargar de este peer'}</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isEnqueuing || jobActive}
                      onClick={() => handleDownloadTrack(item)}
                      className={`px-3 py-1.5 border-2 border-[#1c1c19] text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition ${
                        jobActive
                          ? 'bg-[#ffdc73] text-[#1c1c19]'
                          : jobDone
                            ? 'bg-emerald-200 text-[#1c1c19]'
                            : jobFailed
                              ? 'bg-red-200 hover:bg-red-300 text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                              : item.inLibrary
                                ? 'bg-white text-[#5c5a53] hover:bg-[#f6f3ee]'
                                : 'bg-emerald-400 hover:bg-emerald-300 text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                      }`}
                    >
                      {isEnqueuing || jobActive ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : jobDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isEnqueuing
                          ? 'Enviando...'
                          : rowJob?.status === 'queued'
                            ? 'En cola'
                            : rowJob?.status === 'downloading'
                              ? 'Descargando...'
                              : jobDone
                                ? 'Listo'
                                : jobFailed
                                  ? 'Reintentar'
                                  : item.inLibrary
                                    ? 'Re-descargar'
                                    : 'Descargar'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Album Folder Results */}
      {mode === 'albums' && hasSearched && !isSearching && (
        <section className="space-y-3">
          <h2 className="text-xs font-black uppercase tracking-widest text-[#1c1c19]">
            Carpetas de álbum por peer ({albumResults.length})
          </h2>
          {albumResults.length === 0 ? (
            <div className="bg-white border-2 border-[#1c1c19] p-6 text-xs font-bold text-[#5c5a53]">
              No se encontraron carpetas de álbum completas. Prueba buscar en modo "Canciones".
            </div>
          ) : (
            <div className="space-y-3">
              {albumResults.map((folder, idx) => {
                const key = `${folder.username}:${folder.folder}`;
                const expanded = expandedAlbumKey === key;
                const isEnqueuing = enqueuingKey === key;
                const targetFolderName = folder.folderName || query.trim() || 'Soulseek Album';
                const folderJob = jobs.find(
                  (j) =>
                    j.type === 'folder' &&
                    j.username === folder.username &&
                    j.label === targetFolderName
                );
                const jobActive =
                  folderJob && (folderJob.status === 'queued' || folderJob.status === 'downloading');
                const jobDone = folderJob?.status === 'completed';
                const jobFailed = folderJob?.status === 'failed';
                return (
                  <div
                    key={`${key}-${idx}`}
                    className="bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] overflow-hidden"
                  >
                    <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-black text-[#1c1c19] truncate">
                          {folder.folderName || folder.folder}
                        </p>
                        <p className="text-[11px] font-semibold text-[#5c5a53] mt-0.5">
                          Peer: <span className="text-[#1c1c19] font-bold">{folder.username}</span> ·{' '}
                          {folder.trackCount} pistas ({folder.missingCount} nuevas / {folder.existingCount} ya
                          tienes) · {(folder.formats || []).join(', ').toUpperCase()} ·{' '}
                          {folder.freeSlots ? (
                            <span className="text-emerald-700 font-bold">Slot libre</span>
                          ) : (
                            <span>Cola: {folder.queueLength ?? '?'}</span>
                          )}
                        </p>
                        {jobFailed && (
                          <p className="text-[11px] font-bold text-red-700 mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{folderJob.error || 'Error al descargar álbum'}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setExpandedAlbumKey(expanded ? null : key)}
                          className="px-2.5 py-1.5 bg-[#f6f3ee] border-2 border-[#1c1c19] text-[11px] font-black uppercase flex items-center gap-1"
                        >
                          <span>Pistas</span>
                          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>

                        {folder.missingCount > 0 ? (
                          <button
                            type="button"
                            disabled={isEnqueuing || jobActive}
                            onClick={() => handleDownloadAlbum(folder, true)}
                            className={`px-3 py-1.5 border-2 border-[#1c1c19] text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition ${
                              jobActive
                                ? 'bg-[#ffdc73] text-[#1c1c19]'
                                : jobDone
                                  ? 'bg-emerald-200 text-[#1c1c19]'
                                  : jobFailed
                                    ? 'bg-red-200 hover:bg-red-300 text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                                    : 'bg-emerald-400 hover:bg-emerald-300 text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                            }`}
                          >
                            {isEnqueuing || jobActive ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : jobDone ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isEnqueuing
                                ? 'Enviando...'
                                : folderJob?.status === 'queued'
                                  ? 'En cola'
                                  : folderJob?.status === 'downloading'
                                    ? `Bajando ${folderJob.completedCount}/${folderJob.total}`
                                    : jobDone
                                      ? 'Listo'
                                      : jobFailed
                                        ? 'Reintentar'
                                        : `Descargar (${folder.missingCount})`}
                            </span>
                          </button>
                        ) : (
                          <span className="px-2.5 py-1.5 bg-emerald-200 border-2 border-[#1c1c19] text-[10px] font-black uppercase">
                            Completo en biblioteca
                          </span>
                        )}
                      </div>
                    </div>

                    {expanded && (
                      <div className="border-t-2 border-[#1c1c19] bg-[#f6f3ee] divide-y divide-[#1c1c19]/10 max-h-60 overflow-y-auto">
                        {(folder.files || []).map((f, i) => (
                          <div key={i} className="px-3.5 py-1.5 flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#1c1c19] truncate">{f.baseName}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] font-mono text-[#5c5a53]">{formatBytes(f.size)}</span>
                              {f.inLibrary && (
                                <span className="px-1.5 py-0.5 bg-emerald-200 border border-[#1c1c19] text-[9px] font-black uppercase">
                                  Ya está
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div
          onClick={() => queueSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          className={`fixed bottom-24 right-4 z-50 max-w-sm cursor-pointer border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] px-4 py-2.5 text-xs font-black flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-300 text-[#1c1c19]'
              : toast.type === 'error'
                ? 'bg-red-200 text-red-950'
                : 'bg-[#ffdc73] text-[#1c1c19]'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          )}
          <span className="truncate">{toast.text}</span>
        </div>
      )}
    </div>
  );
}
