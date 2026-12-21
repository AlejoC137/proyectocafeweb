import { Volume2, ShieldAlert, AlertTriangle, X, Check, Radio } from 'lucide-react';
import { VOLUME_LEVELS } from '../../utils/audioNormalization';

export default function VolumeNormalizationModal({
  isOpen,
  onClose,
  settings,
  isNormalizationSupported,
  isNormalizationOverridden,
  activeGainInfo,
  pendingChange,
  onRequestChange,
  onConfirmPending,
  onCancelPending
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#f6f3ee] border-[3px] border-[#1c1c19] shadow-[8px_8px_0_0_#1c1c19] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Normalización de volumen y seguridad auditiva"
      >
        {/* Header */}
        <div className="bg-[#ffdc73] border-b-2 border-[#1c1c19] px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-[#1c1c19]" />
            <h2 className="text-sm font-black uppercase tracking-wider text-[#1c1c19]">
              Normalización de Volumen
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 border-2 border-[#1c1c19] bg-white hover:bg-[#1c1c19] hover:text-white transition"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {!isNormalizationSupported && (
            <div className="p-3 bg-amber-100 border-2 border-[#1c1c19] flex items-start gap-2.5 text-xs font-bold text-[#1c1c19]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Este dispositivo o salida de audio remota no soporta Web Audio API completo. Se aplicará escalado básico de volumen.
              </span>
            </div>
          )}

          {isNormalizationOverridden && (
            <div className="p-3 bg-rose-100 border-2 border-[#1c1c19] flex items-start gap-2.5 text-xs font-bold text-rose-950">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                La normalización está anulada por una política externa del navegador o dispositivo remoto.
              </span>
            </div>
          )}

          {/* Main Toggle */}
          <div className="bg-white border-2 border-[#1c1c19] p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-black text-[#1c1c19]">Normalizar volumen</p>
              <p className="text-xs font-medium text-[#5c5a53]">
                Mantiene un nivel de sonoridad uniforme (LUFS) entre todas las canciones.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.normalizeVolume}
              disabled={isNormalizationOverridden}
              onClick={() => onRequestChange({ normalizeVolume: !settings.normalizeVolume })}
              className={`px-3 py-1.5 border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider transition shrink-0 ${
                settings.normalizeVolume
                  ? 'bg-emerald-400 text-[#1c1c19]'
                  : 'bg-[#f6f3ee] text-[#5c5a53]'
              } disabled:opacity-40`}
            >
              {settings.normalizeVolume ? 'Activo' : 'Inactivo'}
            </button>
          </div>

          {/* Volume Level Selector */}
          <div className="space-y-2">
            <p className="text-xs font-black uppercase tracking-wider text-[#1c1c19]">
              Nivel de sonoridad objetivo
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {Object.values(VOLUME_LEVELS).map((lvl) => {
                const active = settings.volumeLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    disabled={!settings.normalizeVolume || isNormalizationOverridden}
                    onClick={() => onRequestChange({ volumeLevel: lvl.id })}
                    className={`p-3 border-2 border-[#1c1c19] text-left transition ${
                      active
                        ? 'bg-[#ffdc73] shadow-[3px_3px_0_0_#1c1c19]'
                        : 'bg-white hover:bg-[#f6f3ee]'
                    } disabled:opacity-45`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-[#1c1c19]">{lvl.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#1c1c19]" />}
                    </div>
                    <p className="text-[11px] font-mono font-bold text-[#5c5a53] mt-0.5">
                      {lvl.targetLufs} LUFS
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] font-medium text-[#5c5a53]">
              {VOLUME_LEVELS[settings.volumeLevel]?.description}
            </p>
          </div>

          {/* Dynamic Podcast / Voice Normalization (OTFN) */}
          <div className="bg-white border-2 border-[#1c1c19] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Radio className="w-4 h-4 text-[#0f4369] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-black text-[#1c1c19] uppercase tracking-wider">
                  Balance dinámico en voz / podcasts (OTFN)
                </p>
                <p className="text-xs font-medium text-[#5c5a53]">
                  Ajuste automático sobre la marcha para pistas habladas o grabaciones suaves.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.dynamicPodcastNormalization}
              disabled={!settings.normalizeVolume || isNormalizationOverridden}
              onClick={() =>
                onRequestChange({
                  dynamicPodcastNormalization: !settings.dynamicPodcastNormalization
                })
              }
              className={`px-3 py-1.5 border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider transition shrink-0 ${
                settings.dynamicPodcastNormalization
                  ? 'bg-emerald-400 text-[#1c1c19]'
                  : 'bg-[#f6f3ee] text-[#5c5a53]'
              } disabled:opacity-40`}
            >
              {settings.dynamicPodcastNormalization ? 'On' : 'Off'}
            </button>
          </div>

          {/* Telemetry */}
          {settings.normalizeVolume && activeGainInfo && (
            <div className="px-3 py-2 bg-[#1c1c19] text-white text-[11px] font-mono flex items-center justify-between">
              <span>Ganancia aplicada: {activeGainInfo.gainDb >= 0 ? `+${activeGainInfo.gainDb}` : activeGainInfo.gainDb} dB</span>
              <span>{activeGainInfo.limitedByPeak ? 'Limitador True-Peak activo' : 'Techo -1.0 dBTP'}</span>
            </div>
          )}

          {/* Auditory Safety Confirmation Dialog (deferred mutation) */}
          {pendingChange && (
            <div
              className="p-4 bg-amber-100 border-[3px] border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] space-y-3"
              role="alertdialog"
              aria-label={pendingChange.safety.title}
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-[#1c1c19]">
                    {pendingChange.safety.title}
                  </p>
                  <p className="text-xs font-medium text-[#1c1c19]/90 mt-1">
                    {pendingChange.safety.message}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onCancelPending}
                  className="px-3 py-1.5 bg-white border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider text-[#1c1c19]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={onConfirmPending}
                  className="px-3 py-1.5 bg-[#1c1c19] text-[#ffdc73] border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider"
                >
                  Confirmar cambio
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
