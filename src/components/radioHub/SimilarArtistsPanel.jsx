import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Loader2, CheckCircle2, Search, KeyRound, ExternalLink } from 'lucide-react';
import {
  fetchSimilarArtists,
  getStoredLastFmApiKey,
  setStoredLastFmApiKey,
  normalizeMusicText
} from '../../services/musicCorrelationService';

export default function SimilarArtistsPanel({
  artistName,
  libraryArtists = [],
  onOpenArtist,
  onSearchSoulseek
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [source, setSource] = useState('deezer');
  const [similar, setSimilar] = useState([]);
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [lastFmKey, setLastFmKey] = useState(() => getStoredLastFmApiKey());
  const [refreshTick, setRefreshTick] = useState(0);

  const libraryMap = useMemo(() => {
    const m = new Map();
    for (const a of libraryArtists) {
      const k = normalizeMusicText(a.name);
      if (k) m.set(k, a);
    }
    return m;
  }, [libraryArtists]);

  useEffect(() => {
    let cancelled = false;
    if (!artistName) return undefined;
    setLoading(true);
    setError('');
    fetchSimilarArtists(artistName, { limit: 12 })
      .then((res) => {
        if (cancelled) return;
        setSource(res.source);
        setSimilar(res.artists || []);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || 'No se pudieron cargar artistas similares.');
        setSimilar([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [artistName, refreshTick]);

  const handleSaveKey = (e) => {
    e.preventDefault();
    setStoredLastFmApiKey(lastFmKey);
    setShowKeyForm(false);
    setRefreshTick((t) => t + 1);
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1c1c19] pb-1.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#1c1c19]" />
          <h2 className="text-sm font-black uppercase tracking-widest text-[#1c1c19]">
            Artistas similares ({similar.length})
          </h2>
          <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-[#ffdc73] border border-[#1c1c19] text-[#1c1c19]">
            {source === 'lastfm' ? 'Last.fm' : 'Deezer'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowKeyForm((p) => !p)}
          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-black uppercase tracking-wider bg-white hover:bg-[#f6f3ee] border-2 border-[#1c1c19] text-[#1c1c19] transition"
          title="Opcional: agrega tu API key gratis de Last.fm para score real de co-escucha"
        >
          <KeyRound className="w-3 h-3" />
          Last.fm Key
        </button>
      </div>

      {showKeyForm && (
        <form
          onSubmit={handleSaveKey}
          className="bg-[#f6f3ee] border-2 border-[#1c1c19] p-3 flex flex-wrap items-center gap-2"
        >
          <input
            type="password"
            value={lastFmKey}
            onChange={(e) => setLastFmKey(e.target.value)}
            placeholder="Last.fm API Key (opcional, vacío usa Deezer gratis)"
            className="flex-1 min-w-[200px] bg-white border-2 border-[#1c1c19] px-2.5 py-1.5 text-xs font-semibold outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-wider"
          >
            Guardar
          </button>
        </form>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-xs font-bold text-[#5c5a53] py-4">
          <Loader2 className="w-4 h-4 animate-spin" />
          Consultando correlación musical para {artistName}...
        </div>
      )}

      {!loading && error && (
        <div className="text-xs font-bold text-red-700 bg-red-50 border-2 border-[#1c1c19] px-3 py-2">
          {error}
        </div>
      )}

      {!loading && !error && similar.length === 0 && (
        <div className="text-xs font-semibold text-[#5c5a53]">
          Sin artistas relacionados encontrados.
        </div>
      )}

      {!loading && similar.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {similar.map((item) => {
            const localMatch = libraryMap.get(normalizeMusicText(item.name));
            const pct = Math.round((item.match || 0) * 100);
            return (
              <div
                key={item.name}
                className="bg-white border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] p-3 flex items-center gap-3"
              >
                <div className="w-11 h-11 shrink-0 border-2 border-[#1c1c19] bg-[#f6f3ee] overflow-hidden flex items-center justify-center">
                  {item.imageUrl || localMatch?.coverUrl ? (
                    <img
                      src={localMatch?.coverUrl || item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#5c5a53]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-[#1c1c19] truncate" title={item.name}>
                    {item.name}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {pct > 0 && (
                      <span className="text-[10px] font-bold text-[#5c5a53]">{pct}% afín</span>
                    )}
                    {localMatch ? (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase px-1 py-0.5 bg-emerald-200 border border-[#1c1c19] text-[#1c1c19]">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        En librería
                      </span>
                    ) : (
                      <span className="text-[9px] font-black uppercase px-1 py-0.5 bg-[#f6f3ee] border border-[#1c1c19]/40 text-[#5c5a53]">
                        Falta
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 mt-2">
                    {localMatch ? (
                      <button
                        type="button"
                        onClick={() => onOpenArtist?.(item.name)}
                        className="px-2 py-0.5 bg-[#ffdc73] hover:bg-[#ffe596] border border-[#1c1c19] text-[10px] font-black uppercase"
                      >
                        Abrir
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSearchSoulseek?.(item.name)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-[#ffdc73] border border-[#1c1c19] text-[10px] font-black uppercase"
                      >
                        <Search className="w-2.5 h-2.5" />
                        Soulseek
                      </button>
                    )}
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-0.5 text-[#5c5a53] hover:text-[#1c1c19]"
                        title="Abrir ficha externa"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
