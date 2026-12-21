import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Ticket,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function AgendaColumn({
  currentEvent,
  agendaEvents = [],
  eventCarouselIdx = 0,
  setEventCarouselIdx,
}) {
  const navigate = useNavigate();
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const borderColor = 'border-[#1F2937] dark:border-slate-700';
  const shadowColor =
    'shadow-[3px_3px_0px_0px_rgba(31,41,55,1)] dark:shadow-[3px_3px_0px_0px_rgba(239,68,68,0.4)]';
  const buttonHover = 'hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none';

  const hasMultiple = agendaEvents.length > 1;

  const handlePrev = (e) => {
    e.stopPropagation();
    if (!hasMultiple || !setEventCarouselIdx) return;
    setEventCarouselIdx((eventCarouselIdx - 1 + agendaEvents.length) % agendaEvents.length);
  };

  const handleNext = (e) => {
    e.stopPropagation();
    if (!hasMultiple || !setEventCarouselIdx) return;
    setEventCarouselIdx((eventCarouselIdx + 1) % agendaEvents.length);
  };

  const formatShortDate = (fecha) => {
    if (!fecha) return '';
    try {
      return new Date(fecha + 'T00:00:00').toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return fecha;
    }
  };

  const formatFullDate = (fecha) => {
    if (!fecha) return '';
    try {
      return new Date(fecha + 'T00:00:00').toLocaleDateString('es-ES', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return fecha;
    }
  };

  return (
    <>
      <div
        className={`w-full h-full flex-1 flex-col flex border-[2.5px] ${borderColor} bg-white dark:bg-[#161722] text-black dark:text-white rounded-none ${shadowColor} transition-colors`}
      >
        {/* Header Cartelera */}
        <div
          className={`px-3 py-1.5 border-b-[2.5px] ${borderColor} bg-white dark:bg-[#1e1f2e] flex items-center justify-between gap-2 shrink-0`}
        >
          <h3
            className="font-black uppercase tracking-wider text-base lg:text-lg flex items-center gap-1.5 truncate text-black dark:text-white"
            style={{ fontFamily: "'First Bunny', sans-serif" }}
          >
            <Ticket className="w-3.5 h-3.5 flex-shrink-0 text-red-500" />
            <span className="truncate">Próximos Eventos</span>
          </h3>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {hasMultiple && (
              <span className="px-1.5 py-0.5 border border-[#1F2937] dark:border-slate-500 bg-yellow-100 dark:bg-[#12131C] text-black dark:text-yellow-400 text-[9px] leading-none font-mono font-black">
                {eventCarouselIdx + 1}/{agendaEvents.length}
              </span>
            )}
            <button
              onClick={() => navigate('/EventosOffer')}
              className={`px-2 py-0.5 bg-white dark:bg-[#12131C] text-black dark:text-white border ${borderColor} text-[9px] font-black uppercase transition-all flex-shrink-0 hover:bg-black hover:text-white`}
            >
              Ver Todo
            </button>
          </div>
        </div>

        {/* Contenido Principal */}
        <div className="flex-1 bg-cream-bg dark:bg-[#0d0e15] relative overflow-hidden flex flex-col transition-colors">
          {currentEvent ? (
            <>
              {/* Visor de Flyer / Banner Completo (Vertical u Horizontal sin recortes) */}
              <div
                onClick={() => currentEvent.bannerIMG && setIsLightboxOpen(true)}
                className={`w-full border-b-[2px] ${borderColor} relative overflow-hidden bg-neutral-950 group/stage flex-shrink-0 h-[340px] sm:h-[380px] lg:h-[400px] flex items-center justify-center p-2.5 ${
                  currentEvent.bannerIMG ? 'cursor-zoom-in' : ''
                }`}
              >
                {currentEvent.bannerIMG ? (
                  <>
                    {/* Fondo ambiental desenfocado para rellenar elegantemente sin barras vacías */}
                    <img
                      src={currentEvent.bannerIMG}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-40 pointer-events-none select-none"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-black/30 pointer-events-none" />

                    {/* Imagen principal 100% completa (vertical u horizontal) */}
                    <img
                      src={currentEvent.bannerIMG}
                      alt={currentEvent.nombreES || 'Evento'}
                      className="relative z-10 max-w-full max-h-full w-auto h-auto object-contain shadow-[0_8px_28px_rgba(0,0,0,0.65)] transition-transform duration-300 group-hover/stage:scale-[1.015]"
                    />

                    {/* Botón ampliar flyer */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsLightboxOpen(true);
                      }}
                      title="Ver imagen completa"
                      className="absolute top-2 right-2 z-20 p-1.5 bg-black/75 hover:bg-black text-white border border-white/25 opacity-80 group-hover/stage:opacity-100 transition"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gray-200 dark:bg-slate-800 text-black/40 dark:text-white/40 gap-2">
                    <Calendar className="w-10 h-10 opacity-40" />
                    <span className="text-[10px] font-black uppercase tracking-widest">
                      Sin imagen de evento
                    </span>
                  </div>
                )}

                {/* Controles Prev / Next sobre el visor */}
                {hasMultiple && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Evento anterior"
                      className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 bg-black/75 hover:bg-black text-white border border-white/25 flex items-center justify-center transition opacity-85 hover:opacity-100"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Siguiente evento"
                      className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 bg-black/75 hover:bg-black text-white border border-white/25 flex items-center justify-center transition opacity-85 hover:opacity-100"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                {/* Insignia de Fecha flotante */}
                {currentEvent.fecha && (
                  <div className="absolute top-2 left-2 z-20 px-2 py-0.5 bg-yellow-300 text-black border-[1.5px] border-black text-[10px] font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    {formatFullDate(currentEvent.fecha)}
                  </div>
                )}
              </div>

              {/* Resumen Destacado del Evento Activo */}
              <div
                className={`px-3 py-2.5 border-b-[2px] ${borderColor} bg-white dark:bg-[#181926] flex flex-col gap-1.5 shrink-0`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4
                    className="text-sm font-black uppercase leading-tight text-black dark:text-white"
                    style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                  >
                    {currentEvent.nombreES || currentEvent.nombre}
                  </h4>
                  {currentEvent.valor && (
                    <span className="px-1.5 py-0.5 bg-[#1DB954]/20 border border-[#1DB954]/50 text-black dark:text-[#1DB954] text-[10px] font-black uppercase shrink-0">
                      {currentEvent.valor}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-cream-bg dark:bg-[#12131C] border border-black/20 dark:border-slate-700 text-[10px] font-bold uppercase text-black dark:text-gray-300">
                    <Clock className="w-3 h-3 text-amber-500" />
                    {currentEvent.horaInicio || 'TBD'}
                    {currentEvent.horaFinal ? ` - ${currentEvent.horaFinal}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-cream-bg dark:bg-[#12131C] border border-black/20 dark:border-slate-700 text-[10px] font-bold uppercase text-black dark:text-gray-300">
                    <MapPin className="w-3 h-3 text-red-500" />
                    Proyecto Café
                  </span>
                </div>
              </div>

              {/* Lista Compacta de Selección de Eventos */}
              {agendaEvents.length > 0 && (
                <div className="flex flex-col flex-1 overflow-y-auto max-h-[210px] lg:max-h-[230px] custom-scrollbar bg-cream-bg dark:bg-[#0d0e15] divide-y divide-black/15 dark:divide-slate-800">
                  {agendaEvents.map((evt, idx) => {
                    const isSelected = idx === eventCarouselIdx;
                    return (
                      <button
                        type="button"
                        key={evt._id || idx}
                        onClick={() => setEventCarouselIdx && setEventCarouselIdx(idx)}
                        className={`w-full text-left cursor-pointer px-2.5 py-2 flex items-center gap-2.5 transition-colors ${
                          isSelected
                            ? 'bg-yellow-50 dark:bg-[#1e1f2e] border-l-[3px] border-l-red-500'
                            : 'bg-transparent opacity-80 hover:opacity-100 hover:bg-white/60 dark:hover:bg-[#181926]'
                        }`}
                      >
                        {/* Miniatura sin recorte agresivo */}
                        <div className="w-9 h-9 shrink-0 border border-black/25 dark:border-slate-700 bg-neutral-900 overflow-hidden flex items-center justify-center">
                          {evt.bannerIMG ? (
                            <img
                              src={evt.bannerIMG}
                              alt={evt.nombreES || 'Evento'}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Calendar className="w-4 h-4 text-gray-400" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-black uppercase truncate leading-tight ${
                              isSelected
                                ? 'text-red-600 dark:text-yellow-300'
                                : 'text-black dark:text-white'
                            }`}
                            style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                          >
                            {evt.nombreES || evt.nombre}
                          </p>
                          <p className="text-[10px] font-bold text-gray-600 dark:text-slate-400 truncate mt-0.5">
                            {evt.horaInicio || 'Hora por confirmar'}
                          </p>
                        </div>

                        {evt.fecha && (
                          <span
                            className={`px-1.5 py-0.5 text-[9px] font-black uppercase shrink-0 border ${
                              isSelected
                                ? 'bg-yellow-300 text-black border-black'
                                : 'bg-white dark:bg-[#12131C] text-black dark:text-slate-300 border-black/25 dark:border-slate-700'
                            }`}
                          >
                            {formatShortDate(evt.fecha)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-black/50 dark:text-white/50 min-h-[300px]">
              <Calendar className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p className="font-black uppercase tracking-widest text-xs text-center">
                Pronto nuevas experiencias.
              </p>
            </div>
          )}
        </div>

        {/* Botón Inferior Compacto */}
        <div className={`p-2.5 border-t-[2px] ${borderColor} bg-white dark:bg-[#161722] mt-auto shrink-0`}>
          <button
            onClick={() =>
              currentEvent && navigate(`/inscripcion/${currentEvent._id.substring(0, 8)}`)
            }
            disabled={!currentEvent}
            className={`w-full py-2 border-[2px] ${borderColor} bg-black dark:bg-[#1DB954] text-white dark:text-black text-xs font-black uppercase tracking-widest shadow-[2px_2px_0px_0px_rgba(31,41,55,1)] hover:opacity-90 transition-all ${buttonHover} rounded-none disabled:opacity-50`}
          >
            Me Apunto
          </button>
        </div>
      </div>

      {/* Modal Lightbox para ver el flyer completo en pantalla grande */}
      {isLightboxOpen && currentEvent?.bannerIMG && (
        <div
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-[94vw] max-h-[92vh] flex flex-col items-center"
          >
            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Cerrar vista ampliada"
              className="absolute -top-3 -right-3 z-10 w-8 h-8 bg-black text-white border-2 border-white flex items-center justify-center hover:bg-red-600 transition"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={currentEvent.bannerIMG}
              alt={currentEvent.nombreES || 'Evento'}
              className="max-w-[92vw] max-h-[84vh] w-auto h-auto object-contain border-2 border-white/25 shadow-2xl bg-black"
            />
            <div className="mt-2 px-3 py-1.5 bg-black/90 border border-white/20 text-white text-xs font-black uppercase tracking-wider text-center">
              {currentEvent.nombreES || currentEvent.nombre}
              {currentEvent.fecha ? ` · ${formatFullDate(currentEvent.fecha)}` : ''}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
