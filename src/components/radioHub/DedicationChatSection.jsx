import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare,
  Send,
  Timer,
  Play,
  RefreshCw,
  Lock,
  Unlock,
  Trash2,
  Loader2,
  AlertCircle,
  X,
  Music
} from 'lucide-react';
import {
  fetchDedicationMessages,
  postRecipientReply,
  postCreatorMessage,
  deleteDedicationMessage,
  subscribeToDedicationMessages,
  getDedicationTheme,
  getDedicationTone
} from '../../services/musicDedicationService';
import { formatDuration } from './musicUtils';
import { GeneralPinConfirmModal } from './DedicateTrackModal';

function formatMessageTime(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();

    if (sameDay) {
      return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

export default function DedicationChatSection({
  dedication,
  themeOverride = null,
  currentTime = 0,
  canUseSongTime = false,
  onSeekToTimestamp = null,
  ownerMode = false, // true when opened inside /musica owner dashboard
  onMessagesChanged = null
}) {
  const theme = themeOverride || getDedicationTheme(dedication?.theme);
  const tone = getDedicationTone(dedication?.tone);

  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [needsSqlUpdate, setNeedsSqlUpdate] = useState(false);

  const dedicationId = dedication?.id || '';
  const isEncodedLink = Boolean(dedication?.isEncodedLink);
  const dedicationSenderName = dedication?.senderName || '';
  const dedicationRecipientName = dedication?.recipientName || '';

  // Composer state
  const storageKey = dedicationId ? `pc_radio_dedication_chat_name_${dedicationId}` : '';
  const [senderRole, setSenderRole] = useState(ownerMode ? 'creator' : 'recipient');
  const [creatorPinHash, setCreatorPinHash] = useState('');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingDeleteMsgId, setPendingDeleteMsgId] = useState('');

  const getDefaultNameForRole = useCallback(
    (role) => {
      if (role === 'creator') return dedicationSenderName || 'Autor';
      try {
        const saved = storageKey ? localStorage.getItem(storageKey) : '';
        if (saved) return saved;
      } catch {
        // Ignore
      }
      return dedicationRecipientName || '';
    },
    [dedicationSenderName, dedicationRecipientName, storageKey]
  );

  const [nameInput, setNameInput] = useState(() => getDefaultNameForRole(ownerMode ? 'creator' : 'recipient'));
  const [messageInput, setMessageInput] = useState('');
  const [attachSongMoment, setAttachSongMoment] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const listEndRef = useRef(null);
  const prevCountRef = useRef(0);
  const onMessagesChangedRef = useRef(onMessagesChanged);

  useEffect(() => {
    onMessagesChangedRef.current = onMessagesChanged;
  }, [onMessagesChanged]);

  const switchRole = useCallback(
    (nextRole) => {
      setSenderRole(nextRole);
      setNameInput(getDefaultNameForRole(nextRole));
    },
    [getDefaultNameForRole]
  );

  const loadMessages = useCallback(
    async ({ silent = false } = {}) => {
      if (!dedicationId || isEncodedLink) return;
      if (!silent) setIsRefreshing(true);
      try {
        const res = await fetchDedicationMessages(dedicationId);
        setMessages(res.messages || []);
        setNeedsSqlUpdate(Boolean(res.needsSqlUpdate));
        onMessagesChangedRef.current?.(res.messages || []);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [dedicationId, isEncodedLink]
  );

  // Initial load + Realtime subscription + gentle 12s fallback polling
  useEffect(() => {
    if (!dedicationId || isEncodedLink) return;

    let active = true;
    fetchDedicationMessages(dedicationId)
      .then((res) => {
        if (!active) return;
        setMessages(res.messages || []);
        setNeedsSqlUpdate(Boolean(res.needsSqlUpdate));
        onMessagesChangedRef.current?.(res.messages || []);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const unsubscribe = subscribeToDedicationMessages(dedicationId, {
      onInsert: (newMsg) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          const next = [...prev, newMsg];
          onMessagesChangedRef.current?.(next);
          return next;
        });
      },
      onDelete: (deletedId) => {
        setMessages((prev) => {
          const next = prev.filter((m) => m.id !== deletedId);
          onMessagesChangedRef.current?.(next);
          return next;
        });
      }
    });

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadMessages({ silent: true });
      }
    }, 12000);

    return () => {
      active = false;
      unsubscribe();
      clearInterval(interval);
    };
  }, [dedicationId, isEncodedLink, loadMessages]);

  // Smooth scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > prevCountRef.current && prevCountRef.current > 0) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  if (!dedication) return null;

  const isCreatorUnlocked = Boolean(creatorPinHash);
  const promptText = dedication.replyPrompt?.trim() || tone.defaultReplyPrompt;
  const roundedTime = Math.max(0, Math.floor(Number(currentTime) || 0));

  const handleSend = async (e) => {
    e.preventDefault();
    const cleanText = messageInput.trim();
    if (!cleanText || isSending) return;

    if (senderRole === 'creator' && !creatorPinHash) {
      setPinModalOpen(true);
      return;
    }

    setErrorMsg('');
    setIsSending(true);
    try {
      const ts = attachSongMoment && canUseSongTime ? roundedTime : null;

      let created;
      if (senderRole === 'creator') {
        created = await postCreatorMessage({
          pinHash: creatorPinHash,
          dedicationId: dedication.id,
          senderName: nameInput.trim(),
          messageText: cleanText,
          songTimestamp: ts
        });
      } else {
        if (storageKey && nameInput.trim()) {
          try {
            localStorage.setItem(storageKey, nameInput.trim());
          } catch {
            // Ignore
          }
        }
        created = await postRecipientReply({
          dedicationId: dedication.id,
          senderName: nameInput.trim(),
          messageText: cleanText,
          songTimestamp: ts
        });
      }

      if (created) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === created.id)) return prev;
          const next = [...prev, created];
          onMessagesChangedRef.current?.(next);
          return next;
        });
      }
      setMessageInput('');
      setAttachSongMoment(false);
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo enviar el mensaje.');
    } finally {
      setIsSending(false);
    }
  };

  const handleRequestDeleteMessage = (msgId) => {
    if (creatorPinHash) {
      executeDeleteMessage(creatorPinHash, msgId);
    } else {
      setPendingDeleteMsgId(msgId);
      setPinModalOpen(true);
    }
  };

  const executeDeleteMessage = async (pinHash, msgId) => {
    try {
      await deleteDedicationMessage({ pinHash, messageId: msgId });
      setMessages((prev) => {
        const next = prev.filter((m) => m.id !== msgId);
        onMessagesChangedRef.current?.(next);
        return next;
      });
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo eliminar el mensaje.');
    }
  };

  const handlePinConfirmed = async (pinHash) => {
    setCreatorPinHash(pinHash);
    if (pendingDeleteMsgId) {
      const target = pendingDeleteMsgId;
      setPendingDeleteMsgId('');
      await executeDeleteMessage(pinHash, target);
    } else {
      switchRole('creator');
    }
  };

  return (
    <>
      <section
        className={`${theme.cardBg} border-[3px] ${theme.border} ${theme.shadow} overflow-hidden`}
      >
        {/* Chat Header */}
        <div
          className={`${theme.headerBg} ${theme.headerText} border-b-[3px] ${theme.border} px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-black uppercase tracking-widest truncate">
              Chat de esta canción
            </span>
            <span
              className={`px-2 py-0.5 text-[10px] font-black border ${theme.headerBadge}`}
            >
              {messages.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {!ownerMode && !dedication.isEncodedLink && (
              <button
                type="button"
                onClick={() => {
                  if (senderRole === 'creator') {
                    switchRole('recipient');
                  } else if (isCreatorUnlocked) {
                    switchRole('creator');
                  } else {
                    setPendingDeleteMsgId('');
                    setPinModalOpen(true);
                  }
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-black uppercase tracking-wider border ${theme.headerBadge} hover:opacity-90 transition`}
                title={
                  senderRole === 'creator'
                    ? 'Volver a vista de receptor'
                    : 'Responder como autor (requiere código general)'
                }
              >
                {senderRole === 'creator' ? (
                  <>
                    <Unlock className="w-3 h-3" />
                    <span>Modo autor</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3" />
                    <span>Soy el autor</span>
                  </>
                )}
              </button>
            )}

            {!dedication.isEncodedLink && (
              <button
                type="button"
                onClick={() => loadMessages({ silent: false })}
                disabled={isRefreshing}
                className={`p-1.5 border ${theme.headerBadge} hover:opacity-90 transition`}
                title="Actualizar mensajes"
                aria-label="Actualizar mensajes"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Prompt Banner */}
        <div
          className={`px-4 sm:px-5 py-2.5 border-b border-current/15 ${theme.noteBg} flex items-center justify-between gap-2`}
        >
          <p className={`text-xs font-semibold ${theme.textMuted} leading-snug`}>
            {promptText}
          </p>
        </div>

        {/* Messages Area */}
        <div className="p-4 sm:p-5 space-y-4">
          {dedication.isEncodedLink || needsSqlUpdate ? (
            <div className="p-3.5 bg-amber-50 text-amber-950 border-2 border-[#1c1c19] text-xs font-semibold leading-relaxed">
              <strong>Chat en pausa:</strong> para que las respuestas se guarden y se sincronicen
              entre dispositivos, ejecuta el script actualizado{' '}
              <code className="font-mono bg-amber-100 px-1">supabase_music_dedications.sql</code> en
              tu Supabase SQL Editor.
            </div>
          ) : (
            <>
              <div className="max-h-80 overflow-y-auto space-y-3 pr-1">
                {isLoading ? (
                  <div className="py-8 flex flex-col items-center justify-center gap-2 opacity-70">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-[11px] font-black uppercase tracking-wider">
                      Cargando conversación...
                    </span>
                  </div>
                ) : messages.length === 0 ? (
                  <div
                    className={`py-7 px-4 border-2 border-dashed border-current/25 text-center space-y-1.5 ${theme.noteBg}`}
                  >
                    <p className="text-xs font-black uppercase tracking-wider">
                      Aún no hay mensajes sobre esta canción
                    </p>
                    <p className={`text-xs font-medium ${theme.textMuted}`}>
                      {ownerMode
                        ? 'Cuando la persona responda desde el enlace, sus mensajes aparecerán aquí.'
                        : 'Sé la primera persona en responder y contar qué te transmitió esta canción.'}
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isCreatorMsg = msg.senderRole === 'creator';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCreatorMsg ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[88%] sm:max-w-[80%] border-2 p-3 space-y-1.5 ${
                            isCreatorMsg ? theme.bubbleCreator : theme.bubbleRecipient
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[10px] font-black uppercase tracking-wider truncate">
                                {msg.senderName || (isCreatorMsg ? 'Autor' : 'Invitado')}
                              </span>
                              {isCreatorMsg && (
                                <span className="px-1.5 py-0.2 text-[9px] font-black uppercase border border-current/35 opacity-80">
                                  Autor
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] font-mono opacity-70">
                                {formatMessageTime(msg.createdAt)}
                              </span>
                              {(ownerMode || isCreatorUnlocked) && (
                                <button
                                  type="button"
                                  onClick={() => handleRequestDeleteMessage(msg.id)}
                                  className="opacity-50 hover:opacity-100 transition"
                                  title="Eliminar mensaje (requiere código general)"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {msg.songTimestamp !== null && (
                            <button
                              type="button"
                              onClick={() => onSeekToTimestamp?.(msg.songTimestamp)}
                              disabled={!onSeekToTimestamp}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#1c1c19] text-[#ffdc73] border border-[#1c1c19] text-[10px] font-mono font-black hover:bg-[#0f4369] transition disabled:opacity-70"
                              title={`Ir al minuto ${formatDuration(msg.songTimestamp)} de la canción`}
                            >
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>{formatDuration(msg.songTimestamp)}</span>
                            </button>
                          )}

                          <p className="text-sm font-medium leading-relaxed whitespace-pre-line break-words">
                            {msg.messageText}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={listEndRef} />
              </div>

              {/* Composer */}
              {!dedication.allowReplies ? (
                <div className="p-3 bg-[#f6f3ee] text-[#5c5a53] border-2 border-[#1c1c19]/30 text-xs font-bold text-center">
                  Las respuestas están desactivadas actualmente para esta dedicatoria.
                </div>
              ) : ownerMode && !isCreatorUnlocked ? (
                <div className="p-3.5 bg-[#fcf9f4] text-[#1c1c19] border-2 border-[#1c1c19] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-[#5c5a53]">
                    Desbloquea con tu <strong>código general</strong> para responder en este chat
                    como autor.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingDeleteMsgId('');
                      setPinModalOpen(true);
                    }}
                    className="px-4 py-2 bg-[#1c1c19] hover:bg-[#0f4369] text-white border-2 border-[#1c1c19] text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#ffdc73]" />
                    <span>Desbloquear para responder</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSend} className="space-y-2.5 pt-2 border-t border-current/15">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder={
                        senderRole === 'creator'
                          ? 'Tu nombre (Autor)'
                          : 'Tu nombre (opcional)'
                      }
                      maxLength={80}
                      className={`flex-1 min-w-[150px] border-2 ${theme.border} px-3 py-1.5 text-xs font-bold outline-none ${
                        theme.isDark
                          ? 'bg-[#161614] text-[#fcf9f4] placeholder-[#8b877d]'
                          : 'bg-white text-[#1c1c19] placeholder-[#8b877d]'
                      }`}
                    />

                    {canUseSongTime && (
                      <button
                        type="button"
                        onClick={() => setAttachSongMoment((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border-2 ${theme.border} text-[10px] font-black uppercase tracking-wider transition ${
                          attachSongMoment
                            ? 'bg-[#ffdc73] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                            : theme.isDark
                            ? 'bg-[#2a2a26] text-[#fcf9f4] hover:bg-[#3a3a34]'
                            : 'bg-[#fcf9f4] text-[#1c1c19] hover:bg-[#ffdc73]/60'
                        }`}
                        title="Adjuntar el segundo actual de la canción a tu mensaje"
                      >
                        <Timer className="w-3.5 h-3.5" />
                        <span>
                          {attachSongMoment
                            ? `Momento ${formatDuration(roundedTime)}`
                            : `Marcar ${formatDuration(roundedTime)}`}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-end gap-2">
                    <textarea
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSend(e);
                        }
                      }}
                      placeholder={
                        senderRole === 'creator'
                          ? 'Escribe tu respuesta como autor...'
                          : 'Escribe tu respuesta sobre esta canción...'
                      }
                      rows={2}
                      maxLength={1000}
                      className={`flex-1 border-2 ${theme.border} px-3 py-2 text-sm leading-snug outline-none resize-none ${
                        theme.isDark
                          ? 'bg-[#161614] text-[#fcf9f4] placeholder-[#8b877d]'
                          : 'bg-white text-[#1c1c19] placeholder-[#8b877d]'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={isSending || !messageInput.trim()}
                      className={`px-4 py-3 ${theme.accentBg} ${theme.accentText} border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none font-black uppercase tracking-wider text-xs flex items-center gap-1.5 disabled:opacity-40 transition shrink-0`}
                    >
                      {isSending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span className="hidden sm:inline">Enviar</span>
                    </button>
                  </div>

                  {errorMsg && (
                    <div className="flex items-center gap-2 p-2 bg-rose-100 border-2 border-rose-700 text-rose-950 text-xs font-bold">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                </form>
              )}
            </>
          )}
        </div>
      </section>

      <GeneralPinConfirmModal
        isOpen={pinModalOpen}
        onClose={() => {
          setPinModalOpen(false);
          setPendingDeleteMsgId('');
        }}
        title={pendingDeleteMsgId ? 'Eliminar mensaje' : 'Modo autor en el chat'}
        subtitle={
          pendingDeleteMsgId
            ? 'Ingresa tu código general de la app para eliminar este mensaje.'
            : 'Ingresa tu código general de la app para responder como autor en este chat.'
        }
        confirmLabel={pendingDeleteMsgId ? 'Eliminar' : 'Desbloquear'}
        danger={Boolean(pendingDeleteMsgId)}
        onConfirmed={handlePinConfirmed}
      />
    </>
  );
}

/**
 * Modal wrapper used in /musica -> Dedicatorias so the owner can open and reply
 * to any song-based chat directly from their Music dashboard.
 */
export function DedicationChatModal({
  isOpen,
  onClose,
  dedication,
  currentTime = 0,
  isPlayingThisTrack = false,
  onPlayAtTimestamp = null,
  onMessagesChanged = null
}) {
  if (!isOpen || !dedication) return null;

  return (
    <div
      className="fixed inset-0 z-[115] bg-[#1c1c19]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-[#fcf9f4] text-[#1c1c19] border-t-[3px] sm:border-[3px] border-[#1c1c19] sm:shadow-[8px_8px_0_0_#1c1c19] overflow-hidden max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-[#1c1c19] text-white border-b-2 border-[#1c1c19] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Music className="w-4 h-4 text-[#ffdc73] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-wider truncate">
                {dedication.trackTitle}
              </p>
              <p className="text-[11px] font-semibold text-white/75 truncate">
                {dedication.recipientName
                  ? `Conversación con ${dedication.recipientName}`
                  : dedication.trackArtist}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 bg-white border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-[#ffdc73] transition shrink-0"
            aria-label="Cerrar chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 bg-[#fcf9f4]">
          <DedicationChatSection
            key={dedication.id}
            dedication={dedication}
            themeOverride={getDedicationTheme('warm')}
            currentTime={isPlayingThisTrack ? currentTime : 0}
            canUseSongTime={isPlayingThisTrack}
            onSeekToTimestamp={onPlayAtTimestamp}
            ownerMode
            onMessagesChanged={onMessagesChanged}
          />
        </div>
      </div>
    </div>
  );
}
