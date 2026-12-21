/**
 * Utility helpers for the Spotify-style Music Player.
 */

export function formatDuration(seconds) {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num < 0) return '0:00';
  const total = Math.floor(num);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTotalDuration(seconds) {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num <= 0) return '0 min';
  const totalMins = Math.round(num / 60);
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs} h ${mins} min` : `${hrs} h`;
}

export function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export function getAlbumKey(albumObj) {
  if (!albumObj) return '';
  return `${(albumObj.artist || '').toLowerCase()}:::${(albumObj.album || '').toLowerCase()}`;
}

/**
 * Groups albums & tracks by artist name for the Artists view.
 */
export function buildArtistsCatalog(albums = [], tracks = []) {
  const map = new Map();

  for (const alb of albums) {
    const name = (alb.artist || 'Artista desconocido').trim();
    const key = name.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        key,
        name,
        coverUrl: alb.coverUrl || '',
        albums: [],
        tracks: [],
        totalDuration: 0
      });
    }
    const entry = map.get(key);
    if (!entry.coverUrl && alb.coverUrl) {
      entry.coverUrl = alb.coverUrl;
    }
    entry.albums.push(alb);
  }

  for (const t of tracks) {
    const name = (t.artist || 'Artista desconocido').trim();
    const key = name.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        key,
        name,
        coverUrl: t.coverUrl || '',
        albums: [],
        tracks: [],
        totalDuration: 0
      });
    }
    const entry = map.get(key);
    if (!entry.coverUrl && t.coverUrl) {
      entry.coverUrl = t.coverUrl;
    }
    entry.tracks.push(t);
    entry.totalDuration += Number(t.duration) || 0;
  }

  return Array.from(map.values()).sort((a, b) => b.tracks.length - a.tracks.length);
}

/**
 * Returns up to 4 unique cover URLs for a playlist's 2x2 Spotify collage.
 */
export function getPlaylistCovers(playlist, tracksById) {
  if (!playlist?.trackIds?.length) return [];
  const seen = new Set();
  const covers = [];
  for (const id of playlist.trackIds) {
    const track = tracksById.get(id);
    if (track?.coverUrl && !seen.has(track.coverUrl)) {
      seen.add(track.coverUrl);
      covers.push(track.coverUrl);
      if (covers.length >= 4) break;
    }
  }
  return covers;
}

const ACCENT_PALETTE = [
  'bg-emerald-100',
  'bg-amber-100',
  'bg-sky-100',
  'bg-rose-100',
  'bg-violet-100',
  'bg-teal-100',
  'bg-orange-100',
  'bg-indigo-100'
];

/**
 * Deterministic warm editorial paper tint from a string seed (album/artist/playlist name).
 */
export function getAccentGradient(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % ACCENT_PALETTE.length;
  return ACCENT_PALETTE[idx];
}

export function fisherYatesShuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Returns normalized format info (`flac`, `mp3`, `wav`, etc.) for a track.
 * Works both with backend `extension` field and fallback parsing of `fileName`.
 */
export function getTrackFormat(track) {
  if (!track) return { ext: 'audio', label: 'AUDIO', isFlac: false, isMp3: false, isLossless: false };
  const rawExt =
    (typeof track.extension === 'string' && track.extension.trim()) ||
    (typeof track.fileName === 'string' && (track.fileName.match(/\.([a-z0-9]+)$/i)?.[1] || '')) ||
    (typeof track.streamUrl === 'string' && (track.streamUrl.match(/\.([a-z0-9]+)(?:\?|$)/i)?.[1] || '')) ||
    '';
  const ext = rawExt.toLowerCase().replace(/^\./, '') || 'mp3';
  const isFlac = ext === 'flac';
  const isMp3 = ext === 'mp3';
  const isLossless = isFlac || ext === 'wav' || ext === 'alac' || ext === 'aiff';
  return {
    ext,
    label: ext.toUpperCase(),
    isFlac,
    isMp3,
    isLossless
  };
}
