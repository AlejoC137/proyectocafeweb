import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  Play,
  Pause,
  RotateCcw,
  Repeat1,
  Volume2,
  VolumeX,
  Disc3,
  Lock,
  Loader2,
  WifiOff,
  RefreshCw,
  AlertCircle,
  Music
} from 'lucide-react';
import { useMediaServer } from '../../context/MediaServerContext';
import {
  buildAudioUrls,
  prepareHqTrack,
  sendHqDeleteBeacon
} from '../../services/musicMediaServerService';
import {
  fetchDedicationPublic,
  getDedicationTheme,
  getDedicationTone,
  recordDedicationPlay
} from '../../services/musicDedicationService';
import { formatDuration } from './musicUtils';
import DedicateTrackModal from './DedicateTrackModal';
import DedicationToneIcon from './DedicationToneIcon';
import DedicationChatSection from './DedicationChatSection';

function formatFriendlyDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  } catch {
    return '';
  }
}

export default function PublicDedicationView() {
  const { dedicationId } = useParams();
  const [searchParams] = useSearchParams();
  const encodedParam = searchParams.get('d') || '';

  const {
    baseUrl,
    online,
    isLoading: isServerDiscovering,
    refresh: refreshServer
  } = useMediaServer();

  // Dedication data
  const [dedication, setDedication] = useState(null);
  const [isLoadingDedication, setIsLoadingDedication] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Audio player state
  const audioRef = useRef(null);
  const hasRecordedPlayRef = useRef(false);
  const hasAttemptedRecoveryRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [draggingTime, setDraggingTime] = useState(null);
  const [loop, setLoop] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [coverBroken, setCoverBroken] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  // Automatic HQ (FLAC) mode for all dedications
  const [hqState, setHqState] = useState({
    status: 'idle', // 'idle' | 'loading' | 'ready' | 'native' | 'error'
    hqId: null,
    streamUrl: ''
  });
  const hqIdRef = useRef(null);
  hqIdRef.current = hqState.hqId;

  // Owner edit modal (strictly PIN-gated)
  const [editModalOpen, setEditModalOpen] = useState(false);

  // Load dedication publicly
  useEffect(() => {
    let active = true;
    setIsLoadingDedication(true);
    setNotFound(false);
    hasRecordedPlayRef.current = false;

    fetchDedicationPublic(dedicationId, encodedParam)
      .then((item) => {
        if (!active) return;
        if (!item) {
          setNotFound(true);
          setDedication(null);
        } else {
          setDedication(item);
          setDuration(item.trackDuration || 0);
          setCoverBroken(false);
        }
      })
      .finally(() => {
        if (active) setIsLoadingDedication(false);
      });

    return () => {
      active = false;
    };
  }, [dedicationId, encodedParam]);

  // Update browser tab title
  useEffect(() => {
    if (!dedication) {
      document.title = 'Canción dedicada';
      return;
    }
    if (dedication.recipientName) {
      document.title = `Para ${dedication.recipientName} · ${dedication.trackTitle}`;
    } else {
      document.title = `${dedication.trackTitle} · Dedicatoria`;
    }
  }, [dedication]);

  // Resolve audio & cover URLs dynamically from active Personal Media Server
  const { streamUrl: baseStreamUrl, coverUrl } = dedication && baseUrl
    ? buildAudioUrls(dedication.trackId, baseUrl)
    : { streamUrl: '', coverUrl: '' };

  const streamUrl =
    hqState.status === 'ready' && hqState.streamUrl ? hqState.streamUrl : baseStreamUrl;

  const showCoverImg = Boolean(coverUrl && dedication?.hasCover !== false && !coverBroken);

  // Always prepare HQ (FLAC) automatically for dedications (falls back silently to baseStreamUrl)
  useEffect(() => {
    if (!dedication?.trackId || !baseUrl || !online) return undefined;

    let cancelled = false;
    const query = [
      dedication.trackArtist && dedication.trackArtist !== 'Artista desconocido'
        ? dedication.trackArtist.trim()
        : '',
      dedication.trackTitle || ''
    ]
      .filter(Boolean)
      .join(' ')
      .trim();

    if (!query) return undefined;

    setHqState({ status: 'loading', hqId: null, streamUrl: '' });

    prepareHqTrack({ query, trackId: dedication.trackId, baseUrl })
      .then((res) => {
        if (cancelled) return;
        if (!res?.ok || !res?.streamUrl) {
          setHqState({ status: 'error', hqId: null, streamUrl: '' });
          return;
        }
        if (res.native) {
          setHqState({ status: 'native', hqId: null, streamUrl: '' });
          return;
        }
        const fullHqUrl = res.streamUrl.startsWith('http')
          ? res.streamUrl
          : `${baseUrl.replace(/\/+$/, '')}${res.streamUrl}`;
        setHqState({ status: 'ready', hqId: res.hqId || null, streamUrl: fullHqUrl });

        // Seamlessly swap source if the audio element is already loaded/playing
        const audio = audioRef.current;
        if (audio && audio.src && audio.src !== fullHqUrl && audio.src === baseStreamUrl) {
          const savedTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
          const wasPlaying = !audio.paused;
          audio.src = fullHqUrl;
          audio.load();
          const restore = () => {
            if (savedTime > 0.5 && Number.isFinite(audio.duration) && savedTime < audio.duration - 0.5) {
              try { audio.currentTime = savedTime; } catch { /* ignore */ }
            }
            if (wasPlaying) {
              audio.play().catch(() => {});
            }
          };
          if (audio.readyState >= 1) restore();
          else audio.addEventListener('loadedmetadata', restore, { once: true });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHqState({ status: 'error', hqId: null, streamUrl: '' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [dedication?.trackId, dedication?.trackArtist, dedication?.trackTitle, baseUrl, online, baseStreamUrl]);

  // Clean up temporary HQ FLAC file when leaving the dedication page
  useEffect(() => {
    const activeBase = baseUrl;
    return () => {
      if (hqIdRef.current && activeBase) {
        sendHqDeleteBeacon(hqIdRef.current, activeBase);
      }
    };
  }, [baseUrl]);

  // Sync volume & loop to <audio>
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
    audio.loop = loop;
  }, [volume, isMuted, loop]);

  // Reset coverBroken if baseUrl changes
  useEffect(() => {
    setCoverBroken(false);
    hasAttemptedRecoveryRef.current = false;
  }, [baseUrl]);

  // Update Media Session API for mobile lock screen
  useEffect(() => {
    if (!dedication || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const artwork = showCoverImg
        ? [{ src: coverUrl, sizes: '512x512', type: 'image/webp' }]
        : [];
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: dedication.trackTitle || 'Canción dedicada',
        artist: dedication.trackArtist || 'Dedicatoria',
        album: dedication.recipientName
          ? `Para ${dedication.recipientName}`
          : dedication.trackAlbum || 'Canción dedicada',
        artwork
      });

      navigator.mediaSession.setActionHandler('play', () => {
        audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {});
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        audioRef.current?.pause();
        setIsPlaying(false);
      });
    } catch {
      // Ignore partial MediaSession support
    }
  }, [dedication, coverUrl, showCoverImg]);

  const handleTogglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !streamUrl) return;

    if (!audio.paused) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    setAudioError('');
    setIsBuffering(true);

    if (audio.src !== streamUrl) {
      audio.src = streamUrl;
      audio.load();
    }

    try {
      await audio.play();
      setIsPlaying(true);
      setIsBuffering(false);

      if (!hasRecordedPlayRef.current && dedication && !dedication.isEncodedLink) {
        hasRecordedPlayRef.current = true;
        recordDedicationPlay(dedication.id);
      }
    } catch (err) {
      setIsPlaying(false);
      setIsBuffering(false);
      if (err?.name !== 'AbortError') {
        setAudioError('No se pudo iniciar la reproducción. Intenta de nuevo.');
      }
    }
  }, [streamUrl, dedication]);

  const handleRestart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    if (audio.paused && streamUrl) {
      handleTogglePlay();
    }
  };

  const handleSeek = (targetSeconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxDur = audio.duration || duration || dedication?.trackDuration || 0;
    const clamped = Math.max(0, Math.min(Number(targetSeconds) || 0, maxDur));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  };

  // Used by song-based chat timestamp chips (e.g. clicking ▶ 01:24)
  const handleSeekFromChat = useCallback(
    async (targetSeconds) => {
      const audio = audioRef.current;
      if (!audio || !streamUrl) return;
      const secs = Math.max(0, Number(targetSeconds) || 0);

      if (audio.src !== streamUrl) {
        audio.src = streamUrl;
        audio.load();
      }
      try {
        audio.currentTime = secs;
        setCurrentTime(secs);
        await audio.play();
        setIsPlaying(true);
      } catch {
        // Fallback if metadata wasn't ready before seek
        const onMeta = () => {
          audio.currentTime = secs;
          setCurrentTime(secs);
          audio.play().then(() => setIsPlaying(true)).catch(() => {});
        };
        audio.addEventListener('loadedmetadata', onMeta, { once: true });
      }
    },
    [streamUrl]
  );

  const handleReconnect = async () => {
    setIsReconnecting(true);
    setAudioError('');
    try {
      const res = await refreshServer({ force: true, verifyHealth: true });
      if (!res?.online || !res?.baseUrl) {
        setAudioError('El servidor de audio sigue desconectado. Inténtalo en un momento.');
      } else {
        setCoverBroken(false);
        hasAttemptedRecoveryRef.current = false;
      }
    } finally {
      setIsReconnecting(false);
    }
  };

  const handleAudioError = async () => {
    setIsBuffering(false);
    setIsPlaying(false);
    if (!hasAttemptedRecoveryRef.current) {
      hasAttemptedRecoveryRef.current = true;
      const res = await refreshServer({ force: true, verifyHealth: true });
      if (res?.online && res?.baseUrl && dedication) {
        const fresh = buildAudioUrls(dedication.trackId, res.baseUrl);
        if (audioRef.current && fresh.streamUrl) {
          audioRef.current.src = fresh.streamUrl;
          audioRef.current.load();
          setAudioError('');
          return;
        }
      }
    }
    setAudioError('No se pudo conectar con el audio. Verifica la conexión o reintenta.');
  };

  // ==================== LOADING STATE ====================
  if (isLoadingDedication) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#fcf9f4] text-[#1c1c19] flex flex-col items-center justify-center p-6 gap-3">
        <Loader2 className="w-9 h-9 animate-spin text-[#0f4369]" />
        <p className="text-xs font-black uppercase tracking-widest text-[#5c5a53]">
          Abriendo tu dedicatoria...
        </p>
      </div>
    );
  }

  // ==================== NOT FOUND STATE ====================
  if (notFound || !dedication) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#fcf9f4] text-[#1c1c19] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border-[3px] border-[#1c1c19] shadow-[8px_8px_0_0_#1c1c19] p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto bg-rose-100 border-2 border-[#1c1c19] flex items-center justify-center">
            <AlertCircle className="w-7 h-7 text-rose-700" />
          </div>
          <h1 className="text-xl font-black uppercase tracking-wider">
            Dedicatoria no encontrada
          </h1>
          <p className="text-sm font-medium text-[#5c5a53] leading-relaxed">
            Este enlace puede haber sido eliminado o está incompleto. Pídele a quien te lo envió
            que te comparta el link nuevamente.
          </p>
        </div>
      </div>
    );
  }

  const theme = getDedicationTheme(dedication.theme);
  const tone = getDedicationTone(dedication.tone);
  const closingText = dedication.closingPhrase?.trim() || tone.defaultClosing;
  const effectiveDuration = duration || dedication.trackDuration || 0;
  const displayTime = draggingTime !== null ? draggingTime : currentTime;
  const progressPercent =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (displayTime / effectiveDuration) * 100)) : 0;

  return (
    <div
      className={`min-h-[100dvh] w-full ${theme.pageBg} ${theme.textPrimary} flex flex-col items-center justify-center px-4 py-8 sm:py-12 transition-colors`}
    >
      {/* Hidden native HTML5 audio element */}
      <audio
        ref={audioRef}
        preload="metadata"
        playsInline
        onTimeUpdate={() => {
          const audio = audioRef.current;
          if (!audio) return;
          setCurrentTime(audio.currentTime || 0);
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            setDuration(audio.duration);
          }
        }}
        onLoadedMetadata={() => {
          const audio = audioRef.current;
          if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
            setDuration(audio.duration);
          }
          setIsBuffering(false);
        }}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        onPlaying={() => {
          setIsPlaying(true);
          setIsBuffering(false);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          if (!loop) {
            setIsPlaying(false);
          }
        }}
        onError={handleAudioError}
      />

      <div className="w-full max-w-xl space-y-6">
        {/* ==================== MAIN POSTCARD ==================== */}
        <article
          className={`${theme.cardBg} border-[3px] ${theme.border} ${theme.shadow} overflow-hidden`}
        >
          {/* Top Editorial Ribbon */}
          <div
            className={`${theme.headerBg} ${theme.headerText} border-b-[3px] ${theme.border} px-5 py-3.5 flex flex-wrap items-center justify-between gap-2`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <DedicationToneIcon icon={tone.icon} className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-black uppercase tracking-widest truncate">
                {tone.ribbonLabel}
              </span>
            </div>
            {dedication.recipientName && (
              <span
                className={`px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider border-2 ${theme.headerBadge}`}
              >
                Para: {dedication.recipientName}
              </span>
            )}
          </div>

          <div className="p-5 sm:p-7 space-y-6">
            {/* ==================== SINGLE SONG PLAYER ==================== */}
            <div className="flex flex-col sm:flex-row items-center gap-5">
              {/* Framed Cover Art / Click to Play */}
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={!online || !streamUrl}
                className={`group relative w-44 h-44 sm:w-40 sm:h-40 shrink-0 border-[3px] ${
                  theme.border
                } ${
                  theme.isDark ? 'bg-[#161614]' : 'bg-[#f6f3ee]'
                } overflow-hidden flex items-center justify-center cursor-pointer disabled:cursor-default transition`}
                aria-label={isPlaying ? 'Pausar canción' : 'Reproducir canción'}
              >
                {showCoverImg ? (
                  <img
                    src={coverUrl}
                    alt={dedication.trackTitle}
                    onError={() => setCoverBroken(true)}
                    className={`w-full h-full object-cover transition duration-500 ${
                      isPlaying ? 'scale-[1.04]' : 'group-hover:scale-[1.03]'
                    }`}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 p-4">
                    <Disc3
                      className={`w-16 h-16 ${theme.iconAccent} ${isPlaying ? 'animate-spin' : ''}`}
                      style={isPlaying ? { animationDuration: '5s' } : undefined}
                    />
                  </div>
                )}

                {/* Play/Pause subtle overlay on cover */}
                {online && streamUrl && (
                  <span
                    className={`absolute bottom-2.5 right-2.5 w-11 h-11 ${theme.accentBg} ${theme.accentText} border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] flex items-center justify-center transition`}
                  >
                    {isBuffering ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </span>
                )}
              </button>

              {/* Song Metadata & Main Action */}
              <div className="min-w-0 flex-1 text-center sm:text-left space-y-2 w-full">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border border-current/25 opacity-80">
                    <Music className="w-3 h-3" />
                    <span>Pista única · {tone.label}</span>
                  </div>
                  {(hqState.status === 'ready' || hqState.status === 'native') && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border border-[#1c1c19] bg-emerald-400 text-[#1c1c19]">
                      HQ · FLAC
                    </span>
                  )}
                  {hqState.status === 'loading' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border border-current/25 opacity-75">
                      <Loader2 className="w-2.5 h-2.5 animate-spin" />
                      HQ...
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-black leading-tight break-words">
                  {dedication.trackTitle}
                </h1>

                <p className={`text-sm font-bold ${theme.textMuted}`}>
                  {dedication.trackArtist}
                  {dedication.trackAlbum ? ` · ${dedication.trackAlbum}` : ''}
                </p>

                {/* Primary Play / Offline Banner */}
                <div className="pt-2">
                  {isServerDiscovering ? (
                    <div
                      className={`inline-flex items-center gap-2 px-4 py-2 border-2 ${theme.border} text-xs font-black uppercase tracking-wider opacity-75`}
                    >
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Preparando audio...</span>
                    </div>
                  ) : !online || !streamUrl ? (
                    <div className="p-3 bg-rose-100 text-rose-950 border-2 border-[#1c1c19] text-left space-y-2">
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider">
                        <WifiOff className="w-4 h-4 shrink-0" />
                        <span>Audio temporalmente desconectado</span>
                      </div>
                      <p className="text-[11px] font-semibold leading-snug">
                        Puedes leer la dedicatoria abajo. Cuando el servidor vuelva a estar en
                        línea, pulsa reintentar para escuchar la canción.
                      </p>
                      <button
                        type="button"
                        onClick={handleReconnect}
                        disabled={isReconnecting}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#ffdc73] border-2 border-[#1c1c19] text-[#1c1c19] text-[11px] font-black uppercase tracking-wider"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isReconnecting ? 'animate-spin' : ''}`}
                        />
                        <span>Reintentar audio</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        className={`px-6 py-2.5 ${theme.accentBg} ${theme.accentText} border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] font-black uppercase tracking-widest text-xs flex items-center gap-2 transition`}
                      >
                        {isBuffering ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current" />
                        )}
                        <span>{isPlaying ? 'Pausar' : 'Escuchar canción'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleRestart}
                        className={`p-2.5 border-2 ${theme.border} ${
                          theme.isDark
                            ? 'bg-[#2a2a26] text-[#fcf9f4] hover:bg-[#3a3a34]'
                            : 'bg-[#fcf9f4] text-[#1c1c19] hover:bg-[#ffdc73]'
                        } transition`}
                        title="Reiniciar canción"
                        aria-label="Reiniciar canción"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setLoop((v) => !v)}
                        className={`p-2.5 border-2 ${theme.border} transition ${
                          loop
                            ? 'bg-[#ffdc73] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                            : theme.isDark
                            ? 'bg-[#2a2a26] text-[#b5b0a6] hover:text-white'
                            : 'bg-[#fcf9f4] text-[#5c5a53] hover:text-[#1c1c19]'
                        }`}
                        title={loop ? 'Repetir activado' : 'Repetir canción en bucle'}
                        aria-label="Repetir canción"
                      >
                        <Repeat1 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Interactive Progress Bar + Volume */}
            {online && streamUrl && (
              <div className="space-y-2 pt-1">
                <div className="relative w-full h-7 flex items-center group">
                  <div
                    className={`w-full h-3 ${theme.barTrack} border-2 ${theme.border} overflow-hidden`}
                  >
                    <div
                      className={`h-full ${theme.barFill} transition-[width] duration-150`}
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={effectiveDuration || 100}
                    step={0.5}
                    value={Math.min(displayTime, effectiveDuration || 100)}
                    disabled={!effectiveDuration}
                    onChange={(e) => setDraggingTime(Number(e.target.value))}
                    onMouseUp={(e) => {
                      const val = Number(e.currentTarget.value);
                      setDraggingTime(null);
                      handleSeek(val);
                    }}
                    onTouchEnd={(e) => {
                      const val = Number(e.currentTarget.value);
                      setDraggingTime(null);
                      handleSeek(val);
                    }}
                    onKeyUp={(e) => {
                      const val = Number(e.currentTarget.value);
                      setDraggingTime(null);
                      handleSeek(val);
                    }}
                    aria-label="Progreso de la canción"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
                  />
                  <div
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 bg-[#ffdc73] border-2 border-[#1c1c19]"
                    style={{ left: `${progressPercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-mono font-bold tabular-nums">
                    {formatDuration(displayTime)}
                  </span>

                  {/* Desktop volume control */}
                  <div className="hidden sm:flex items-center gap-2 w-32">
                    <button
                      type="button"
                      onClick={() => setIsMuted((m) => !m)}
                      className="opacity-80 hover:opacity-100 transition"
                      aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <div className="relative flex-1 h-4 flex items-center">
                      <div
                        className={`w-full h-1.5 ${theme.barTrack} border ${theme.border} overflow-hidden`}
                      >
                        <div
                          className={`h-full ${theme.barFill}`}
                          style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={isMuted ? 0 : volume}
                        onChange={(e) => {
                          setVolume(Number(e.target.value));
                          setIsMuted(false);
                        }}
                        aria-label="Volumen"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>

                  <span className="text-xs font-mono font-bold tabular-nums">
                    {formatDuration(effectiveDuration)}
                  </span>
                </div>

                {audioError && (
                  <div className="flex items-center justify-between gap-2 p-2.5 bg-rose-100 text-rose-950 border-2 border-[#1c1c19] text-xs font-bold">
                    <span>{audioError}</span>
                    <button
                      type="button"
                      onClick={handleReconnect}
                      className="px-2.5 py-1 bg-white border border-[#1c1c19] text-[10px] font-black uppercase shrink-0"
                    >
                      Reintentar
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ==================== DEDICATION LETTER CARD ==================== */}
            <div
              className={`${theme.noteBg} border-2 ${theme.border} p-5 sm:p-6 space-y-4 relative`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-current/15 pb-2.5">
                <div className="flex items-center gap-2">
                  <DedicationToneIcon
                    icon={tone.icon}
                    filled
                    className={`w-4 h-4 ${theme.iconAccent}`}
                  />
                  <span className="text-[11px] font-black uppercase tracking-widest">
                    {tone.letterTitle}
                  </span>
                </div>
                {dedication.createdAt && (
                  <span className={`text-[11px] font-mono font-semibold ${theme.textMuted}`}>
                    {formatFriendlyDate(dedication.createdAt)}
                  </span>
                )}
              </div>

              <p className="text-base sm:text-lg font-medium leading-relaxed whitespace-pre-line break-words">
                “{dedication.dedicationText}”
              </p>

              {(dedication.senderName || dedication.recipientName || closingText) && (
                <div className="pt-2 border-t border-current/15 flex flex-wrap items-center justify-between gap-2 text-xs font-black uppercase tracking-wider">
                  <span className={theme.textMuted}>
                    {dedication.recipientName ? `Para ${dedication.recipientName}` : ''}
                  </span>
                  {(dedication.senderName || closingText) && (
                    <span>
                      — {closingText}
                      {dedication.senderName ? `, ${dedication.senderName}` : ''}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </article>

        {/* ==================== SONG-BASED CHAT (ONLY IF CREATOR ALLOWED IT) ==================== */}
        {dedication.allowReplies && (
          <DedicationChatSection
            dedication={dedication}
            currentTime={displayTime}
            canUseSongTime={Boolean(online && streamUrl)}
            onSeekToTimestamp={online && streamUrl ? handleSeekFromChat : null}
          />
        )}

        {/* Discreet footer (NO navigation into app; optional PIN-gated author edit for DB-backed dedications) */}
        <footer className="flex items-center justify-between gap-2 px-1">
          <span className={`text-[11px] font-mono font-semibold opacity-65 ${theme.textMuted}`}>
            Enlace privado de 1 canción · {dedication.allowReplies ? 'Chat activo' : 'Acceso libre'}
          </span>

          {!dedication.isEncodedLink && (
            <button
              type="button"
              onClick={() => setEditModalOpen(true)}
              className={`inline-flex items-center gap-1.5 text-[11px] font-bold opacity-60 hover:opacity-100 transition ${theme.textMuted}`}
              title="Editar dedicatoria (requiere código general de la app)"
            >
              <Lock className="w-3 h-3" />
              <span>Editar dedicatoria</span>
            </button>
          )}
        </footer>
      </div>

      {/* Author-only edit modal (demands general app PIN before unlocking) */}
      <DedicateTrackModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        editingDedication={dedication}
        track={{
          id: dedication.trackId,
          title: dedication.trackTitle,
          artist: dedication.trackArtist,
          album: dedication.trackAlbum,
          duration: dedication.trackDuration,
          coverUrl: showCoverImg ? coverUrl : '',
          hasCover: dedication.hasCover
        }}
        onSaved={({ dedication: updated }) => {
          if (updated) {
            setDedication(updated);
          }
        }}
      />
    </div>
  );
}
