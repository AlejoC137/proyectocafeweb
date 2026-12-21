import supabase from '../config/supabaseClient';

const LOCAL_DEDICATIONS_KEY = 'pc_radio_music_dedications_v1';
const LOCAL_MESSAGES_KEY = 'pc_radio_music_dedication_messages_v1';

export const DEDICATION_THEMES = {
  warm: {
    id: 'warm',
    label: 'Carta Cálida',
    swatch: 'bg-[#ffdc73]',
    pageBg: 'bg-[#fcf9f4]',
    cardBg: 'bg-white',
    headerBg: 'bg-[#ffdc73]',
    headerText: 'text-[#1c1c19]',
    headerBadge: 'bg-white text-[#1c1c19] border-[#1c1c19]',
    accentBg: 'bg-emerald-400 hover:bg-emerald-300',
    accentText: 'text-[#1c1c19]',
    textPrimary: 'text-[#1c1c19]',
    textMuted: 'text-[#5c5a53]',
    border: 'border-[#1c1c19]',
    shadow: 'shadow-[6px_6px_0_0_#1c1c19]',
    noteBg: 'bg-[#fcf9f4]',
    badgeBg: 'bg-[#1c1c19] text-white',
    barTrack: 'bg-[#e8e3d9]',
    barFill: 'bg-[#0f4369]',
    iconAccent: 'text-rose-500',
    bubbleCreator: 'bg-[#ffdc73] text-[#1c1c19] border-[#1c1c19]',
    bubbleRecipient: 'bg-[#fcf9f4] text-[#1c1c19] border-[#1c1c19]',
    isDark: false
  },
  rose: {
    id: 'rose',
    label: 'Postal Romántica',
    swatch: 'bg-rose-400',
    pageBg: 'bg-rose-50',
    cardBg: 'bg-white',
    headerBg: 'bg-rose-300',
    headerText: 'text-[#1c1c19]',
    headerBadge: 'bg-white text-[#1c1c19] border-[#1c1c19]',
    accentBg: 'bg-rose-500 hover:bg-rose-400',
    accentText: 'text-white',
    textPrimary: 'text-[#1c1c19]',
    textMuted: 'text-[#6e4a52]',
    border: 'border-[#1c1c19]',
    shadow: 'shadow-[6px_6px_0_0_#1c1c19]',
    noteBg: 'bg-rose-50/70',
    badgeBg: 'bg-rose-600 text-white',
    barTrack: 'bg-rose-100',
    barFill: 'bg-rose-500',
    iconAccent: 'text-rose-500',
    bubbleCreator: 'bg-rose-200 text-[#1c1c19] border-[#1c1c19]',
    bubbleRecipient: 'bg-rose-50 text-[#1c1c19] border-[#1c1c19]',
    isDark: false
  },
  midnight: {
    id: 'midnight',
    label: 'Vinilo Nocturno',
    swatch: 'bg-[#1c1c19]',
    pageBg: 'bg-[#141412]',
    cardBg: 'bg-[#1e1e1b]',
    headerBg: 'bg-[#ffdc73]',
    headerText: 'text-[#1c1c19]',
    headerBadge: 'bg-[#1c1c19] text-[#ffdc73] border-[#1c1c19]',
    accentBg: 'bg-[#ffdc73] hover:bg-amber-300',
    accentText: 'text-[#1c1c19]',
    textPrimary: 'text-[#fcf9f4]',
    textMuted: 'text-[#b5b0a6]',
    border: 'border-[#ffdc73]',
    shadow: 'shadow-[6px_6px_0_0_#ffdc73]',
    noteBg: 'bg-[#161614]',
    badgeBg: 'bg-[#ffdc73] text-[#1c1c19]',
    barTrack: 'bg-[#33332e]',
    barFill: 'bg-[#ffdc73]',
    iconAccent: 'text-[#ffdc73]',
    bubbleCreator: 'bg-[#ffdc73] text-[#1c1c19] border-[#ffdc73]',
    bubbleRecipient: 'bg-[#2a2a25] text-[#fcf9f4] border-[#ffdc73]/60',
    isDark: true
  },
  ocean: {
    id: 'ocean',
    label: 'Azul Editorial',
    swatch: 'bg-[#0f4369]',
    pageBg: 'bg-sky-50',
    cardBg: 'bg-white',
    headerBg: 'bg-[#0f4369]',
    headerText: 'text-white',
    headerBadge: 'bg-[#ffdc73] text-[#1c1c19] border-[#1c1c19]',
    accentBg: 'bg-[#ffdc73] hover:bg-amber-300',
    accentText: 'text-[#1c1c19]',
    textPrimary: 'text-[#1c1c19]',
    textMuted: 'text-[#445768]',
    border: 'border-[#1c1c19]',
    shadow: 'shadow-[6px_6px_0_0_#0f4369]',
    noteBg: 'bg-sky-50/70',
    badgeBg: 'bg-[#0f4369] text-white',
    barTrack: 'bg-sky-100',
    barFill: 'bg-[#0f4369]',
    iconAccent: 'text-[#0f4369]',
    bubbleCreator: 'bg-[#0f4369] text-white border-[#1c1c19]',
    bubbleRecipient: 'bg-sky-50 text-[#1c1c19] border-[#1c1c19]',
    isDark: false
  },
  forest: {
    id: 'forest',
    label: 'Bosque Sereno',
    swatch: 'bg-emerald-700',
    pageBg: 'bg-emerald-50/80',
    cardBg: 'bg-white',
    headerBg: 'bg-emerald-800',
    headerText: 'text-emerald-50',
    headerBadge: 'bg-emerald-200 text-emerald-950 border-[#1c1c19]',
    accentBg: 'bg-emerald-400 hover:bg-emerald-300',
    accentText: 'text-[#1c1c19]',
    textPrimary: 'text-[#16241d]',
    textMuted: 'text-[#446153]',
    border: 'border-[#16241d]',
    shadow: 'shadow-[6px_6px_0_0_#166534]',
    noteBg: 'bg-emerald-50/70',
    badgeBg: 'bg-emerald-800 text-white',
    barTrack: 'bg-emerald-100',
    barFill: 'bg-emerald-700',
    iconAccent: 'text-emerald-700',
    bubbleCreator: 'bg-emerald-200 text-[#16241d] border-[#16241d]',
    bubbleRecipient: 'bg-emerald-50 text-[#16241d] border-[#16241d]',
    isDark: false
  },
  sunset: {
    id: 'sunset',
    label: 'Atardecer',
    swatch: 'bg-orange-400',
    pageBg: 'bg-orange-50',
    cardBg: 'bg-white',
    headerBg: 'bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300',
    headerText: 'text-[#1c1c19]',
    headerBadge: 'bg-white text-[#1c1c19] border-[#1c1c19]',
    accentBg: 'bg-orange-500 hover:bg-orange-400',
    accentText: 'text-white',
    textPrimary: 'text-[#1c1c19]',
    textMuted: 'text-[#734a36]',
    border: 'border-[#1c1c19]',
    shadow: 'shadow-[6px_6px_0_0_#c2410c]',
    noteBg: 'bg-orange-50/70',
    badgeBg: 'bg-orange-600 text-white',
    barTrack: 'bg-orange-100',
    barFill: 'bg-orange-500',
    iconAccent: 'text-orange-600',
    bubbleCreator: 'bg-amber-200 text-[#1c1c19] border-[#1c1c19]',
    bubbleRecipient: 'bg-orange-50 text-[#1c1c19] border-[#1c1c19]',
    isDark: false
  },
  lavender: {
    id: 'lavender',
    label: 'Lavanda Soñadora',
    swatch: 'bg-violet-400',
    pageBg: 'bg-violet-50',
    cardBg: 'bg-white',
    headerBg: 'bg-violet-300',
    headerText: 'text-[#1c1c19]',
    headerBadge: 'bg-white text-[#1c1c19] border-[#1c1c19]',
    accentBg: 'bg-violet-500 hover:bg-violet-400',
    accentText: 'text-white',
    textPrimary: 'text-[#1f192b]',
    textMuted: 'text-[#5b4d73]',
    border: 'border-[#1f192b]',
    shadow: 'shadow-[6px_6px_0_0_#6d28d9]',
    noteBg: 'bg-violet-50/70',
    badgeBg: 'bg-violet-700 text-white',
    barTrack: 'bg-violet-100',
    barFill: 'bg-violet-600',
    iconAccent: 'text-violet-600',
    bubbleCreator: 'bg-violet-200 text-[#1f192b] border-[#1f192b]',
    bubbleRecipient: 'bg-violet-50 text-[#1f192b] border-[#1f192b]',
    isDark: false
  },
  vintage: {
    id: 'vintage',
    label: 'Papel Sepia',
    swatch: 'bg-[#b08968]',
    pageBg: 'bg-[#f3ead8]',
    cardBg: 'bg-[#fbf6ea]',
    headerBg: 'bg-[#d6bfa3]',
    headerText: 'text-[#2b2118]',
    headerBadge: 'bg-[#fbf6ea] text-[#2b2118] border-[#2b2118]',
    accentBg: 'bg-[#7f5539] hover:bg-[#9c6644]',
    accentText: 'text-[#fbf6ea]',
    textPrimary: 'text-[#2b2118]',
    textMuted: 'text-[#6c584c]',
    border: 'border-[#2b2118]',
    shadow: 'shadow-[6px_6px_0_0_#5c4033]',
    noteBg: 'bg-[#f3ead8]/80',
    badgeBg: 'bg-[#5c4033] text-[#fbf6ea]',
    barTrack: 'bg-[#e3d5be]',
    barFill: 'bg-[#7f5539]',
    iconAccent: 'text-[#7f5539]',
    bubbleCreator: 'bg-[#ddb892] text-[#2b2118] border-[#2b2118]',
    bubbleRecipient: 'bg-[#f3ead8] text-[#2b2118] border-[#2b2118]',
    isDark: false
  },
  neon: {
    id: 'neon',
    label: 'Neón Indie',
    swatch: 'bg-fuchsia-500',
    pageBg: 'bg-[#0f0c1a]',
    cardBg: 'bg-[#19142b]',
    headerBg: 'bg-fuchsia-500',
    headerText: 'text-[#0f0c1a]',
    headerBadge: 'bg-[#0f0c1a] text-cyan-300 border-[#0f0c1a]',
    accentBg: 'bg-cyan-400 hover:bg-cyan-300',
    accentText: 'text-[#0f0c1a]',
    textPrimary: 'text-[#f8f5ff]',
    textMuted: 'text-[#b9add6]',
    border: 'border-cyan-400',
    shadow: 'shadow-[6px_6px_0_0_#d946ef]',
    noteBg: 'bg-[#120e21]',
    badgeBg: 'bg-fuchsia-500 text-[#0f0c1a]',
    barTrack: 'bg-[#2c2447]',
    barFill: 'bg-cyan-400',
    iconAccent: 'text-fuchsia-400',
    bubbleCreator: 'bg-fuchsia-500 text-[#0f0c1a] border-fuchsia-300',
    bubbleRecipient: 'bg-[#241d3d] text-[#f8f5ff] border-cyan-400/70',
    isDark: true
  },
  minimal: {
    id: 'minimal',
    label: 'Blanco y Negro',
    swatch: 'bg-neutral-900',
    pageBg: 'bg-neutral-100',
    cardBg: 'bg-white',
    headerBg: 'bg-[#1c1c19]',
    headerText: 'text-white',
    headerBadge: 'bg-white text-[#1c1c19] border-white',
    accentBg: 'bg-[#1c1c19] hover:bg-neutral-800',
    accentText: 'text-white',
    textPrimary: 'text-[#1c1c19]',
    textMuted: 'text-neutral-600',
    border: 'border-[#1c1c19]',
    shadow: 'shadow-[6px_6px_0_0_#1c1c19]',
    noteBg: 'bg-neutral-50',
    badgeBg: 'bg-[#1c1c19] text-white',
    barTrack: 'bg-neutral-200',
    barFill: 'bg-[#1c1c19]',
    iconAccent: 'text-[#1c1c19]',
    bubbleCreator: 'bg-[#1c1c19] text-white border-[#1c1c19]',
    bubbleRecipient: 'bg-neutral-100 text-[#1c1c19] border-[#1c1c19]',
    isDark: false
  }
};

export const DEDICATION_TONES = {
  carino: {
    id: 'carino',
    label: 'Con cariño',
    shortDesc: 'Cálido y cercano',
    icon: 'heart',
    ribbonLabel: 'Canción dedicada para ti',
    letterTitle: 'Dedicatoria',
    defaultClosing: 'Con cariño',
    defaultReplyPrompt: 'Cuéntame qué sentiste al escucharla',
    suggestions: [
      'Escuché esta canción y fue imposible no pensar en ti. Ojalá te saque una sonrisa hoy.',
      'Te dejo esta canción como un abrazo a la distancia. Disfrútala con calma.',
      'Quería compartirte esta melodía porque tiene justo esa buena energía que siempre transmites.'
    ]
  },
  romantico: {
    id: 'romantico',
    label: 'Romántico',
    shortDesc: 'Amoroso y profundo',
    icon: 'sparkles',
    ribbonLabel: 'Una canción de amor para ti',
    letterTitle: 'Para mi persona favorita',
    defaultClosing: 'Con todo mi amor',
    defaultReplyPrompt: '¿Qué parte de la canción te hizo pensar en nosotros?',
    suggestions: [
      'Cada vez que suena esta canción siento que habla de nosotros. Gracias por existir en mi vida.',
      'Si pudiera resumir lo que siento por ti en una sola canción, sin duda sería esta.',
      'Escúchala cerrando los ojos: cada verso dice un poquito de todo lo que me haces sentir.'
    ]
  },
  amistad: {
    id: 'amistad',
    label: 'Amistad',
    shortDesc: 'Cómplice y alegre',
    icon: 'smile',
    ribbonLabel: 'Para una amistad increíble',
    letterTitle: 'Nota de amistad',
    defaultClosing: 'Tu cómplice',
    defaultReplyPrompt: '¿A qué momento nuestro te recuerda esta canción?',
    suggestions: [
      'Esta canción tiene nuestro nombre escrito por todas partes. ¡Gracias por ser tan buena compañía siempre!',
      'Para subirle el volumen y recordar lo bien que la pasamos juntos. ¡Te quiero mucho!',
      'Solo pasaba a dejarte este temazo para alegrarte el día. ¡Tenemos que escucharlo juntos pronto!'
    ]
  },
  nostalgia: {
    id: 'nostalgia',
    label: 'Nostalgia',
    shortDesc: 'Recuerdos que vuelven',
    icon: 'clock',
    ribbonLabel: 'Esta canción me trajo tu recuerdo',
    letterTitle: 'Un recuerdo en música',
    defaultClosing: 'Recordándote',
    defaultReplyPrompt: '¿Te acuerdas de cuando escuchábamos esta canción?',
    suggestions: [
      'Volvió a sonar esta canción y me teletransportó directo a esos momentos que guardo con tanto cariño.',
      'Hay canciones que son máquinas del tiempo; esta siempre me lleva de vuelta a ti.',
      'Aunque pase el tiempo, escuchar esto sigue sintiéndose igual de especial. Espero que estés muy bien.'
    ]
  },
  gratitud: {
    id: 'gratitud',
    label: 'Gratitud',
    shortDesc: 'Agradecimiento sincero',
    icon: 'sun',
    ribbonLabel: 'Gracias por tanto',
    letterTitle: 'Con agradecimiento',
    defaultClosing: 'Con mucha gratitud',
    defaultReplyPrompt: 'Si quieres dejarme unas palabras aquí, te leo',
    suggestions: [
      'Gracias por estar ahí cuando más lo necesitaba. Esta canción es una pequeña forma de decirte cuánto te valoro.',
      'No siempre alcanzan las palabras para agradecerte todo lo que haces, así que te lo digo con música.',
      'Tenerte cerca hace todo más ligero. Gracias de corazón por tu apoyo incondicional.'
    ]
  },
  animo: {
    id: 'animo',
    label: 'Ánimo',
    shortDesc: 'Fuerza y buena energía',
    icon: 'flame',
    ribbonLabel: 'Para darte impulso hoy',
    letterTitle: 'Mensaje de ánimo',
    defaultClosing: 'Siempre contigo',
    defaultReplyPrompt: '¿Cómo te sientes hoy? Aquí te leo',
    suggestions: [
      'Sé que estos días han sido intensos, pero recuerda de todo lo que eres capaz. ¡Tú puedes con esto!',
      'Dale play cuando necesites recargar fuerzas. Aquí estoy echándote porras siempre.',
      'Respira hondo y sube el volumen: lo mejor todavía está por venir.'
    ]
  },
  celebracion: {
    id: 'celebracion',
    label: 'Celebración',
    shortDesc: 'Cumpleaños, logros, brindis',
    icon: 'party',
    ribbonLabel: '¡A celebrar con esta canción!',
    letterTitle: '¡Felicidades!',
    defaultClosing: '¡Salud y abrazos!',
    defaultReplyPrompt: '¡Brindemos! Cuéntame cómo vas a celebrar',
    suggestions: [
      '¡Muchas felicidades! Que este nuevo capítulo venga lleno de música, risas y momentos inolvidables.',
      '¡Qué orgullo ver todo lo que estás logrando! Esta canción es para celebrarlo como se merece.',
      'Hoy se brinda por ti. Ojalá esta canción sea la banda sonora de un día espectacular.'
    ]
  },
  disculpa: {
    id: 'disculpa',
    label: 'Sinceridad',
    shortDesc: 'Disculpa o reconciliación',
    icon: 'feather',
    ribbonLabel: 'Quería decirte algo sincero',
    letterTitle: 'De corazón a corazón',
    defaultClosing: 'Con sinceridad',
    defaultReplyPrompt: 'Cuando quieras responderme, aquí te leo con calma',
    suggestions: [
      'Sé que a veces me cuesta encontrar las palabras exactas. Escucha esta canción y ojalá podamos hablar pronto.',
      'Lo siento de verdad. Me importas demasiado como para dejar las cosas sin decir.',
      'Te dejo esta canción con el corazón en la mano, sin prisas y esperando que te llegue con honestidad.'
    ]
  },
  misterio: {
    id: 'misterio',
    label: 'Indirecta',
    shortDesc: 'Sutil, coqueto o secreto',
    icon: 'eye',
    ribbonLabel: 'Escucha bien la letra...',
    letterTitle: 'Mensaje entre líneas',
    defaultClosing: 'Alguien que piensa en ti',
    defaultReplyPrompt: '¿Adivinas por qué te envié justo esta canción?',
    suggestions: [
      'No voy a decir demasiado... solo ponle atención a la letra y sabrás exactamente qué pienso.',
      'Esta canción dice en tres minutos lo que llevo días queriendo contarte.',
      'Pista: si prestas atención al coro, vas a entender por qué te la mandé.'
    ]
  },
  calma: {
    id: 'calma',
    label: 'Calma',
    shortDesc: 'Buenas noches y paz',
    icon: 'moon',
    ribbonLabel: 'Para cerrar el día con calma',
    letterTitle: 'Pausa musical',
    defaultClosing: 'Dulces sueños',
    defaultReplyPrompt: '¿Cómo estuvo tu día?',
    suggestions: [
      'Deja el ruido afuera un momento y regálate estos minutos de paz. Que descanses muy bonito.',
      'Una canción suave para acompañarte esta noche. Espero que mañana sea un gran día para ti.',
      'Para bajar el ritmo, respirar y cerrar el día con buena compañía musical.'
    ]
  }
};

export function getDedicationTheme(themeId) {
  return DEDICATION_THEMES[themeId] || DEDICATION_THEMES.warm;
}

export function getDedicationTone(toneId) {
  return DEDICATION_TONES[toneId] || DEDICATION_TONES.carino;
}

export function generateDedicationId() {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 7);
  return `d_${ts}${rand}`;
}

function normalizeRow(row, { isEncodedLink = false } = {}) {
  if (!row) return null;
  const toneId = DEDICATION_TONES[row.tone] ? row.tone : 'carino';
  return {
    id: row.id || '',
    trackId: row.track_id ?? row.trackId ?? '',
    trackTitle: row.track_title ?? row.trackTitle ?? 'Sin título',
    trackArtist: row.track_artist ?? row.trackArtist ?? 'Artista desconocido',
    trackAlbum: row.track_album ?? row.trackAlbum ?? '',
    trackDuration: Number(row.track_duration ?? row.trackDuration) || 0,
    hasCover: row.has_cover !== undefined ? Boolean(row.has_cover) : row.hasCover !== false,
    recipientName: row.recipient_name ?? row.recipientName ?? '',
    senderName: row.sender_name ?? row.senderName ?? '',
    dedicationText: row.dedication_text ?? row.dedicationText ?? '',
    theme: DEDICATION_THEMES[row.theme] ? row.theme : 'warm',
    tone: toneId,
    closingPhrase: row.closing_phrase ?? row.closingPhrase ?? '',
    allowReplies: Boolean(row.allow_replies ?? row.allowReplies ?? false),
    replyPrompt: row.reply_prompt ?? row.replyPrompt ?? '',
    playCount: Number(row.play_count ?? row.playCount) || 0,
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
    updatedAt: row.updated_at ?? row.updatedAt ?? new Date().toISOString(),
    isEncodedLink: Boolean(isEncodedLink || row.isEncodedLink)
  };
}

function normalizeMessageRow(row) {
  if (!row) return null;
  const ts = row.song_timestamp ?? row.songTimestamp;
  return {
    id: row.id || '',
    dedicationId: row.dedication_id ?? row.dedicationId ?? '',
    senderRole: (row.sender_role ?? row.senderRole) === 'creator' ? 'creator' : 'recipient',
    senderName: row.sender_name ?? row.senderName ?? '',
    messageText: row.message_text ?? row.messageText ?? '',
    songTimestamp: ts !== null && ts !== undefined && Number.isFinite(Number(ts)) && Number(ts) >= 0
      ? Math.floor(Number(ts))
      : null,
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString()
  };
}

function readLocalDedications() {
  try {
    const raw = localStorage.getItem(LOCAL_DEDICATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((d) => normalizeRow(d)).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writeLocalDedications(list) {
  try {
    localStorage.setItem(LOCAL_DEDICATIONS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function upsertLocalDedication(item) {
  const prev = readLocalDedications().filter((d) => d.id !== item.id);
  const next = [item, ...prev];
  writeLocalDedications(next);
  return next;
}

function removeLocalDedication(id) {
  const next = readLocalDedications().filter((d) => d.id !== id);
  writeLocalDedications(next);
  return next;
}

function readLocalMessages(dedicationId) {
  try {
    const raw = localStorage.getItem(LOCAL_MESSAGES_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw);
    const list = map?.[dedicationId];
    return Array.isArray(list) ? list.map(normalizeMessageRow).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writeLocalMessages(dedicationId, messages) {
  try {
    const raw = localStorage.getItem(LOCAL_MESSAGES_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[dedicationId] = messages;
    localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * UTF-8 safe base64url encoding for direct self-contained fallback links.
 */
export function encodeDedicationPayload(dedication) {
  const compact = {
    v: 2,
    id: dedication.id || '',
    ti: dedication.trackId || '',
    tt: dedication.trackTitle || '',
    ta: dedication.trackArtist || '',
    tb: dedication.trackAlbum || '',
    td: Math.round(Number(dedication.trackDuration) || 0),
    hc: dedication.hasCover !== false ? 1 : 0,
    rn: dedication.recipientName || '',
    sn: dedication.senderName || '',
    dt: dedication.dedicationText || '',
    th: dedication.theme || 'warm',
    tn: dedication.tone || 'carino',
    cp: dedication.closingPhrase || '',
    ar: dedication.allowReplies ? 1 : 0,
    rp: dedication.replyPrompt || '',
    ca: dedication.createdAt || new Date().toISOString()
  };

  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeDedicationPayload(encoded) {
  if (!encoded || typeof encoded !== 'string') return null;
  try {
    let b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const p = JSON.parse(json);
    if (!p || !p.ti || !p.dt) return null;

    return normalizeRow(
      {
        id: p.id || 'directa',
        trackId: p.ti,
        trackTitle: p.tt || 'Sin título',
        trackArtist: p.ta || 'Artista desconocido',
        trackAlbum: p.tb || '',
        trackDuration: Number(p.td) || 0,
        hasCover: p.hc !== 0,
        recipientName: p.rn || '',
        senderName: p.sn || '',
        dedicationText: p.dt || '',
        theme: p.th || 'warm',
        tone: p.tn || 'carino',
        closingPhrase: p.cp || '',
        allowReplies: p.ar === 1,
        replyPrompt: p.rp || '',
        createdAt: p.ca || new Date().toISOString(),
        updatedAt: p.ca || new Date().toISOString()
      },
      { isEncodedLink: true }
    );
  } catch {
    return null;
  }
}

export function buildDedicationShareUrl(dedication, { encodedFallback = false } = {}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  if (!dedication) return '';
  if (encodedFallback || dedication.isEncodedLink) {
    const encoded = encodeDedicationPayload(dedication);
    return `${origin}/dedicatoria/s?d=${encoded}`;
  }
  return `${origin}/dedicatoria/${encodeURIComponent(dedication.id)}`;
}

export function buildWhatsAppShareUrl(dedication, shareUrl) {
  const lines = [];
  if (dedication?.recipientName) {
    lines.push(`Hola ${dedication.recipientName}, te dediqué una canción 🎵✨`);
  } else {
    lines.push('Te dediqué una canción con un mensaje especial 🎵✨');
  }
  if (dedication?.trackTitle) {
    lines.push(`"${dedication.trackTitle}"${dedication.trackArtist ? ` — ${dedication.trackArtist}` : ''}`);
  }
  if (dedication?.allowReplies) {
    lines.push('Puedes escucharla y responderme ahí mismo 💬');
  }
  lines.push('');
  lines.push(shareUrl);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

function isMissingSupabaseSetupError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42883' ||
    code === '42P01' ||
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    msg.includes('could not find the function') ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

/**
 * Saves (creates or updates) a dedication.
 * Requires a verified general app `pinHash`.
 * Primary: Supabase secure RPC (`upsert_music_dedication`) -> clean short URL `/dedicatoria/:id`.
 * Automatic fallback if SQL hasn't been updated/executed yet: self-contained link `/dedicatoria/s?d=...` + localStorage cache.
 */
export async function saveDedication({ pinHash, dedication }) {
  if (!pinHash) {
    throw new Error('Se requiere verificar el código general de la app.');
  }

  const now = new Date().toISOString();
  const id = dedication.id || generateDedicationId();
  const payload = normalizeRow({
    ...dedication,
    id,
    createdAt: dedication.createdAt || now,
    updatedAt: now
  });

  try {
    const { data, error } = await supabase.rpc('upsert_music_dedication', {
      p_pin_hash: pinHash,
      p_id: payload.id,
      p_track_id: payload.trackId,
      p_track_title: payload.trackTitle,
      p_track_artist: payload.trackArtist,
      p_track_album: payload.trackAlbum,
      p_track_duration: Math.round(payload.trackDuration || 0),
      p_has_cover: payload.hasCover !== false,
      p_recipient_name: payload.recipientName,
      p_sender_name: payload.senderName,
      p_dedication_text: payload.dedicationText,
      p_theme: payload.theme,
      p_tone: payload.tone,
      p_closing_phrase: payload.closingPhrase,
      p_allow_replies: Boolean(payload.allowReplies),
      p_reply_prompt: payload.replyPrompt
    });

    if (error) {
      if (String(error.message || '').includes('UNAUTHORIZED_PIN')) {
        throw new Error('Código general de la app incorrecto.');
      }

      if (isMissingSupabaseSetupError(error)) {
        const localItem = { ...payload, isEncodedLink: true };
        upsertLocalDedication(localItem);
        return {
          dedication: localItem,
          synced: false,
          needsSqlUpdate: true,
          shareUrl: buildDedicationShareUrl(localItem, { encodedFallback: true })
        };
      }

      throw new Error(error.message || 'No se pudo guardar la dedicatoria.');
    }

    const saved = normalizeRow(data || payload, { isEncodedLink: false });
    upsertLocalDedication(saved);
    return {
      dedication: saved,
      synced: true,
      needsSqlUpdate: false,
      shareUrl: buildDedicationShareUrl(saved, { encodedFallback: false })
    };
  } catch (err) {
    if (String(err?.message || '').includes('Código general')) {
      throw err;
    }
    const localItem = { ...payload, isEncodedLink: true };
    upsertLocalDedication(localItem);
    return {
      dedication: localItem,
      synced: false,
      needsSqlUpdate: true,
      shareUrl: buildDedicationShareUrl(localItem, { encodedFallback: true })
    };
  }
}

/**
 * Toggles allow_replies on an existing DB-backed dedication (requires PIN hash).
 */
export async function setDedicationAllowReplies({ pinHash, dedicationId, allowReplies }) {
  if (!pinHash) {
    throw new Error('Se requiere verificar el código general de la app.');
  }

  const { data, error } = await supabase.rpc('set_music_dedication_allow_replies', {
    p_pin_hash: pinHash,
    p_dedication_id: dedicationId,
    p_allow_replies: Boolean(allowReplies)
  });

  if (error) {
    if (String(error.message || '').includes('UNAUTHORIZED_PIN')) {
      throw new Error('Código general de la app incorrecto.');
    }
    if (isMissingSupabaseSetupError(error)) {
      throw new Error('Ejecuta el script actualizado supabase_music_dedications.sql en Supabase para activar esta función.');
    }
    throw new Error(error.message || 'No se pudo actualizar el permiso de respuestas.');
  }

  const updated = normalizeRow(data, { isEncodedLink: false });
  if (updated) upsertLocalDedication(updated);
  return updated;
}

/**
 * Loads a single dedication publicly (NO PIN required).
 * Supports both short DB links (`/dedicatoria/:id`) and self-contained encoded links (`/dedicatoria/s?d=...`).
 */
export async function fetchDedicationPublic(id, encodedParam = '') {
  if (encodedParam) {
    const decoded = decodeDedicationPayload(encodedParam);
    if (decoded) return decoded;
  }

  if (!id || id === 's' || id === 'directa') {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from('music_dedications')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!error && data) {
      return normalizeRow(data, { isEncodedLink: false });
    }
  } catch {
    // Fall through to local check
  }

  const localMatch = readLocalDedications().find((d) => d.id === id);
  return localMatch || null;
}

/**
 * Lists all dedications for the owner's "Dedicatorias" view inside /musica.
 */
export async function listDedications() {
  const local = readLocalDedications();
  try {
    const { data, error } = await supabase
      .from('music_dedications')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return { dedications: local, synced: false };
    }

    const remote = (data || []).map((row) => normalizeRow(row, { isEncodedLink: false }));
    const remoteIds = new Set(remote.map((r) => r.id));
    const localOnly = local.filter((item) => item.isEncodedLink && !remoteIds.has(item.id));
    const merged = [...remote, ...localOnly].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    writeLocalDedications(merged);
    return { dedications: merged, synced: true };
  } catch {
    return { dedications: local, synced: false };
  }
}

/**
 * Deletes a dedication (requires verified general app PIN hash).
 */
export async function deleteDedication({ pinHash, id }) {
  if (!pinHash) {
    throw new Error('Se requiere el código general de la app para eliminar.');
  }

  try {
    const { error } = await supabase.rpc('delete_music_dedication', {
      p_pin_hash: pinHash,
      p_id: id
    });

    if (error) {
      if (String(error.message || '').includes('UNAUTHORIZED_PIN')) {
        throw new Error('Código general de la app incorrecto.');
      }
      if (!isMissingSupabaseSetupError(error)) {
        throw new Error(error.message || 'No se pudo eliminar la dedicatoria.');
      }
    }
  } catch (err) {
    if (String(err?.message || '').includes('Código general')) {
      throw err;
    }
  }

  removeLocalDedication(id);
  return true;
}

/**
 * Increments play count safely on the public dedication view.
 */
export async function recordDedicationPlay(id) {
  if (!id || id === 's' || id === 'directa') return;
  try {
    await supabase.rpc('increment_music_dedication_plays', { p_id: id });
  } catch {
    // Non-critical telemetry; ignore silently
  }
}

// =====================================================================
// Song-based Chat Messages API
// =====================================================================

/**
 * Fetches all chat messages for a dedication, ordered chronologically.
 */
export async function fetchDedicationMessages(dedicationId) {
  if (!dedicationId || dedicationId === 's' || dedicationId === 'directa') {
    return { messages: [], synced: false };
  }

  try {
    const { data, error } = await supabase
      .from('music_dedication_messages')
      .select('*')
      .eq('dedication_id', dedicationId)
      .order('created_at', { ascending: true });

    if (error) {
      return {
        messages: readLocalMessages(dedicationId),
        synced: false,
        needsSqlUpdate: isMissingSupabaseSetupError(error)
      };
    }

    const messages = (data || []).map(normalizeMessageRow).filter(Boolean);
    writeLocalMessages(dedicationId, messages);
    return { messages, synced: true, needsSqlUpdate: false };
  } catch {
    return { messages: readLocalMessages(dedicationId), synced: false, needsSqlUpdate: false };
  }
}

/**
 * Fetches message counts and latest message preview for a list of dedication IDs.
 * Used in the owner's /musica -> Dedicatorias tab.
 */
export async function fetchDedicationMessageSummaries(dedicationIds = []) {
  const validIds = (dedicationIds || []).filter((id) => id && id !== 's' && id !== 'directa');
  if (!validIds.length) return {};

  try {
    const { data, error } = await supabase
      .from('music_dedication_messages')
      .select('id, dedication_id, sender_role, sender_name, message_text, created_at')
      .in('dedication_id', validIds)
      .order('created_at', { ascending: false });

    if (error || !Array.isArray(data)) return {};

    const summaries = {};
    for (const row of data) {
      const did = row.dedication_id;
      if (!summaries[did]) {
        summaries[did] = {
          count: 0,
          recipientCount: 0,
          lastMessage: normalizeMessageRow(row)
        };
      }
      summaries[did].count += 1;
      if (row.sender_role === 'recipient') {
        summaries[did].recipientCount += 1;
      }
    }
    return summaries;
  } catch {
    return {};
  }
}

/**
 * Posts a reply from the recipient (NO PIN required; server strictly checks `allow_replies = true`).
 */
export async function postRecipientReply({
  dedicationId,
  senderName = '',
  messageText = '',
  songTimestamp = null
}) {
  const cleanText = String(messageText || '').trim();
  if (!cleanText) {
    throw new Error('Escribe un mensaje antes de enviar.');
  }

  const tsArg =
    songTimestamp !== null && songTimestamp !== undefined && Number.isFinite(Number(songTimestamp))
      ? Math.max(0, Math.floor(Number(songTimestamp)))
      : null;

  const { data, error } = await supabase.rpc('post_music_dedication_reply', {
    p_dedication_id: dedicationId,
    p_sender_name: String(senderName || '').trim(),
    p_message_text: cleanText,
    p_song_timestamp: tsArg
  });

  if (error) {
    const msg = String(error.message || '');
    if (msg.includes('REPLIES_DISABLED')) {
      throw new Error('Las respuestas están desactivadas para esta dedicatoria.');
    }
    if (msg.includes('DEDICATION_NOT_FOUND')) {
      throw new Error('No se encontró esta dedicatoria.');
    }
    if (isMissingSupabaseSetupError(error)) {
      throw new Error(
        'El chat aún no está configurado en la base de datos (ejecuta supabase_music_dedications.sql).'
      );
    }
    throw new Error(msg || 'No se pudo enviar tu respuesta.');
  }

  return normalizeMessageRow(data);
}

/**
 * Posts a reply from the dedication creator (requires verified general app PIN hash).
 */
export async function postCreatorMessage({
  pinHash,
  dedicationId,
  senderName = '',
  messageText = '',
  songTimestamp = null
}) {
  if (!pinHash) {
    throw new Error('Se requiere verificar el código general de la app.');
  }
  const cleanText = String(messageText || '').trim();
  if (!cleanText) {
    throw new Error('Escribe un mensaje antes de enviar.');
  }

  const tsArg =
    songTimestamp !== null && songTimestamp !== undefined && Number.isFinite(Number(songTimestamp))
      ? Math.max(0, Math.floor(Number(songTimestamp)))
      : null;

  const { data, error } = await supabase.rpc('post_music_dedication_creator_message', {
    p_pin_hash: pinHash,
    p_dedication_id: dedicationId,
    p_sender_name: String(senderName || '').trim(),
    p_message_text: cleanText,
    p_song_timestamp: tsArg
  });

  if (error) {
    const msg = String(error.message || '');
    if (msg.includes('UNAUTHORIZED_PIN')) {
      throw new Error('Código general de la app incorrecto.');
    }
    if (msg.includes('REPLIES_DISABLED')) {
      throw new Error('Activa las respuestas primero para conversar en esta canción.');
    }
    if (isMissingSupabaseSetupError(error)) {
      throw new Error(
        'El chat aún no está configurado en la base de datos (ejecuta supabase_music_dedications.sql).'
      );
    }
    throw new Error(msg || 'No se pudo enviar el mensaje.');
  }

  return normalizeMessageRow(data);
}

/**
 * Deletes a specific message from the chat (creator-only, requires PIN hash).
 */
export async function deleteDedicationMessage({ pinHash, messageId }) {
  if (!pinHash) {
    throw new Error('Se requiere verificar el código general de la app.');
  }
  const { error } = await supabase.rpc('delete_music_dedication_message', {
    p_pin_hash: pinHash,
    p_message_id: messageId
  });

  if (error) {
    if (String(error.message || '').includes('UNAUTHORIZED_PIN')) {
      throw new Error('Código general de la app incorrecto.');
    }
    throw new Error(error.message || 'No se pudo eliminar el mensaje.');
  }
  return true;
}

/**
 * Subscribes to live inserts/deletes in a dedication's chat thread via Supabase Realtime.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeToDedicationMessages(dedicationId, { onInsert, onDelete } = {}) {
  if (!dedicationId || dedicationId === 's' || dedicationId === 'directa') {
    return () => {};
  }

  try {
    const channel = supabase
      .channel(`pc_radio_dedication_chat_${dedicationId}_${Math.random().toString(36).slice(2, 7)}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'music_dedication_messages',
          filter: `dedication_id=eq.${dedicationId}`
        },
        (payload) => {
          const msg = normalizeMessageRow(payload?.new);
          if (msg && onInsert) onInsert(msg);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'music_dedication_messages',
          filter: `dedication_id=eq.${dedicationId}`
        },
        (payload) => {
          const oldId = payload?.old?.id;
          if (oldId && onDelete) onDelete(oldId);
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {
        // Ignore cleanup errors
      }
    };
  } catch {
    return () => {};
  }
}
