import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  getRecentlyPlayedIds,
  pushRecentlyPlayedId,
  loadPlaylists,
  saveLocalPlaylists,
  upsertPlaylistRemote,
  deletePlaylistRemote,
  loadFavorites,
  saveLocalFavorites,
  setFavoriteRemote,
  getPlaybackDeviceInfo,
  compactTrackForSync,
  hydrateSyncedTrack,
  fetchPlaybackStateRemote,
  upsertPlaybackStateRemote,
  subscribePlaybackStateRemote,
  registerMusicDeviceRemote,
  fetchOnlineMusicDevicesRemote
} from '../../services/musicLibraryService';
import {
  discoverMediaServer,
  buildAudioUrls,
  getActiveMediaBaseUrl,
  prepareHqTrack,
  deleteHqTempFile,
  clearAllHqTempFiles,
  sendHqDeleteBeacon
} from '../../services/musicMediaServerService';
import { fisherYatesShuffle, getTrackFormat } from './musicUtils';
import { reconcilePlaylistItems, resolveListItem } from '../../utils/listDnd/itemIdentity';
import {
  loadNormalizationSettings,
  saveNormalizationSettings,
  computeNormalizationGain,
  evaluateNormalizationSafety
} from '../../utils/audioNormalization';

const VOLUME_STORAGE_KEY = 'pc_radio_music_volume_v1';

const MusicPlayerContext = createContext(null);

export function MusicPlayerProvider({ children }) {
  const audioRef = useRef(null);
  const preloadAudioRef = useRef(null);
  const isTransitioningRef = useRef(false);
  const shouldBePlayingRef = useRef(false);
  const lastEndedStampRef = useRef(0);

  // Queue & current track
  const [originalQueue, setOriginalQueue] = useState([]);
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState('');

  // Modes
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // 'off' | 'all' | 'one'

  // Modo HQ temporal en cola (descarga FLAC temporalmente y borra al terminar/salir)
  const [hqMode, setHqMode] = useState(false);
  const [hqStatus, setHqStatus] = useState({
    status: 'idle', // 'idle' | 'loading' | 'ready' | 'native' | 'error'
    trackId: null,
    hqId: null,
    filename: '',
    sizeFormatted: '',
    error: ''
  });
  const hqTempMapRef = useRef(new Map()); // trackId -> { hqId, streamUrl, filename, sizeFormatted }
  const hqInFlightRef = useRef(new Set());
  const hqModeRef = useRef(false);
  hqModeRef.current = hqMode;

  // Volume
  const [volume, setVolumeState] = useState(() => {
    try {
      const saved = parseFloat(localStorage.getItem(VOLUME_STORAGE_KEY));
      return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.85;
    } catch {
      return 0.85;
    }
  });
  const [isMuted, setIsMuted] = useState(false);

  // Audio Volume Normalization (LUFS + True-Peak safety guards)
  const [normalizationSettings, setNormalizationSettings] = useState(() => loadNormalizationSettings());
  const [pendingNormalizationChange, setPendingNormalizationChange] = useState(null);
  const [isNormalizationSupported] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.AudioContext || window.webkitAudioContext)
  );
  const [isNormalizationOverridden] = useState(false);

  // User library (playlists, favorites, recent)
  const [playlists, setPlaylists] = useState([]);
  const [playlistsSynced, setPlaylistsSynced] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [recentlyPlayedIds, setRecentlyPlayedIds] = useState(() => getRecentlyPlayedIds());

  // UI overlays shared with player
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isMobilePlayerOpen, setIsMobilePlayerOpen] = useState(false);

  // Cross-device Spotify-style sync state
  const deviceInfoRef = useRef(getPlaybackDeviceInfo());
  const [activeDeviceId, setActiveDeviceId] = useState('');
  const [activeDeviceName, setActiveDeviceName] = useState('');
  const [onlineDevices, setOnlineDevices] = useState([]);
  const [targetDevice, setTargetDeviceState] = useState(null); // { deviceId, deviceName } | null (null = this device)
  const targetDeviceRef = useRef(null);
  targetDeviceRef.current = targetDevice;
  const lastCommandSeqRef = useRef(0);
  const syncBaseUrlRef = useRef('');

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  const isCurrentDeviceActive = !activeDeviceId || activeDeviceId === deviceInfoRef.current.deviceId;
  const effectiveTargetDeviceId =
    targetDevice?.deviceId || activeDeviceId || deviceInfoRef.current.deviceId;
  const effectiveTargetDeviceName =
    targetDevice?.deviceName ||
    (activeDeviceId ? activeDeviceName : deviceInfoRef.current.deviceName);

  // Keep refs for event listeners (so audio callbacks never read stale closures)
  const recoveryAttemptRef = useRef('');
  const isRecoveringRef = useRef(false);
  const stateRef = useRef({
    queue,
    currentIndex,
    repeat,
    shuffle,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    activeDeviceId,
    activeDeviceName
  });
  stateRef.current = {
    queue,
    currentIndex,
    repeat,
    shuffle,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    activeDeviceId,
    activeDeviceName
  };

  // Load playlists & favorites on mount
  useEffect(() => {
    let active = true;
    Promise.all([loadPlaylists(), loadFavorites()]).then(([plRes, favRes]) => {
      if (!active) return;
      const normalized = (plRes.playlists || []).map((pl) => ({
        ...pl,
        items: reconcilePlaylistItems(pl.id, pl.trackIds || [], pl.items || [])
      }));
      setPlaylists(normalized);
      setPlaylistsSynced(plRes.synced);
      setFavorites(favRes.favorites);
    });
    return () => {
      active = false;
    };
  }, []);

  // Push current playback state to Supabase (`music_playback_state`)
  const pushPlaybackState = useCallback((overrides = {}, { takeOver = false } = {}) => {
    const s = stateRef.current;
    const audio = audioRef.current;
    const nextSeq = Math.max(lastCommandSeqRef.current + 1, Date.now());
    lastCommandSeqRef.current = nextSeq;

    const myId = deviceInfoRef.current.deviceId;
    const myName = deviceInfoRef.current.deviceName;
    const useMyDevice = takeOver || !s.activeDeviceId;
    const targetDeviceId = overrides.active_device_id ?? (useMyDevice ? myId : s.activeDeviceId);
    const targetDeviceName = overrides.active_device_name ?? (useMyDevice ? myName : s.activeDeviceName);

    if (useMyDevice && targetDeviceId === myId && s.activeDeviceId !== myId) {
      stateRef.current.activeDeviceId = myId;
      stateRef.current.activeDeviceName = myName;
      setActiveDeviceId(myId);
      setActiveDeviceName(myName);
    }

    const nextQueue = overrides.queue ?? s.queue ?? [];
    const nextIdx = overrides.currentIndex ?? s.currentIndex ?? -1;
    const nextTrack =
      overrides.currentTrack !== undefined
        ? overrides.currentTrack
        : nextIdx >= 0 && nextIdx < nextQueue.length
          ? nextQueue[nextIdx]
          : s.currentTrack;

    const compactedQueue = nextQueue.slice(0, 150).map(compactTrackForSync).filter(Boolean);
    const compactedCurrent = compactTrackForSync(nextTrack);

    const posSeconds =
      overrides.position_seconds !== undefined
        ? overrides.position_seconds
        : audio && s.activeDeviceId === myId
          ? audio.currentTime || 0
          : s.currentTime || 0;

    upsertPlaybackStateRemote({
      current_track_id: compactedCurrent?.id || null,
      current_track: compactedCurrent,
      queue_tracks: compactedQueue,
      current_index: nextIdx,
      is_playing: overrides.is_playing !== undefined ? overrides.is_playing : s.isPlaying,
      position_seconds: Number.isFinite(posSeconds) ? posSeconds : 0,
      duration_seconds:
        overrides.duration_seconds !== undefined
          ? overrides.duration_seconds
          : compactedCurrent?.duration || s.duration || 0,
      shuffle: overrides.shuffle !== undefined ? overrides.shuffle : s.shuffle,
      repeat_mode: overrides.repeat_mode !== undefined ? overrides.repeat_mode : s.repeat,
      volume: overrides.volume !== undefined ? overrides.volume : s.volume,
      is_muted: overrides.is_muted !== undefined ? overrides.is_muted : s.isMuted,
      active_device_id: targetDeviceId || myId,
      active_device_name: targetDeviceName || myName,
      command_seq: nextSeq
    });
  }, []);

  // Apply remote playback state from Supabase (`music_playback_state`)
  const applyRemoteState = useCallback((row) => {
    if (!row) return;
    const remoteSeq = Number(row.command_seq) || 0;
    if (remoteSeq > 0 && remoteSeq <= lastCommandSeqRef.current) {
      return;
    }
    if (remoteSeq > 0) {
      lastCommandSeqRef.current = remoteSeq;
    }

    const myId = deviceInfoRef.current.deviceId;
    const remoteDeviceId = row.active_device_id || '';
    const remoteDeviceName = row.active_device_name || '';
    const isForThisDevice = remoteDeviceId === myId;

    stateRef.current.activeDeviceId = remoteDeviceId;
    stateRef.current.activeDeviceName = remoteDeviceName;
    setActiveDeviceId(remoteDeviceId);
    setActiveDeviceName(remoteDeviceName);

    const base = syncBaseUrlRef.current;
    const rawQueue = Array.isArray(row.queue_tracks) ? row.queue_tracks : [];
    const hydratedQueue = rawQueue.map((t) => hydrateSyncedTrack(t, base)).filter(Boolean);
    const hydratedCurrent = hydrateSyncedTrack(row.current_track, base);

    let nextQueue = hydratedQueue;
    let nextIdx = typeof row.current_index === 'number' ? row.current_index : -1;
    if (hydratedCurrent && (nextQueue.length === 0 || nextIdx < 0 || nextIdx >= nextQueue.length)) {
      const foundIdx = nextQueue.findIndex((t) => t.id === hydratedCurrent.id);
      if (foundIdx >= 0) {
        nextIdx = foundIdx;
      } else {
        nextQueue = [hydratedCurrent, ...nextQueue];
        nextIdx = 0;
      }
    }

    const nextShuffle = Boolean(row.shuffle);
    const nextRepeat = row.repeat_mode || 'off';
    const nextIsPlaying = Boolean(row.is_playing);
    const nextDuration = Number(row.duration_seconds) || hydratedCurrent?.duration || 0;
    const updatedAtMs = row.updated_at ? new Date(row.updated_at).getTime() : Date.now();
    const elapsedSec = nextIsPlaying ? Math.max(0, (Date.now() - updatedAtMs) / 1000) : 0;
    const rawPos = Number(row.position_seconds) || 0;
    const targetPos = nextDuration > 0 ? Math.min(nextDuration, rawPos + elapsedSec) : rawPos;

    const prevTrackId = stateRef.current.currentTrack?.id || '';
    const nextTrackId = hydratedCurrent?.id || '';

    stateRef.current.queue = nextQueue;
    stateRef.current.currentIndex = nextIdx;
    stateRef.current.currentTrack = hydratedCurrent;
    stateRef.current.shuffle = nextShuffle;
    stateRef.current.repeat = nextRepeat;
    stateRef.current.isPlaying = nextIsPlaying;
    stateRef.current.currentTime = targetPos;
    stateRef.current.duration = nextDuration;

    setQueue(nextQueue);
    setOriginalQueue(nextQueue);
    setCurrentIndex(nextIdx);
    setShuffle(nextShuffle);
    setRepeat(nextRepeat);
    setDuration(nextDuration);
    setCurrentTime(targetPos);
    setIsPlaying(nextIsPlaying);

    const audio = audioRef.current;
    if (!audio) return;

    if (!isForThisDevice) {
      // Another device owns audio output: keep this instance silent & mirrored
      shouldBePlayingRef.current = false;
      isTransitioningRef.current = false;
      if (!audio.paused) {
        audio.pause();
      }
      return;
    }

    // This device IS the active playback device: execute remote command on <audio>
    if (hydratedCurrent && hydratedCurrent.streamUrl) {
      if (prevTrackId !== nextTrackId || audio.src !== hydratedCurrent.streamUrl) {
        shouldBePlayingRef.current = nextIsPlaying;
        audio.src = hydratedCurrent.streamUrl;
        audio.load();
        const applyPosAndPlay = () => {
          if (targetPos > 0.5 && Number.isFinite(audio.duration) && targetPos < audio.duration - 0.5) {
            try {
              audio.currentTime = targetPos;
            } catch {
              // Ignore seek before ready
            }
          }
          if (nextIsPlaying) {
            audio.play().catch(() => {});
          }
        };
        if (audio.readyState >= 1) {
          applyPosAndPlay();
        } else {
          audio.addEventListener('loadedmetadata', applyPosAndPlay, { once: true });
        }
      } else {
        if (Math.abs((audio.currentTime || 0) - targetPos) > 2.5) {
          try {
            audio.currentTime = targetPos;
          } catch {
            // Ignore
          }
        }
        shouldBePlayingRef.current = nextIsPlaying;
        if (nextIsPlaying && audio.paused) {
          audio.play().catch(() => {});
        } else if (!nextIsPlaying && !audio.paused) {
          audio.pause();
        }
      }
    } else if (!nextIsPlaying && !audio.paused) {
      shouldBePlayingRef.current = false;
      audio.pause();
    }
  }, []);

  // Discover media server baseUrl + hydrate & subscribe to cross-device playback state
  useEffect(() => {
    let active = true;

    discoverMediaServer().then((info) => {
      if (!active) return;
      if (info?.baseUrl) {
        syncBaseUrlRef.current = info.baseUrl;
      }
      fetchPlaybackStateRemote().then((row) => {
        if (active && row) {
          applyRemoteState(row);
        }
      });
    });

    const unsubscribe = subscribePlaybackStateRemote((row) => {
      if (active) {
        applyRemoteState(row);
      }
    });

    // Polling fallback every 4.5s in case Realtime socket is throttled on mobile/background
    const pollId = window.setInterval(() => {
      fetchPlaybackStateRemote().then((row) => {
        if (active && row) {
          applyRemoteState(row);
        }
      });
    }, 4500);

    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(pollId);
    };
  }, [applyRemoteState]);

  const refreshOnlineDevices = useCallback(async () => {
    const list = await fetchOnlineMusicDevicesRemote(90);
    setOnlineDevices(list);
    return list;
  }, []);

  // Register this browser/mobile instance in `music_devices` and poll online devices
  useEffect(() => {
    let active = true;
    const myInfo = deviceInfoRef.current;

    const pingPresence = async () => {
      await registerMusicDeviceRemote(myInfo);
      if (active) {
        const list = await fetchOnlineMusicDevicesRemote(90);
        if (active) setOnlineDevices(list);
      }
    };

    pingPresence();
    const presenceId = window.setInterval(pingPresence, 20000);
    return () => {
      active = false;
      window.clearInterval(presenceId);
    };
  }, []);

  // Active device heartbeat (every 5s while playing) + Passive device smooth progress ticker (every 1s)
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (!s.isPlaying || !s.currentTrack) return;
      const myId = deviceInfoRef.current.deviceId;
      if (s.activeDeviceId && s.activeDeviceId !== myId) {
        setCurrentTime((prev) => {
          const maxDur = s.duration || s.currentTrack?.duration || 0;
          const next = prev + 1;
          return maxDur > 0 ? Math.min(maxDur, next) : next;
        });
      }
    }, 1000);

    const heartbeatId = window.setInterval(() => {
      const s = stateRef.current;
      const myId = deviceInfoRef.current.deviceId;
      const audio = audioRef.current;
      if (s.isPlaying && s.currentTrack && s.activeDeviceId === myId && audio && !audio.paused) {
        pushPlaybackState({ position_seconds: audio.currentTime || 0, is_playing: true });
      }
    }, 5000);

    return () => {
      window.clearInterval(id);
      window.clearInterval(heartbeatId);
    };
  }, [pushPlaybackState]);

  const activeGainInfo = useMemo(
    () =>
      computeNormalizationGain({
        track: currentTrack,
        settings: normalizationSettings,
        isPodcastOrVoice: Boolean(currentTrack?.isPodcast || currentTrack?.genre?.toLowerCase?.().includes('podcast'))
      }),
    [currentTrack, normalizationSettings]
  );

  // Sync volume, mute & normalization gain to audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isMuted) {
      audio.volume = 0;
      return;
    }
    const factor = normalizationSettings.normalizeVolume ? Math.min(1.25, activeGainInfo.gain) : 1;
    audio.volume = Math.max(0, Math.min(1, volume * factor));
  }, [volume, isMuted, normalizationSettings.normalizeVolume, activeGainInfo.gain]);

  const applyNormalizationSettings = useCallback((nextSettings) => {
    setNormalizationSettings(nextSettings);
    saveNormalizationSettings(nextSettings);
  }, []);

  const requestNormalizationChange = useCallback(
    (partialUpdates) => {
      const nextSettings = { ...normalizationSettings, ...partialUpdates };
      const safety = evaluateNormalizationSafety(normalizationSettings, nextSettings);
      if (safety.needsConfirm) {
        setPendingNormalizationChange({ nextSettings, safety });
        return { pending: true, safety };
      }
      applyNormalizationSettings(nextSettings);
      return { pending: false };
    },
    [normalizationSettings, applyNormalizationSettings]
  );

  const confirmNormalizationChange = useCallback(() => {
    if (!pendingNormalizationChange) return;
    applyNormalizationSettings(pendingNormalizationChange.nextSettings);
    setPendingNormalizationChange(null);
  }, [pendingNormalizationChange, applyNormalizationSettings]);

  const cancelNormalizationChange = useCallback(() => {
    setPendingNormalizationChange(null);
  }, []);

  const setVolume = useCallback((val) => {
    const clamped = Math.max(0, Math.min(1, Number(val) || 0));
    setVolumeState(clamped);
    if (clamped > 0) setIsMuted(false);
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  // Synchronous helper to update Media Session metadata immediately (crucial when
  // screen is locked and React renders are throttled to 0fps by mobile OS).
  const syncMediaSessionMetadata = useCallback((track) => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return;
    try {
      const artwork = track.coverUrl
        ? [
            { src: track.coverUrl, sizes: '256x256', type: 'image/webp' },
            { src: track.coverUrl, sizes: '512x512', type: 'image/webp' }
          ]
        : [];
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: track.title || 'Sin título',
        artist: track.artist || 'Artista desconocido',
        album: track.album || 'Mi Música',
        artwork
      });
      navigator.mediaSession.playbackState = 'playing';
    } catch {
      // Ignore partial MediaSession support
    }
  }, []);

  // Pre-warm the next track's MP3 bytes in the browser HTTP cache so locked-screen
  // transitions start instantaneously over cellular / Cloudflare Quick Tunnel.
  const prewarmNextTrack = useCallback((q, idx, rep) => {
    const preloader = preloadAudioRef.current;
    if (!preloader || !Array.isArray(q) || q.length === 0) return;

    let nextItem = null;
    if (idx + 1 < q.length) {
      nextItem = q[idx + 1];
    } else if (rep === 'all' && q.length > 1) {
      nextItem = q[0];
    }

    const nextUrl = nextItem?.streamUrl || '';
    if (nextUrl && preloader.src !== nextUrl) {
      preloader.src = nextUrl;
      preloader.load();
    }
  }, []);

  // Internal helper to start playing a specific track object.
  // Designed for locked-screen continuity on mobile (iOS Safari / Android Chrome):
  // - Marks isTransitioningRef so `pause` before `ended` NEVER drops MediaSession to 'paused'.
  // - Updates MediaSession metadata synchronously (without waiting for React render).
  // - Calls audio.load() + audio.play() with a one-time `canplay` retry if buffering over mobile network.
  const loadAndPlayTrack = useCallback((track) => {
    const audio = audioRef.current;
    if (!audio || !track?.streamUrl) return;

    isTransitioningRef.current = true;
    shouldBePlayingRef.current = true;
    syncMediaSessionMetadata(track);

    setPlaybackError('');
    setIsBuffering(true);
    setCurrentTime(0);
    setDuration(track.duration || 0);
    audio.volume = stateRef.current.isMuted ? 0 : stateRef.current.volume;

    if (audio.src !== track.streamUrl) {
      audio.src = track.streamUrl;
      audio.load();
    } else {
      audio.currentTime = 0;
    }

    const attemptPlay = () => {
      if (!shouldBePlayingRef.current) return;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            isTransitioningRef.current = false;
            setIsPlaying(true);
            setIsBuffering(false);
            recoveryAttemptRef.current = '';
          })
          .catch((err) => {
            if (err?.name === 'AbortError' || err?.message?.includes('interrupted')) {
              return;
            }
            // If not enough data yet while screen is locked, retry once `canplay` fires
            if (audio.readyState < 3 && shouldBePlayingRef.current) {
              const onReady = () => {
                if (shouldBePlayingRef.current && audio.paused) {
                  audio.play().then(() => {
                    isTransitioningRef.current = false;
                    setIsPlaying(true);
                    setIsBuffering(false);
                  }).catch(() => {
                    isTransitioningRef.current = false;
                    setIsPlaying(false);
                    setIsBuffering(false);
                  });
                }
              };
              audio.addEventListener('canplay', onReady, { once: true });
              return;
            }
            isTransitioningRef.current = false;
            setIsPlaying(false);
            setIsBuffering(false);
            setPlaybackError('Toca Play para iniciar la reproducción.');
          });
      }
    };

    attemptPlay();

    const updatedRecent = pushRecentlyPlayedId(track.id);
    setRecentlyPlayedIds(updatedRecent);
  }, [syncMediaSessionMetadata]);

  const playTrack = useCallback(
    (track, contextTracks = null, startIndex = -1, { forceShuffle = false } = {}) => {
      if (!track) return;
      const list = Array.isArray(contextTracks) && contextTracks.length > 0 ? contextTracks : [track];
      setOriginalQueue(list);

      const useShuffle = forceShuffle || stateRef.current.shuffle;
      if (forceShuffle) {
        setShuffle(true);
      }

      const myId = deviceInfoRef.current.deviceId;
      const target = targetDeviceRef.current;
      const resolvedTargetId =
        target?.deviceId ||
        stateRef.current.activeDeviceId ||
        myId;
      const resolvedTargetName =
        target?.deviceName ||
        (resolvedTargetId !== myId ? stateRef.current.activeDeviceName : deviceInfoRef.current.deviceName);
      const isTargetingRemote = Boolean(resolvedTargetId && resolvedTargetId !== myId);

      let nextQueue = list;
      let nextIdx = 0;
      let chosen = track;

      if (useShuffle && list.length > 1) {
        const rest = list.filter((t) => t.id !== track.id);
        nextQueue = [track, ...fisherYatesShuffle(rest)];
        nextIdx = 0;
        chosen = track;
      } else {
        nextIdx = startIndex >= 0 ? startIndex : Math.max(0, list.findIndex((t) => t.id === track.id));
        chosen = list[nextIdx] || track;
      }

      stateRef.current.queue = nextQueue;
      stateRef.current.currentIndex = nextIdx;
      stateRef.current.currentTrack = chosen;
      stateRef.current.currentTime = 0;
      stateRef.current.duration = chosen.duration || 0;
      setQueue(nextQueue);
      setCurrentIndex(nextIdx);
      setCurrentTime(0);
      setDuration(chosen.duration || 0);

      if (isTargetingRemote) {
        shouldBePlayingRef.current = false;
        isTransitioningRef.current = false;
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
        }
        stateRef.current.activeDeviceId = resolvedTargetId;
        stateRef.current.activeDeviceName = resolvedTargetName;
        stateRef.current.isPlaying = true;
        setActiveDeviceId(resolvedTargetId);
        setActiveDeviceName(resolvedTargetName);
        if (!target?.deviceId) {
          setTargetDeviceState({ deviceId: resolvedTargetId, deviceName: resolvedTargetName });
        }
        setIsPlaying(true);
        pushPlaybackState({
          queue: nextQueue,
          currentIndex: nextIdx,
          currentTrack: chosen,
          is_playing: true,
          position_seconds: 0,
          duration_seconds: chosen.duration || 0,
          shuffle: useShuffle,
          active_device_id: resolvedTargetId,
          active_device_name: resolvedTargetName
        });
      } else {
        loadAndPlayTrack(chosen);
        prewarmNextTrack(nextQueue, nextIdx, stateRef.current.repeat);
        pushPlaybackState(
          {
            queue: nextQueue,
            currentIndex: nextIdx,
            currentTrack: chosen,
            is_playing: true,
            position_seconds: 0,
            duration_seconds: chosen.duration || 0,
            shuffle: useShuffle
          },
          { takeOver: true }
        );
      }
    },
    [loadAndPlayTrack, prewarmNextTrack, pushPlaybackState]
  );

  const playContextShuffled = useCallback(
    (contextTracks) => {
      if (!Array.isArray(contextTracks) || contextTracks.length === 0) return;
      const shuffled = fisherYatesShuffle(contextTracks);
      const myId = deviceInfoRef.current.deviceId;
      const target = targetDeviceRef.current;
      const resolvedTargetId =
        target?.deviceId ||
        stateRef.current.activeDeviceId ||
        myId;
      const resolvedTargetName =
        target?.deviceName ||
        (resolvedTargetId !== myId ? stateRef.current.activeDeviceName : deviceInfoRef.current.deviceName);
      const isTargetingRemote = Boolean(resolvedTargetId && resolvedTargetId !== myId);

      stateRef.current.queue = shuffled;
      stateRef.current.currentIndex = 0;
      stateRef.current.currentTrack = shuffled[0];
      stateRef.current.currentTime = 0;
      stateRef.current.duration = shuffled[0]?.duration || 0;
      setOriginalQueue(contextTracks);
      setShuffle(true);
      setQueue(shuffled);
      setCurrentIndex(0);
      setCurrentTime(0);
      setDuration(shuffled[0]?.duration || 0);

      if (isTargetingRemote) {
        shouldBePlayingRef.current = false;
        isTransitioningRef.current = false;
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
        }
        stateRef.current.activeDeviceId = resolvedTargetId;
        stateRef.current.activeDeviceName = resolvedTargetName;
        stateRef.current.isPlaying = true;
        setActiveDeviceId(resolvedTargetId);
        setActiveDeviceName(resolvedTargetName);
        if (!target?.deviceId) {
          setTargetDeviceState({ deviceId: resolvedTargetId, deviceName: resolvedTargetName });
        }
        setIsPlaying(true);
        pushPlaybackState({
          queue: shuffled,
          currentIndex: 0,
          currentTrack: shuffled[0],
          is_playing: true,
          position_seconds: 0,
          duration_seconds: shuffled[0]?.duration || 0,
          shuffle: true,
          active_device_id: resolvedTargetId,
          active_device_name: resolvedTargetName
        });
      } else {
        loadAndPlayTrack(shuffled[0]);
        prewarmNextTrack(shuffled, 0, stateRef.current.repeat);
        pushPlaybackState(
          {
            queue: shuffled,
            currentIndex: 0,
            currentTrack: shuffled[0],
            is_playing: true,
            position_seconds: 0,
            duration_seconds: shuffled[0]?.duration || 0,
            shuffle: true
          },
          { takeOver: true }
        );
      }
    },
    [loadAndPlayTrack, prewarmNextTrack, pushPlaybackState]
  );

  const playQueueIndex = useCallback(
    (idx) => {
      const q = stateRef.current.queue;
      if (idx < 0 || idx >= q.length) return;
      const chosen = q[idx];
      const myId = deviceInfoRef.current.deviceId;
      const target = targetDeviceRef.current;
      const resolvedTargetId =
        target?.deviceId ||
        stateRef.current.activeDeviceId ||
        myId;
      const resolvedTargetName =
        target?.deviceName ||
        (resolvedTargetId !== myId ? stateRef.current.activeDeviceName : deviceInfoRef.current.deviceName);
      const isTargetingRemote = Boolean(resolvedTargetId && resolvedTargetId !== myId);

      stateRef.current.currentIndex = idx;
      stateRef.current.currentTrack = chosen;
      stateRef.current.currentTime = 0;
      stateRef.current.duration = chosen?.duration || 0;
      setCurrentIndex(idx);
      setCurrentTime(0);
      setDuration(chosen?.duration || 0);

      if (isTargetingRemote) {
        shouldBePlayingRef.current = false;
        isTransitioningRef.current = false;
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
        }
        stateRef.current.activeDeviceId = resolvedTargetId;
        stateRef.current.activeDeviceName = resolvedTargetName;
        stateRef.current.isPlaying = true;
        setActiveDeviceId(resolvedTargetId);
        setActiveDeviceName(resolvedTargetName);
        if (!target?.deviceId) {
          setTargetDeviceState({ deviceId: resolvedTargetId, deviceName: resolvedTargetName });
        }
        setIsPlaying(true);
        pushPlaybackState({
          queue: q,
          currentIndex: idx,
          currentTrack: chosen,
          is_playing: true,
          position_seconds: 0,
          duration_seconds: chosen?.duration || 0,
          active_device_id: resolvedTargetId,
          active_device_name: resolvedTargetName
        });
      } else {
        loadAndPlayTrack(chosen);
        prewarmNextTrack(q, idx, stateRef.current.repeat);
        pushPlaybackState(
          {
            queue: q,
            currentIndex: idx,
            currentTrack: chosen,
            is_playing: true,
            position_seconds: 0,
            duration_seconds: chosen?.duration || 0
          },
          { takeOver: true }
        );
      }
    },
    [loadAndPlayTrack, prewarmNextTrack, pushPlaybackState]
  );

  const transferPlaybackHere = useCallback(() => {
    setTargetDeviceState(null);
    const track = stateRef.current.currentTrack;
    const audio = audioRef.current;
    if (!track || !audio) return;
    const targetPos = stateRef.current.currentTime || 0;
    shouldBePlayingRef.current = true;
    isTransitioningRef.current = true;
    syncMediaSessionMetadata(track);

    const startFromPos = () => {
      if (targetPos > 0.5 && Number.isFinite(audio.duration) && targetPos < audio.duration - 0.5) {
        try {
          audio.currentTime = targetPos;
        } catch {
          // Ignore
        }
      }
      audio.play().then(() => {
        isTransitioningRef.current = false;
        setIsPlaying(true);
        setIsBuffering(false);
        pushPlaybackState({ is_playing: true, position_seconds: targetPos }, { takeOver: true });
      }).catch(() => {
        isTransitioningRef.current = false;
      });
    };

    if (track.streamUrl && audio.src !== track.streamUrl) {
      audio.src = track.streamUrl;
      audio.load();
    }
    if (audio.readyState >= 1) {
      startFromPos();
    } else {
      audio.addEventListener('loadedmetadata', startFromPos, { once: true });
    }
  }, [pushPlaybackState, syncMediaSessionMetadata]);

  const setTargetDevice = useCallback(
    (device) => {
      const myId = deviceInfoRef.current.deviceId;
      const myName = deviceInfoRef.current.deviceName;
      if (!device || device.device_id === myId || device.deviceId === myId) {
        setTargetDeviceState({ deviceId: myId, deviceName: myName });
        if (stateRef.current.currentTrack) {
          transferPlaybackHere();
        }
        return;
      }

      const nextId = device.device_id || device.deviceId;
      const nextName = device.device_name || device.deviceName || 'Otro dispositivo';
      setTargetDeviceState({ deviceId: nextId, deviceName: nextName });

      // Pause local audio if it was playing here and transfer to the selected device
      if (audioRef.current && !audioRef.current.paused) {
        shouldBePlayingRef.current = false;
        audioRef.current.pause();
      }
      stateRef.current.activeDeviceId = nextId;
      stateRef.current.activeDeviceName = nextName;
      setActiveDeviceId(nextId);
      setActiveDeviceName(nextName);

      if (stateRef.current.currentTrack) {
        pushPlaybackState({
          active_device_id: nextId,
          active_device_name: nextName,
          is_playing: stateRef.current.isPlaying,
          position_seconds: stateRef.current.currentTime || 0
        });
      }
    },
    [pushPlaybackState, transferPlaybackHere]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    const track = stateRef.current.currentTrack;
    if (!audio || !track) return;

    const myId = deviceInfoRef.current.deviceId;
    const resolvedTargetId =
      targetDeviceRef.current?.deviceId ||
      stateRef.current.activeDeviceId ||
      myId;
    const resolvedTargetName =
      targetDeviceRef.current?.deviceName ||
      (resolvedTargetId !== myId ? stateRef.current.activeDeviceName : deviceInfoRef.current.deviceName);
    const isRemoteActive = Boolean(resolvedTargetId && resolvedTargetId !== myId);

    // Remote control mode: another device owns audio output — never steal playback on Play/Pause
    if (isRemoteActive) {
      const nextPlaying = !stateRef.current.isPlaying;
      stateRef.current.isPlaying = nextPlaying;
      setIsPlaying(nextPlaying);
      pushPlaybackState({
        is_playing: nextPlaying,
        active_device_id: resolvedTargetId,
        active_device_name: resolvedTargetName
      });
      return;
    }

    if (audio.paused) {
      shouldBePlayingRef.current = true;
      if (!audio.src && track.streamUrl) {
        audio.src = track.streamUrl;
        audio.load();
      }
      const resumePos = stateRef.current.currentTime || 0;
      if (audio.currentTime < 0.5 && resumePos > 1 && Number.isFinite(audio.duration) && resumePos < audio.duration - 0.5) {
        try {
          audio.currentTime = resumePos;
        } catch {
          // Ignore
        }
      }
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          setIsPlaying(true);
          setPlaybackError('');
          pushPlaybackState({ is_playing: true, position_seconds: audio.currentTime || 0 }, { takeOver: true });
        }).catch(() => {
          setIsPlaying(false);
        });
      }
    } else {
      shouldBePlayingRef.current = false;
      isTransitioningRef.current = false;
      audio.pause();
      setIsPlaying(false);
      pushPlaybackState({ is_playing: false, position_seconds: audio.currentTime || 0 });
    }
  }, [pushPlaybackState]);

  const seekTo = useCallback((seconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = Math.max(0, Math.min(Number(seconds) || 0, audio.duration || stateRef.current.currentTrack?.duration || 0));
    const myId = deviceInfoRef.current.deviceId;
    const isRemoteActive = Boolean(stateRef.current.activeDeviceId && stateRef.current.activeDeviceId !== myId);

    if (!isRemoteActive) {
      audio.currentTime = target;
    }
    stateRef.current.currentTime = target;
    setCurrentTime(target);
    pushPlaybackState({ position_seconds: target });
  }, [pushPlaybackState]);

  const nextTrack = useCallback(
    (isAutoEnd = false) => {
      const { queue: q, currentIndex: idx, repeat: rep, activeDeviceId: actId } = stateRef.current;
      if (!q.length) return;

      const myId = deviceInfoRef.current.deviceId;
      const isRemoteActive = Boolean(actId && actId !== myId);

      if (isAutoEnd && rep === 'one' && !isRemoteActive) {
        const audio = audioRef.current;
        if (audio) {
          isTransitioningRef.current = true;
          shouldBePlayingRef.current = true;
          audio.currentTime = 0;
          audio.play().then(() => {
            isTransitioningRef.current = false;
            setIsPlaying(true);
            pushPlaybackState({ is_playing: true, position_seconds: 0 });
          }).catch(() => {
            isTransitioningRef.current = false;
          });
        }
        return;
      }

      if (idx + 1 < q.length) {
        const nextIdx = idx + 1;
        const nextItem = q[nextIdx];
        stateRef.current.currentIndex = nextIdx;
        stateRef.current.currentTrack = nextItem;
        stateRef.current.currentTime = 0;
        setCurrentIndex(nextIdx);
        setCurrentTime(0);
        if (!isRemoteActive) {
          loadAndPlayTrack(nextItem);
          prewarmNextTrack(q, nextIdx, rep);
        } else {
          setIsPlaying(true);
          setDuration(nextItem.duration || 0);
        }
        pushPlaybackState({
          currentIndex: nextIdx,
          currentTrack: nextItem,
          is_playing: true,
          position_seconds: 0,
          duration_seconds: nextItem.duration || 0
        });
      } else if (rep === 'all') {
        const firstItem = q[0];
        stateRef.current.currentIndex = 0;
        stateRef.current.currentTrack = firstItem;
        stateRef.current.currentTime = 0;
        setCurrentIndex(0);
        setCurrentTime(0);
        if (!isRemoteActive) {
          loadAndPlayTrack(firstItem);
          prewarmNextTrack(q, 0, rep);
        } else {
          setIsPlaying(true);
          setDuration(firstItem.duration || 0);
        }
        pushPlaybackState({
          currentIndex: 0,
          currentTrack: firstItem,
          is_playing: true,
          position_seconds: 0,
          duration_seconds: firstItem.duration || 0
        });
      } else {
        shouldBePlayingRef.current = false;
        isTransitioningRef.current = false;
        const audio = audioRef.current;
        if (audio && !isRemoteActive) audio.pause();
        setIsPlaying(false);
        pushPlaybackState({ is_playing: false });
      }
    },
    [loadAndPlayTrack, prewarmNextTrack, pushPlaybackState]
  );

  const prevTrack = useCallback(() => {
    const audio = audioRef.current;
    const { queue: q, currentIndex: idx, repeat: rep, activeDeviceId: actId, currentTime: curTime } = stateRef.current;
    if (!q.length) return;

    const myId = deviceInfoRef.current.deviceId;
    const isRemoteActive = Boolean(actId && actId !== myId);

    // Spotify behavior: if more than 3 seconds in, restart current track
    if ((isRemoteActive ? curTime : audio?.currentTime || 0) > 3) {
      if (audio && !isRemoteActive) audio.currentTime = 0;
      stateRef.current.currentTime = 0;
      setCurrentTime(0);
      pushPlaybackState({ position_seconds: 0 });
      return;
    }

    if (idx > 0) {
      const prevIdx = idx - 1;
      const prevItem = q[prevIdx];
      stateRef.current.currentIndex = prevIdx;
      stateRef.current.currentTrack = prevItem;
      stateRef.current.currentTime = 0;
      setCurrentIndex(prevIdx);
      setCurrentTime(0);
      if (!isRemoteActive) {
        loadAndPlayTrack(prevItem);
        prewarmNextTrack(q, prevIdx, rep);
      } else {
        setIsPlaying(true);
        setDuration(prevItem.duration || 0);
      }
      pushPlaybackState({
        currentIndex: prevIdx,
        currentTrack: prevItem,
        is_playing: true,
        position_seconds: 0,
        duration_seconds: prevItem.duration || 0
      });
    } else if (rep === 'all') {
      const lastIdx = q.length - 1;
      const lastItem = q[lastIdx];
      stateRef.current.currentIndex = lastIdx;
      stateRef.current.currentTrack = lastItem;
      stateRef.current.currentTime = 0;
      setCurrentIndex(lastIdx);
      setCurrentTime(0);
      if (!isRemoteActive) {
        loadAndPlayTrack(lastItem);
        prewarmNextTrack(q, lastIdx, rep);
      } else {
        setIsPlaying(true);
        setDuration(lastItem.duration || 0);
      }
      pushPlaybackState({
        currentIndex: lastIdx,
        currentTrack: lastItem,
        is_playing: true,
        position_seconds: 0,
        duration_seconds: lastItem.duration || 0
      });
    } else {
      if (audio && !isRemoteActive) audio.currentTime = 0;
      stateRef.current.currentTime = 0;
      setCurrentTime(0);
      pushPlaybackState({ position_seconds: 0 });
    }
  }, [loadAndPlayTrack, prewarmNextTrack, pushPlaybackState]);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const nextShuffle = !prev;
      const current = stateRef.current.currentTrack;
      if (!current) {
        pushPlaybackState({ shuffle: nextShuffle });
        return nextShuffle;
      }

      if (nextShuffle) {
        const rest = originalQueue.filter((t) => t.id !== current.id);
        const shuffled = [current, ...fisherYatesShuffle(rest)];
        setQueue(shuffled);
        setCurrentIndex(0);
        pushPlaybackState({ shuffle: true, queue: shuffled, currentIndex: 0 });
      } else {
        const restored = originalQueue.length > 0 ? originalQueue : stateRef.current.queue;
        const idx = Math.max(0, restored.findIndex((t) => t.id === current.id));
        setQueue(restored);
        setCurrentIndex(idx);
        pushPlaybackState({ shuffle: false, queue: restored, currentIndex: idx });
      }
      return nextShuffle;
    });
  }, [originalQueue, pushPlaybackState]);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => {
      const next = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      pushPlaybackState({ repeat_mode: next });
      return next;
    });
  }, [pushPlaybackState]);

  // --- Modo HQ temporal helpers ---
  const cleanupHqExcept = useCallback((keepIds = []) => {
    const keepSet = new Set(keepIds.filter(Boolean));
    for (const [tId, info] of hqTempMapRef.current.entries()) {
      if (!keepSet.has(tId)) {
        hqTempMapRef.current.delete(tId);
        if (info?.hqId) {
          deleteHqTempFile(info.hqId);
        }
      }
    }
  }, []);

  const ensureTrackHq = useCallback(async (track, { swapIfCurrent = false } = {}) => {
    if (!hqModeRef.current || !track || !track.id) return null;
    if (getTrackFormat(track).isFlac) {
      if (stateRef.current.currentTrack?.id === track.id) {
        setHqStatus({
          status: 'native',
          trackId: track.id,
          hqId: null,
          filename: track.fileName || '',
          sizeFormatted: track.sizeFormatted || '',
          error: ''
        });
      }
      return null;
    }

    const cached = hqTempMapRef.current.get(track.id);
    if (cached?.streamUrl) {
      if (swapIfCurrent && stateRef.current.currentTrack?.id === track.id) {
        const audio = audioRef.current;
        if (audio && audio.src !== cached.streamUrl) {
          const savedTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
          const shouldResume = shouldBePlayingRef.current || !audio.paused;
          audio.src = cached.streamUrl;
          audio.load();
          const restore = () => {
            if (savedTime > 0.5 && Number.isFinite(audio.duration) && savedTime < audio.duration - 0.5) {
              try { audio.currentTime = savedTime; } catch { /* ignore */ }
            }
            if (shouldResume) audio.play().catch(() => {});
          };
          if (audio.readyState >= 1) restore();
          else audio.addEventListener('loadedmetadata', restore, { once: true });
        }
        setHqStatus({
          status: 'ready',
          trackId: track.id,
          hqId: cached.hqId,
          filename: cached.filename || '',
          sizeFormatted: cached.sizeFormatted || '',
          error: ''
        });
      }
      return cached;
    }

    if (hqInFlightRef.current.has(track.id)) return null;
    hqInFlightRef.current.add(track.id);

    if (stateRef.current.currentTrack?.id === track.id) {
      setHqStatus({
        status: 'loading',
        trackId: track.id,
        hqId: null,
        filename: '',
        sizeFormatted: '',
        error: ''
      });
    }

    try {
      const baseUrl = getActiveMediaBaseUrl();
      const query = `${track.artist && track.artist !== 'Artista desconocido' ? `${track.artist} ` : ''}${track.title || ''}`.trim();
      const res = await prepareHqTrack({ query, trackId: track.id, baseUrl });
      if (!res?.ok || !res?.streamUrl) {
        throw new Error('No se encontró FLAC.');
      }

      const fullStreamUrl = res.streamUrl.startsWith('http')
        ? res.streamUrl
        : `${baseUrl.replace(/\/+$/, '')}${res.streamUrl}`;

      // If user turned off HQ mode or skipped past this track while downloading, delete immediately
      const curId = stateRef.current.currentTrack?.id;
      const nextItem = stateRef.current.queue?.[stateRef.current.currentIndex + 1];
      const stillNeeded = track.id === curId || track.id === nextItem?.id;
      if (!hqModeRef.current || !stillNeeded) {
        deleteHqTempFile(res.hqId, { baseUrl });
        return null;
      }

      const entry = {
        hqId: res.hqId,
        streamUrl: fullStreamUrl,
        filename: res.filename || '',
        sizeFormatted: res.sizeFormatted || ''
      };
      hqTempMapRef.current.set(track.id, entry);

      // Keep strictly current + next track in temp storage
      cleanupHqExcept([curId, nextItem?.id]);

      if (swapIfCurrent && stateRef.current.currentTrack?.id === track.id) {
        const audio = audioRef.current;
        if (audio && audio.src !== fullStreamUrl) {
          const savedTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
          const shouldResume = shouldBePlayingRef.current || !audio.paused;
          audio.src = fullStreamUrl;
          audio.load();
          const restore = () => {
            if (savedTime > 0.5 && Number.isFinite(audio.duration) && savedTime < audio.duration - 0.5) {
              try { audio.currentTime = savedTime; } catch { /* ignore */ }
            }
            if (shouldResume) audio.play().catch(() => {});
          };
          if (audio.readyState >= 1) restore();
          else audio.addEventListener('loadedmetadata', restore, { once: true });
        }
        setHqStatus({
          status: 'ready',
          trackId: track.id,
          hqId: res.hqId,
          filename: entry.filename,
          sizeFormatted: entry.sizeFormatted,
          error: ''
        });
      }

      return entry;
    } catch (err) {
      if (stateRef.current.currentTrack?.id === track.id) {
        setHqStatus({
          status: 'error',
          trackId: track.id,
          hqId: null,
          filename: '',
          sizeFormatted: '',
          error: err?.message || 'FLAC no disponible'
        });
      }
      return null;
    } finally {
      hqInFlightRef.current.delete(track.id);
    }
  }, [cleanupHqExcept]);

  const toggleHqMode = useCallback((nextVal) => {
    setHqMode((prev) => {
      const enabled = typeof nextVal === 'boolean' ? nextVal : !prev;
      hqModeRef.current = enabled;
      if (!enabled) {
        hqTempMapRef.current.clear();
        clearAllHqTempFiles();
        setHqStatus({ status: 'idle', trackId: null, hqId: null, filename: '', sizeFormatted: '', error: '' });
        // Restore normal stream if currently playing temp HQ URL
        const cur = stateRef.current.currentTrack;
        const audio = audioRef.current;
        if (cur?.streamUrl && audio && audio.src.includes('/api/soulseek/hq-stream/')) {
          const savedTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
          const shouldResume = shouldBePlayingRef.current || !audio.paused;
          audio.src = cur.streamUrl;
          audio.load();
          const restore = () => {
            if (savedTime > 0.5 && Number.isFinite(audio.duration) && savedTime < audio.duration - 0.5) {
              try { audio.currentTime = savedTime; } catch { /* ignore */ }
            }
            if (shouldResume) audio.play().catch(() => {});
          };
          if (audio.readyState >= 1) restore();
          else audio.addEventListener('loadedmetadata', restore, { once: true });
        }
      }
      return enabled;
    });
  }, []);

  // When HQ mode is ON and track/index changes, prepare current & pre-prepare next track, and delete old temps
  useEffect(() => {
    if (!hqMode || !currentTrack) return;
    const nextItem = currentIndex >= 0 && currentIndex + 1 < queue.length ? queue[currentIndex + 1] : null;
    cleanupHqExcept([currentTrack.id, nextItem?.id]);
    ensureTrackHq(currentTrack, { swapIfCurrent: true });
    if (nextItem && !getTrackFormat(nextItem).isFlac) {
      ensureTrackHq(nextItem, { swapIfCurrent: false });
    }
  }, [hqMode, currentTrack?.id, currentIndex, queue, cleanupHqExcept, ensureTrackHq]);

  // Delete temp HQ files on page unload so disk stays clean
  useEffect(() => {
    const onBeforeUnload = () => {
      for (const info of hqTempMapRef.current.values()) {
        if (info?.hqId) sendHqDeleteBeacon(info.hqId);
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const addToQueue = useCallback((trackOrTracks) => {
    const items = Array.isArray(trackOrTracks) ? trackOrTracks : [trackOrTracks];
    if (!items.length) return;

    setQueue((prev) => {
      if (prev.length === 0) {
        setOriginalQueue(items);
        setCurrentIndex(0);
        setTimeout(() => loadAndPlayTrack(items[0]), 0);
        return items;
      }
      return [...prev, ...items];
    });
    setOriginalQueue((prev) => (prev.length === 0 ? items : [...prev, ...items]));
  }, [loadAndPlayTrack]);

  const insertIntoQueue = useCallback((trackOrTracks, insertAtIndex) => {
    const items = (Array.isArray(trackOrTracks) ? trackOrTracks : [trackOrTracks]).filter(Boolean);
    if (!items.length) return;

    setQueue((prev) => {
      if (prev.length === 0) {
        setOriginalQueue(items);
        setCurrentIndex(0);
        setTimeout(() => loadAndPlayTrack(items[0]), 0);
        return items;
      }
      const clampedIdx = Math.max(0, Math.min(prev.length, insertAtIndex));
      const next = [...prev];
      next.splice(clampedIdx, 0, ...items);
      if (clampedIdx <= stateRef.current.currentIndex) {
        setCurrentIndex((c) => c + items.length);
      }
      return next;
    });
    setOriginalQueue((prev) => {
      if (prev.length === 0) return items;
      const clampedIdx = Math.max(0, Math.min(prev.length, insertAtIndex));
      const next = [...prev];
      next.splice(clampedIdx, 0, ...items);
      return next;
    });
  }, [loadAndPlayTrack]);

  const moveQueueItem = useCallback((fromIndex, toIndex) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
    setQueue((prev) => {
      if (fromIndex >= prev.length || toIndex >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);

      const curIdx = stateRef.current.currentIndex;
      if (fromIndex === curIdx) {
        setCurrentIndex(toIndex);
      } else if (fromIndex < curIdx && toIndex >= curIdx) {
        setCurrentIndex((c) => Math.max(0, c - 1));
      } else if (fromIndex > curIdx && toIndex <= curIdx) {
        setCurrentIndex((c) => c + 1);
      }
      return next;
    });
  }, []);

  const removeFromQueue = useCallback((indexToRemove) => {
    setQueue((prev) => {
      if (indexToRemove < 0 || indexToRemove >= prev.length) return prev;
      const next = prev.filter((_, i) => i !== indexToRemove);
      if (indexToRemove < stateRef.current.currentIndex) {
        setCurrentIndex((c) => Math.max(0, c - 1));
      } else if (indexToRemove === stateRef.current.currentIndex) {
        if (next.length === 0) {
          setCurrentIndex(-1);
          setIsPlaying(false);
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.src = '';
          }
        } else {
          const nextIdx = Math.min(indexToRemove, next.length - 1);
          setCurrentIndex(nextIdx);
          setTimeout(() => loadAndPlayTrack(next[nextIdx]), 0);
        }
      }
      return next;
    });
  }, [loadAndPlayTrack]);

  const clearUpcomingQueue = useCallback(() => {
    const cur = stateRef.current.currentTrack;
    if (!cur) {
      setQueue([]);
      setOriginalQueue([]);
      setCurrentIndex(-1);
      return;
    }
    setQueue([cur]);
    setOriginalQueue([cur]);
    setCurrentIndex(0);
  }, []);

  // --- Favorites ("Me Gusta") ---
  const favoritesSet = useMemo(() => new Set(favorites), [favorites]);

  const isFavorite = useCallback((trackId) => favoritesSet.has(trackId), [favoritesSet]);

  const toggleFavorite = useCallback((trackId) => {
    if (!trackId) return;
    setFavorites((prev) => {
      const exists = prev.includes(trackId);
      const next = exists ? prev.filter((id) => id !== trackId) : [trackId, ...prev];
      saveLocalFavorites(next);
      setFavoriteRemote(trackId, !exists);
      return next;
    });
  }, []);

  // --- Playlists ---
  const createPlaylist = useCallback((name, description = '', initialTrackIds = []) => {
    const trimmed = (name || '').trim();
    if (!trimmed) return null;
    const now = new Date().toISOString();
    const id = `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const trackIds = Array.from(new Set(initialTrackIds));
    const newPl = {
      id,
      name: trimmed,
      description: (description || '').trim(),
      trackIds,
      items: reconcilePlaylistItems(id, trackIds, []),
      createdAt: now,
      updatedAt: now
    };
    setPlaylists((prev) => {
      const next = [newPl, ...prev];
      saveLocalPlaylists(next);
      return next;
    });
    upsertPlaylistRemote(newPl);
    return newPl;
  }, []);

  const updatePlaylist = useCallback((playlistId, updates) => {
    setPlaylists((prev) => {
      let updatedItem = null;
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        updatedItem = {
          ...pl,
          ...updates,
          updatedAt: new Date().toISOString()
        };
        return updatedItem;
      });
      saveLocalPlaylists(next);
      if (updatedItem) upsertPlaylistRemote(updatedItem);
      return next;
    });
  }, []);

  const deletePlaylist = useCallback((playlistId) => {
    setPlaylists((prev) => {
      const next = prev.filter((pl) => pl.id !== playlistId);
      saveLocalPlaylists(next);
      return next;
    });
    deletePlaylistRemote(playlistId);
  }, []);

  const addTracksToPlaylist = useCallback((playlistId, trackIds) => {
    const ids = Array.isArray(trackIds) ? trackIds : [trackIds];
    if (!ids.length) return;
    setPlaylists((prev) => {
      let updatedItem = null;
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const existing = new Set(pl.trackIds || []);
        const merged = [...(pl.trackIds || [])];
        for (const id of ids) {
          if (id && !existing.has(id)) {
            existing.add(id);
            merged.push(id);
          }
        }
        updatedItem = {
          ...pl,
          trackIds: merged,
          updatedAt: new Date().toISOString()
        };
        return updatedItem;
      });
      saveLocalPlaylists(next);
      if (updatedItem) upsertPlaylistRemote(updatedItem);
      return next;
    });
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId, trackId) => {
    setPlaylists((prev) => {
      let updatedItem = null;
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        updatedItem = {
          ...pl,
          trackIds: (pl.trackIds || []).filter((id) => id !== trackId),
          updatedAt: new Date().toISOString()
        };
        return updatedItem;
      });
      saveLocalPlaylists(next);
      if (updatedItem) upsertPlaylistRemote(updatedItem);
      return next;
    });
  }, []);

  const moveTrackInPlaylist = useCallback((playlistId, fromIndex, toIndex) => {
    setPlaylists((prev) => {
      let updatedItem = null;
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const arr = [...(pl.trackIds || [])];
        if (fromIndex < 0 || toIndex < 0 || fromIndex >= arr.length || toIndex >= arr.length) {
          return pl;
        }
        const [moved] = arr.splice(fromIndex, 1);
        arr.splice(toIndex, 0, moved);
        updatedItem = {
          ...pl,
          trackIds: arr,
          updatedAt: new Date().toISOString()
        };
        return updatedItem;
      });
      saveLocalPlaylists(next);
      if (updatedItem) upsertPlaylistRemote(updatedItem);
      return next;
    });
  }, []);

  /**
   * Atomic optimistic playlist mutations (`addItems`, `moveItems`, `removeItems`)
   * operating on dual-identity items `{ id, uri, uid, type }`.
   */
  const commitPlaylistItems = useCallback(
    async (playlistId, transformItemsFn, { onError } = {}) => {
      let previousSnapshot = null;
      let updatedPlaylist = null;

      setPlaylists((prev) => {
        previousSnapshot = prev;
        const next = prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const currentItems =
            Array.isArray(pl.items) && pl.items.length === (pl.trackIds || []).length
              ? pl.items
              : reconcilePlaylistItems(pl.id, pl.trackIds || [], pl.items || []);
          const nextItems = transformItemsFn(currentItems);
          updatedPlaylist = {
            ...pl,
            items: nextItems,
            trackIds: nextItems.map((it) => it.id),
            updatedAt: new Date().toISOString()
          };
          return updatedPlaylist;
        });
        saveLocalPlaylists(next);
        return next;
      });

      if (updatedPlaylist && playlistsSynced) {
        const ok = await upsertPlaylistRemote(updatedPlaylist);
        if (!ok && previousSnapshot) {
          setPlaylists(previousSnapshot);
          saveLocalPlaylists(previousSnapshot);
          onError?.('No se pudo sincronizar la playlist. Cambios revertidos.');
        }
      }
    },
    [playlistsSynced]
  );

  const addItems = useCallback(
    (playlistId, rawItems, { after = 'end', beforeUid = null, afterUid = null, onError } = {}) => {
      const list = Array.isArray(rawItems) ? rawItems : [rawItems];
      const resolved = list
        .map((r) => resolveListItem(r, { type: 'track', contextId: playlistId }))
        .filter((it) => it && it.id);
      if (!resolved.length) return;

      commitPlaylistItems(
        playlistId,
        (currentItems) => {
          const arr = [...currentItems];
          if (beforeUid) {
            const idx = arr.findIndex((it) => it.uid === beforeUid);
            if (idx !== -1) {
              arr.splice(idx, 0, ...resolved);
              return arr;
            }
          }
          if (afterUid) {
            const idx = arr.findIndex((it) => it.uid === afterUid);
            if (idx !== -1) {
              arr.splice(idx + 1, 0, ...resolved);
              return arr;
            }
          }
          if (after === 'start') {
            return [...resolved, ...arr];
          }
          return [...arr, ...resolved];
        },
        { onError }
      );
    },
    [commitPlaylistItems]
  );

  const moveItems = useCallback(
    (playlistId, sourceUids, targetUid, position = 'BEFORE', { onError } = {}) => {
      const uids = Array.isArray(sourceUids) ? sourceUids : [sourceUids];
      if (!uids.length || !targetUid || uids.includes(targetUid)) return;
      const uidSet = new Set(uids);

      commitPlaylistItems(
        playlistId,
        (currentItems) => {
          const moving = currentItems.filter((it) => uidSet.has(it.uid));
          if (!moving.length) return currentItems;
          const remaining = currentItems.filter((it) => !uidSet.has(it.uid));
          const targetIdx = remaining.findIndex((it) => it.uid === targetUid);
          if (targetIdx === -1) return currentItems;
          const insertAt = position === 'AFTER' ? targetIdx + 1 : targetIdx;
          remaining.splice(insertAt, 0, ...moving);
          return remaining;
        },
        { onError }
      );
    },
    [commitPlaylistItems]
  );

  const removeItems = useCallback(
    (playlistId, uids, { onError } = {}) => {
      const list = Array.isArray(uids) ? uids : [uids];
      if (!list.length) return;
      const uidSet = new Set(list);
      commitPlaylistItems(
        playlistId,
        (currentItems) => currentItems.filter((it) => !uidSet.has(it.uid)),
        { onError }
      );
    },
    [commitPlaylistItems]
  );

  // --- Media Session API (Mobile Lock Screen, Bluetooth, Car, OS Media Keys) ---
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (!currentTrack) return;

    try {
      const artwork = currentTrack.coverUrl
        ? [
            { src: currentTrack.coverUrl, sizes: '256x256', type: 'image/webp' },
            { src: currentTrack.coverUrl, sizes: '512x512', type: 'image/webp' }
          ]
        : [];

      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.title || 'Sin título',
        artist: currentTrack.artist || 'Artista desconocido',
        album: currentTrack.album || 'Mi Música',
        artwork
      });

      navigator.mediaSession.setActionHandler('play', () => {
        const audio = audioRef.current;
        if (audio && audio.paused) {
          audio.volume = stateRef.current.isMuted ? 0 : stateRef.current.volume;
          audio.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        const audio = audioRef.current;
        if (audio && !audio.paused) audio.pause();
        setIsPlaying(false);
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.currentTime = 0;
        }
        setIsPlaying(false);
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack(false));
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details && typeof details.seekTime === 'number') {
          seekTo(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const audio = audioRef.current;
        if (audio) seekTo(audio.currentTime - (details?.seekOffset || 10));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const audio = audioRef.current;
        if (audio) seekTo(audio.currentTime + (details?.seekOffset || 10));
      });
    } catch {
      // Some browsers partially support MediaSession
    }
  }, [currentTrack, togglePlayPause, prevTrack, nextTrack, seekTo]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore
    }
  }, [isPlaying]);

  // --- Keyboard shortcuts (desktop) ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;

      if (e.code === 'Space') {
        if (stateRef.current.currentTrack) {
          e.preventDefault();
          togglePlayPause();
        }
      } else if (e.code === 'ArrowRight' && e.shiftKey) {
        e.preventDefault();
        nextTrack(false);
      } else if (e.code === 'ArrowLeft' && e.shiftKey) {
        e.preventDefault();
        prevTrack();
      } else if (e.code === 'ArrowRight' && stateRef.current.currentTrack) {
        const audio = audioRef.current;
        if (audio) {
          e.preventDefault();
          seekTo(audio.currentTime + 5);
        }
      } else if (e.code === 'ArrowLeft' && stateRef.current.currentTrack) {
        const audio = audioRef.current;
        if (audio) {
          e.preventDefault();
          seekTo(audio.currentTime - 5);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlayPause, nextTrack, prevTrack, seekTo, toggleMute]);

  // Audio element event handlers
  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTime(audio.currentTime || 0);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
      if ('mediaSession' in navigator && typeof navigator.mediaSession.setPositionState === 'function') {
        try {
          navigator.mediaSession.setPositionState({
            duration: audio.duration,
            playbackRate: audio.playbackRate || 1,
            position: Math.min(audio.currentTime || 0, audio.duration)
          });
        } catch {
          // Ignore invalid state
        }
      }
    }
  };

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    }
    setIsBuffering(false);
  };

  const handleEnded = useCallback(() => {
    const now = Date.now();
    // Guard against duplicate native + React ended events within 600ms
    if (now - lastEndedStampRef.current < 600) return;
    lastEndedStampRef.current = now;
    isTransitioningRef.current = true;
    nextTrack(true);
  }, [nextTrack]);

  // Attach native DOM `ended` listener + `visibilitychange` recovery so track
  // transitions NEVER get dropped when mobile OS throttles React in background.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onNativeEnded = () => {
      handleEnded();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && shouldBePlayingRef.current) {
        if (audio.ended) {
          handleEnded();
        } else if (audio.paused && audio.src && !isTransitioningRef.current) {
          audio.play().catch(() => {});
        }
      }
    };

    audio.addEventListener('ended', onNativeEnded);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      audio.removeEventListener('ended', onNativeEnded);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [handleEnded]);

  // Auto-recovery learned from ProyectoRadio:
  // 1) Ignore transient errors if audio is still playing with valid buffer.
  // 2) If stream drops (e.g. Cloudflare Quick Tunnel rotated), force-rediscover from Supabase
  //    once, rebuild streamUrl, restore currentTime, and resume seamlessly even on mobile!
  const handleAudioError = async () => {
    const audio = audioRef.current;
    const track = stateRef.current.currentTrack;
    if (!audio || !track) return;

    if (!audio.paused && (audio.currentTime > 0 || audio.readyState >= 2)) {
      return;
    }

    const attemptKey = `${track.id}__${audio.src || ''}`;
    if (recoveryAttemptRef.current !== attemptKey && !isRecoveringRef.current) {
      recoveryAttemptRef.current = attemptKey;
      isRecoveringRef.current = true;
      const savedTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      const shouldResume = stateRef.current.isPlaying;

      setIsBuffering(true);
      setPlaybackError('Reconectando con tu servidor de música...');

      try {
        const discovered = await discoverMediaServer({ force: true, verifyHealth: true });
        if (discovered?.online && discovered.baseUrl) {
          const { streamUrl: freshUrl } = buildAudioUrls(track.id, discovered.baseUrl);
          recoveryAttemptRef.current = `${track.id}__${freshUrl}`;
          setPlaybackError('');

          const restoreAndPlay = () => {
            if (savedTime > 1 && Number.isFinite(audio.duration) && savedTime < audio.duration - 1) {
              try {
                audio.currentTime = savedTime;
              } catch {
                // Ignore seek before range ready
              }
            }
            if (shouldResume) {
              audio.play().then(() => {
                setIsPlaying(true);
                setIsBuffering(false);
              }).catch(() => {
                setIsPlaying(false);
                setIsBuffering(false);
              });
            }
          };

          audio.src = freshUrl;
          audio.load();
          if (audio.readyState >= 1) {
            restoreAndPlay();
          } else {
            audio.addEventListener('loadedmetadata', restoreAndPlay, { once: true });
          }
          isRecoveringRef.current = false;
          return;
        }
      } catch {
        // Fall through to offline message
      } finally {
        isRecoveringRef.current = false;
      }
    }

    setIsBuffering(false);
    setIsPlaying(false);
    setPlaybackError('No se pudo conectar con tu servidor de música. Verifica que esté encendido.');
  };

  const value = useMemo(
    () => ({
      queue,
      currentIndex,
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
      playlists,
      playlistsSynced,
      favorites,
      recentlyPlayedIds,
      isQueueOpen,
      setIsQueueOpen,
      isMobilePlayerOpen,
      setIsMobilePlayerOpen,
      activeDeviceId,
      activeDeviceName,
      isCurrentDeviceActive,
      transferPlaybackHere,
      myDeviceInfo: deviceInfoRef.current,
      onlineDevices,
      targetDeviceId: effectiveTargetDeviceId,
      targetDeviceName: effectiveTargetDeviceName,
      setTargetDevice,
      refreshOnlineDevices,
      playTrack,
      playContextShuffled,
      playQueueIndex,
      togglePlayPause,
      seekTo,
      nextTrack,
      prevTrack,
      toggleShuffle,
      cycleRepeat,
      setVolume,
      toggleMute,
      addToQueue,
      insertIntoQueue,
      moveQueueItem,
      removeFromQueue,
      clearUpcomingQueue,
      hqMode,
      hqStatus,
      toggleHqMode,
      isFavorite,
      toggleFavorite,
      createPlaylist,
      updatePlaylist,
      deletePlaylist,
      addTracksToPlaylist,
      removeTrackFromPlaylist,
      moveTrackInPlaylist,
      addItems,
      moveItems,
      removeItems,
      normalizationSettings,
      pendingNormalizationChange,
      isNormalizationSupported,
      isNormalizationOverridden,
      activeGainInfo,
      requestNormalizationChange,
      confirmNormalizationChange,
      cancelNormalizationChange
    }),
    [
      queue,
      currentIndex,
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
      playlists,
      playlistsSynced,
      favorites,
      recentlyPlayedIds,
      isQueueOpen,
      isMobilePlayerOpen,
      activeDeviceId,
      activeDeviceName,
      isCurrentDeviceActive,
      transferPlaybackHere,
      onlineDevices,
      effectiveTargetDeviceId,
      effectiveTargetDeviceName,
      setTargetDevice,
      refreshOnlineDevices,
      playTrack,
      playContextShuffled,
      playQueueIndex,
      togglePlayPause,
      seekTo,
      nextTrack,
      prevTrack,
      toggleShuffle,
      cycleRepeat,
      setVolume,
      toggleMute,
      addToQueue,
      insertIntoQueue,
      moveQueueItem,
      removeFromQueue,
      clearUpcomingQueue,
      hqMode,
      hqStatus,
      toggleHqMode,
      isFavorite,
      toggleFavorite,
      createPlaylist,
      updatePlaylist,
      deletePlaylist,
      addTracksToPlaylist,
      removeTrackFromPlaylist,
      moveTrackInPlaylist,
      addItems,
      moveItems,
      removeItems,
      normalizationSettings,
      pendingNormalizationChange,
      isNormalizationSupported,
      isNormalizationOverridden,
      activeGainInfo,
      requestNormalizationChange,
      confirmNormalizationChange,
      cancelNormalizationChange
    ]
  );

  return (
    <MusicPlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="auto"
        playsInline
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onCanPlay={() => {
          setIsBuffering(false);
          const audio = audioRef.current;
          if (audio && shouldBePlayingRef.current && audio.paused && !audio.ended) {
            audio.play().then(() => {
              isTransitioningRef.current = false;
              setIsPlaying(true);
            }).catch(() => {});
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => {
          isTransitioningRef.current = false;
          setIsPlaying(true);
          setIsBuffering(false);
        }}
        onPause={() => {
          const audio = audioRef.current;
          // CRITICAL FOR MOBILE LOCKED SCREEN:
          // Browsers fire `pause` right before `ended`. Never flip playbackState to 'paused'
          // during track end/transition or Android/iOS will suspend the background audio session!
          if (isTransitioningRef.current || audio?.ended) {
            return;
          }
          setIsPlaying(false);
        }}
        onEnded={handleEnded}
        onError={handleAudioError}
        className="hidden"
      />
      {/* Silent preloader to warm HTTP cache for the next track in queue */}
      <audio
        ref={preloadAudioRef}
        preload="auto"
        muted
        playsInline
        className="hidden"
      />
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer() {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error('useMusicPlayer debe usarse dentro de MusicPlayerProvider');
  }
  return ctx;
}
