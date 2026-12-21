import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  FileText,
  Pencil,
  Save,
  Trash2,
  Loader2,
  KeyRound,
  AlertCircle,
  Music
} from 'lucide-react';
import {
  fetchTrackLyrics,
  saveTrackLyrics,
  getStoredMediaServerApiKey,
  setStoredMediaServerApiKey
} from '../../services/musicMediaServerService';
import CoverArt from './CoverArt';

function parseLrcLines(raw) {
  const lines = String(raw || '').split('\n');
  const parsed = [];
  const tagRegex = /^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/;
  let hasTimestamps = false;

  for (const line of lines) {
    const m = line.match(tagRegex);
    if (m) {
      hasTimestamps = true;
      const mins = Number.parseInt(m[1], 10) || 0;
      const secs = Number.parseInt(m[2], 10) || 0;
      const msRaw = m[3] ? m[3].padEnd(3, '0').slice(0, 3) : '000';
      const ms = Number.parseInt(msRaw, 10) || 0;
      const time = mins * 60 + secs + ms / 1000;
      parsed.push({ time, text: m[4] || '' });
    } else {
      parsed.push({ time: null, text: line });
    }
  }

  return { hasTimestamps, lines: parsed };
}

export default function LyricsModal({
  isOpen,
  onClose,
  track,
  baseUrl,
  currentTime = 0,
  isCurrentTrack = false,
  onSeek = null,
  onSaved = null
}) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lyrics, setLyrics] = useState('');
  const [draft, setDraft] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredMediaServerApiKey());

  useEffect(() => {
    if (!isOpen || !track?.id) return;
    let active = true;
    setLoading(true);
    setError('');
    setIsEditing(false);
    setNeedsApiKey(false);

    fetchTrackLyrics(track.id, { baseUrl })
      .then((res) => {
        if (!active) return;
        const text = res?.lyrics || '';
        setLyrics(text);
        setDraft(text);
        if (!text) {
          setIsEditing(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'No se pudo cargar la letra.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, track?.id, baseUrl]);

  const parsedLrc = useMemo(() => parseLrcLines(lyrics), [lyrics]);

  const activeLineIndex = useMemo(() => {
    if (!isCurrentTrack || !parsedLrc.hasTimestamps) return -1;
    let activeIdx = -1;
    for (let i = 0; i < parsedLrc.lines.length; i += 1) {
      const t = parsedLrc.lines[i].time;
      if (t !== null && t <= currentTime + 0.25) {
        activeIdx = i;
      }
    }
    return activeIdx;
  }, [isCurrentTrack, parsedLrc, currentTime]);

  if (!isOpen || !track) return null;

  const handleSave = async (nextText = draft) => {
    setSaving(true);
    setError('');
    try {
      const res = await saveTrackLyrics(track.id, nextText, { baseUrl });
      const savedText = res?.lyrics || '';
      setLyrics(savedText);
      setDraft(savedText);
      setIsEditing(false);
      setNeedsApiKey(false);
      onSaved?.({ trackId: track.id, hasLyrics: Boolean(res?.hasLyrics), lyrics: savedText });
    } catch (err) {
      if (err?.status === 401) {
        setNeedsApiKey(true);
        setError('Se requiere X-API-Key del servidor para guardar letras desde túnel remoto.');
      } else {
        setError(err?.message || 'Error guardando la letra.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveKeyAndRetry = (e) => {
    e.preventDefault();
    setStoredMediaServerApiKey(apiKeyInput);
    handleSave(draft);
  };

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] bg-[#fcf9f4] border-[3px] border-[#1c1c19] shadow-[8px_8px_0_0_#1c1c19] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#ffdc73] border-b-[3px] border-[#1c1c19]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 border-2 border-[#1c1c19] bg-white overflow-hidden shrink-0 flex items-center justify-center">
              <CoverArt
                src={track.coverUrl}
                alt={track.title}
                fallback={<Music className="w-5 h-5 text-[#0f4369]" />}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#1c1c19] shrink-0" />
                <span className="text-[10px] font-black uppercase tracking-widest text-[#1c1c19]">
                  Letra de la canción
                </span>
              </div>
              <h2 className="text-base font-black text-[#1c1c19] truncate">{track.title}</h2>
              <p className="text-xs font-bold text-[#5c5a53] truncate">
                {track.artist} · {track.album}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 bg-white border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-rose-100 shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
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

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#5c5a53]">
              <Loader2 className="w-6 h-6 animate-spin text-[#0f4369]" />
              <span className="text-xs font-bold uppercase tracking-wider">Cargando letra...</span>
            </div>
          ) : isEditing ? (
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-[#5c5a53]">
                Pega o escribe la letra. También puedes usar formato sincronizado{' '}
                <code className="bg-[#e8e3d9] px-1">[mm:ss.xx]</code> (se guarda junto al audio y en el MP3).
              </p>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={13}
                placeholder="Escribe aquí la letra de la canción..."
                className="w-full bg-white border-2 border-[#1c1c19] p-3 text-sm font-medium text-[#1c1c19] leading-relaxed outline-none focus:ring-2 focus:ring-[#0f4369] resize-y"
              />
            </div>
          ) : lyrics ? (
            <div className="bg-white border-2 border-[#1c1c19] p-4 space-y-1.5">
              {parsedLrc.lines.map((line, idx) => {
                const isActive = idx === activeLineIndex;
                const clickable = line.time !== null && typeof onSeek === 'function' && isCurrentTrack;
                return (
                  <p
                    key={idx}
                    onClick={() => {
                      if (clickable) onSeek(line.time);
                    }}
                    className={`text-sm leading-relaxed transition ${
                      clickable ? 'cursor-pointer hover:text-[#0f4369]' : ''
                    } ${
                      isActive
                        ? 'font-black text-[#0f4369] bg-[#ffdc73]/60 px-2 py-0.5 border-l-4 border-[#0f4369]'
                        : line.text
                        ? 'font-semibold text-[#1c1c19]'
                        : 'h-3'
                    }`}
                  >
                    {line.text}
                  </p>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#5c5a53]">Esta canción aún no tiene letra guardada.</p>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] text-xs font-black uppercase tracking-wider"
              >
                Agregar letra
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-[#f6f3ee] border-t-2 border-[#1c1c19] flex flex-wrap items-center justify-between gap-2">
          {isEditing ? (
            <>
              <div className="flex items-center gap-2">
                {lyrics && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave('')}
                    className="px-3 py-1.5 bg-white hover:bg-rose-100 border-2 border-[#1c1c19] text-rose-800 text-xs font-black uppercase flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Borrar letra
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {lyrics && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setDraft(lyrics);
                      setIsEditing(false);
                    }}
                    className="px-3 py-1.5 bg-white border-2 border-[#1c1c19] text-xs font-black uppercase"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave(draft)}
                  className="px-4 py-1.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-xs font-black uppercase flex items-center gap-1.5 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Guardar letra
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-[11px] font-bold text-[#5c5a53]">
                {parsedLrc.hasTimestamps ? 'Formato LRC sincronizado' : 'Texto plano'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDraft(lyrics);
                  setIsEditing(true);
                }}
                className="px-4 py-1.5 bg-[#ffdc73] hover:bg-amber-300 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-xs font-black uppercase flex items-center gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                {lyrics ? 'Editar letra' : 'Agregar letra'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
