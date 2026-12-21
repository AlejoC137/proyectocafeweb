import React from 'react';
import { Link } from 'react-router-dom';
import { Radio, ArrowLeft } from 'lucide-react';
import MusicView from './radioHub/MusicView';
import { useHubSkin } from '../utils/skinManager';

/**
 * Proyecto Café — RadioManager (Versión Completa)
 *
 * Copia completa de MarkDown Music Hub con todas sus funciones:
 * - Biblioteca completa (álbumes, canciones, artistas, playlists, favoritos)
 * - Reproductor avanzado con cola drag-and-drop y normalización de volumen
 * - Sincronización multidispositivo ("Spotify Connect") 100% AISLADA de MarkDown
 * - Dedicatorias públicas con chat basado en la canción (/dedicatoria/:id)
 * - Soulseek Panel, Importación de Spotify, Letras, Fusión de Álbumes,
 *   Pistas faltantes y Artistas similares
 * - Skin único oficial de Proyecto Café ('proyecto-cafe')
 *
 * Nota: Comparte el mismo servidor local de medios (G:\Mi unidad\Radio\musica),
 * pero usa su propio Supabase y sus propias claves de localStorage / Realtime
 * para jamás cruzarse con las reproducciones de MarkDown.
 */
export default function RadioManager() {
  const { themeClass } = useHubSkin();

  return (
    <div className={`min-h-screen w-full flex flex-col ${themeClass || 'music-proyecto-cafe-theme'}`}>
      {/* Barra superior compacta de retorno al Mini /Radio */}
      <div className="w-full px-3 sm:px-5 py-1.5 bg-[#2A1E17] text-[#FDF8EE] border-b-2 border-[#1F2937] flex items-center justify-between gap-2 text-[11px] font-black uppercase tracking-wider shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <Radio className="w-3.5 h-3.5 text-[#1DB954] shrink-0" />
          <span className="truncate">Proyecto Café Radio · Hub Completo</span>
          <span className="hidden md:inline-flex items-center px-1.5 py-0.5 bg-[#1DB954] text-[#0B1F12] text-[9px] font-black tracking-widest border border-[#0B1F12]">
            STREAM AISLADO
          </span>
        </div>
        <Link
          to="/Radio"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F4D06F] text-[#2A1E17] border border-[#2A1E17] hover:bg-[#1DB954] hover:text-[#0B1F12] transition-colors shrink-0"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Ir a Radio Mini</span>
        </Link>
      </div>

      {/* Music Hub completo (100% paridad con MarkDown Music Hub) */}
      <div className="flex-1 min-h-0 flex flex-col">
        <MusicView />
      </div>
    </div>
  );
}
