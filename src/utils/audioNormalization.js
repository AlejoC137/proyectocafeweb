/**
 * Audio Volume Normalization Engine (inspired by Spotify Desktop xpui-routes-desktop-settings.js).
 * - Supports 3 loudness profiles: 'quiet' (-18 LUFS), 'normal' (-14 LUFS), 'loud' (-11 LUFS)
 * - Supports dynamicPodcastNormalization (OTFN / On-The-Fly Normalization for voice/podcasts)
 * - Respects track `loudnessDb` and `truePeakDb` metadata with true-peak ceiling (-1.0 dBTP)
 * - Enforces auditory safety confirmation dialogs before abrupt volume increases
 */

export const NORMALIZATION_STORAGE_KEY = 'pc_radio_music_normalization_v1';

export const VOLUME_LEVELS = {
  quiet: {
    id: 'quiet',
    label: 'Bajo (Quiet)',
    targetLufs: -18,
    description: 'Ideal para entornos silenciosos o audífonos sensibles. Sin compresión agresiva.'
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    targetLufs: -14,
    description: 'Balance estándar (-14 LUFS) recomendado para la mayoría de canciones.'
  },
  loud: {
    id: 'loud',
    label: 'Alto (Loud)',
    targetLufs: -11,
    description: 'Mayor presencia en entornos ruidosos con limitador de picos reales (anti-clipping).'
  }
};

export const DEFAULT_NORMALIZATION_SETTINGS = {
  normalizeVolume: false,
  volumeLevel: 'normal',
  dynamicPodcastNormalization: false
};

export function loadNormalizationSettings() {
  try {
    const raw = localStorage.getItem(NORMALIZATION_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NORMALIZATION_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      normalizeVolume: Boolean(parsed.normalizeVolume),
      volumeLevel: VOLUME_LEVELS[parsed.volumeLevel] ? parsed.volumeLevel : 'normal',
      dynamicPodcastNormalization: Boolean(parsed.dynamicPodcastNormalization)
    };
  } catch {
    return { ...DEFAULT_NORMALIZATION_SETTINGS };
  }
}

export function saveNormalizationSettings(settings) {
  try {
    localStorage.setItem(NORMALIZATION_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function dbToLinear(db) {
  return Math.pow(10, db / 20);
}

/**
 * Computes linear gain to apply to the audio graph, respecting `truePeakDb` ceiling (-1.0 dBTP).
 */
export function computeNormalizationGain({ track, settings, isPodcastOrVoice = false }) {
  if (!settings?.normalizeVolume) {
    return { gain: 1, gainDb: 0, limitedByPeak: false };
  }

  const profile = VOLUME_LEVELS[settings.volumeLevel] || VOLUME_LEVELS.normal;
  let targetLufs = profile.targetLufs;

  // Dynamic OTFN adjustment for spoken word / podcasts when enabled
  if (settings.dynamicPodcastNormalization && isPodcastOrVoice) {
    targetLufs = Math.max(targetLufs, -14);
  }

  // Track metadata (fallback to -14 LUFS and -1.0 dBTP when server doesn't emit tags)
  const trackLoudnessDb = Number.isFinite(Number(track?.loudnessDb))
    ? Number(track.loudnessDb)
    : -14;
  const trackTruePeakDb = Number.isFinite(Number(track?.truePeakDb))
    ? Number(track.truePeakDb)
    : -1.0;

  const desiredGainDb = targetLufs - trackLoudnessDb;
  const maxSafeGainDb = -1.0 - trackTruePeakDb; // keep true peak <= -1.0 dBTP

  let appliedGainDb = desiredGainDb;
  let limitedByPeak = false;

  if (profile.id !== 'loud' && appliedGainDb > maxSafeGainDb) {
    appliedGainDb = maxSafeGainDb;
    limitedByPeak = true;
  }

  // Clamp to reasonable range [-18 dB, +9 dB]
  appliedGainDb = Math.max(-18, Math.min(9, appliedGainDb));

  return {
    gain: dbToLinear(appliedGainDb),
    gainDb: Number(appliedGainDb.toFixed(2)),
    limitedByPeak
  };
}

/**
 * Auditory safety guard: checks if a settings mutation could cause an abrupt volume jump
 * and returns a confirmation prompt descriptor (`volume-increase`, `normalization-turn-on`, `normalization-turn-off`).
 */
export function evaluateNormalizationSafety(prevSettings, nextSettings) {
  const prev = prevSettings || DEFAULT_NORMALIZATION_SETTINGS;
  const next = nextSettings || DEFAULT_NORMALIZATION_SETTINGS;

  // Turning normalization ON when level is not 'quiet'
  if (!prev.normalizeVolume && next.normalizeVolume && next.volumeLevel !== 'quiet') {
    return {
      needsConfirm: true,
      reason: 'normalization-turn-on',
      title: '¿Activar normalización de volumen?',
      message:
        'Al activar la normalización en nivel ' +
        (VOLUME_LEVELS[next.volumeLevel]?.label || next.volumeLevel) +
        ', las pistas con bajo volumen podrían sonar más fuerte de inmediato.'
    };
  }

  // Turning normalization OFF
  if (prev.normalizeVolume && !next.normalizeVolume) {
    return {
      needsConfirm: true,
      reason: 'normalization-turn-off',
      title: '¿Desactivar normalización de volumen?',
      message:
        'Desactivar la normalización puede provocar cambios bruscos de volumen entre canciones con distinta masterización.'
    };
  }

  // Increasing level while normalization is active (e.g., quiet -> normal/loud, normal -> loud)
  const rank = { quiet: 0, normal: 1, loud: 2 };
  if (
    next.normalizeVolume &&
    rank[next.volumeLevel] > rank[prev.volumeLevel] &&
    next.volumeLevel !== 'quiet'
  ) {
    return {
      needsConfirm: true,
      reason: 'volume-increase',
      title: 'Advertencia de incremento de volumen',
      message:
        `Cambiar el nivel de sonoridad a "${VOLUME_LEVELS[next.volumeLevel]?.label}" ` +
        'elevará la salida de audio. Asegúrate de que el volumen del dispositivo sea seguro para tus oídos.'
    };
  }

  return { needsConfirm: false, reason: null, title: '', message: '' };
}
