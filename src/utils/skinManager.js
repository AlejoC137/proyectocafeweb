import { useState, useEffect, useCallback } from 'react';
import supabase from '../config/supabaseClient';

export const HUB_SKIN_STORAGE_KEY = 'pc_radio_hub_skin_v1';
export const CUSTOM_SKINS_STORAGE_KEY = 'pc_radio_custom_skins_v1';
export const HUB_SKIN_EVENT = 'pc-radio-hub-skin-changed';

export const HUB_SKINS = [
  { id: 'proyecto-cafe', label: 'Proyecto Café', className: 'music-proyecto-cafe-theme', swatch: '#F5F0E1', ring: '#1DB954' },
  { id: 'default', label: 'Base', className: '', swatch: '#fcf9f4', ring: '#1c1c19' },
  { id: 'retro-os', label: 'Retro OS', className: 'music-retro-theme', swatch: '#d4cfc2', ring: '#1d4f82' },
  { id: 'dark', label: 'Noir', className: 'music-noir-theme', swatch: '#070707', ring: '#f4f4ef' },
  { id: 'light', label: 'Folie', className: 'music-folie-theme', swatch: '#fbfbf8', ring: '#e10600' },
  { id: 'midnight', label: 'Neon', className: 'music-neon-theme', swatch: '#07040f', ring: '#ff2bd6' },
  { id: 'nerv', label: 'NERV', className: 'music-nerv-theme', swatch: '#ff7a00', ring: '#9dff3a' },
  { id: 'retro-ko', label: 'Retro-Ko', className: 'music-retro-ko-theme', swatch: '#9ca38c', ring: '#191f15' },
  { id: 'aeonik-fono', label: 'Aeonik', className: 'music-aeonik-fono-theme', swatch: '#eaede5', ring: '#191b17' },
  { id: 'grid-amber', label: 'GRiD 87', className: 'music-grid-amber-theme', swatch: '#080601', ring: '#f2bf38' }
];

export function getCustomSkins() {
  try {
    const raw = window.localStorage.getItem(CUSTOM_SKINS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomSkins(list) {
  try {
    window.localStorage.setItem(CUSTOM_SKINS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function applyCustomSkinVars(skinObj) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!skinObj) {
    [
      '--sk-bg', '--sk-surface', '--sk-card', '--sk-inset', '--sk-hover',
      '--sk-ink', '--sk-muted', '--sk-primary', '--sk-accent', '--sk-accent-ink',
      '--sk-dark', '--sk-dark-ink', '--sk-badge', '--sk-badge-ink',
      '--sk-border', '--sk-border-soft', '--sk-border-mid',
      '--sk-shadow', '--sk-font', '--sk-display', '--sk-radius', '--sk-bw'
    ].forEach((k) => root.style.removeProperty(k));
    return;
  }

  root.style.setProperty('--sk-bg', skinObj.bg);
  root.style.setProperty('--sk-surface', skinObj.surface || skinObj.bg);
  root.style.setProperty('--sk-card', skinObj.card);
  root.style.setProperty('--sk-inset', skinObj.inset);
  root.style.setProperty('--sk-hover', skinObj.inset);
  root.style.setProperty('--sk-ink', skinObj.ink);
  root.style.setProperty('--sk-muted', skinObj.muted);
  root.style.setProperty('--sk-primary', skinObj.accent);
  root.style.setProperty('--sk-accent', skinObj.accent);
  root.style.setProperty('--sk-accent-ink', skinObj.accentInk);
  root.style.setProperty('--sk-dark', skinObj.accent);
  root.style.setProperty('--sk-dark-ink', skinObj.accentInk);
  root.style.setProperty('--sk-badge', skinObj.inset);
  root.style.setProperty('--sk-badge-ink', skinObj.ink);
  root.style.setProperty('--sk-border', skinObj.border);
  root.style.setProperty('--sk-border-soft', `${skinObj.border}38`);
  root.style.setProperty('--sk-border-mid', `${skinObj.border}77`);
  root.style.setProperty(
    '--sk-shadow',
    skinObj.shadow ? `3px 3px 0 0 ${skinObj.border}` : 'none'
  );
  root.style.setProperty('--sk-font', skinObj.font || "'Space Grotesk', sans-serif");
  root.style.setProperty('--sk-display', skinObj.displayFont || skinObj.font || "'Space Grotesk', sans-serif");
  root.style.setProperty('--sk-radius', `${skinObj.radius ?? 0}px`);
  root.style.setProperty('--sk-bw', `${skinObj.borderWidth ?? 2}px`);
}

export function getSkinClassName(skinId) {
  if (typeof skinId === 'string' && skinId.startsWith('custom:')) {
    return 'music-custom-forge-theme';
  }
  const found = HUB_SKINS.find((s) => s.id === skinId);
  return found ? found.className : '';
}

export function resolveInitialHubSkin() {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlSkin = params.get('skin');
    if (urlSkin && (HUB_SKINS.some((s) => s.id === urlSkin) || urlSkin.startsWith('custom:'))) {
      window.localStorage.setItem(HUB_SKIN_STORAGE_KEY, urlSkin);
      return urlSkin;
    }
    const saved = window.localStorage.getItem(HUB_SKIN_STORAGE_KEY);
    if (saved && (HUB_SKINS.some((s) => s.id === saved) || saved.startsWith('custom:'))) {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'proyecto-cafe';
}

export function broadcastHubSkin(nextSkin, { syncRemote = false } = {}) {
  try {
    window.localStorage.setItem(HUB_SKIN_STORAGE_KEY, nextSkin);
  } catch {
    // ignore
  }
  let customObj = null;
  if (typeof nextSkin === 'string' && nextSkin.startsWith('custom:')) {
    const customId = nextSkin.slice(7);
    customObj = getCustomSkins().find((c) => c.id === customId) || null;
    applyCustomSkinVars(customObj);
  } else {
    applyCustomSkinVars(null);
  }
  window.dispatchEvent(new CustomEvent(HUB_SKIN_EVENT, { detail: nextSkin }));

  if (syncRemote && supabase) {
    const payload = JSON.stringify({ skinId: nextSkin, custom: customObj });
    supabase
      .from('app_security')
      .upsert(
        {
          key: 'app_active_skin',
          value: payload,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'key' }
      )
      .then(() => {})
      .catch(() => {});
  }
}

export async function syncHubSkinFromSupabase() {
  // Proyecto Café Radio mantiene su skin único 'proyecto-cafe' aislado localmente
  // (no lee app_active_skin de MarkDown).
  return null;
}

export function useHubSkin() {
  const [skin, setSkinState] = useState(() => resolveInitialHubSkin());

  useEffect(() => {
    if (typeof skin === 'string' && skin.startsWith('custom:')) {
      const customId = skin.slice(7);
      const found = getCustomSkins().find((c) => c.id === customId);
      applyCustomSkinVars(found || null);
    } else {
      applyCustomSkinVars(null);
    }
  }, [skin]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get('skin')) {
      syncHubSkinFromSupabase();
    }
    const onSkinEvent = (e) => {
      if (e?.detail) setSkinState(e.detail);
    };
    const onStorage = (e) => {
      if (e.key === HUB_SKIN_STORAGE_KEY && e.newValue) {
        setSkinState(e.newValue);
      }
    };
    window.addEventListener(HUB_SKIN_EVENT, onSkinEvent);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(HUB_SKIN_EVENT, onSkinEvent);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setSkin = useCallback((nextSkin) => {
    setSkinState(nextSkin);
    broadcastHubSkin(nextSkin);
  }, []);

  return {
    skin,
    themeClass: getSkinClassName(skin),
    setSkin
  };
}
