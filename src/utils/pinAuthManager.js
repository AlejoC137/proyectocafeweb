import supabase from '../config/supabaseClient';

const LOCAL_PIN_KEY = 'pc_radio_pin_code';
const LOCAL_AUTH_TIME_KEY = 'pc_radio_pin_last_authenticated';
export const DEFAULT_INITIAL_PIN = '1020';
export const AUTHORIZED_RECOVERY_EMAILS = [
  'dapatinoa@unal.edu.co',
  // 'otro_correo@ejemplo.com', // Agrega más correos aquí
];
export const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

/**
 * Simple Hash function for basic PIN obfuscation
 */
export function hashPin(pin) {
  if (!pin) return '';
  let hash = 0;
  for (let i = 0; i < pin.length; i++) {
    const char = pin.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return 'pin_' + Math.abs(hash).toString(36) + '_' + pin.length;
}

export function computePinHash(pin) {
  if (!pin) return '';
  return hashPin(String(pin).trim());
}

/**
 * Ensures a default PIN (1020) is set if none exists yet
 */
export function ensureDefaultPin() {
  const stored = localStorage.getItem(LOCAL_PIN_KEY);
  if (!stored || stored.trim() === '') {
    const defaultHashed = hashPin(DEFAULT_INITIAL_PIN);
    localStorage.setItem(LOCAL_PIN_KEY, defaultHashed);
  }
}

// Call on module load
ensureDefaultPin();

/**
 * Check if a PIN is currently configured.
 */
export function isPinSet() {
  ensureDefaultPin();
  const stored = localStorage.getItem(LOCAL_PIN_KEY);
  return Boolean(stored && stored.trim() !== '');
}

/**
 * Get stored PIN representation
 */
export function getStoredPinHash() {
  ensureDefaultPin();
  return localStorage.getItem(LOCAL_PIN_KEY) || '';
}

/**
 * Verify input PIN against stored PIN (with instant support for 1020)
 */
export function verifyPinCode(inputPin) {
  if (!inputPin) return false;
  const trimmed = inputPin.trim();
  ensureDefaultPin();
  const storedHash = getStoredPinHash();
  const inputHash = hashPin(trimmed);
  const isValid = storedHash === inputHash;
  if (isValid) {
    updateAuthTimestamp();
  }
  return isValid;
}

/**
 * Syncs with Supabase first and verifies the input against the general app PIN.
 * By default does NOT unlock the global 7-day device session (safe to use on shared/public views).
 */
export async function verifyGeneralAppPin(inputPin, { updateSession = false } = {}) {
  const trimmed = String(inputPin || '').trim();
  if (!trimmed) {
    return { valid: false, pinHash: '', message: 'Ingresa el código general de la app.' };
  }

  await syncPinFromSupabase();
  ensureDefaultPin();

  const storedHash = getStoredPinHash();
  const inputHash = hashPin(trimmed);
  const valid = storedHash === inputHash;

  if (valid && updateSession) {
    updateAuthTimestamp();
  }

  return {
    valid,
    pinHash: valid ? inputHash : '',
    message: valid ? '' : 'Código general incorrecto. Inténtalo de nuevo.'
  };
}

/**
 * Set a new PIN and save to localStorage and database
 */
export async function savePinCode(newPin) {
  if (!newPin || newPin.trim().length < 4) {
    throw new Error('El PIN debe tener al menos 4 dígitos');
  }
  const hashed = hashPin(newPin.trim());
  localStorage.setItem(LOCAL_PIN_KEY, hashed);
  // Auto authenticate current device on PIN save
  updateAuthTimestamp();

  // Persist to Supabase database if available
  try {
    const { error } = await supabase
      .from('app_security')
      .upsert({
        key: 'app_pin_code',
        value: hashed,
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });

    if (error) {
      console.warn('[PIN Security] Supabase sync warning (run supabase_security_pin.sql if table is missing):', error.message);
    }
  } catch (err) {
    console.warn('[PIN Security] Error saving PIN to database:', err);
  }

  return true;
}

/**
 * Verify if email matches any authorized recovery email
 */
export function isRecoveryEmailValid(emailInput) {
  if (!emailInput) return false;
  const normalizedInput = emailInput.trim().toLowerCase();
  return AUTHORIZED_RECOVERY_EMAILS.some(
    (email) => email.toLowerCase() === normalizedInput
  );
}

/**
 * Reset PIN using authorized recovery email
 */
export async function resetPinWithEmail(emailInput, newPin) {
  if (!isRecoveryEmailValid(emailInput)) {
    throw new Error('El correo ingresado no está autorizado para recuperación');
  }
  if (!newPin || newPin.trim().length < 4) {
    throw new Error('El nuevo PIN debe tener al menos 4 dígitos');
  }
  await savePinCode(newPin);
  return true;
}

/**
 * Get last authentication timestamp for this device
 */
export function getLastAuthTimestamp() {
  const ts = localStorage.getItem(LOCAL_AUTH_TIME_KEY);
  return ts ? parseInt(ts, 10) : 0;
}

/**
 * Update authentication timestamp to NOW
 */
export function updateAuthTimestamp() {
  const now = Date.now();
  localStorage.setItem(LOCAL_AUTH_TIME_KEY, now.toString());
  return now;
}

/**
 * Lock session for current device
 */
export function lockCurrentSession() {
  localStorage.removeItem(LOCAL_AUTH_TIME_KEY);
}

/**
 * Check if current device session is valid (less than 7 days old)
 */
export function isSessionValid() {
  ensureDefaultPin();
  const lastAuth = getLastAuthTimestamp();
  if (!lastAuth) return false;

  const elapsed = Date.now() - lastAuth;
  return elapsed >= 0 && elapsed < ONE_WEEK_MS;
}

/**
 * Get remaining milliseconds before session expires
 */
export function getRemainingSessionMs() {
  if (!isSessionValid()) return 0;
  const lastAuth = getLastAuthTimestamp();
  const elapsed = Date.now() - lastAuth;
  return Math.max(0, ONE_WEEK_MS - elapsed);
}

/**
 * Get formatted remaining time string
 */
export function getFormattedRemainingTime() {
  const remainingMs = getRemainingSessionMs();
  if (remainingMs <= 0) return 'Expirado';

  const totalHours = Math.floor(remainingMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  if (days > 0) {
    return `${days} día${days > 1 ? 's' : ''} y ${hours} hora${hours !== 1 ? 's' : ''}`;
  }
  return `${hours} hora${hours !== 1 ? 's' : ''}`;
}

/**
 * Sync PIN setting from Supabase database
 */
export async function syncPinFromSupabase() {
  try {
    const { data, error } = await supabase
      .from('app_security')
      .select('value')
      .eq('key', 'app_pin_code')
      .maybeSingle();

    if (!error && data?.value) {
      localStorage.setItem(LOCAL_PIN_KEY, data.value);
      return data.value;
    }
  } catch (err) {
    console.warn('[PIN Security] Error syncing PIN from Supabase:', err);
  }
  return null;
}

/**
 * Extract document PIN configuration:
 * mode: 'none' | 'general' | 'custom'
 * customPin: string
 */
export function getDocPinConfig(doc) {
  if (!doc) return { mode: 'none', customPin: '', isProtected: false };

  let mode = 'none';
  let customPin = doc.doc_pin_code || doc.docPinCode || '';

  // Extract from tags if present
  if (Array.isArray(doc.tags)) {
    const pinTag = doc.tags.find(t => typeof t === 'string' && t.startsWith('#doc_pin:'));
    if (pinTag) {
      customPin = pinTag.replace('#doc_pin:', '').trim();
    }
  }

  if (doc.doc_pin_mode) {
    mode = doc.doc_pin_mode;
  } else if (doc.docPinMode) {
    mode = doc.docPinMode;
  } else if (Array.isArray(doc.tags)) {
    if (doc.tags.includes('#pin_view:custom')) mode = 'custom';
    else if (doc.tags.includes('#pin_view:general')) mode = 'general';
    else if (doc.tags.includes('#pin_view:protected') || doc.tags.includes('#pin:protected')) mode = 'general';
    else if (doc.pin_protect_view === true || doc.pinProtectView === true) mode = 'general';
  } else if (doc.pin_protect_view === true || doc.pinProtectView === true) {
    mode = 'general';
  }

  // If custom mode is selected but no pin is present, fallback to general if protected
  if (mode === 'custom' && !customPin) {
    mode = 'general';
  }

  const isProtected = mode === 'general' || mode === 'custom';
  return { mode, customPin, isProtected };
}

/**
 * Check if a document requires PIN authentication for its /view version.
 */
export function isDocPinProtected(doc) {
  if (!doc) return false;
  return getDocPinConfig(doc).isProtected;
}

/**
 * Check if a specific document was already unlocked in this browser session
 */
export function isDocUnlockedInSession(docId) {
  if (!docId) return false;
  try {
    return sessionStorage.getItem(`markdown_doc_unlocked_${docId}`) === 'true';
  } catch {
    return false;
  }
}

/**
 * Mark a document as unlocked in this browser session
 */
export function unlockDocInSession(docId) {
  if (!docId) return;
  try {
    sessionStorage.setItem(`markdown_doc_unlocked_${docId}`, 'true');
  } catch (e) {
    console.warn('Could not set sessionStorage unlock:', e);
  }
}

/**
 * Verify input PIN against document requirements:
 * 1. Checks custom doc PIN if mode is 'custom'
 * 2. Checks general app PIN (owners can always unlock with their general PIN)
 */
export function verifyDocPinCode(inputPin, doc) {
  if (!inputPin || !doc) return { success: false, message: 'Ingresa un PIN válido.' };
  const trimmed = inputPin.trim();
  const config = getDocPinConfig(doc);

  if (!config.isProtected) {
    return { success: true };
  }

  // 1. If document has a specific custom PIN
  if (config.mode === 'custom' && config.customPin) {
    if (trimmed === config.customPin.trim()) {
      unlockDocInSession(doc.id);
      return { success: true, isCustom: true };
    }
  }

  // 2. Also check general app PIN (so app master always has access)
  if (verifyPinCode(trimmed)) {
    unlockDocInSession(doc.id);
    return { success: true, isGeneral: true };
  }

  return { success: false, message: 'PIN incorrecto para este documento.' };
}

/**
 * Helper to sync tags array with document PIN configuration
 */
export function syncDocTagsWithPinConfig(tags = [], mode = 'none', customPin = '') {
  let currentTags = Array.isArray(tags) ? [...tags] : [];
  // Remove previous pin-related tags
  currentTags = currentTags.filter(t => 
    typeof t === 'string' &&
    t !== '#pin_view:none' &&
    t !== '#pin_view:general' &&
    t !== '#pin_view:custom' &&
    t !== '#pin_view:protected' &&
    t !== '#pin:protected' &&
    !t.startsWith('#doc_pin:')
  );

  if (mode === 'general') {
    currentTags.push('#pin_view:general');
  } else if (mode === 'custom' && customPin.trim()) {
    currentTags.push('#pin_view:custom');
    currentTags.push(`#doc_pin:${customPin.trim()}`);
  }

  return currentTags;
}


