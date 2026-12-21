import supabase from '../config/supabaseClient';

export const LOCAL_MEDIA_SERVER_URL = 'http://localhost:4880';

/**
 * Matches Personal Media Server URLs from:
 * - Cloudflare Quick Tunnel: https://<random>.trycloudflare.com/media/(img|thumb)/<hex>(?query)
 * - Localhost fallback: http://localhost:4880/media/(img|thumb)/<hex>(?query)
 * - 127.0.0.1 fallback: http://127.0.0.1:4880/media/(img|thumb)/<hex>(?query)
 */
const HTTP_MEDIA_URL_REGEX =
  /^https?:\/\/(?:[a-z0-9-]+\.trycloudflare\.com|localhost:4880|127\.0\.0\.1:4880)\/media\/(img|thumb)\/([a-f0-9]+)(\?.*)?$/i;

/**
 * Matches virtual media protocol URLs:
 * - media://img/<hex>(?query)
 * - media://thumb/<hex>(?query)
 */
const PROTOCOL_MEDIA_URL_REGEX = /^media:\/\/(img|thumb)\/([a-f0-9]+)(\?.*)?$/i;

// In-memory state shared across the entire app (including non-React helpers)
let cachedState = {
  baseUrl: '',
  online: false,
  source: 'none', // 'tunnel' | 'local' | 'none'
  config: null,
  health: null,
  resolvedAt: 0
};

let inflightDiscovery = null;
const listeners = new Set();

function notifyListeners() {
  const snapshot = { ...cachedState };
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeMediaServer(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function getMediaServerState() {
  return { ...cachedState };
}

export function getActiveMediaBaseUrl() {
  return cachedState.baseUrl || '';
}

function normalizeBaseUrl(url) {
  if (!url || typeof url !== 'string') return '';
  return url.trim().replace(/\/+$/, '');
}

function isLocalHostname() {
  if (typeof window === 'undefined') return false;
  const host = window.location?.hostname || '';
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Parses a Personal Media Server URL (trycloudflare, localhost:4880, or media://)
 * Returns { kind: 'img' | 'thumb', id: string, query: string } or null.
 */
export function parseMediaServerUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();

  let match = trimmed.match(HTTP_MEDIA_URL_REGEX);
  if (!match) {
    match = trimmed.match(PROTOCOL_MEDIA_URL_REGEX);
  }
  if (!match) return null;

  return {
    kind: match[1].toLowerCase(),
    id: match[2],
    query: match[3] || ''
  };
}

/**
 * Checks whether a URL belongs to the Personal Media Server.
 */
export function isMediaServerUrl(url) {
  return parseMediaServerUrl(url) !== null;
}

/**
 * Rewrites any Personal Media Server URL (even from an old Quick Tunnel subdomain
 * or media://img/<id>) to point to the currently active baseUrl.
 */
export function resolveMediaUrl(url, activeBaseUrl = getActiveMediaBaseUrl()) {
  if (!url || typeof url !== 'string') return url;
  const parsed = parseMediaServerUrl(url);
  if (!parsed) return url;

  const cleanBase = normalizeBaseUrl(activeBaseUrl);
  if (!cleanBase) return url;

  return `${cleanBase}/media/${parsed.kind}/${parsed.id}${parsed.query}`;
}

/**
 * Converts a Personal Media Server image URL into a fast Sharp WebP thumbnail URL
 * served directly from the active Personal Media Server.
 */
export function resolveMediaThumbUrl(
  url,
  { width = 360, format = 'webp' } = {},
  activeBaseUrl = getActiveMediaBaseUrl()
) {
  if (!url || typeof url !== 'string') return url;
  const parsed = parseMediaServerUrl(url);
  if (!parsed) return url;

  const cleanBase = normalizeBaseUrl(activeBaseUrl);
  if (!cleanBase) return url;

  return `${cleanBase}/media/thumb/${parsed.id}?w=${width}&fmt=${format}`;
}

/**
 * Builds canonical thumb, preview, and full URLs for a media item ID.
 */
export function buildMediaUrls(id, baseUrl = getActiveMediaBaseUrl()) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  if (!cleanBase || !id) {
    return { thumbUrl: '', previewUrl: '', fullUrl: '' };
  }
  return {
    thumbUrl: `${cleanBase}/media/thumb/${id}?w=360&fmt=webp`,
    previewUrl: `${cleanBase}/media/thumb/${id}?w=800&fmt=webp`,
    fullUrl: `${cleanBase}/media/img/${id}`
  };
}

/**
 * Reads the single active endpoint row from Supabase `media_server_config`.
 * Works for both authenticated users and anonymous viewers on `/view/:id`.
 */
export async function fetchMediaServerConfig() {
  try {
    const { data, error } = await supabase
      .from('media_server_config')
      .select('public_url, online, total_images, total_audio, updated_at')
      .eq('id', 'default')
      .single();

    if (error) {
      return null;
    }
    return data || null;
  } catch {
    return null;
  }
}

/**
 * Checks `GET ${baseUrl}/api/health` on the Personal Media Server.
 */
export async function fetchMediaServerHealth(baseUrl, timeoutMs = 3500) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  if (!cleanBase) return null;

  try {
    const res = await fetchWithTimeout(`${cleanBase}/api/health`, { cache: 'no-store' }, timeoutMs);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.online === false) return null;
    return { ...data, online: true };
  } catch {
    return null;
  }
}

/**
 * Discovers the active Personal Media Server baseUrl:
 * 1. Reads `media_server_config` (id = 'default') from Supabase.
 *    If `cfg.online && cfg.public_url`, uses `cfg.public_url`.
 *    When `verifyHealth` is true, verifies `/api/health` on that URL.
 * 2. Fallback: if running on localhost and tunnel is offline/unreachable,
 *    probes `http://localhost:4880/api/health`.
 * 3. Caches the result in memory and notifies subscribers.
 */
export async function discoverMediaServer({ force = false, verifyHealth = false } = {}) {
  const now = Date.now();
  const CACHE_TTL_MS = 30_000;

  if (!force && cachedState.resolvedAt > 0 && now - cachedState.resolvedAt < CACHE_TTL_MS) {
    if (!verifyHealth || cachedState.health) {
      return { ...cachedState };
    }
  }

  if (inflightDiscovery && !force) {
    return inflightDiscovery;
  }

  inflightDiscovery = (async () => {
    const cfg = await fetchMediaServerConfig();
    const tunnelUrl = normalizeBaseUrl(cfg?.public_url || '');

    // 1. Try public Quick Tunnel URL from Supabase
    if (cfg?.online && tunnelUrl) {
      if (!verifyHealth) {
        cachedState = {
          baseUrl: tunnelUrl,
          online: true,
          source: 'tunnel',
          config: cfg,
          health: cachedState.baseUrl === tunnelUrl ? cachedState.health : null,
          resolvedAt: Date.now()
        };
        notifyListeners();
        return { ...cachedState };
      }

      const health = await fetchMediaServerHealth(tunnelUrl, 4500);
      if (health?.online) {
        cachedState = {
          baseUrl: tunnelUrl,
          online: true,
          source: 'tunnel',
          config: cfg,
          health,
          resolvedAt: Date.now()
        };
        notifyListeners();
        return { ...cachedState };
      }
    }

    // 2. Local fallback when running markDown on localhost
    if (isLocalHostname()) {
      const localHealth = await fetchMediaServerHealth(LOCAL_MEDIA_SERVER_URL, 2000);
      if (localHealth?.online) {
        cachedState = {
          baseUrl: LOCAL_MEDIA_SERVER_URL,
          online: true,
          source: 'local',
          config: cfg,
          health: localHealth,
          resolvedAt: Date.now()
        };
        notifyListeners();
        return { ...cachedState };
      }
    }

    // 3. Offline state (keep last known tunnelUrl only if we have one for reference, mark offline)
    cachedState = {
      baseUrl: tunnelUrl || '',
      online: false,
      source: 'none',
      config: cfg,
      health: null,
      resolvedAt: Date.now()
    };
    notifyListeners();
    return { ...cachedState };
  })();

  try {
    return await inflightDiscovery;
  } finally {
    inflightDiscovery = null;
  }
}

/**
 * Fetches paginated & filtered images from `GET ${baseUrl}/api/images`.
 */
export async function fetchMediaImages({
  q = '',
  folder = '',
  ext = '',
  sort = 'newest',
  page = 1,
  limit = 50,
  baseUrl = getActiveMediaBaseUrl()
} = {}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  if (!cleanBase) {
    throw new Error('Personal Media Server no está conectado.');
  }

  const params = new URLSearchParams();
  if (q && q.trim()) params.set('q', q.trim());
  if (folder && folder !== 'ALL') params.set('folder', folder);
  if (ext && ext !== 'ALL') params.set('ext', ext.replace(/^\./, ''));
  if (sort) params.set('sort', sort);
  params.set('page', String(page));
  params.set('limit', String(limit));

  const res = await fetchWithTimeout(
    `${cleanBase}/api/images?${params.toString()}`,
    { cache: 'no-store' },
    10_000
  );

  if (!res.ok) {
    throw new Error(`Error al consultar imágenes del Media Server (HTTP ${res.status})`);
  }

  const data = await res.json();
  const items = (data?.items || []).map((item) => {
    const built = buildMediaUrls(item.id, cleanBase);
    return {
      ...item,
      thumbUrl: item.thumbUrl ? resolveMediaUrl(item.thumbUrl, cleanBase) : built.thumbUrl,
      previewUrl: item.previewUrl ? resolveMediaUrl(item.previewUrl, cleanBase) : built.previewUrl,
      fullUrl: item.fullUrl ? resolveMediaUrl(item.fullUrl, cleanBase) : built.fullUrl
    };
  });

  return {
    total: data?.total ?? items.length,
    page: data?.page ?? page,
    limit: data?.limit ?? limit,
    totalPages: data?.totalPages ?? Math.max(1, Math.ceil((data?.total ?? items.length) / limit)),
    folders: Array.isArray(data?.folders) ? data.folders : [],
    extensions: Array.isArray(data?.extensions) ? data.extensions : [],
    items
  };
}

const HTTP_AUDIO_URL_REGEX =
  /^https?:\/\/(?:[a-z0-9-]+\.trycloudflare\.com|localhost:4880|127\.0\.0\.1:4880)(\/media\/audio\/[a-f0-9]+(?:\/cover)?)(\?.*)?$/i;

/**
 * Builds canonical stream and cover URLs for an audio track ID.
 */
export function buildAudioUrls(id, baseUrl = getActiveMediaBaseUrl()) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  if (!cleanBase || !id) {
    return { streamUrl: '', coverUrl: '' };
  }
  return {
    streamUrl: `${cleanBase}/media/audio/${id}`,
    coverUrl: `${cleanBase}/media/audio/${id}/cover`
  };
}

/**
 * Rewrites any Personal Media Server audio/cover URL to point to the active baseUrl.
 */
export function resolveAudioUrl(url, activeBaseUrl = getActiveMediaBaseUrl()) {
  if (!url || typeof url !== 'string') return '';
  const cleanBase = normalizeBaseUrl(activeBaseUrl);
  if (!cleanBase) return url;

  const trimmed = url.trim();
  const match = trimmed.match(HTTP_AUDIO_URL_REGEX);
  if (match) {
    return `${cleanBase}${match[1]}${match[2] || ''}`;
  }
  if (trimmed.startsWith('/media/audio/')) {
    return `${cleanBase}${trimmed}`;
  }
  return trimmed;
}

/**
 * Fetches the full audio catalog (albums + tracks) from `GET ${baseUrl}/api/audio`.
 * Normalizes all streamUrl and coverUrl fields against the active baseUrl so playback
 * works identically on desktop localhost and remote mobile over Cloudflare Tunnel.
 */
export async function fetchMediaAudio({
  q = '',
  groupBy = 'album',
  baseUrl = getActiveMediaBaseUrl()
} = {}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  if (!cleanBase) {
    throw new Error('Personal Media Server no está conectado.');
  }

  const params = new URLSearchParams();
  if (q && q.trim()) params.set('q', q.trim());
  if (groupBy) params.set('groupBy', groupBy);

  const queryStr = params.toString();
  const res = await fetchWithTimeout(
    `${cleanBase}/api/audio${queryStr ? `?${queryStr}` : ''}`,
    { cache: 'no-store' },
    15_000
  );

  if (!res.ok) {
    throw new Error(`Error al consultar biblioteca de música (HTTP ${res.status})`);
  }

  const data = await res.json();

  const normalizeTrack = (t) => {
    const built = buildAudioUrls(t.id, cleanBase);
    const hasCover = t.hasCover !== undefined ? Boolean(t.hasCover) : Boolean(t.coverUrl);
    return {
      ...t,
      title: t.title || t.fileName || 'Sin título',
      artist: t.artist || 'Artista desconocido',
      album: t.album || 'Álbum desconocido',
      duration: Number(t.duration) || 0,
      trackNumber: Number(t.trackNumber) || 0,
      year: t.year || null,
      hasCover,
      hasLyrics: Boolean(t.hasLyrics),
      streamUrl: t.streamUrl ? resolveAudioUrl(t.streamUrl, cleanBase) : built.streamUrl,
      coverUrl: hasCover
        ? (t.coverUrl ? resolveAudioUrl(t.coverUrl, cleanBase) : built.coverUrl)
        : ''
    };
  };

  const tracks = Array.isArray(data?.tracks) ? data.tracks.map(normalizeTrack) : [];
  const albums = Array.isArray(data?.albums)
    ? data.albums.map((alb) => {
        const albumTracks = Array.isArray(alb.tracks) ? alb.tracks.map(normalizeTrack) : [];
        const firstTrackCover = albumTracks.find((t) => Boolean(t.coverUrl))?.coverUrl || '';
        const coverUrl = alb.coverUrl
          ? resolveAudioUrl(alb.coverUrl, cleanBase)
          : (alb.hasCover === false ? '' : firstTrackCover);
        const hasCover = alb.hasCover !== undefined ? Boolean(alb.hasCover) : Boolean(coverUrl);
        return {
          ...alb,
          album: alb.album || 'Álbum desconocido',
          artist: alb.artist || 'Artista desconocido',
          hasCover,
          coverUrl,
          trackCount: Number(alb.trackCount) || albumTracks.length,
          totalDuration: Number(alb.totalDuration) || 0,
          tracks: albumTracks
        };
      })
    : [];

  return {
    total: data?.total ?? tracks.length,
    groupBy: data?.groupBy || groupBy,
    albums,
    tracks
  };
}

const API_KEY_STORAGE = 'md_media_server_api_key';

export function getStoredMediaServerApiKey() {
  try {
    return window.localStorage.getItem(API_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setStoredMediaServerApiKey(key) {
  try {
    const clean = String(key || '').trim();
    if (clean) {
      window.localStorage.setItem(API_KEY_STORAGE, clean);
    } else {
      window.localStorage.removeItem(API_KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors
  }
}

async function soulseekRequest(path, { baseUrl, method = 'GET', body = null, timeoutMs = 25000 } = {}) {
  const cleanBase = normalizeBaseUrl(baseUrl) || getActiveMediaBaseUrl();
  if (!cleanBase) {
    throw new Error('Servidor local de medios no disponible.');
  }

  const headers = {};
  const apiKey = getStoredMediaServerApiKey();
  if (apiKey) {
    headers['X-API-Key'] = apiKey;
  }
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetchWithTimeout(
    `${cleanBase}${path}`,
    {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined
    },
    timeoutMs
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Error Soulseek (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function searchSoulseekTracks({ query, format = 'mp3', baseUrl } = {}) {
  const qs = new URLSearchParams({ q: String(query || '').trim(), format });
  return soulseekRequest(`/api/soulseek/search?${qs.toString()}`, { baseUrl, timeoutMs: 25000 });
}

export function searchSoulseekAlbums({ query, format = 'mp3', baseUrl } = {}) {
  const qs = new URLSearchParams({ q: String(query || '').trim(), format });
  return soulseekRequest(`/api/soulseek/album?${qs.toString()}`, { baseUrl, timeoutMs: 28000 });
}

export function downloadSoulseekTrack({ username, filename, size = 0, folderName = '', baseUrl } = {}) {
  return soulseekRequest('/api/soulseek/download', {
    baseUrl,
    method: 'POST',
    body: { username, filename, size, folderName },
    timeoutMs: 10000
  });
}

export function downloadSoulseekFolder({ username, files, folderName = '', baseUrl } = {}) {
  return soulseekRequest('/api/soulseek/download-folder', {
    baseUrl,
    method: 'POST',
    body: { username, files, folderName },
    timeoutMs: 10000
  });
}

export function fetchSoulseekJobs({ baseUrl } = {}) {
  return soulseekRequest('/api/soulseek/jobs', { baseUrl, timeoutMs: 8000 });
}

export function clearSoulseekJobs({ baseUrl } = {}) {
  return soulseekRequest('/api/soulseek/jobs', { baseUrl, method: 'DELETE', timeoutMs: 8000 });
}

export function fetchSoulseekWishlist({ baseUrl } = {}) {
  return soulseekRequest('/api/soulseek/wishlist', { baseUrl, timeoutMs: 8000 });
}

export function addSoulseekWishlist({ query, source = 'Try my luck', type = 'album', baseUrl } = {}) {
  return soulseekRequest('/api/soulseek/wishlist', {
    baseUrl,
    method: 'POST',
    body: { query, source, type },
    timeoutMs: 10000
  });
}

// ============================================================================
// Modo HQ temporal (descarga FLAC temporal para la cola con borrado automático)
// ============================================================================

export function prepareHqTrack({ query, trackId = '', baseUrl } = {}) {
  return soulseekRequest('/api/soulseek/hq-prepare', {
    baseUrl,
    method: 'POST',
    body: { query, trackId },
    timeoutMs: 130000
  });
}

export function deleteHqTempFile(hqId, { baseUrl } = {}) {
  if (!hqId) return Promise.resolve({ ok: false });
  return soulseekRequest(`/api/soulseek/hq-temp/${encodeURIComponent(hqId)}`, {
    baseUrl,
    method: 'DELETE',
    timeoutMs: 8000
  }).catch(() => ({ ok: false }));
}

export function clearAllHqTempFiles({ baseUrl } = {}) {
  return soulseekRequest('/api/soulseek/hq-temp', {
    baseUrl,
    method: 'DELETE',
    timeoutMs: 8000
  }).catch(() => ({ ok: false }));
}

export function sendHqDeleteBeacon(hqId, baseUrl = getActiveMediaBaseUrl()) {
  if (!hqId || typeof navigator === 'undefined' || !navigator.sendBeacon) return;
  const cleanBase = normalizeBaseUrl(baseUrl);
  if (!cleanBase) return;
  try {
    navigator.sendBeacon(`${cleanBase}/api/soulseek/hq-temp/${encodeURIComponent(hqId)}/delete`);
  } catch {
    // Ignore beacon failures during unload
  }
}

// ============================================================================
// Radio library management (merge albums, delete album/track, lyrics)
// ============================================================================

export function fetchTrackLyrics(trackId, { baseUrl } = {}) {
  if (!trackId) return Promise.reject(new Error('Falta el ID de la canción.'));
  return soulseekRequest(`/api/audio/${encodeURIComponent(trackId)}/lyrics`, {
    baseUrl,
    timeoutMs: 10000
  });
}

export function saveTrackLyrics(trackId, lyrics, { baseUrl } = {}) {
  if (!trackId) return Promise.reject(new Error('Falta el ID de la canción.'));
  return soulseekRequest(`/api/audio/${encodeURIComponent(trackId)}/lyrics`, {
    baseUrl,
    method: 'PUT',
    body: { lyrics: String(lyrics ?? '') },
    timeoutMs: 15000
  });
}

export function mergeServerAlbums({ sourceAlbums, targetAlbum, targetArtist = '', baseUrl } = {}) {
  return soulseekRequest('/api/audio/albums/merge', {
    baseUrl,
    method: 'POST',
    body: { sourceAlbums, targetAlbum, targetArtist },
    timeoutMs: 60000
  });
}

export function deleteServerAlbum(album, { baseUrl } = {}) {
  return soulseekRequest('/api/audio/albums', {
    baseUrl,
    method: 'DELETE',
    body: { album },
    timeoutMs: 30000
  });
}

export function deleteServerTrack(trackId, { baseUrl } = {}) {
  if (!trackId) return Promise.reject(new Error('Falta el ID de la canción.'));
  return soulseekRequest(`/api/audio/${encodeURIComponent(trackId)}`, {
    baseUrl,
    method: 'DELETE',
    timeoutMs: 15000
  });
}


// ==================== SHARED PLAYLISTS (Personal Media Server /api/playlists) ====================
export function fetchSharedPlaylists({ baseUrl } = {}) {
  return soulseekRequest('/api/playlists', { baseUrl, method: 'GET', timeoutMs: 8000 });
}

export function upsertSharedPlaylist(playlist, { baseUrl } = {}) {
  return soulseekRequest('/api/playlists', {
    baseUrl,
    method: 'POST',
    body: {
      id: playlist.id,
      name: playlist.name,
      description: playlist.description || '',
      trackIds: Array.isArray(playlist.trackIds) ? playlist.trackIds : []
    },
    timeoutMs: 10000
  });
}

export function deleteSharedPlaylist(playlistId, { baseUrl } = {}) {
  if (!playlistId) return Promise.reject(new Error('Falta el ID de la playlist.'));
  return soulseekRequest(`/api/playlists/${encodeURIComponent(playlistId)}`, {
    baseUrl,
    method: 'DELETE',
    timeoutMs: 10000
  });
}
