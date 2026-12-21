import { useState, useEffect, useCallback, useRef } from 'react';
import supabase from '../config/supabaseClient';
import { getAudioDuration } from '../utils/radioHelpers';
import { parseAudioFileMetadata } from '../utils/radioMetadataParser';
import { extractYoutubeId, extractPlaylistId, getYoutubeThumbnail, DEFAULT_YOUTUBE_PLAYLIST } from '../utils/youtubeHelpers';
import {
  discoverMediaServer,
  fetchMediaCatalog,
  rebaseCatalogUrls,
} from '../services/mediaServerService';
import {
  CURATED_WORLD_STATIONS,
  WORLD_RADIO_CATEGORIES,
  getCuratedStationsForCategory,
} from '../utils/worldRadioStations';

export const DEFAULT_RADIO_STATIONS = CURATED_WORLD_STATIONS.filter((s) =>
  s.categories.includes('featured')
);

const RADIO_BROWSER_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://fi1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

const UNSUPPORTED_STREAM_EXT = /\.(m3u8|pls|m3u|asx|ram|smil)(\?|$)/i;
const PLAYABLE_CODEC_RE = /^(MP3|AAC|AAC\+|OGG|UNKNOWN|)$/i;

function isReliableBrowserStream(item) {
  const rawUrl = (item?.url_resolved || item?.url || '').trim();
  if (!rawUrl.startsWith('https://')) return false;
  if (item?.lastcheckok !== 1) return false;
  if (item?.hls === 1) return false;
  if (UNSUPPORTED_STREAM_EXT.test(rawUrl)) return false;
  const codec = (item?.codec || '').trim().toUpperCase();
  if (!PLAYABLE_CODEC_RE.test(codec)) return false;
  return true;
}

export function useRadioData(
  activeTab,
  currentTrack,
  currentTrackIndex,
  setCurrentTrackIndex,
  setIsPlaying,
  setAudioError
) {
  // Radio Browser API & Filtros
  const [selectedCategory, setSelectedCategory] = useState('featured');
  const [apiStations, setApiStations] = useState(DEFAULT_RADIO_STATIONS);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingApi, setLoadingApi] = useState(false);

  // Metadata "ahora suena"
  const [nowPlaying, setNowPlaying] = useState(null);

  // Personal Media Server (Cloudflare Tunnel + discovery via Supabase `media_server_config`)
  const [mediaServerStatus, setMediaServerStatus] = useState('loading'); // 'loading' | 'online' | 'offline'
  const [mediaServerUrl, setMediaServerUrl] = useState(null);
  const [mediaServerInfo, setMediaServerInfo] = useState({
    totalAudio: 0,
    updatedAt: null,
    reason: null,
    error: null,
  });
  const [mediaTracks, setMediaTracks] = useState([]);
  const [mediaAlbums, setMediaAlbums] = useState([]);
  const [localPlaylist, setLocalPlaylist] = useState([]);

  const mediaServerUrlRef = useRef(null);
  const mediaTracksRef = useRef([]);
  const mediaAlbumsRef = useRef([]);
  const activeTrackRef = useRef(null);

  useEffect(() => {
    mediaServerUrlRef.current = mediaServerUrl;
  }, [mediaServerUrl]);

  useEffect(() => {
    mediaTracksRef.current = mediaTracks;
  }, [mediaTracks]);

  useEffect(() => {
    mediaAlbumsRef.current = mediaAlbums;
  }, [mediaAlbums]);

  useEffect(() => {
    if (mediaTracks && mediaTracks[currentTrackIndex]) {
      activeTrackRef.current = mediaTracks[currentTrackIndex];
    }
  }, [mediaTracks, currentTrackIndex]);

  // Playlist de YouTube (lectura desde Supabase, con fallback curado)
  const [youtubePlaylist, setYoutubePlaylist] = useState(DEFAULT_YOUTUBE_PLAYLIST);
  const [selectedYoutubeCategory, setSelectedYoutubeCategory] = useState('Todos');
  const [youtubeSearchQuery, setYoutubeSearchQuery] = useState('');
  const [loadingYoutube, setLoadingYoutube] = useState(false);

  // 1. Conectar y cargar catálogo desde Personal Media Server
  const loadMediaServerCatalog = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) {
        setMediaServerStatus('loading');
      }

      const discovery = await discoverMediaServer(4000);

      if (!discovery.online || !discovery.baseUrl) {
        setMediaServerUrl(null);
        setMediaServerStatus('offline');
        setMediaServerInfo({
          totalAudio: discovery.config?.totalAudio || 0,
          updatedAt: discovery.config?.updatedAt || null,
          reason: discovery.reason || 'server_offline',
          error: discovery.config?.error || null,
        });
        return { online: false, baseUrl: null };
      }

      const catalog = await fetchMediaCatalog(discovery.baseUrl, { groupBy: 'album' });

      setMediaServerUrl(discovery.baseUrl);
      setMediaServerStatus('online');
      setMediaServerInfo({
        totalAudio: catalog.total || discovery.config?.totalAudio || catalog.tracks.length,
        updatedAt: discovery.config?.updatedAt || null,
        reason: null,
        error: null,
      });

      // Preservar pista activa al refrescar el catálogo
      if (activeTrackRef.current && setCurrentTrackIndex) {
        const curActive = activeTrackRef.current;
        const foundIdx = catalog.tracks.findIndex(
          (t) =>
            (curActive.id && t.id === curActive.id) ||
            (curActive.title && t.title === curActive.title && t.artist === curActive.artist)
        );
        if (foundIdx !== -1 && foundIdx !== currentTrackIndex) {
          setCurrentTrackIndex(foundIdx);
        }
      }

      setMediaTracks(catalog.tracks);
      setMediaAlbums(catalog.albums);

      return { online: true, baseUrl: discovery.baseUrl, catalog };
    } catch (err) {
      console.warn('[MediaServer] Error cargando catálogo:', err?.message || err);
      setMediaServerStatus('offline');
      setMediaServerInfo((prev) => ({
        ...prev,
        reason: 'catalog_error',
        error: err?.message || 'No se pudo cargar el catálogo de audio',
      }));
      return { online: false, baseUrl: null };
    }
  }, [currentTrackIndex, setCurrentTrackIndex]);

  // Botón "Reintentar" explícito
  const retryMediaServer = useCallback(async () => {
    if (setAudioError) setAudioError(null);
    return loadMediaServerCatalog({ silent: false });
  }, [loadMediaServerCatalog, setAudioError]);

  // Auto-recuperación: si falla el stream durante reproducción, re-lee `media_server_config` 1 vez
  // para refrescar `baseUrl` (p.ej. si el túnel de Cloudflare cambió) y re-mapea las URLs
  const recoverMediaServer = useCallback(async () => {
    try {
      const prevUrl = mediaServerUrlRef.current;
      const discovery = await discoverMediaServer(4000);

      if (!discovery.online || !discovery.baseUrl) {
        setMediaServerStatus('offline');
        setMediaServerInfo({
          totalAudio: discovery.config?.totalAudio || 0,
          updatedAt: discovery.config?.updatedAt || null,
          reason: discovery.reason || 'server_offline',
          error: discovery.config?.error || null,
        });
        return { recovered: false, newBaseUrl: null, changed: false };
      }

      const newBaseUrl = discovery.baseUrl;
      const changed = newBaseUrl !== prevUrl;

      setMediaServerUrl(newBaseUrl);
      setMediaServerStatus('online');
      setMediaServerInfo({
        totalAudio: discovery.config?.totalAudio || mediaTracksRef.current.length,
        updatedAt: discovery.config?.updatedAt || null,
        reason: null,
        error: null,
      });

      if (mediaTracksRef.current.length > 0) {
        if (changed) {
          const rebased = rebaseCatalogUrls(
            mediaTracksRef.current,
            mediaAlbumsRef.current,
            newBaseUrl
          );
          setMediaTracks(rebased.tracks);
          setMediaAlbums(rebased.albums);
        }
      } else {
        const catalog = await fetchMediaCatalog(newBaseUrl, { groupBy: 'album' });
        setMediaTracks(catalog.tracks);
        setMediaAlbums(catalog.albums);
      }

      return { recovered: true, newBaseUrl, changed };
    } catch (err) {
      console.warn('[MediaServer] Auto-recuperación fallida:', err?.message || err);
      setMediaServerStatus('offline');
      return { recovered: false, newBaseUrl: null, changed: false };
    }
  }, []);

  const markMediaServerOffline = useCallback((reason = 'stream_failed') => {
    setMediaServerStatus('offline');
    setMediaServerInfo((prev) => ({
      ...prev,
      reason,
    }));
  }, []);

  useEffect(() => {
    loadMediaServerCatalog({ silent: false });
  }, []);

  // 2. Fetch playlist de YouTube desde Supabase
  const fetchYoutubePlaylist = async () => {
    try {
      setLoadingYoutube(true);
      const { data, error } = await supabase
        .from('playlist_youtube')
        .select('*')
        .order('order_index', { ascending: true })
        .order('id', { ascending: true });

      if (error) {
        console.warn('Error al consultar playlist_youtube en Supabase:', error.message);
        setYoutubePlaylist([]);
        return;
      }

      const formatted = (data || []).map((item) => {
        const ytUrl = item.url || item.youtube_url || '';
        const ytId = item.youtube_id || extractYoutubeId(ytUrl);
        const listId = item.list_id || extractPlaylistId(ytUrl);
        return {
          ...item,
          id: item.id ? String(item.id) : `yt-${Date.now()}`,
          title: item.title || 'Video de YouTube',
          artist: item.artist || 'Canal de YouTube',
          youtubeId: ytId,
          listId,
          url:
            ytUrl ||
            (ytId
              ? listId
                ? `https://www.youtube.com/watch?v=${ytId}&list=${listId}`
                : `https://www.youtube.com/watch?v=${ytId}`
              : ''),
          cover:
            item.cover && typeof item.cover === 'string' && !item.cover.startsWith('blob:')
              ? item.cover.replace('hqdefault.jpg', 'mqdefault.jpg')
              : getYoutubeThumbnail(ytId),
          category: item.category || 'Lofi & Chill',
          type: 'youtube',
        };
      });
      setYoutubePlaylist(formatted);
    } catch (err) {
      console.warn('Error cargando playlist de YouTube:', err);
      setYoutubePlaylist([]);
    } finally {
      setLoadingYoutube(false);
    }
  };

  useEffect(() => {
    fetchYoutubePlaylist();
  }, []);

  // 3. Radios del Mundo: emisoras curadas 100% verificadas + Radio-Browser API (solo HTTPS verificadas y reproducibles)
  const fetchApiRadioStations = async (categoryId, query = '') => {
    const trimmedQuery = (query || '').trim();
    const curated = getCuratedStationsForCategory(categoryId, trimmedQuery);
    setApiStations(curated.length > 0 ? curated : DEFAULT_RADIO_STATIONS);

    // En "Destacadas" sin búsqueda, mostramos exclusivamente el catálogo curado 100% verificado
    if (!trimmedQuery && categoryId === 'featured') {
      setLoadingApi(false);
      return;
    }

    const catObj = WORLD_RADIO_CATEGORIES.find((c) => c.id === categoryId);
    const apiTag = catObj?.apiTag || categoryId || 'lofi';

    try {
      setLoadingApi(true);
      let data = null;

      for (const mirror of RADIO_BROWSER_MIRRORS) {
        const endpoint = trimmedQuery
          ? `${mirror}/json/stations/search?name=${encodeURIComponent(trimmedQuery)}&limit=40&order=clickcount&reverse=true&hidebroken=true`
          : `${mirror}/json/stations/bytag/${encodeURIComponent(apiTag)}?limit=40&order=clickcount&reverse=true&hidebroken=true`;

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 5000);
          const res = await fetch(endpoint, { signal: controller.signal });
          clearTimeout(timeoutId);
          if (res.ok) {
            const json = await res.json();
            if (Array.isArray(json)) {
              data = json;
              break;
            }
          }
        } catch {
          // Intentar siguiente mirror
        }
      }

      if (Array.isArray(data) && data.length > 0) {
        const seenUrls = new Set(curated.map((s) => s.url.toLowerCase()));
        const remoteFiltered = [];

        for (const item of data) {
          if (!isReliableBrowserStream(item)) continue;
          const cleanUrl = (item.url_resolved || item.url).trim();
          const urlKey = cleanUrl.toLowerCase();
          if (seenUrls.has(urlKey)) continue;
          seenUrls.add(urlKey);

          remoteFiltered.push({
            id: `api-${item.stationuuid || remoteFiltered.length}`,
            title: item.name?.trim() || 'Emisora En Vivo',
            artist: `${item.country || 'Global'} • ${item.codec || 'MP3'}${item.bitrate ? ` ${item.bitrate}kbps` : ''}`,
            country: item.country || 'Global',
            genre: item.tags ? item.tags.split(',')[0] : 'Radio Online',
            url: cleanUrl,
            isLiveStream: true,
            verified: false,
            duration: 0,
            cover: item.favicon && item.favicon.startsWith('https://') ? item.favicon : '',
          });

          if (remoteFiltered.length >= 20) break;
        }

        const merged = [...curated, ...remoteFiltered];
        if (merged.length > 0) {
          setApiStations(merged);
        }
      }
    } catch (err) {
      console.warn('API de radios no disponible:', err);
    } finally {
      setLoadingApi(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'live') {
      fetchApiRadioStations(selectedCategory, searchQuery);
    }
  }, [selectedCategory, activeTab]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      fetchApiRadioStations(selectedCategory, searchQuery);
    }
  };

  // Favoritos YouTube
  const toggleYoutubeFavorite = async (trackId) => {
    const updated = youtubePlaylist.map((t) =>
      t.id === trackId ? { ...t, is_favorite: !t.is_favorite } : t
    );
    setYoutubePlaylist(updated);

    try {
      const track = updated.find((t) => t.id === trackId);
      if (track && (typeof track.id !== 'string' || !track.id.startsWith('yt-default'))) {
        const numId = !isNaN(Number(trackId)) ? Number(trackId) : trackId;
        await supabase
          .from('playlist_youtube')
          .update({ is_favorite: Boolean(track.is_favorite) })
          .eq('id', numId);
      }
    } catch (e) {
      console.warn('No se pudo actualizar favorito en YouTube:', e);
    }
  };

  const toggleFavorite = async (item, source) => {
    if (!item) return;
    const isYt = source === 'youtube' || item.type === 'youtube' || Boolean(item.youtubeId);
    if (isYt) {
      const trackId = typeof item === 'object' ? item.id : item;
      return toggleYoutubeFavorite(trackId);
    }
  };

  // Filtros de biblioteca (Personal Media Server)
  const [supabaseSearchQuery, setSupabaseSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [selectedArtist, setSelectedArtist] = useState('all');
  const [selectedAlbum, setSelectedAlbum] = useState('all');
  const [activeView, setActiveView] = useState('all');

  const handleSetSelectedGenre = (genre) => {
    setSelectedGenre(genre);
    if (genre !== 'all') {
      setSelectedCategory(genre.toLowerCase());
      setSelectedYoutubeCategory(genre);
    } else {
      setSelectedYoutubeCategory('Todos');
    }
  };

  const filteredMediaTracks = mediaTracks.filter((song) => {
    if (selectedArtist !== 'all') {
      const songArtist = (song.artist || 'Artista desconocido').trim().toLowerCase();
      if (songArtist !== selectedArtist.toLowerCase()) return false;
    }

    if (selectedAlbum !== 'all') {
      const songAlbum = (song.album || 'Sencillos').trim().toLowerCase();
      if (songAlbum !== selectedAlbum.toLowerCase()) return false;
    }

    if (supabaseSearchQuery.trim() !== '') {
      const q = supabaseSearchQuery.toLowerCase().trim();
      const matchTitle = (song.title || '').toLowerCase().includes(q);
      const matchArtist = (song.artist || '').toLowerCase().includes(q);
      const matchAlbum = (song.album || '').toLowerCase().includes(q);
      return matchTitle || matchArtist || matchAlbum;
    }

    return true;
  });

  // Reset index if out of bounds when filter changes
  useEffect(() => {
    if (
      activeTab === 'supabase' &&
      currentTrackIndex >= filteredMediaTracks.length &&
      filteredMediaTracks.length > 0
    ) {
      if (setCurrentTrackIndex) setCurrentTrackIndex(0);
    }
  }, [filteredMediaTracks.length, activeTab, currentTrackIndex, setCurrentTrackIndex]);

  const filteredYoutubePlaylist = youtubePlaylist.filter((track) => {
    const matchFav = activeView !== 'favorites' || track.is_favorite;
    const matchCat =
      selectedYoutubeCategory === 'Todos' ||
      selectedGenre === 'all' ||
      (track.category && track.category.toLowerCase().includes(selectedGenre.toLowerCase())) ||
      (selectedYoutubeCategory !== 'Todos' && track.category === selectedYoutubeCategory);
    const q = youtubeSearchQuery.toLowerCase().trim();
    const matchQuery =
      !q ||
      (track.title || '').toLowerCase().includes(q) ||
      (track.artist || '').toLowerCase().includes(q);
    return matchFav && matchCat && matchQuery;
  });

  const getActivePlaylist = () => {
    if (activeTab === 'live') return apiStations;
    if (activeTab === 'supabase') return filteredMediaTracks;
    if (activeTab === 'youtube') {
      return filteredYoutubePlaylist.length > 0 ? filteredYoutubePlaylist : youtubePlaylist;
    }
    return localPlaylist;
  };

  const currentPlaylist = getActivePlaylist();
  const totalPlaylistSeconds = currentPlaylist.reduce((acc, item) => acc + (item.duration || 0), 0);

  const handleLocalFilesUpload = async (e, setActiveTabCallback) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (setAudioError) setAudioError(null);
    const processedTracks = [];

    for (let idx = 0; idx < files.length; idx++) {
      const file = files[idx];
      let meta = null;
      try {
        meta = await parseAudioFileMetadata(file);
      } catch {
        meta = null;
      }
      const durSec = meta?.duration || (await getAudioDuration(file));
      const objectUrl = meta?.objectUrl || URL.createObjectURL(file);
      const localCover = meta?.cover || '';

      processedTracks.push({
        id: `local-${Date.now()}-${idx}`,
        title: meta?.title || file.name.replace(/\.[^/.]+$/, ''),
        artist: meta?.artist || 'Archivo Local (Tu PC)',
        album: meta?.album || 'Archivos Locales',
        url: objectUrl,
        streamUrl: objectUrl,
        duration: durSec,
        isLocalFile: true,
        isLiveStream: false,
        fileName: file.name,
        hasCover: Boolean(localCover),
        cover: localCover,
        coverUrl: localCover,
      });
    }

    if (processedTracks.length > 0) {
      setLocalPlaylist((prev) => [...prev, ...processedTracks]);
      if (setActiveTabCallback) setActiveTabCallback('local');
    }
  };

  const removeLocalTrack = (id) => {
    setLocalPlaylist((prev) => prev.filter((t) => t.id !== id));
    if (currentTrackIndex >= localPlaylist.length - 1 && currentTrackIndex > 0) {
      setCurrentTrackIndex(currentTrackIndex - 1);
    }
  };

  return {
    nowPlaying,
    setNowPlaying,
    // Radios online
    apiStations,
    loadingApi,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    handleSearchSubmit,
    // Personal Media Server
    mediaServerStatus,
    mediaServerUrl,
    mediaServerInfo,
    mediaAlbums,
    mediaTracks,
    retryMediaServer,
    recoverMediaServer,
    markMediaServerOffline,
    // Aliases compatibles con el árbol de componentes existente
    supabasePlaylist: mediaTracks,
    setSupabasePlaylist: setMediaTracks,
    fetchSupabasePlaylist: retryMediaServer,
    filteredSupabasePlaylist: filteredMediaTracks,
    supabaseSearchQuery,
    setSupabaseSearchQuery,
    selectedGenre,
    setSelectedGenre: handleSetSelectedGenre,
    selectedArtist,
    setSelectedArtist,
    selectedAlbum,
    setSelectedAlbum,
    activeView,
    setActiveView,
    loadingSupabase: mediaServerStatus === 'loading',
    supabaseError: mediaServerInfo.error,
    toggleFavorite,
    // YouTube
    youtubePlaylist,
    filteredYoutubePlaylist,
    selectedYoutubeCategory,
    setSelectedYoutubeCategory,
    youtubeSearchQuery,
    setYoutubeSearchQuery,
    loadingYoutube,
    toggleYoutubeFavorite,
    fetchYoutubePlaylist,
    setYoutubePlaylist,
    // Local / Playlist activa
    localPlaylist,
    handleLocalFilesUpload,
    removeLocalTrack,
    currentPlaylist,
    totalPlaylistSeconds,
  };
}
