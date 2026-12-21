import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Heart,
  ListMusic,
  Search,
  Settings,
  Radio,
  Wifi,
  WifiOff,
  Loader2,
  Speaker,
  RefreshCw,
  X,
  Info,
  Sun,
  Moon,
  Sparkles,
} from 'lucide-react';
import { useCafeData } from '../hooks/useCafeData';
import { useMusicPlayer } from './radioHub/MusicPlayerContext';
import { fetchMediaAudio, discoverMediaServer } from '../services/musicMediaServerService';
import { formatDuration } from './radioHub/musicUtils';
import CoverArt from './radioHub/CoverArt';
import { QueueDrawer } from './radioHub/NowPlayingBar';
import './radioHub/radioHubSkins.css';
import AgendaColumn from './radio/AgendaColumn';
import RadioMenuDelDia from './radio/RadioMenuDelDia';

function MiniRadioContent() {
  const {
    currentTrack,
    queue,
    currentIndex,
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
    activeDeviceName,
    isCurrentDeviceActive,
    onlineDevices,
    transferPlaybackHere,
    playTrack,
    playContextShuffled,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    toggleShuffle,
    cycleRepeat,
    setVolume,
    toggleMute,
    isFavorite,
    toggleFavorite,
    playlists = [],
    favorites = [],
    hqMode,
    hqStatus,
    toggleHqMode,
  } = useMusicPlayer();

  const { agendaEvents, todaysLunch } = useCafeData();
  const [eventCarouselIdx, setEventCarouselIdx] = useState(0);

  // Catálogo compartido desde Personal Media Server (aislado en reproducción de MarkDown)
  const [tracks, setTracks] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [serverOnline, setServerOnline] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedListId, setSelectedListId] = useState('all'); // 'all' | 'favorites' | playlist.id
  const [mobileTab, setMobileTab] = useState('player'); // 'agenda' | 'player' | 'menu'
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [isDarkRoast, setIsDarkRoast] = useState(() => {
    try {
      return localStorage.getItem('pc_radio_mini_dark_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('pc_radio_mini_dark_v1', String(isDarkRoast));
    } catch {}
  }, [isDarkRoast]);

  const loadCatalog = useCallback(async ({ force = false } = {}) => {
    setLoadingCatalog(true);
    try {
      const server = await discoverMediaServer({ force, verifyHealth: false });
      setServerOnline(Boolean(server?.online));
      const res = await fetchMediaAudio({ limit: 500, baseUrl: server?.baseUrl || undefined });
      const list = Array.isArray(res?.items) ? res.items : Array.isArray(res?.tracks) ? res.tracks : [];
      setTracks(list);
      if (list.length > 0 && server?.baseUrl) {
        setServerOnline(true);
      }
    } catch {
      setServerOnline(false);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedListId) || null,
    [playlists, selectedListId]
  );

  const listTracks = useMemo(() => {
    if (selectedListId === 'favorites') {
      const favSet = new Set((favorites || []).map(String));
      return tracks.filter((t) => favSet.has(String(t.id)));
    }
    if (activePlaylist) {
      const ids = Array.isArray(activePlaylist.trackIds)
        ? activePlaylist.trackIds
        : Array.isArray(activePlaylist.track_ids)
        ? activePlaylist.track_ids
        : [];
      const trackById = new Map(tracks.map((t) => [String(t.id), t]));
      return ids.map((id) => trackById.get(String(id))).filter(Boolean);
    }
    return tracks;
  }, [tracks, selectedListId, favorites, activePlaylist]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return listTracks.slice(0, 120);
    return listTracks
      .filter((t) =>
        `${t.title || ''} ${t.artist || ''} ${t.album || ''}`.toLowerCase().includes(q)
      )
      .slice(0, 120);
  }, [listTracks, searchQuery]);

  const safeDuration = duration > 0 ? duration : 0;
  const percent = safeDuration > 0 ? Math.min(100, Math.max(0, (currentTime / safeDuration) * 100)) : 0;
  const currentEvent = agendaEvents?.[eventCarouselIdx] || agendaEvents?.[0] || null;

  const formattedClock = time
    .toLocaleTimeString('es-CO', { hour12: true, hour: 'numeric', minute: '2-digit' })
    .toUpperCase();

  return (
    <div
      className={`min-h-screen w-full flex flex-col transition-colors ${
        isDarkRoast
          ? 'dark bg-[#1A130F] text-[#FDF8EE]'
          : 'music-proyecto-cafe-theme bg-[#F5F0E1] text-[#1F2937]'
      }`}
    >
      {/* HEADER COMPACTO PROYECTO CAFÉ RADIO */}
      <header
        className={`relative z-20 w-full px-3 lg:px-6 py-2.5 border-b-2 ${
          isDarkRoast
            ? 'bg-[#2A1E17] border-[#F4D06F]/30'
            : 'bg-[#FFFDF7] border-[#1F2937]'
        }`}
      >
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-10 h-10 bg-[#1DB954] border-2 border-[#1F2937] shadow-[2px_2px_0_0_#1F2937] flex items-center justify-center">
                <Radio className="w-5 h-5 text-[#0B1F12]" />
              </div>
              {isPlaying && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 border-2 border-[#1F2937] animate-ping" />
              )}
            </div>
            <div className="min-w-0">
              <h1
                className="text-lg sm:text-xl font-black tracking-wider uppercase truncate leading-tight"
                style={{ fontFamily: "'First Bunny', 'Space Grotesk', sans-serif" }}
              >
                Proyecto Café Radio
              </h1>
              <p
                className={`text-[10px] font-bold uppercase tracking-wider truncate ${
                  isDarkRoast ? 'text-[#D6C5B3]' : 'text-[#5C4A3D]'
                }`}
              >
                {isPlaying
                  ? `● EN VIVO · ${currentTrack?.title || 'Reproduciendo'}`
                  : 'En pausa · Stream aislado de MarkDown'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden md:inline-flex items-center gap-1 px-2 py-1 text-[10px] font-black uppercase border-2 ${
                serverOnline
                  ? 'bg-[#1DB954]/20 border-[#1DB954] text-[#15803d] dark:text-[#4ade80]'
                  : 'bg-amber-200/60 border-[#1F2937] text-[#2A1E17]'
              }`}
            >
              {serverOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {serverOnline ? `${tracks.length} pistas` : 'Local'}
            </span>

            <div
              className={`hidden sm:block text-xs font-black tracking-wider px-2.5 py-1 border-2 ${
                isDarkRoast
                  ? 'bg-[#1A130F] border-[#F4D06F]/50 text-[#F4D06F]'
                  : 'bg-[#F4D06F] border-[#1F2937] text-[#2A1E17]'
              }`}
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              {formattedClock}
            </div>

            <button
              type="button"
              onClick={() => setIsDarkRoast((v) => !v)}
              title="Cambiar tema Espresso / Crema"
              className={`w-9 h-9 border-2 flex items-center justify-center transition-colors ${
                isDarkRoast
                  ? 'bg-[#1A130F] border-[#F4D06F]/50 text-[#F4D06F] hover:bg-[#F4D06F] hover:text-[#2A1E17]'
                  : 'bg-[#FFFDF7] border-[#1F2937] text-[#1F2937] hover:bg-[#2A1E17] hover:text-[#F4D06F]'
              }`}
            >
              {isDarkRoast ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowInfoModal(true)}
              title="Info del stream"
              className={`w-9 h-9 border-2 flex items-center justify-center transition-colors ${
                isDarkRoast
                  ? 'bg-[#1A130F] border-[#F4D06F]/50 text-[#FDF8EE] hover:bg-[#F4D06F] hover:text-[#2A1E17]'
                  : 'bg-[#FFFDF7] border-[#1F2937] text-[#1F2937] hover:bg-[#2A1E17] hover:text-[#F4D06F]'
              }`}
            >
              <Info className="w-4 h-4" />
            </button>

            <Link
              to="/RadioManager"
              title="Abrir Hub Completo sin cortar la reproducción actual"
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1DB954] text-[#0B1F12] border-2 border-[#1F2937] shadow-[2px_2px_0_0_#1F2937] text-[11px] font-black uppercase tracking-wider hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hub Completo</span>
              {currentTrack && (
                <span
                  className="hidden md:inline-flex items-center gap-1 px-1 py-0.5 bg-[#0B1F12] text-[#1DB954] text-[8px] font-black tracking-widest"
                >
                  <span className={`w-1.5 h-1.5 rounded-full bg-[#1DB954] ${isPlaying ? 'animate-pulse' : ''}`} />
                  CONTINUO
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* PESTAÑAS MÓVIL */}
      <div className="lg:hidden flex border-b-2 border-[#1F2937] bg-[#ECE4D0] dark:bg-[#2A1E17]">
        {[
          { id: 'agenda', label: 'Agenda' },
          { id: 'player', label: 'Radio' },
          { id: 'menu', label: 'Menú' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileTab(tab.id)}
            className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider border-r last:border-r-0 border-[#1F2937] transition-colors ${
              mobileTab === tab.id
                ? 'bg-[#1DB954] text-[#0B1F12]'
                : 'text-[#2A1E17] dark:text-[#FDF8EE]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* GRID PRINCIPAL: Agenda | Player Mini + Catálogo rápido | Menú del Día */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 lg:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* IZQUIERDA: AGENDA */}
        <section className={`lg:col-span-3 ${mobileTab === 'agenda' ? 'block' : 'hidden lg:block'}`}>
          <AgendaColumn
            currentEvent={currentEvent}
            agendaEvents={agendaEvents}
            eventCarouselIdx={eventCarouselIdx}
            setEventCarouselIdx={setEventCarouselIdx}
          />
        </section>

        {/* CENTRO: REPRODUCTOR MINI PROYECTO CAFÉ (MOTOR MUSIC HUB) */}
        <section className={`lg:col-span-6 space-y-4 ${mobileTab === 'player' ? 'block' : 'hidden lg:block'}`}>
          <div
            className={`border-2 border-[#1F2937] shadow-[4px_4px_0_0_#2A1E17] overflow-hidden ${
              isDarkRoast ? 'bg-[#2A1E17]' : 'bg-[#FFFDF7]'
            }`}
          >
            {/* Cabecera On-Air */}
            <div className="px-4 py-2 bg-[#2A1E17] text-[#FDF8EE] border-b-2 border-[#1F2937] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest">
                <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-[#1DB954] animate-pulse' : 'bg-amber-400'}`} />
                <span>{isPlaying ? 'SONANDO AHORA' : 'CABINA LISTA'}</span>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[9px] font-black tracking-wider ${
                    hqMode
                      ? hqStatus?.loading
                        ? 'bg-amber-400 text-[#2A1E17] border-[#1F2937]'
                        : 'bg-[#1DB954] text-[#0B1F12] border-[#0B1F12]'
                      : 'bg-transparent text-[#D6C5B3] border-[#D6C5B3]/40'
                  }`}
                >
                  {hqStatus?.loading ? (
                    <>
                      <Loader2 className="w-2.5 h-2.5 animate-spin" />
                      <span>HQ PREPARANDO</span>
                    </>
                  ) : hqMode ? (
                    <span>HQ ACTIVO</span>
                  ) : (
                    <span>STD</span>
                  )}
                </span>
                {currentTrack && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#3A2B21] text-[#F4D06F] border border-[#F4D06F]/40 text-[9px] font-black tracking-wider">
                    ⇄ CONTINUO CON HUB
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold text-[#F4D06F]">
                <Speaker className="w-3 h-3" />
                <span className="truncate max-w-[150px]">{activeDeviceName || 'Este dispositivo'}</span>
                {!isCurrentDeviceActive && (
                  <button
                    type="button"
                    onClick={transferPlaybackHere}
                    className="px-1.5 py-0.5 bg-[#1DB954] text-[#0B1F12] font-black uppercase text-[9px] border border-[#1F2937]"
                  >
                    Traer aquí
                  </button>
                )}
              </div>
            </div>

            {/* Cuerpo del Player */}
            <div className="p-4 sm:p-6 flex flex-col sm:flex-row gap-5 items-center">
              <div className="w-40 h-40 sm:w-44 sm:h-44 shrink-0 border-2 border-[#1F2937] shadow-[3px_3px_0_0_#2A1E17] bg-[#ECE4D0] overflow-hidden flex items-center justify-center">
                <CoverArt
                  src={currentTrack?.coverUrl || currentTrack?.thumbUrl}
                  alt={currentTrack?.title || 'Portada'}
                  className="w-full h-full object-cover"
                  iconClassName="w-14 h-14 text-[#5C4A3D]"
                />
              </div>

              <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3">
                <div className="text-center sm:text-left min-w-0">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <h2 className="text-xl sm:text-2xl font-black truncate">
                      {currentTrack?.title || 'Selecciona una pista'}
                    </h2>
                    {currentTrack && (
                      <button
                        type="button"
                        onClick={() => toggleFavorite(currentTrack.id)}
                        title="Me gusta"
                        className="p-1 shrink-0"
                      >
                        <Heart
                          className={`w-5 h-5 ${
                            isFavorite(currentTrack.id)
                              ? 'fill-rose-500 text-rose-500'
                              : isDarkRoast
                              ? 'text-[#D6C5B3]'
                              : 'text-[#5C4A3D]'
                          }`}
                        />
                      </button>
                    )}
                  </div>
                  <p className={`text-sm font-bold truncate ${isDarkRoast ? 'text-[#F4D06F]' : 'text-[#5C4A3D]'}`}>
                    {currentTrack?.artist || 'Biblioteca compartida · Proyecto Café'}
                  </p>
                  {currentTrack?.album && (
                    <p className={`text-xs truncate mt-0.5 ${isDarkRoast ? 'text-[#D6C5B3]' : 'text-[#7C6858]'}`}>
                      {currentTrack.album}
                    </p>
                  )}
                </div>

                {/* Progreso */}
                <div className="w-full space-y-1">
                  <div className="relative h-4 flex items-center">
                    <div className="w-full h-2.5 bg-[#ECE4D0] border-2 border-[#1F2937] overflow-hidden">
                      <div
                        className="h-full bg-[#1DB954] transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={safeDuration || 100}
                      step={0.5}
                      value={Math.min(currentTime, safeDuration || 100)}
                      disabled={!safeDuration}
                      onChange={(e) => seekTo(Number(e.target.value))}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      aria-label="Progreso"
                    />
                  </div>
                  <div className="flex justify-between text-[11px] font-mono font-bold tabular-nums opacity-80">
                    <span>{formatDuration(currentTime)}</span>
                    <span>{formatDuration(safeDuration)}</span>
                  </div>
                </div>

                {/* Controles principales */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleShuffle}
                      title="Aleatorio"
                      className={`p-2 border-2 border-[#1F2937] transition-colors ${
                        shuffle
                          ? 'bg-[#F4D06F] text-[#2A1E17]'
                          : 'bg-[#FFFDF7] text-[#1F2937] hover:bg-[#ECE4D0]'
                      }`}
                    >
                      <Shuffle className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={prevTrack}
                      title="Anterior"
                      className="p-2 bg-[#FFFDF7] text-[#1F2937] border-2 border-[#1F2937] hover:bg-[#ECE4D0]"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentTrack && tracks.length > 0) {
                          playTrack(tracks[0], tracks);
                        } else {
                          togglePlayPause();
                        }
                      }}
                      className="px-4 py-2 bg-[#1DB954] text-[#0B1F12] border-2 border-[#1F2937] shadow-[2px_2px_0_0_#1F2937] font-black flex items-center gap-1.5 hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
                    >
                      {isBuffering ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="w-5 h-5 fill-current" />
                      ) : (
                        <Play className="w-5 h-5 fill-current" />
                      )}
                      <span className="text-xs uppercase">{isPlaying ? 'Pausa' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={nextTrack}
                      title="Siguiente"
                      className="p-2 bg-[#FFFDF7] text-[#1F2937] border-2 border-[#1F2937] hover:bg-[#ECE4D0]"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={cycleRepeat}
                      title={`Repetir: ${repeat}`}
                      className={`p-2 border-2 border-[#1F2937] transition-colors ${
                        repeat !== 'off'
                          ? 'bg-[#F4D06F] text-[#2A1E17]'
                          : 'bg-[#FFFDF7] text-[#1F2937] hover:bg-[#ECE4D0]'
                      }`}
                    >
                      {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Volumen y Cola */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="p-1.5 border-2 border-[#1F2937] bg-[#FFFDF7] text-[#1F2937]"
                      title="Silenciar"
                    >
                      {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      className="w-20 accent-[#1DB954] cursor-pointer"
                      aria-label="Volumen"
                    />
                    <button
                      type="button"
                      onClick={() => toggleHqMode && toggleHqMode()}
                      title={
                        hqMode
                          ? `HQ activo${hqStatus?.phase ? ` (${hqStatus.phase})` : ''}`
                          : 'Activar audio HQ (alta calidad)'
                      }
                      className={`px-2 py-1.5 border-2 border-[#1F2937] text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors ${
                        hqMode
                          ? 'bg-[#1DB954] text-[#0B1F12] shadow-[1px_1px_0_0_#1F2937]'
                          : 'bg-[#FFFDF7] text-[#1F2937] hover:bg-[#ECE4D0]'
                      }`}
                    >
                      {hqStatus?.loading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <span>HQ</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsQueueOpen(!isQueueOpen)}
                      className={`px-2.5 py-1.5 border-2 border-[#1F2937] text-xs font-black flex items-center gap-1 ${
                        isQueueOpen
                          ? 'bg-[#2A1E17] text-[#F4D06F]'
                          : 'bg-[#FFFDF7] text-[#1F2937] hover:bg-[#ECE4D0]'
                      }`}
                      title="Cola de reproducción"
                    >
                      <ListMusic className="w-4 h-4" />
                      <span>{queue.length}</span>
                    </button>
                  </div>
                </div>

                {playbackError && (
                  <p className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-300 px-2.5 py-1">
                    {playbackError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* EXPLORADOR RÁPIDO MINI */}
          <div
            className={`border-2 border-[#1F2937] shadow-[4px_4px_0_0_#2A1E17] p-4 ${
              isDarkRoast ? 'bg-[#2A1E17]' : 'bg-[#FFFDF7]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1DB954]" />
                <h3 className="text-sm font-black uppercase tracking-wider">Selección Rápida</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => filteredTracks.length > 0 && playContextShuffled(filteredTracks)}
                  disabled={filteredTracks.length === 0}
                  className="px-2.5 py-1 bg-[#F4D06F] text-[#2A1E17] border-2 border-[#1F2937] text-[10px] font-black uppercase hover:bg-[#1DB954] disabled:opacity-50"
                >
                  {selectedListId === 'all' ? 'Mezclar todo' : 'Mezclar lista'}
                </button>
                <button
                  type="button"
                  onClick={() => loadCatalog({ force: true })}
                  title="Recargar catálogo"
                  className="p-1.5 border-2 border-[#1F2937] bg-[#FFFDF7] text-[#1F2937] hover:bg-[#ECE4D0]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingCatalog ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* SELECTOR DE LISTAS (TODAS / ME GUSTA / PLAYLISTS) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2">
              <button
                type="button"
                onClick={() => setSelectedListId('all')}
                className={`px-2.5 py-1 text-[10px] font-black uppercase whitespace-nowrap border-2 border-[#1F2937] transition-colors ${
                  selectedListId === 'all'
                    ? 'bg-[#2A1E17] text-[#F4D06F]'
                    : 'bg-[#ECE4D0] text-[#2A1E17] hover:bg-[#F4D06F]'
                }`}
              >
                Todas ({tracks.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedListId('favorites')}
                className={`px-2.5 py-1 text-[10px] font-black uppercase whitespace-nowrap border-2 border-[#1F2937] transition-colors inline-flex items-center gap-1 ${
                  selectedListId === 'favorites'
                    ? 'bg-rose-500 text-white'
                    : 'bg-[#ECE4D0] text-[#2A1E17] hover:bg-rose-200'
                }`}
              >
                <Heart className="w-3 h-3" />
                Me Gusta ({favorites.length})
              </button>
              {playlists.map((pl) => {
                const count = Array.isArray(pl.trackIds)
                  ? pl.trackIds.length
                  : Array.isArray(pl.track_ids)
                  ? pl.track_ids.length
                  : 0;
                const active = selectedListId === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setSelectedListId(pl.id)}
                    className={`px-2.5 py-1 text-[10px] font-black uppercase whitespace-nowrap border-2 border-[#1F2937] transition-colors ${
                      active
                        ? 'bg-[#1DB954] text-[#0B1F12]'
                        : 'bg-[#FFFDF7] text-[#2A1E17] hover:bg-[#F4D06F]'
                    }`}
                  >
                    {pl.name} ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative mb-3">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C6858]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar canción, artista o álbum..."
                className="w-full pl-9 pr-3 py-2 text-sm font-bold border-2 border-[#1F2937] bg-[#FFFDF7] text-[#1F2937]"
              />
            </div>

            <div className="max-h-[340px] overflow-y-auto divide-y divide-[#1F2937]/15 border-2 border-[#1F2937]">
              {loadingCatalog && tracks.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold flex items-center justify-center gap-2 opacity-75">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Conectando con Personal Media Server...</span>
                </div>
              ) : filteredTracks.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold opacity-75">
                  No se encontraron pistas. Abre <Link to="/RadioManager" className="underline text-[#15803d]">Hub Completo</Link> para descargar o gestionar música.
                </div>
              ) : (
                filteredTracks.map((track, idx) => {
                  const isCurrent = currentTrack?.id === track.id;
                  return (
                    <button
                      key={track.id || `${track.title}-${idx}`}
                      type="button"
                      onClick={() => playTrack(track, filteredTracks)}
                      className={`w-full px-3 py-2 flex items-center gap-3 text-left transition-colors ${
                        isCurrent
                          ? 'bg-[#1DB954]/25 font-black'
                          : isDarkRoast
                          ? 'hover:bg-[#3A2B21]'
                          : 'hover:bg-[#ECE4D0]'
                      }`}
                    >
                      <div className="w-9 h-9 shrink-0 border border-[#1F2937] bg-[#ECE4D0] overflow-hidden flex items-center justify-center">
                        <CoverArt src={track.coverUrl || track.thumbUrl} alt={track.title} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black truncate">{track.title}</div>
                        <div className={`text-[11px] truncate ${isDarkRoast ? 'text-[#D6C5B3]' : 'text-[#5C4A3D]'}`}>
                          {track.artist || 'Artista'} {track.album ? `· ${track.album}` : ''}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono opacity-75 shrink-0">
                        {track.duration ? formatDuration(track.duration) : ''}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {onlineDevices?.length > 1 && (
              <div className="mt-3 pt-2 border-t border-[#1F2937]/20 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                <span className="uppercase opacity-70">Dispositivos Proyecto Café:</span>
                {onlineDevices.map((dev) => (
                  <span
                    key={dev.device_id}
                    className={`px-2 py-0.5 border border-[#1F2937] ${
                      dev.device_name === activeDeviceName ? 'bg-[#1DB954] text-[#0B1F12]' : 'bg-[#ECE4D0] text-[#2A1E17]'
                    }`}
                  >
                    {dev.device_name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* DERECHA: MENÚ DEL DÍA */}
        <section className={`lg:col-span-3 ${mobileTab === 'menu' ? 'block' : 'hidden lg:block'}`}>
          <RadioMenuDelDia todaysLunch={todaysLunch} />
        </section>
      </main>

      {/* DRAWER DE COLA REUTILIZADO DEL MUSIC HUB */}
      <QueueDrawer />

      {/* MODAL INFO */}
      {showInfoModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FFFDF7] text-[#1F2937] border-2 border-[#1F2937] shadow-[5px_5px_0_0_#2A1E17] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black uppercase">Proyecto Café Radio v2</h3>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="p-1 border-2 border-[#1F2937] hover:bg-[#ECE4D0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs font-bold leading-relaxed text-[#5C4A3D]">
              Esta radio usa el motor completo de <strong>Music Hub</strong> con el skin único de <strong>Proyecto Café</strong>.
            </p>
            <ul className="text-xs font-bold space-y-1.5 list-disc pl-4 text-[#2A1E17]">
              <li><strong>Versión Mini (/Radio):</strong> Reproductor ágil integrado con Agenda y Menú del Día.</li>
              <li><strong>Hub Completo (/RadioManager):</strong> Playlists, Favoritos, Soulseek, Letras, Normalización, Dedicatorias, Artistas similares e Importación Spotify.</li>
              <li><strong>100% Aislada:</strong> Comparte la base de MP3 del Media Server local, pero su base Supabase, dispositivos y reproducciones jamás se cruzan con MarkDown.</li>
            </ul>
            <div className="pt-2 flex justify-end gap-2">
              <Link
                to="/RadioManager"
                onClick={() => setShowInfoModal(false)}
                className="px-3 py-1.5 bg-[#1DB954] text-[#0B1F12] border-2 border-[#1F2937] text-xs font-black uppercase"
              >
                Abrir Hub Completo
              </Link>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="px-3 py-1.5 bg-[#2A1E17] text-[#FDF8EE] border-2 border-[#1F2937] text-xs font-black uppercase"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProyectoRadio() {
  return <MiniRadioContent />;
}
