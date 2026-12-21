import supabase from '../config/supabaseClient';
import { buildAudioUrls } from './musicMediaServerService';

const PLAYLISTS_KEY = 'pc_radio_music_playlists_v1';
const FAVORITES_KEY = 'pc_radio_music_favorites_v1';
const RECENT_KEY = 'pc_radio_music_recent_v1';
const DEVICE_ID_KEY = 'pc_radio_music_device_id_v1';

let supabasePlaylistsAvailable = null; // null = unknown, true = ok, false = table missing
let supabaseFavoritesAvailable = null;
let supabasePlaybackAvailable = null;
let supabaseDevicesAvailable = null;

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export function getLocalPlaylists() {
  const list = readJsonStorage(PLAYLISTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveLocalPlaylists(playlists) {
  writeJsonStorage(PLAYLISTS_KEY, playlists);
}

export function getLocalFavorites() {
  const list = readJsonStorage(FAVORITES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveLocalFavorites(trackIds) {
  writeJsonStorage(FAVORITES_KEY, trackIds);
}

export function getRecentlyPlayedIds() {
  const list = readJsonStorage(RECENT_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function pushRecentlyPlayedId(trackId, maxItems = 30) {
  if (!trackId) return getRecentlyPlayedIds();
  const prev = getRecentlyPlayedIds().filter((id) => id !== trackId);
  const next = [trackId, ...prev].slice(0, maxItems);
  writeJsonStorage(RECENT_KEY, next);
  return next;
}

/**
 * Loads playlists from Supabase if the table exists; falls back seamlessly to localStorage.
 */
export async function loadPlaylists() {
  const local = getLocalPlaylists();
  if (supabasePlaylistsAvailable === false) {
    return { playlists: local, synced: false };
  }

  try {
    const { data, error } = await supabase
      .from('music_playlists')
      .select('id, name, description, track_ids, created_at, updated_at')
      .order('updated_at', { ascending: false });

    if (error) {
      supabasePlaylistsAvailable = false;
      return { playlists: local, synced: false };
    }

    supabasePlaylistsAvailable = true;
    const remote = (data || []).map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description || '',
      trackIds: Array.isArray(row.track_ids) ? row.track_ids : [],
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));

    // If Supabase is empty but local has playlists, push local up once
    if (remote.length === 0 && local.length > 0) {
      for (const pl of local) {
        await upsertPlaylistRemote(pl);
      }
      return { playlists: local, synced: true };
    }

    saveLocalPlaylists(remote);
    return { playlists: remote, synced: true };
  } catch {
    supabasePlaylistsAvailable = false;
    return { playlists: local, synced: false };
  }
}

export async function upsertPlaylistRemote(playlist) {
  if (supabasePlaylistsAvailable === false) return false;
  try {
    const { error } = await supabase.from('music_playlists').upsert({
      id: playlist.id,
      name: playlist.name,
      description: playlist.description || '',
      track_ids: playlist.trackIds || [],
      created_at: playlist.createdAt || new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    if (error) {
      supabasePlaylistsAvailable = false;
      return false;
    }
    supabasePlaylistsAvailable = true;
    return true;
  } catch {
    supabasePlaylistsAvailable = false;
    return false;
  }
}

export async function deletePlaylistRemote(playlistId) {
  if (supabasePlaylistsAvailable === false) return false;
  try {
    const { error } = await supabase.from('music_playlists').delete().eq('id', playlistId);
    if (error) {
      supabasePlaylistsAvailable = false;
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads favorites ("Me Gusta") from Supabase if the table exists; falls back to localStorage.
 */
export async function loadFavorites() {
  const local = getLocalFavorites();
  if (supabaseFavoritesAvailable === false) {
    return { favorites: local, synced: false };
  }

  try {
    const { data, error } = await supabase
      .from('music_favorites')
      .select('track_id, added_at')
      .order('added_at', { ascending: false });

    if (error) {
      supabaseFavoritesAvailable = false;
      return { favorites: local, synced: false };
    }

    supabaseFavoritesAvailable = true;
    const remoteIds = (data || []).map((row) => row.track_id);

    if (remoteIds.length === 0 && local.length > 0) {
      await supabase
        .from('music_favorites')
        .upsert(local.map((track_id) => ({ track_id })));
      return { favorites: local, synced: true };
    }

    saveLocalFavorites(remoteIds);
    return { favorites: remoteIds, synced: true };
  } catch {
    supabaseFavoritesAvailable = false;
    return { favorites: local, synced: false };
  }
}

export async function setFavoriteRemote(trackId, isFavorite) {
  if (supabaseFavoritesAvailable === false) return false;
  try {
    if (isFavorite) {
      const { error } = await supabase
        .from('music_favorites')
        .upsert({ track_id: trackId, added_at: new Date().toISOString() });
      if (error) {
        supabaseFavoritesAvailable = false;
        return false;
      }
    } else {
      const { error } = await supabase
        .from('music_favorites')
        .delete()
        .eq('track_id', trackId);
      if (error) {
        supabaseFavoritesAvailable = false;
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/* ==================== PLAYBACK STATE SYNC (SPOTIFY CONNECT) ==================== */

export function getPlaybackDeviceInfo() {
  let deviceId = '';
  try {
    deviceId = localStorage.getItem(DEVICE_ID_KEY) || '';
    if (!deviceId) {
      deviceId = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(DEVICE_ID_KEY, deviceId);
    }
  } catch {
    deviceId = `web_${Math.random().toString(36).slice(2, 10)}`;
  }

  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ''));

  return {
    deviceId,
    deviceName: isMobile ? 'Móvil' : 'Web Desktop',
    deviceType: isMobile ? 'mobile' : 'web'
  };
}

export async function registerMusicDeviceRemote({ deviceId, deviceName, deviceType = 'web' }) {
  if (!deviceId || supabaseDevicesAvailable === false) return false;
  try {
    const { error } = await supabase
      .from('music_devices')
      .upsert(
        {
          device_id: deviceId,
          device_name: deviceName || 'Dispositivo',
          device_type: deviceType,
          last_seen: new Date().toISOString()
        },
        { onConflict: 'device_id' }
      );
    if (error) {
      supabaseDevicesAvailable = false;
      return false;
    }
    supabaseDevicesAvailable = true;
    return true;
  } catch {
    supabaseDevicesAvailable = false;
    return false;
  }
}

export async function fetchOnlineMusicDevicesRemote(maxAgeSeconds = 90) {
  if (supabaseDevicesAvailable === false) return [];
  try {
    const cutoff = new Date(Date.now() - maxAgeSeconds * 1000).toISOString();
    const { data, error } = await supabase
      .from('music_devices')
      .select('device_id, device_name, device_type, last_seen')
      .gte('last_seen', cutoff)
      .order('last_seen', { ascending: false });

    if (error) {
      supabaseDevicesAvailable = false;
      return [];
    }
    supabaseDevicesAvailable = true;
    return Array.isArray(data) ? data : [];
  } catch {
    supabaseDevicesAvailable = false;
    return [];
  }
}

export function compactTrackForSync(track) {
  if (!track || !track.id) return null;
  return {
    id: track.id,
    title: track.title || 'Sin título',
    artist: track.artist || 'Artista desconocido',
    album: track.album || 'Álbum desconocido',
    duration: Number(track.duration) || 0,
    trackNumber: Number(track.trackNumber) || 0,
    year: track.year || null,
    hasCover: Boolean(track.hasCover || track.coverUrl),
    hasLyrics: Boolean(track.hasLyrics)
  };
}

export function hydrateSyncedTrack(track, baseUrl) {
  if (!track || !track.id) return null;
  const cleanBase = typeof baseUrl === 'string' ? baseUrl.trim().replace(/\/+$/, '') : '';
  const urls = cleanBase ? buildAudioUrls(track.id, cleanBase) : { streamUrl: '', coverUrl: '' };
  return {
    ...track,
    streamUrl: urls.streamUrl || track.streamUrl || '',
    coverUrl: track.hasCover ? urls.coverUrl || track.coverUrl || '' : ''
  };
}

export async function fetchPlaybackStateRemote() {
  if (supabasePlaybackAvailable === false) return null;
  try {
    const { data, error } = await supabase
      .from('music_playback_state')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();

    if (error) {
      supabasePlaybackAvailable = false;
      return null;
    }
    supabasePlaybackAvailable = true;
    return data || null;
  } catch {
    supabasePlaybackAvailable = false;
    return null;
  }
}

export async function upsertPlaybackStateRemote(payload) {
  if (supabasePlaybackAvailable === false) return false;
  try {
    const { error } = await supabase
      .from('music_playback_state')
      .upsert(
        {
          id: 'default',
          ...payload,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );

    if (error) {
      supabasePlaybackAvailable = false;
      return false;
    }
    supabasePlaybackAvailable = true;
    return true;
  } catch {
    supabasePlaybackAvailable = false;
    return false;
  }
}

export function subscribePlaybackStateRemote(onUpdate) {
  if (typeof onUpdate !== 'function') return () => {};
  const channel = supabase
    .channel('pc_radio_playback_state_sync')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'music_playback_state',
        filter: 'id=eq.default'
      },
      (payload) => {
        if (payload?.new) {
          onUpdate(payload.new);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
