import React from 'react';
import { Outlet } from 'react-router-dom';
import { MusicPlayerProvider } from './MusicPlayerContext';

/**
 * Layout compartido para /Radio y /RadioManager.
 * Mantiene UN SOLO <MusicPlayerProvider> vivo al cambiar entre
 * la versión mini (/Radio) y el Hub completo (/RadioManager),
 * logrando reproducción continua sin cortes ni recargas.
 */
export default function RadioLayout() {
  return (
    <MusicPlayerProvider>
      <Outlet />
    </MusicPlayerProvider>
  );
}
