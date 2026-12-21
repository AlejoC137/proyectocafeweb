/**
 * Artist musical correlation service.
 * Primary zero-key source: Deezer public JSONP API (/search/artist + /artist/{id}/related).
 * Optional enriched source: Last.fm API (artist.getSimilar) when a free API key is configured.
 */

const LASTFM_KEY_STORAGE = 'pc_radio_lastfm_api_key_v1';

export function getStoredLastFmApiKey() {
  try {
    return localStorage.getItem(LASTFM_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setStoredLastFmApiKey(key) {
  try {
    const trimmed = String(key || '').trim();
    if (trimmed) {
      localStorage.setItem(LASTFM_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(LASTFM_KEY_STORAGE);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeMusicText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^\d+[\s._-]+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function deezerJsonp(path, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('JSONP requires a browser environment'));
      return;
    }
    const cbName = `__dz_cb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const sep = path.includes('?') ? '&' : '?';
    const script = document.createElement('script');
    script.src = `https://api.deezer.com${path}${sep}output=jsonp&callback=${cbName}`;
    script.async = true;

    const cleanup = () => {
      clearTimeout(timer);
      delete window[cbName];
      if (script.parentNode) script.parentNode.removeChild(script);
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Deezer request timed out'));
    }, timeoutMs);

    window[cbName] = (payload) => {
      cleanup();
      if (payload?.error) {
        reject(new Error(payload.error.message || 'Deezer API error'));
      } else {
        resolve(payload);
      }
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('Failed to reach Deezer API'));
    };

    document.head.appendChild(script);
  });
}

async function fetchLastFmSimilar(artistName, apiKey, limit = 16) {
  const url =
    `https://ws.audioscrobbler.com/2.0/?method=artist.getSimilar` +
    `&artist=${encodeURIComponent(artistName)}` +
    `&api_key=${encodeURIComponent(apiKey)}` +
    `&limit=${limit}&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Last.fm error (${res.status})`);
  const data = await res.json();
  if (data?.error) throw new Error(data.message || 'Last.fm API error');
  const raw = data?.similarartists?.artist || [];
  return raw.map((item) => ({
    name: item.name,
    match: Number(item.match) || 0,
    source: 'lastfm',
    imageUrl: '',
    url: item.url || ''
  }));
}

async function fetchDeezerRelated(artistName, limit = 16) {
  const search = await deezerJsonp(`/search/artist?q=${encodeURIComponent(artistName)}&limit=5`);
  const candidates = search?.data || [];
  if (!candidates.length) return [];

  const targetNorm = normalizeMusicText(artistName);
  const best =
    candidates.find((c) => normalizeMusicText(c.name) === targetNorm) || candidates[0];

  const related = await deezerJsonp(`/artist/${best.id}/related?limit=${limit}`);
  const list = related?.data || [];
  return list.map((item, idx) => ({
    name: item.name,
    match: Math.max(0.2, Number((1 - idx * 0.045).toFixed(2))),
    source: 'deezer',
    imageUrl: item.picture_medium || item.picture || '',
    url: item.link || ''
  }));
}

/**
 * Fetch correlated/similar artists for a given artist name.
 * Uses Last.fm when an API key is stored (true co-listening match score),
 * and automatically falls back to Deezer public JSONP (zero key required).
 */
export async function fetchSimilarArtists(artistName, { limit = 16, apiKey } = {}) {
  const name = String(artistName || '').trim();
  if (!name) return { source: 'none', artists: [] };

  const storedKey = apiKey ?? getStoredLastFmApiKey();
  if (storedKey) {
    try {
      const artists = await fetchLastFmSimilar(name, storedKey, limit);
      if (artists.length > 0) {
        return { source: 'lastfm', artists };
      }
    } catch {
      // Fallback gracefully to Deezer
    }
  }

  const artists = await fetchDeezerRelated(name, limit);
  return { source: 'deezer', artists };
}

/**
 * Parse a Spotify-style plain text list ("Artist - Title" or "Title | Artist | Album")
 * or Exportify CSV into normalized track objects.
 */
export function parseTrackListText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];

  // Detect Exportify CSV header
  const firstLower = lines[0].toLowerCase();
  if (firstLower.includes('track name') && firstLower.includes('artist name')) {
    const parseCsvLine = (line) => {
      const out = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          out.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idxTitle = headers.findIndex((h) => h.includes('track name'));
    const idxArtist = headers.findIndex((h) => h.includes('artist name'));
    const idxAlbum = headers.findIndex((h) => h.includes('album name'));

    return lines
      .slice(1)
      .map(parseCsvLine)
      .map((cols) => {
        const title = cols[idxTitle] || '';
        const artist = (cols[idxArtist] || '').replace(/;/g, ', ');
        const album = idxAlbum >= 0 ? cols[idxAlbum] || '' : '';
        if (!title) return null;
        return {
          title,
          artist,
          album,
          query: artist ? `${artist.split(',')[0].trim()} - ${title}` : title
        };
      })
      .filter(Boolean);
  }

  // Plain text lines (skip # comments)
  return lines
    .filter((l) => !l.startsWith('#'))
    .map((l) => {
      if (l.includes('|')) {
        const parts = l.split('|').map((p) => p.trim());
        const [title, artist = '', album = ''] = parts;
        if (!title) return null;
        return {
          title,
          artist,
          album,
          query: artist ? `${artist.split(',')[0].trim()} - ${title}` : title
        };
      }
      const dash = l.match(/^(.+?)\s+[-–—]\s+(.+)$/);
      if (dash) {
        const artist = dash[1].trim();
        const title = dash[2].trim();
        return { title, artist, album: '', query: `${artist.split(',')[0].trim()} - ${title}` };
      }
      return { title: l, artist: '', album: '', query: l };
    })
    .filter(Boolean);
}
