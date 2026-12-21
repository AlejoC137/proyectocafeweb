import React, { useMemo, useState } from 'react';
import {
  ListMusic,
  CheckCircle2,
  Search,
  Plus,
  ChevronDown,
  ChevronUp,
  AlertCircle
} from 'lucide-react';
import { useMusicPlayer } from './MusicPlayerContext';
import { normalizeMusicText, parseTrackListText } from '../../services/musicCorrelationService';

export default function SpotifyImportPanel({ libraryTracks = [], onSelectQuery }) {
  const { createPlaylist } = useMusicPlayer();
  const [expanded, setExpanded] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [rawInput, setRawInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [statusType, setStatusType] = useState('info');

  const indexedLibrary = useMemo(() => {
    return (libraryTracks || []).map((t) => ({
      track: t,
      nTitle: normalizeMusicText(t.title || t.name || ''),
      nArtist: normalizeMusicText(t.artist || ''),
      nFile: normalizeMusicText(t.fileName || t.filename || '')
    }));
  }, [libraryTracks]);

  const parsed = useMemo(() => parseTrackListText(rawInput), [rawInput]);

  const audit = useMemo(() => {
    const matched = [];
    const missing = [];
    for (const item of parsed) {
      const nt = normalizeMusicText(item.title);
      const na = normalizeMusicText((item.artist || '').split(',')[0]);
      const hit = indexedLibrary.find(
        (x) =>
          (x.nTitle &&
            x.nTitle === nt &&
            (!na || !x.nArtist || x.nArtist.includes(na) || na.includes(x.nArtist))) ||
          (nt.length >= 5 && x.nFile.includes(nt) && (!na || x.nFile.includes(na)))
      );
      if (hit) {
        matched.push({ item, track: hit.track });
      } else {
        missing.push(item);
      }
    }
    return { matched, missing };
  }, [parsed, indexedLibrary]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawInput(text);
    if (!playlistName) {
      setPlaylistName(file.name.replace(/\.(txt|csv)$/i, ''));
    }
    e.target.value = '';
  };

  const handleCreatePlaylist = () => {
    if (audit.matched.length === 0) {
      setStatusType('error');
      setStatusMsg('No hay canciones coincidentes en tu librería local todavía.');
      return;
    }
    const name = playlistName.trim() || `Importada ${new Date().toLocaleDateString()}`;
    const trackIds = audit.matched.map((m) => m.track.id).filter(Boolean);
    createPlaylist(
      name,
      `Importada (${trackIds.length}/${parsed.length} pistas locales)`,
      trackIds
    );
    setStatusType('success');
    setStatusMsg(
      `Playlist "${name}" creada con ${trackIds.length} pistas de tu librería local.`
    );
  };

  return (
    <div className="bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19]">
      <button
        type="button"
        onClick={() => setExpanded((p) => !p)}
        className="w-full px-4 py-3 bg-[#f6f3ee] hover:bg-[#ffdc73]/40 flex items-center justify-between gap-2 transition"
      >
        <div className="flex items-center gap-2 text-left">
          <ListMusic className="w-4 h-4 text-[#1c1c19]" />
          <span className="text-xs font-black uppercase tracking-widest text-[#1c1c19]">
            Importar playlist (Spotify CSV / lista de texto)
          </span>
          {parsed.length > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-black bg-[#ffdc73] border border-[#1c1c19]">
              {audit.matched.length} en librería · {audit.missing.length} faltan
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-[#1c1c19]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#1c1c19]" />
        )}
      </button>

      {expanded && (
        <div className="p-4 space-y-3 border-t-2 border-[#1c1c19]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              placeholder="Nombre de la playlist (ej: PASCASIO, Roots...)"
              className="flex-1 min-w-[200px] bg-white border-2 border-[#1c1c19] px-3 py-2 text-xs font-semibold outline-none"
            />
            <label className="px-3 py-2 bg-white hover:bg-[#f6f3ee] border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-wider cursor-pointer">
              Cargar .csv / .txt
              <input
                type="file"
                accept=".txt,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <textarea
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setStatusMsg('');
            }}
            rows={4}
            placeholder={
              'Pega una lista "Artista - Canción" (o resultado de slsk-dl spotify / Exportify CSV)...\nEjemplo:\nPescado Rabioso - Bajan\nBandalos Chinos - Vámonos De Viaje'
            }
            className="w-full bg-white border-2 border-[#1c1c19] px-3 py-2 text-xs font-mono outline-none resize-y"
          />

          {statusMsg && (
            <div
              className={`flex items-center gap-2 px-3 py-2 border-2 border-[#1c1c19] text-xs font-bold ${
                statusType === 'success'
                  ? 'bg-emerald-100 text-[#1c1c19]'
                  : 'bg-red-50 text-red-800'
              }`}
            >
              {statusType === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMsg}</span>
            </div>
          )}

          {parsed.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#1c1c19]">
                  {parsed.length} analizadas ·{' '}
                  <span className="text-emerald-700">{audit.matched.length} ya en Radio</span> ·{' '}
                  <span className="text-amber-700">{audit.missing.length} faltantes</span>
                </div>
                <button
                  type="button"
                  onClick={handleCreatePlaylist}
                  disabled={audit.matched.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] text-[10px] font-black uppercase tracking-wider"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Crear playlist ({audit.matched.length})
                </button>
              </div>

              {audit.missing.length > 0 && (
                <div className="max-h-44 overflow-y-auto border-2 border-[#1c1c19] divide-y divide-[#1c1c19]/15 bg-[#fcf9f4]">
                  {audit.missing.map((m, idx) => (
                    <div
                      key={`${m.query}-${idx}`}
                      className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-[#1c1c19] truncate">{m.query}</span>
                      <button
                        type="button"
                        onClick={() => onSelectQuery?.(m.query)}
                        className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-[#ffdc73] border border-[#1c1c19] text-[10px] font-black uppercase"
                      >
                        <Search className="w-2.5 h-2.5" />
                        Buscar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
