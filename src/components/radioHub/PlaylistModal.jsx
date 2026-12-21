import React, { useState, useEffect } from 'react';
import { X, Plus, Music, Check, ListPlus } from 'lucide-react';
import { useMusicPlayer } from './MusicPlayerContext';

export function CreateEditPlaylistModal({ isOpen, onClose, editingPlaylist = null, onSaved }) {
  const { createPlaylist, updatePlaylist } = useMusicPlayer();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(editingPlaylist?.name || '');
      setDescription(editingPlaylist?.description || '');
    }
  }, [isOpen, editingPlaylist]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (editingPlaylist) {
      updatePlaylist(editingPlaylist.id, { name: trimmed, description: description.trim() });
      onSaved?.({ ...editingPlaylist, name: trimmed, description: description.trim() });
    } else {
      const created = createPlaylist(trimmed, description.trim());
      onSaved?.(created);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#1c1c19]/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#fcf9f4] text-[#1c1c19] border-[3px] border-[#1c1c19] shadow-[8px_8px_0_0_#1c1c19] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-[#ffdc73] border-b-2 border-[#1c1c19]">
          <h3 className="text-sm font-black uppercase tracking-widest">
            {editingPlaylist ? 'Editar playlist' : 'Nueva playlist'}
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
          <div>
            <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19] mb-1.5">
              Nombre
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Roadtrip, Chill Nocturno, Favoritas..."
              className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] px-3.5 py-2.5 text-sm font-semibold outline-none focus:shadow-[3px_3px_0_0_#0f4369] transition"
              maxLength={80}
            />
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase tracking-widest text-[#1c1c19] mb-1.5">
              Descripción (opcional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Añade una descripción opcional..."
              rows={3}
              className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] px-3.5 py-2.5 text-sm outline-none focus:shadow-[3px_3px_0_0_#0f4369] transition resize-none"
              maxLength={240}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider text-[#1c1c19] hover:bg-[#f6f3ee] transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-5 py-2 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider text-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              {editingPlaylist ? 'Guardar' : 'Crear'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddToPlaylistModal({ isOpen, onClose, tracks = [], label = '' }) {
  const { playlists, createPlaylist, addTracksToPlaylist } = useMusicPlayer();
  const [newName, setNewName] = useState('');
  const [addedIds, setAddedIds] = useState({});

  useEffect(() => {
    if (isOpen) {
      setNewName('');
      setAddedIds({});
    }
  }, [isOpen]);

  if (!isOpen || !tracks.length) return null;

  const trackIds = tracks.map((t) => t.id).filter(Boolean);

  const handleToggleAdd = (pl) => {
    addTracksToPlaylist(pl.id, trackIds);
    setAddedIds((prev) => ({ ...prev, [pl.id]: true }));
  };

  const handleQuickCreate = (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const created = createPlaylist(trimmed, '', trackIds);
    if (created) {
      setAddedIds((prev) => ({ ...prev, [created.id]: true }));
      setNewName('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#1c1c19]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#fcf9f4] text-[#1c1c19] border-t-[3px] sm:border-[3px] border-[#1c1c19] sm:shadow-[8px_8px_0_0_#1c1c19] overflow-hidden max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-[#ffdc73] border-b-2 border-[#1c1c19]">
          <div className="min-w-0 pr-2">
            <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
              <ListPlus className="w-4 h-4 shrink-0" />
              <span>Añadir a playlist</span>
            </h3>
            <p className="text-xs font-semibold text-[#1c1c19]/80 truncate mt-0.5">
              {label || (tracks.length === 1 ? `${tracks[0].title} — ${tracks[0].artist}` : `${tracks.length} canciones`)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 bg-white border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-[#1c1c19] hover:text-white transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick create new playlist */}
        <form onSubmit={handleQuickCreate} className="p-4 bg-[#f6f3ee] border-b-2 border-[#1c1c19] flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nueva playlist..."
            className="flex-1 bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] px-3 py-2 text-xs font-semibold outline-none"
            maxLength={80}
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="px-3.5 py-2 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] text-[#1c1c19] font-black uppercase tracking-wider text-xs flex items-center gap-1 shadow-[2px_2px_0_0_#1c1c19] hover:shadow-none disabled:opacity-40 transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Crear
          </button>
        </form>

        {/* Existing playlists */}
        <div className="overflow-y-auto flex-1 p-3 space-y-2">
          {playlists.length === 0 ? (
            <div className="py-10 text-center text-[#5c5a53] text-xs font-semibold">
              Aún no tienes playlists. Crea una arriba para añadir esta música.
            </div>
          ) : (
            playlists.map((pl) => {
              const allAlreadyIn =
                trackIds.length > 0 && trackIds.every((id) => (pl.trackIds || []).includes(id));
              const justAdded = addedIds[pl.id] || allAlreadyIn;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => handleToggleAdd(pl)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 bg-white border-2 border-[#1c1c19] hover:bg-[#f6f3ee] transition text-left shadow-[2px_2px_0_0_#1c1c19]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-[#f6f3ee] border-2 border-[#1c1c19] flex items-center justify-center shrink-0">
                      <Music className="w-4 h-4 text-[#0f4369]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-[#1c1c19] truncate">{pl.name}</p>
                      <p className="text-[11px] font-semibold text-[#5c5a53]">
                        {(pl.trackIds || []).length} canciones
                      </p>
                    </div>
                  </div>
                  {justAdded ? (
                    <span className="flex items-center gap-1 px-2.5 py-1 bg-emerald-200 border-2 border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19] shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      Añadida
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 bg-[#fcf9f4] border-2 border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19] shrink-0">
                      Añadir
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="p-3 bg-[#f6f3ee] border-t-2 border-[#1c1c19] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#1c1c19] text-white border-2 border-[#1c1c19] text-xs font-black uppercase tracking-widest hover:bg-[#0f4369] transition"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
