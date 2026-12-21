import React, { useState, useEffect } from 'react';
import {
  X,
  FolderSync,
  Loader2,
  AlertCircle,
  KeyRound,
  Disc3
} from 'lucide-react';
import {
  mergeServerAlbums,
  getStoredMediaServerApiKey,
  setStoredMediaServerApiKey
} from '../../services/musicMediaServerService';

export default function AlbumMergeModal({
  isOpen,
  onClose,
  selectedAlbums = [],
  baseUrl,
  onMerged
}) {
  const [targetAlbum, setTargetAlbum] = useState('');
  const [targetArtist, setTargetArtist] = useState('');
  const [unifyArtist, setUnifyArtist] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredMediaServerApiKey());

  useEffect(() => {
    if (!isOpen || selectedAlbums.length === 0) return;
    const sorted = [...selectedAlbums].sort((a, b) => (b.trackCount || 0) - (a.trackCount || 0));
    setTargetAlbum(sorted[0]?.album || '');
    setTargetArtist(sorted[0]?.artist || '');
    setUnifyArtist(false);
    setError('');
    setNeedsApiKey(false);
  }, [isOpen, selectedAlbums]);

  if (!isOpen || selectedAlbums.length < 2) return null;

  const totalTracks = selectedAlbums.reduce((sum, a) => sum + (a.trackCount || a.tracks?.length || 0), 0);

  const executeMerge = async () => {
    const cleanTarget = targetAlbum.trim();
    if (!cleanTarget) {
      setError('Escribe o selecciona el nombre del álbum destino.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      const res = await mergeServerAlbums({
        sourceAlbums: selectedAlbums.map((a) => a.album),
        targetAlbum: cleanTarget,
        targetArtist: unifyArtist ? targetArtist.trim() : '',
        baseUrl
      });
      setNeedsApiKey(false);
      onMerged?.(res);
      onClose();
    } catch (err) {
      if (err?.status === 401) {
        setNeedsApiKey(true);
        setError('Se requiere X-API-Key del servidor para modificar carpetas desde túnel remoto.');
      } else {
        setError(err?.message || 'No se pudieron unir los álbumes.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveKeyAndRetry = (e) => {
    e.preventDefault();
    setStoredMediaServerApiKey(apiKeyInput);
    executeMerge();
  };

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#fcf9f4] border-[3px] border-[#1c1c19] shadow-[8px_8px_0_0_#1c1c19] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#ffdc73] border-b-[3px] border-[#1c1c19]">
          <div className="flex items-center gap-2">
            <FolderSync className="w-5 h-5 text-[#1c1c19]" />
            <h2 className="text-sm font-black uppercase tracking-wider text-[#1c1c19]">
              Unir {selectedAlbums.length} álbumes en el servidor
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 bg-white border-2 border-[#1c1c19] text-[#1c1c19]"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <p className="text-xs font-semibold text-[#5c5a53] leading-relaxed">
            Se moverán <strong>{totalTracks} canciones</strong> a la carpeta del álbum destino en tu
            servidor, se actualizarán sus etiquetas ID3 y se eliminarán las carpetas vacías que
            queden.
          </p>

          <div className="bg-white border-2 border-[#1c1c19] p-2.5 max-h-36 overflow-y-auto space-y-1.5">
            {selectedAlbums.map((alb) => (
              <div
                key={alb.album}
                className="flex items-center justify-between gap-2 text-xs font-bold text-[#1c1c19] border-b border-[#1c1c19]/10 last:border-none pb-1 last:pb-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Disc3 className="w-3.5 h-3.5 text-[#0f4369] shrink-0" />
                  <span className="truncate">{alb.album}</span>
                </div>
                <span className="text-[11px] font-mono text-[#5c5a53] shrink-0">
                  {alb.trackCount} pistas
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-black uppercase tracking-wider text-[#1c1c19]">
              Álbum destino (carpeta y etiqueta)
            </label>
            <div className="flex flex-wrap gap-1.5 mb-1.5">
              {selectedAlbums.map((alb) => (
                <button
                  key={alb.album}
                  type="button"
                  onClick={() => {
                    setTargetAlbum(alb.album);
                    if (!unifyArtist) setTargetArtist(alb.artist || '');
                  }}
                  className={`px-2 py-1 text-[11px] font-bold border-2 border-[#1c1c19] transition ${
                    targetAlbum === alb.album
                      ? 'bg-[#0f4369] text-white'
                      : 'bg-white text-[#1c1c19] hover:bg-[#f6f3ee]'
                  }`}
                >
                  {alb.album}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={targetAlbum}
              onChange={(e) => setTargetAlbum(e.target.value)}
              placeholder="Nombre del álbum unificado..."
              className="w-full bg-white border-2 border-[#1c1c19] px-3 py-2 text-sm font-bold text-[#1c1c19] outline-none focus:ring-2 focus:ring-[#0f4369]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-bold text-[#1c1c19] cursor-pointer">
              <input
                type="checkbox"
                checked={unifyArtist}
                onChange={(e) => setUnifyArtist(e.target.checked)}
                className="w-4 h-4 accent-[#0f4369]"
              />
              Unificar también el nombre del artista
            </label>
            {unifyArtist && (
              <input
                type="text"
                value={targetArtist}
                onChange={(e) => setTargetArtist(e.target.value)}
                placeholder="Nombre del artista..."
                className="w-full bg-white border-2 border-[#1c1c19] px-3 py-1.5 text-xs font-bold text-[#1c1c19] outline-none"
              />
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 bg-rose-100 border-2 border-rose-700 text-rose-950 px-3 py-2 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {needsApiKey && (
            <form
              onSubmit={handleSaveKeyAndRetry}
              className="bg-white border-2 border-[#1c1c19] p-3 space-y-2"
            >
              <label className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#1c1c19]">
                <KeyRound className="w-3.5 h-3.5" />
                X-API-Key de Local Server
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="Pega tu API_KEY..."
                  className="flex-1 bg-[#fcf9f4] border-2 border-[#1c1c19] px-2.5 py-1.5 text-xs font-mono outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-emerald-400 border-2 border-[#1c1c19] text-xs font-black uppercase"
                >
                  Guardar
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="px-4 py-3 bg-[#f6f3ee] border-t-2 border-[#1c1c19] flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2 bg-white border-2 border-[#1c1c19] text-xs font-black uppercase"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isSubmitting || !targetAlbum.trim()}
            onClick={executeMerge}
            className="px-4 py-2 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-xs font-black uppercase flex items-center gap-1.5 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Uniendo...
              </>
            ) : (
              <>
                <FolderSync className="w-4 h-4" />
                Unir álbumes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
