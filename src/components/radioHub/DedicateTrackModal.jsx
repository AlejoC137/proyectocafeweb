import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Gift,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  AlertCircle,
  Check,
  Copy,
  Share2,
  ExternalLink,
  MessageCircle,
  MessageSquare,
  Music,
  Search,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2
} from 'lucide-react';
import { verifyGeneralAppPin } from '../../utils/pinAuthManager';
import {
  DEDICATION_THEMES,
  DEDICATION_TONES,
  getDedicationTheme,
  getDedicationTone,
  saveDedication,
  buildWhatsAppShareUrl
} from '../../services/musicDedicationService';
import { formatDuration } from './musicUtils';
import DedicationToneIcon from './DedicationToneIcon';

async function copyTextSafe(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy copy
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

export function GeneralPinConfirmModal({
  isOpen,
  onClose,
  title = 'Confirmar con código general',
  subtitle = 'Ingresa el código general de la app para continuar.',
  confirmLabel = 'Confirmar',
  danger = false,
  onConfirmed
}) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setShowPin(false);
      setErrorMsg('');
      setIsVerifying(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsVerifying(true);
    try {
      const res = await verifyGeneralAppPin(pin, { updateSession: false });
      if (!res.valid) {
        setErrorMsg(res.message || 'Código general incorrecto.');
        setPin('');
        return;
      }
      await onConfirmed?.(res.pinHash);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Error al verificar el código.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#1c1c19]/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-[#fcf9f4] text-[#1c1c19] border-[3px] border-[#1c1c19] shadow-[8px_8px_0_0_#1c1c19] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between px-4 py-3.5 border-b-2 border-[#1c1c19] ${
            danger ? 'bg-rose-200' : 'bg-[#ffdc73]'
          }`}
        >
          <h3 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
            {danger ? <Trash2 className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            <span>{title}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 bg-white border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-[#1c1c19] hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs font-semibold text-[#5c5a53] leading-relaxed">{subtitle}</p>

          <div>
            <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19] mb-1.5">
              Código general de la app
            </label>
            <div className="relative">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="••••"
                maxLength={12}
                className="w-full bg-white text-[#1c1c19] border-2 border-[#1c1c19] pl-3.5 pr-10 py-2.5 text-base font-black tracking-widest outline-none focus:shadow-[3px_3px_0_0_#0f4369]"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5c5a53] hover:text-[#1c1c19]"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 p-2.5 bg-rose-100 border-2 border-rose-700 text-rose-900 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider hover:bg-[#f6f3ee]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isVerifying || !pin.trim()}
              className={`px-4 py-2 border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none disabled:opacity-40 flex items-center gap-1.5 transition ${
                danger
                  ? 'bg-rose-500 text-white hover:bg-rose-600'
                  : 'bg-emerald-400 text-[#1c1c19] hover:bg-emerald-300'
              }`}
            >
              {isVerifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function DedicateTrackModal({
  isOpen,
  onClose,
  track = null,
  allTracks = [],
  editingDedication = null,
  onSaved
}) {
  // PIN Gate state
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [verifiedPinHash, setVerifiedPinHash] = useState('');
  const [pinError, setPinError] = useState('');
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  // Track picker state (when opened without a preselected track)
  const [selectedTrack, setSelectedTrack] = useState(null);
  const [trackSearch, setTrackSearch] = useState('');

  // Form state
  const [recipientName, setRecipientName] = useState('');
  const [senderName, setSenderName] = useState('');
  const [dedicationText, setDedicationText] = useState('');
  const [theme, setTheme] = useState('warm');
  const [tone, setTone] = useState('carino');
  const [closingPhrase, setClosingPhrase] = useState('');
  const [allowReplies, setAllowReplies] = useState(false);
  const [replyPrompt, setReplyPrompt] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Save / Share result state
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [result, setResult] = useState(null); // { dedication, synced, needsSqlUpdate, shareUrl }
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPinInput('');
    setShowPin(false);
    setVerifiedPinHash('');
    setPinError('');
    setIsVerifyingPin(false);
    setTrackSearch('');
    setSaveError('');
    setResult(null);
    setCopied(false);
    setShowSuggestions(false);

    if (editingDedication) {
      const editTone = getDedicationTone(editingDedication.tone);
      setSelectedTrack({
        id: editingDedication.trackId,
        title: editingDedication.trackTitle,
        artist: editingDedication.trackArtist,
        album: editingDedication.trackAlbum,
        duration: editingDedication.trackDuration,
        coverUrl: track?.coverUrl || '',
        hasCover: editingDedication.hasCover !== false
      });
      setRecipientName(editingDedication.recipientName || '');
      setSenderName(editingDedication.senderName || '');
      setDedicationText(editingDedication.dedicationText || '');
      setTheme(editingDedication.theme || 'warm');
      setTone(editTone.id);
      setClosingPhrase(editingDedication.closingPhrase || editTone.defaultClosing);
      setAllowReplies(Boolean(editingDedication.allowReplies));
      setReplyPrompt(editingDedication.replyPrompt || '');
    } else {
      const defaultTone = getDedicationTone('carino');
      setSelectedTrack(track || null);
      setRecipientName('');
      setSenderName('');
      setDedicationText('');
      setTheme('warm');
      setTone(defaultTone.id);
      setClosingPhrase(defaultTone.defaultClosing);
      setAllowReplies(false);
      setReplyPrompt('');
    }
  }, [isOpen, track, editingDedication]);

  const filteredPickerTracks = useMemo(() => {
    if (!allTracks.length) return [];
    const q = trackSearch.trim().toLowerCase();
    const list = q
      ? allTracks.filter(
          (t) =>
            (t.title || '').toLowerCase().includes(q) ||
            (t.artist || '').toLowerCase().includes(q) ||
            (t.album || '').toLowerCase().includes(q)
        )
      : allTracks;
    return list.slice(0, 30);
  }, [allTracks, trackSearch]);

  if (!isOpen) return null;

  const isUnlocked = Boolean(verifiedPinHash);
  const activeTone = getDedicationTone(tone);
  const activeTheme = getDedicationTheme(theme);

  const handleSelectTone = (nextToneId) => {
    const prevTone = getDedicationTone(tone);
    const nextTone = getDedicationTone(nextToneId);
    setTone(nextTone.id);
    // Update closing phrase automatically if the user hadn't written a custom one
    if (!closingPhrase.trim() || closingPhrase.trim() === prevTone.defaultClosing) {
      setClosingPhrase(nextTone.defaultClosing);
    }
  };

  const handleApplySuggestion = (snippet) => {
    setDedicationText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return snippet;
      const combined = `${trimmed}\n\n${snippet}`;
      return combined.slice(0, 1000);
    });
  };

  const handleVerifyPin = async (e) => {
    e.preventDefault();
    setPinError('');
    setIsVerifyingPin(true);
    try {
      const res = await verifyGeneralAppPin(pinInput, { updateSession: false });
      if (!res.valid) {
        setPinError(res.message || 'Código general incorrecto.');
        setPinInput('');
        return;
      }
      setVerifiedPinHash(res.pinHash);
    } catch (err) {
      setPinError(err?.message || 'No se pudo verificar el código.');
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!verifiedPinHash || !selectedTrack || !dedicationText.trim()) return;

    setSaveError('');
    setIsSaving(true);
    try {
      const saved = await saveDedication({
        pinHash: verifiedPinHash,
        dedication: {
          id: editingDedication?.id || undefined,
          trackId: selectedTrack.id,
          trackTitle: selectedTrack.title || 'Sin título',
          trackArtist: selectedTrack.artist || 'Artista desconocido',
          trackAlbum: selectedTrack.album || '',
          trackDuration: Number(selectedTrack.duration) || 0,
          hasCover:
            selectedTrack.hasCover !== undefined
              ? Boolean(selectedTrack.hasCover)
              : Boolean(selectedTrack.coverUrl),
          recipientName: recipientName.trim(),
          senderName: senderName.trim(),
          dedicationText: dedicationText.trim(),
          theme,
          tone,
          closingPhrase: closingPhrase.trim(),
          allowReplies: Boolean(allowReplies),
          replyPrompt: allowReplies ? replyPrompt.trim() : '',
          createdAt: editingDedication?.createdAt
        }
      });

      setResult(saved);
      onSaved?.(saved);
    } catch (err) {
      setSaveError(err?.message || 'Error al generar el enlace de dedicatoria.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyLink = async () => {
    if (!result?.shareUrl) return;
    const ok = await copyTextSafe(result.shareUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (!result?.shareUrl || typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: result.dedication.recipientName
          ? `Canción dedicada para ${result.dedication.recipientName}`
          : `Te dediqué "${result.dedication.trackTitle}"`,
        text: result.dedication.allowReplies
          ? `Escucha "${result.dedication.trackTitle}", lee mi dedicatoria y respóndeme ahí mismo:`
          : `Escucha "${result.dedication.trackTitle}" y lee la dedicatoria que preparé para ti:`,
        url: result.shareUrl
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      className="fixed inset-0 z-[110] bg-[#1c1c19]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl bg-[#fcf9f4] text-[#1c1c19] border-t-[3px] sm:border-[3px] border-[#1c1c19] sm:shadow-[8px_8px_0_0_#1c1c19] overflow-hidden max-h-[93dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#ffdc73] border-b-2 border-[#1c1c19] shrink-0">
          <div className="min-w-0 pr-2">
            <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
              <Gift className="w-4 h-4 shrink-0" />
              <span>
                {result
                  ? 'Enlace listo para enviar'
                  : editingDedication
                  ? 'Editar dedicatoria'
                  : 'Dedicar 1 canción'}
              </span>
            </h3>
            <p className="text-[11px] font-bold text-[#1c1c19]/75 mt-0.5">
              {result
                ? result.dedication.allowReplies
                  ? 'Enlace público con chat en la canción habilitado'
                  : 'Enlace público solo lectura · 1 canción y su mensaje'
                : 'Requiere código general para crear · Personaliza tono, estilo y chat'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 bg-white border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-[#1c1c19] hover:text-white transition shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5 space-y-5">
          {/* Selected Track Preview Card (when track is known) */}
          {selectedTrack && (
            <div className="flex items-center gap-3 p-3 bg-white border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19]">
              <div className="w-12 h-12 border-2 border-[#1c1c19] bg-[#f6f3ee] overflow-hidden shrink-0 flex items-center justify-center">
                {selectedTrack.coverUrl ? (
                  <img
                    src={selectedTrack.coverUrl}
                    alt={selectedTrack.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Music className="w-5 h-5 text-[#0f4369]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-[#1c1c19] truncate">{selectedTrack.title}</p>
                <p className="text-xs font-semibold text-[#5c5a53] truncate">
                  {selectedTrack.artist}
                  {selectedTrack.album ? ` · ${selectedTrack.album}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedTrack.duration > 0 && (
                  <span className="text-[11px] font-mono font-bold text-[#5c5a53]">
                    {formatDuration(selectedTrack.duration)}
                  </span>
                )}
                {!result && !editingDedication && allTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTrack(null)}
                    className="px-2 py-1 bg-[#f6f3ee] border border-[#1c1c19] text-[10px] font-black uppercase hover:bg-[#ffdc73] transition"
                  >
                    Cambiar
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ==================== STEP 1: GENERAL APP PIN GATE ==================== */}
          {!isUnlocked && !result && (
            <form onSubmit={handleVerifyPin} className="space-y-4">
              <div className="p-4 bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#0f4369] space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-[#1c1c19] text-[#ffdc73] flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#1c1c19]">
                      Verificación de código general
                    </h4>
                    <p className="text-xs font-medium text-[#5c5a53] mt-0.5 leading-relaxed">
                      Solo quien conozca el <strong>código general de la app</strong> puede escribir o
                      editar una dedicatoria y decidir si el enlace permite respuestas. Quien reciba
                      el link podrá escuchar y leer sin código.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19] mb-1.5">
                    Código general de la app
                  </label>
                  <div className="relative">
                    <input
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoFocus
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        setPinError('');
                      }}
                      placeholder="Ingresa tu PIN general"
                      maxLength={12}
                      className="w-full bg-[#fcf9f4] text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] pl-3.5 pr-10 py-2.5 text-base font-black tracking-widest outline-none focus:bg-white focus:shadow-[3px_3px_0_0_#0f4369]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5c5a53] hover:text-[#1c1c19]"
                      title={showPin ? 'Ocultar código' : 'Mostrar código'}
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {pinError && (
                  <div className="flex items-center gap-2 p-2.5 bg-rose-100 border-2 border-rose-700 text-rose-900 text-xs font-bold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{pinError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isVerifyingPin || !pinInput.trim()}
                  className="w-full py-2.5 bg-[#1c1c19] hover:bg-[#0f4369] text-white border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#0f4369] hover:shadow-none font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 disabled:opacity-40 transition"
                >
                  {isVerifyingPin ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Unlock className="w-4 h-4 text-[#ffdc73]" />
                  )}
                  <span>Desbloquear editor de dedicatoria</span>
                </button>
              </div>
            </form>
          )}

          {/* ==================== STEP 2: COMPOSE DEDICATION ==================== */}
          {isUnlocked && !result && (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-100 border-2 border-[#1c1c19] text-emerald-950 text-[11px] font-black uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>Código general verificado · Personaliza tu dedicatoria</span>
              </div>

              {/* Song Picker if no track preselected */}
              {!selectedTrack && (
                <div className="space-y-2 p-3 bg-white border-2 border-[#1c1c19]">
                  <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19]">
                    1. Elige la canción (solo 1)
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#5c5a53] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={trackSearch}
                      onChange={(e) => setTrackSearch(e.target.value)}
                      placeholder="Buscar por título, artista o álbum..."
                      className="w-full bg-[#fcf9f4] text-[#1c1c19] border-2 border-[#1c1c19] pl-8 pr-3 py-2 text-xs font-bold outline-none focus:bg-white"
                    />
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-[#1c1c19]/15 border-2 border-[#1c1c19] bg-[#fcf9f4]">
                    {filteredPickerTracks.length === 0 ? (
                      <p className="p-3 text-xs font-semibold text-[#5c5a53] text-center">
                        No se encontraron canciones.
                      </p>
                    ) : (
                      filteredPickerTracks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTrack(t)}
                          className="w-full flex items-center gap-2.5 p-2 text-left hover:bg-[#ffdc73]/50 transition"
                        >
                          <div className="w-8 h-8 border border-[#1c1c19] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                            {t.coverUrl ? (
                              <img src={t.coverUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <Music className="w-3.5 h-3.5 text-[#5c5a53]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-black text-[#1c1c19] truncate">{t.title}</p>
                            <p className="text-[11px] font-semibold text-[#5c5a53] truncate">
                              {t.artist}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono font-bold text-[#5c5a53] shrink-0">
                            {formatDuration(t.duration)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Tone selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19]">
                    Tono de la dedicatoria
                  </label>
                  <span className="text-[10px] font-bold text-[#5c5a53]">
                    {activeTone.shortDesc}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {Object.values(DEDICATION_TONES).map((t) => {
                    const active = tone === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectTone(t.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-2 border-2 border-[#1c1c19] text-left transition ${
                          active
                            ? 'bg-[#1c1c19] text-[#ffdc73] shadow-[2px_2px_0_0_#0f4369]'
                            : 'bg-white text-[#1c1c19] hover:bg-[#ffdc73]/40'
                        }`}
                        title={t.shortDesc}
                      >
                        <DedicationToneIcon icon={t.icon} className="w-3.5 h-3.5 shrink-0" />
                        <span className="text-[10px] font-black uppercase tracking-wide truncate">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Para / De / Frase de cierre */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19] mb-1">
                    Para (opcional)
                  </label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Ej: Sofía, Mamá..."
                    maxLength={80}
                    className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] px-3 py-2 text-sm font-semibold outline-none focus:shadow-[3px_3px_0_0_#0f4369]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19] mb-1">
                    De parte de (opcional)
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Ej: Tu nombre..."
                    maxLength={80}
                    className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] px-3 py-2 text-sm font-semibold outline-none focus:shadow-[3px_3px_0_0_#0f4369]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19] mb-1">
                    Frase de cierre
                  </label>
                  <input
                    type="text"
                    value={closingPhrase}
                    onChange={(e) => setClosingPhrase(e.target.value)}
                    placeholder={activeTone.defaultClosing}
                    maxLength={60}
                    className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] px-3 py-2 text-sm font-semibold outline-none focus:shadow-[3px_3px_0_0_#0f4369]"
                  />
                </div>
              </div>

              {/* Dedication message + Tone-based quick ideas */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19]">
                    Dedicatoria *
                  </label>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowSuggestions((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 border border-[#1c1c19] text-[10px] font-black uppercase tracking-wider transition ${
                        showSuggestions
                          ? 'bg-[#ffdc73] text-[#1c1c19]'
                          : 'bg-white text-[#1c1c19] hover:bg-[#ffdc73]/60'
                      }`}
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>Ideas ({activeTone.label})</span>
                    </button>
                    <span className="text-[10px] font-mono font-bold text-[#5c5a53]">
                      {dedicationText.length}/1000
                    </span>
                  </div>
                </div>

                {showSuggestions && (
                  <div className="p-2.5 bg-white border-2 border-[#1c1c19] space-y-1.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#5c5a53]">
                      Toca una idea para insertarla en tu mensaje:
                    </p>
                    <div className="space-y-1.5">
                      {activeTone.suggestions.map((snippet, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleApplySuggestion(snippet)}
                          className="w-full text-left px-2.5 py-2 bg-[#fcf9f4] hover:bg-[#ffdc73]/50 border border-[#1c1c19]/30 text-xs font-medium text-[#1c1c19] leading-snug transition"
                        >
                          “{snippet}”
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <textarea
                  value={dedicationText}
                  onChange={(e) => setDedicationText(e.target.value)}
                  placeholder={`Escribe aquí tu mensaje (${activeTone.shortDesc.toLowerCase()}) para acompañar esta canción...`}
                  rows={4}
                  maxLength={1000}
                  required
                  className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:shadow-[3px_3px_0_0_#0f4369] resize-y"
                />
              </div>

              {/* Card visual style selector (10 editorial themes) */}
              <div className="space-y-2">
                <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19]">
                  Estilo visual de la tarjeta
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {Object.values(DEDICATION_THEMES).map((t) => {
                    const active = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`flex items-center gap-2 px-2.5 py-2 border-2 border-[#1c1c19] text-left transition ${
                          active
                            ? 'bg-[#ffdc73] shadow-[2px_2px_0_0_#1c1c19]'
                            : 'bg-white hover:bg-[#f6f3ee]'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 border border-[#1c1c19] shrink-0 ${t.swatch}`}
                        />
                        <span className="text-[10px] font-black uppercase leading-tight truncate">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Live Preview Strip */}
                <div
                  className={`${activeTheme.cardBg} border-2 ${activeTheme.border} overflow-hidden`}
                >
                  <div
                    className={`${activeTheme.headerBg} ${activeTheme.headerText} px-3 py-1.5 border-b border-current/20 flex items-center justify-between gap-2`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 truncate">
                      <DedicationToneIcon icon={activeTone.icon} className="w-3 h-3 shrink-0" />
                      <span className="truncate">{activeTone.ribbonLabel}</span>
                    </span>
                    {recipientName.trim() && (
                      <span
                        className={`px-1.5 py-0.5 text-[9px] font-black uppercase border ${activeTheme.headerBadge} shrink-0`}
                      >
                        Para: {recipientName.trim()}
                      </span>
                    )}
                  </div>
                  <div
                    className={`px-3 py-2 flex items-center justify-between gap-2 text-[11px] ${activeTheme.textPrimary}`}
                  >
                    <span className="font-bold opacity-80 truncate">
                      {activeTone.letterTitle}
                    </span>
                    <span className={`font-black uppercase text-[10px] ${activeTheme.textMuted} shrink-0`}>
                      — {closingPhrase.trim() || activeTone.defaultClosing}
                      {senderName.trim() ? `, ${senderName.trim()}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* ==================== SONG-BASED CHAT PERMISSION TOGGLE ==================== */}
              <div
                className={`p-4 border-2 border-[#1c1c19] transition space-y-3 ${
                  allowReplies
                    ? 'bg-emerald-50 shadow-[4px_4px_0_0_#1c1c19]'
                    : 'bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 border-2 border-[#1c1c19] flex items-center justify-center shrink-0 ${
                        allowReplies
                          ? 'bg-emerald-400 text-[#1c1c19]'
                          : 'bg-[#f6f3ee] text-[#5c5a53]'
                      }`}
                    >
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#1c1c19]">
                        Permitir respuestas (chat en la canción)
                      </h4>
                      <p className="text-[11px] font-semibold text-[#5c5a53] leading-relaxed mt-0.5">
                        {allowReplies
                          ? 'Activado: quien reciba este link podrá responderte y marcar momentos exactos de la canción. Tú podrás contestarle desde tus Dedicatorias o desde el mismo link.'
                          : 'Desactivado (solo lectura): la persona solo podrá escuchar la canción y leer tu dedicatoria, sin caja de respuestas.'}
                      </p>
                    </div>
                  </div>

                  {/* Neo-brutalist Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allowReplies}
                    onClick={() => setAllowReplies((v) => !v)}
                    className={`relative w-12 h-7 border-2 border-[#1c1c19] shrink-0 transition-colors cursor-pointer ${
                      allowReplies ? 'bg-emerald-400' : 'bg-[#e8e3d9]'
                    }`}
                    title={allowReplies ? 'Desactivar respuestas' : 'Activar respuestas'}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 bg-[#1c1c19] transition-transform ${
                        allowReplies ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {allowReplies && (
                  <div className="pt-2 border-t border-[#1c1c19]/15 space-y-1.5">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-[#1c1c19]">
                      Pregunta o invitación al chat (opcional)
                    </label>
                    <input
                      type="text"
                      value={replyPrompt}
                      onChange={(e) => setReplyPrompt(e.target.value)}
                      placeholder={activeTone.defaultReplyPrompt}
                      maxLength={140}
                      className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] px-3 py-2 text-xs font-semibold outline-none focus:shadow-[3px_3px_0_0_#0f4369]"
                    />
                    <p className="text-[10px] font-semibold text-emerald-900/80">
                      Si lo dejas vacío se mostrará: “{activeTone.defaultReplyPrompt}”. Podrás
                      desactivar el chat más adelante editando la dedicatoria.
                    </p>
                  </div>
                )}
              </div>

              {saveError && (
                <div className="flex items-center gap-2 p-2.5 bg-rose-100 border-2 border-rose-700 text-rose-900 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 bg-white border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider hover:bg-[#f6f3ee]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !selectedTrack || !dedicationText.trim()}
                  className="px-5 py-2.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-widest flex items-center gap-2 disabled:opacity-40 transition"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>
                    {editingDedication ? 'Guardar cambios' : 'Generar link de dedicatoria'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* ==================== STEP 3: SHARE READY ==================== */}
          {result && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-100 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-950 font-black text-xs uppercase tracking-widest">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>
                      {editingDedication
                        ? 'Dedicatoria actualizada'
                        : '¡Link de dedicatoria generado!'}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-black uppercase border border-[#1c1c19] ${
                      result.dedication.allowReplies
                        ? 'bg-[#ffdc73] text-[#1c1c19]'
                        : 'bg-white text-[#1c1c19]'
                    }`}
                  >
                    {result.dedication.allowReplies ? 'Chat habilitado' : 'Solo lectura'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-emerald-950/85 leading-relaxed">
                  {result.dedication.allowReplies ? (
                    <>
                      Quien abra este enlace podrá <strong>escuchar solo esta canción</strong>,{' '}
                      <strong>leer tu dedicatoria</strong> y{' '}
                      <strong>responderte en el chat de la canción</strong> sin necesidad de PIN.
                    </>
                  ) : (
                    <>
                      Cualquier persona con este enlace podrá{' '}
                      <strong>escuchar solo esta canción</strong> y{' '}
                      <strong>leer tu dedicatoria sin restricciones</strong> (sin caja de
                      respuestas).
                    </>
                  )}
                </p>
              </div>

              {/* Copyable URL */}
              <div>
                <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19] mb-1.5">
                  Enlace público (sin restricciones)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={result.shareUrl}
                    onFocus={(e) => e.target.select()}
                    className="flex-1 bg-white text-[#1c1c19] border-2 border-[#1c1c19] px-3 py-2 text-xs font-mono font-bold outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`px-4 py-2 border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none shrink-0 transition ${
                      copied ? 'bg-emerald-400 text-[#1c1c19]' : 'bg-[#ffdc73] text-[#1c1c19]'
                    }`}
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              {/* Share Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={buildWhatsAppShareUrl(result.dedication, result.shareUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Enviar por WhatsApp</span>
                </a>

                {canNativeShare ? (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider transition"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Compartir...</span>
                  </button>
                ) : (
                  <a
                    href={result.shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider transition"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Abrir vista previa</span>
                  </a>
                )}
              </div>

              {canNativeShare && (
                <a
                  href={result.shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#f6f3ee] hover:bg-white border-2 border-[#1c1c19] text-[#1c1c19] text-xs font-black uppercase tracking-wider transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir vista previa en nueva pestaña</span>
                </a>
              )}

              {!result.synced && (
                <div className="p-3 bg-amber-50 border-2 border-amber-700/60 text-amber-950 text-[11px] font-semibold leading-relaxed">
                  <strong>Actualiza Supabase para activar enlaces cortos y chat en vivo:</strong>{' '}
                  ejecuta el script actualizado{' '}
                  <code className="font-mono bg-amber-100 px-1">supabase_music_dedications.sql</code>{' '}
                  en tu Supabase SQL Editor. Mientras tanto se generó un enlace directo
                  autocontenido{result.dedication.allowReplies ? ' (el chat requiere sincronización con Supabase)' : ''}.
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 bg-[#1c1c19] text-white text-xs font-black uppercase tracking-widest hover:bg-[#0f4369] transition"
                >
                  Listo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
