import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import './radioHubSkins.css';
import { useNavigate } from 'react-router-dom';
import {
  Home,
  Search,
  Library,
  Disc3,
  Users,
  Music,
  Heart,
  Plus,
  Play,
  Pause,
  Shuffle,
  ListPlus,
  ListMusic,
  RefreshCw,
  Wifi,
  WifiOff,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ChevronUp,
  ChevronDown,
  Pencil,
  Trash2,
  X,
  Clock,
  CheckCircle2,
  Loader2,
  Gift,
  Copy,
  ExternalLink,
  MessageCircle,
  MessageSquare,
  HardDriveDownload,
  FileText,
  FolderSync,
  Check,
  AlertCircle,
  KeyRound,
  GripVertical,
  SlidersHorizontal,
  Lock,
  Sun,
  Moon,
  Sparkles,
  MoreVertical
} from 'lucide-react';
import VirtualizedList from '../ui/VirtualizedList';
import VolumeNormalizationModal from './VolumeNormalizationModal';
import {
  createSelectionStore,
  useIsItemSelected,
  useSelectionCount
} from '../../utils/listDnd/selectionStore';
import { MD_MIME, DROP_POSITION } from '../../utils/listDnd/dndProtocol';
import { useAccessibleDndItem } from '../../utils/listDnd/useAccessibleDnd';
import { reconcilePlaylistItems, buildEntityUri } from '../../utils/listDnd/itemIdentity';
import { useMediaServer } from '../../context/MediaServerContext';
import {
  fetchMediaAudio,
  buildAudioUrls,
  deleteServerAlbum,
  deleteServerTrack,
  searchSoulseekAlbums,
  getStoredMediaServerApiKey,
  setStoredMediaServerApiKey
} from '../../services/musicMediaServerService';
import CoverArt from './CoverArt';
import SoulseekPanel from './SoulseekPanel';
import SimilarArtistsPanel from './SimilarArtistsPanel';
import AlbumMissingTracks from './AlbumMissingTracks';
import LyricsModal from './LyricsModal';
import AlbumMergeModal from './AlbumMergeModal';
import {
  listDedications,
  deleteDedication,
  buildDedicationShareUrl,
  buildWhatsAppShareUrl,
  getDedicationTheme,
  getDedicationTone,
  fetchDedicationMessageSummaries
} from '../../services/musicDedicationService';
import { MusicPlayerProvider, useMusicPlayer } from './MusicPlayerContext';
import NowPlayingBar, { QueueDrawer } from './NowPlayingBar';
import { CreateEditPlaylistModal, AddToPlaylistModal } from './PlaylistModal';
import DedicateTrackModal, { GeneralPinConfirmModal } from './DedicateTrackModal';
import DedicationToneIcon from './DedicationToneIcon';
import { DedicationChatModal } from './DedicationChatSection';
import {
  formatDuration,
  formatTotalDuration,
  getTimeGreeting,
  getAlbumKey,
  buildArtistsCatalog,
  getPlaylistCovers,
  getAccentGradient,
  getTrackFormat
} from './musicUtils';
import {
  RetroKoSkinIcon,
  AeonikFonoSkinIcon,
  GridAmberSkinIcon,
  getSkinNavIcon,
  SkinDeviceHeader,
  SkinSelectorStrip
} from './MusicSkinChrome';
import { NoirSkinIcon, FolieSkinIcon, NeonSkinIcon, NervSkinIcon } from './MusicSkinDecks';
import { useHubSkin, HUB_SKINS, getCustomSkins } from '../../utils/skinManager';

function RetroOsSkinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="2.5" y="1.5" width="11" height="8" />
      <rect x="4.5" y="3.5" width="7" height="4" />
      <rect x="1.5" y="10.5" width="13" height="4" />
      <path d="M9.5 12.5H12.5" />
    </svg>
  );
}

function PlaylistCover({ covers = [], sizeClass = 'w-12 h-12', iconSize = 'w-5 h-5' }) {
  if (covers.length >= 4) {
    return (
      <div className={`${sizeClass} border-2 border-[#1c1c19] overflow-hidden grid grid-cols-2 grid-rows-2 bg-[#f6f3ee] shrink-0`}>
        {covers.slice(0, 4).map((url, idx) => (
          <CoverArt key={idx} src={url} iconClassName="w-3 h-3 text-[#5c5a53] m-auto" />
        ))}
      </div>
    );
  }
  if (covers.length > 0) {
    return (
      <div className={`${sizeClass} border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] shrink-0 flex items-center justify-center`}>
        <CoverArt src={covers[0]} iconClassName={`${iconSize} text-[#1c1c19]`} />
      </div>
    );
  }
  return (
    <div className={`${sizeClass} border-2 border-[#1c1c19] bg-[#ffdc73] flex items-center justify-center shrink-0`}>
      <Music className={`${iconSize} text-[#1c1c19]`} />
    </div>
  );
}

function EqualizerBars() {
  return (
    <span className="inline-flex items-end gap-[2px] h-3.5 w-3.5 justify-center" aria-hidden="true">
      <span className="w-[3px] bg-[#0f4369] animate-pulse" style={{ height: '65%' }} />
      <span className="w-[3px] bg-emerald-600 animate-bounce" style={{ height: '100%' }} />
      <span className="w-[3px] bg-[#0f4369] animate-pulse" style={{ height: '45%' }} />
    </span>
  );
}

function TrackRow({
  track,
  index,
  uid = null,
  selectionStore = null,
  orderedUids = null,
  dndConfig = null,
  showCover = true,
  showAlbum = true,
  onPlay,
  onAddToPlaylist,
  onAddToQueue,
  onOpenAlbum,
  onOpenArtist,
  onDedicate,
  onOpenLyrics,
  onDeleteTrack,
  playlistControls = null
}) {
  const { currentTrack, isPlaying, togglePlayPause, isFavorite, toggleFavorite } = useMusicPlayer();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isCurrent = currentTrack?.id === track.id;
  const liked = isFavorite(track.id);
  const resolvedUid = uid || track.uid || track.id;
  const isSelected = useIsItemSelected(selectionStore, resolvedUid);

  const dndItem = useMemo(
    () => ({
      id: track.id,
      uid: resolvedUid,
      uri: buildEntityUri('track', track.id),
      type: 'track',
      mimeType: MD_MIME.TRACKS
    }),
    [track.id, resolvedUid]
  );

  const {
    rowRef,
    isDragging,
    isKeyboardDragging,
    dropPosition,
    dragProps,
    dropProps,
    dragButtonProps
  } = useAccessibleDndItem({
    item: dndItem,
    canDrag: Boolean(dndConfig?.canDrag),
    contextUri: dndConfig?.contextUri || '',
    allowedMimeTypesByDropPosition: dndConfig?.allowedMimeTypesByDropPosition || {},
    getDragItems: dndConfig?.getDragItems,
    dragLabelText: dndConfig?.dragLabelText,
    onDropPayload: dndConfig?.onDropPayload,
    onKeyboardMove: dndConfig?.onKeyboardMove
  });

  const handleRowClick = (e) => {
    if (!selectionStore) return;
    e.preventDefault();
    if (e.shiftKey && orderedUids) {
      selectionStore.selectRange(resolvedUid, orderedUids);
    } else {
      selectionStore.toggle(resolvedUid);
    }
  };

  return (
    <div
      ref={rowRef}
      {...(dndConfig?.canDrag ? dragProps : {})}
      {...(dndConfig ? dropProps : {})}
      onClick={handleRowClick}
      aria-selected={selectionStore ? isSelected : undefined}
      className={`relative group flex items-center gap-2.5 px-3 py-2 border-b border-[#1c1c19]/15 cursor-pointer transition select-none ${
        isDragging ? 'opacity-45' : ''
      } ${isKeyboardDragging ? 'ring-2 ring-inset ring-[#ffdc73] bg-[#ffdc73]/25' : ''} ${
        isSelected
          ? 'bg-[#ffdc73]/35 border-l-4 border-l-[#1c1c19]'
          : isCurrent
          ? 'bg-emerald-100 border-l-4 border-l-[#0f4369]'
          : 'bg-white hover:bg-[#f6f3ee] active:bg-[#ffdc73]/40'
      }`}
    >
      {/* BEFORE / AFTER drop indicators */}
      {dropPosition === DROP_POSITION.BEFORE && (
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-[#0f4369] z-20 pointer-events-none" />
      )}
      {dropPosition === DROP_POSITION.AFTER && (
        <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#0f4369] z-20 pointer-events-none" />
      )}

      {/* Accessible Drag Handle (Mouse + Keyboard Space/Enter + Arrows) */}
      {dndConfig?.canDrag && (
        <button
          type="button"
          {...dragButtonProps}
          title={
            dndConfig.canReorder === false
              ? 'Arrastra hacia una playlist (reordenar bloqueado por orden activo)'
              : 'Arrastrar o pulsar Espacio para reordenar con flechas'
          }
          className={`p-1 -ml-1 text-[#8b877d] hover:text-[#1c1c19] cursor-grab active:cursor-grabbing shrink-0 ${
            isKeyboardDragging ? 'bg-[#1c1c19] text-[#ffdc73]' : ''
          }`}
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>
      )}

      {/* Multi-select checkbox */}
      {selectionStore && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (e.shiftKey && orderedUids) {
              selectionStore.selectRange(resolvedUid, orderedUids);
            } else {
              selectionStore.toggle(resolvedUid);
            }
          }}
          aria-label={`Seleccionar ${track.title}`}
          className={`w-4 h-4 border-2 border-[#1c1c19] flex items-center justify-center shrink-0 transition ${
            isSelected
              ? 'bg-[#1c1c19] text-[#ffdc73]'
              : 'bg-white text-transparent sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </button>
      )}
      {/* Track index (desktop) + Dedicated Play/Pause div */}
      <span
        className={`hidden sm:inline-block min-w-[2.5rem] text-right pr-1 text-xs font-mono font-bold tabular-nums shrink-0 ${
          isCurrent ? 'text-[#0f4369]' : 'text-[#5c5a53]'
        }`}
      >
        {index + 1}
      </span>

      <div className="shrink-0 flex items-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (isCurrent) {
              togglePlayPause();
            } else {
              onPlay?.();
            }
          }}
          title={isCurrent && isPlaying ? `Pausar ${track.title}` : `Reproducir ${track.title}`}
          aria-label={isCurrent && isPlaying ? `Pausar ${track.title}` : `Reproducir ${track.title}`}
          className={`w-9 h-9 sm:w-8 sm:h-8 border-2 border-[#1c1c19] flex items-center justify-center transition shadow-[2px_2px_0_0_#1c1c19] active:shadow-none ${
            isCurrent && isPlaying
              ? 'bg-emerald-400 text-[#1c1c19]'
              : isCurrent
              ? 'bg-[#ffdc73] text-[#1c1c19]'
              : 'bg-[#f6f3ee] text-[#1c1c19] hover:bg-emerald-400'
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>
      </div>

      {/* Cover */}
      {showCover && (
        <div className="w-10 h-10 border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] shrink-0 flex items-center justify-center">
          <CoverArt src={track.coverUrl} />
        </div>
      )}

      {/* Title + Artist */}
      <div className="min-w-0 flex-[2] sm:min-w-[180px]">
        <div className="flex items-center gap-1.5 min-w-0">
          {onOpenAlbum ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAlbum(track.album, track.artist);
              }}
              className={`block min-w-0 text-left text-sm font-black truncate hover:underline ${
                isCurrent ? 'text-[#0f4369]' : 'text-[#1c1c19] hover:text-[#0f4369]'
              }`}
              title={track.title}
            >
              {track.title}
            </button>
          ) : (
            <p
              className={`text-sm font-black truncate min-w-0 ${isCurrent ? 'text-[#0f4369]' : 'text-[#1c1c19]'}`}
              title={track.title}
            >
              {track.title}
            </p>
          )}
          {(() => {
            const fmt = getTrackFormat(track);
            return (
              <span
                className={`inline-flex items-center px-1 py-[1px] text-[8px] font-black uppercase tracking-wider border shrink-0 leading-none ${
                  fmt.isFlac
                    ? 'bg-[#0f4369] text-[#ffdc73] border-[#1c1c19]'
                    : fmt.isLossless
                    ? 'bg-sky-100 text-[#0f4369] border-[#0f4369]/60'
                    : 'bg-[#f6f3ee] text-[#5c5a53] border-[#1c1c19]/30'
                }`}
                title={track.bitrate ? `${fmt.label} · ${track.bitrate} kbps` : fmt.label}
              >
                {fmt.label}
              </span>
            );
          })()}
        </div>
        {onOpenArtist ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenArtist(track.artist);
            }}
            className="block max-w-full text-left text-xs font-semibold text-[#5c5a53] hover:text-[#0f4369] hover:underline truncate"
            title={track.artist}
          >
            {track.artist}
          </button>
        ) : (
          <p className="text-xs font-semibold text-[#5c5a53] truncate" title={track.artist}>
            {track.artist}
          </p>
        )}
      </div>

      {/* Album column (desktop, flexible instead of rigid fixed width) */}
      {showAlbum && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenAlbum?.(track.album, track.artist);
          }}
          className="hidden lg:block flex-1 min-w-0 max-w-[260px] text-left text-xs font-semibold text-[#5c5a53] hover:text-[#0f4369] hover:underline truncate"
          title={track.album}
        >
          {track.album}
        </button>
      )}

      {/* Unified Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Desktop unified options bar (no overlap, integrates heart + queue + all actions) */}
        <div
          className={`hidden sm:flex items-center gap-0.5 px-1 py-0.5 bg-[#f6f3ee] border border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] transition-opacity ${
            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-events-none group-hover:pointer-events-auto focus-within:pointer-events-auto'
          }`}
        >
          {playlistControls && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playlistControls.onMoveUp?.();
                }}
                disabled={!playlistControls.canMoveUp}
                className="p-1 text-[#5c5a53] hover:text-[#1c1c19] disabled:opacity-20"
                title="Subir"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playlistControls.onMoveDown?.();
                }}
                disabled={!playlistControls.canMoveDown}
                className="p-1 text-[#5c5a53] hover:text-[#1c1c19] disabled:opacity-20"
                title="Bajar"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDedicate?.(track);
            }}
            className="p-1 text-[#5c5a53] hover:text-amber-700 transition"
            title="Dedicar canción (enviar link de 1 canción)"
          >
            <Gift className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddToPlaylist?.([track]);
            }}
            className="p-1 text-[#5c5a53] hover:text-[#0f4369] transition"
            title="Añadir a playlist"
          >
            <ListPlus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLyrics?.(track);
            }}
            className={`p-1 transition ${
              track.hasLyrics
                ? 'text-[#0f4369] bg-emerald-100/80 hover:bg-emerald-200'
                : 'text-[#5c5a53] hover:text-[#0f4369]'
            }`}
            title={track.hasLyrics ? 'Ver / editar letra' : 'Agregar letra'}
          >
            <FileText className="w-3.5 h-3.5" />
          </button>

          {onDeleteTrack && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteTrack(track);
              }}
              className="p-1 text-[#5c5a53] hover:text-rose-600 transition"
              title="Eliminar canción del servidor"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {playlistControls && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playlistControls.onRemove?.();
              }}
              className="p-1 text-[#5c5a53] hover:text-rose-600 transition"
              title="Quitar de la playlist"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <span className="w-[1px] h-4 bg-[#1c1c19]/25 mx-0.5" />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite(track.id);
            }}
            className={`p-1 transition ${
              liked
                ? 'text-[#e62020]'
                : 'text-[#5c5a53] hover:text-[#e62020]'
            }`}
            title={liked ? 'Quitar de Me Gusta' : 'Me Gusta'}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddToQueue?.(track);
            }}
            className="p-1 text-[#1c1c19] hover:bg-emerald-300 transition"
            title="Añadir a la cola"
            aria-label="Añadir a la cola"
          >
            <ListMusic className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Always-visible compact liked indicator on desktop when row is not hovered */}
        {liked && (
          <Heart className="hidden sm:block group-hover:hidden w-3.5 h-3.5 text-[#e62020] fill-current shrink-0" />
        )}

        {/* Mobile quick like button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(track.id);
          }}
          className={`sm:hidden p-1.5 transition ${
            liked ? 'text-[#e62020]' : 'text-[#8b877d]'
          }`}
          title={liked ? 'Quitar de Me Gusta' : 'Me Gusta'}
        >
          <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
        </button>

        <span className="text-[11px] sm:text-xs font-mono font-bold tabular-nums text-[#5c5a53] w-9 sm:w-10 text-right">
          {formatDuration(track.duration)}
        </span>

        {/* Mobile overflow menu button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMobileMenuOpen((prev) => !prev);
          }}
          className={`sm:hidden p-2 border border-[#1c1c19] transition ${
            mobileMenuOpen ? 'bg-[#ffdc73] text-[#1c1c19]' : 'bg-[#f6f3ee] text-[#1c1c19]'
          }`}
          aria-label="Más opciones"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {/* Mobile expandable action bar (clean, spacious touch targets) */}
      {mobileMenuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="sm:hidden absolute right-2 top-full z-30 mt-1 p-2 bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] flex flex-wrap items-center gap-2 max-w-[260px]"
        >
          <button
            type="button"
            onClick={() => {
              onAddToQueue?.(track);
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-300 border border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
          >
            <ListMusic className="w-3.5 h-3.5" /> + Cola
          </button>
          <button
            type="button"
            onClick={() => {
              onAddToPlaylist?.([track]);
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#f6f3ee] border border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
          >
            <ListPlus className="w-3.5 h-3.5" /> Playlist
          </button>
          <button
            type="button"
            onClick={() => {
              onDedicate?.(track);
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#ffdc73] border border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
          >
            <Gift className="w-3.5 h-3.5" /> Dedicar
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenLyrics?.(track);
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#f6f3ee] border border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
          >
            <FileText className="w-3.5 h-3.5" /> Letra
          </button>
          {playlistControls && (
            <button
              type="button"
              onClick={() => {
                playlistControls.onRemove?.();
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-100 border border-[#1c1c19] text-[11px] font-black uppercase text-rose-800"
            >
              <Trash2 className="w-3.5 h-3.5" /> Quitar
            </button>
          )}
          {onDeleteTrack && (
            <button
              type="button"
              onClick={() => {
                onDeleteTrack(track);
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-100 border border-[#1c1c19] text-[11px] font-black uppercase text-rose-800"
            >
              <Trash2 className="w-3.5 h-3.5" /> Eliminar
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function AlbumCard({
  album,
  onOpen,
  onPlay,
  onOpenArtist,
  selectable = false,
  selected = false,
  onToggleSelect
}) {
  return (
    <div
      onClick={() => {
        if (selectable) {
          onToggleSelect?.(album);
        } else {
          onOpen();
        }
      }}
      className={`group bg-white border-2 p-3 transition-all cursor-pointer flex flex-col ${
        selected
          ? 'border-[#0f4369] ring-2 ring-[#0f4369] bg-[#ffdc73]/25 shadow-[2px_2px_0_0_#0f4369]'
          : 'border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-[1px_1px_0_0_#1c1c19] hover:translate-x-[2px] hover:translate-y-[2px]'
      }`}
    >
      <div className="relative aspect-square w-full border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] mb-3">
        <CoverArt
          src={album.coverUrl}
          alt={album.album}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300"
          fallback={
            <div className="w-full h-full flex items-center justify-center">
              <Disc3 className="w-12 h-12 text-[#0f4369]/40" />
            </div>
          }
        />

        {selectable ? (
          <div
            className={`absolute left-2 top-2 w-7 h-7 border-2 border-[#1c1c19] flex items-center justify-center shadow-[2px_2px_0_0_#1c1c19] ${
              selected ? 'bg-emerald-400 text-[#1c1c19]' : 'bg-white text-transparent'
            }`}
          >
            <Check className="w-4 h-4 stroke-[3]" />
          </div>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
            className="absolute right-2 bottom-2 w-10 h-10 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] text-[#1c1c19] flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150"
            aria-label={`Reproducir ${album.album}`}
          >
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </button>
        )}
      </div>

      <p className="text-sm font-black text-[#1c1c19] truncate">{album.album}</p>
      <p className="text-[11px] font-bold text-[#5c5a53] truncate mt-0.5">
        {onOpenArtist ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenArtist(album.artist);
            }}
            className="hover:text-[#0f4369] hover:underline text-left"
          >
            {album.artist}
          </button>
        ) : (
          album.artist
        )}
        {' · '}
        {album.trackCount} {album.trackCount === 1 ? 'pista' : 'pistas'}
      </p>
    </div>
  );
}

function PlaylistSidebarDropItem({
  playlist,
  active,
  covers,
  onOpen,
  onDropTracks,
  onLongHover
}) {
  const plItem = useMemo(
    () => ({
      id: playlist.id,
      uid: playlist.id,
      uri: buildEntityUri('playlist', playlist.id),
      type: 'playlist'
    }),
    [playlist.id]
  );

  const allowedDrop = useMemo(
    () => ({ [DROP_POSITION.ON]: [MD_MIME.TRACKS] }),
    []
  );

  const { rowRef, dropPosition, isLongDragActive, dropProps } = useAccessibleDndItem({
    item: plItem,
    canDrag: false,
    allowedMimeTypesByDropPosition: allowedDrop,
    onLongDragOver: () => onLongHover?.(playlist),
    onDropPayload: ({ payload }) => {
      if (payload?.rawIds?.length) {
        onDropTracks?.(playlist, payload.rawIds);
      }
    }
  });

  const isDropOn = dropPosition === DROP_POSITION.ON;

  return (
    <button
      ref={rowRef}
      {...dropProps}
      type="button"
      onClick={() => onOpen(playlist)}
      className={`w-full flex items-center gap-2.5 p-2 text-left border-2 transition ${
        isDropOn
          ? 'bg-emerald-200 border-[#0f4369] ring-2 ring-[#0f4369] shadow-[3px_3px_0_0_#0f4369]'
          : active
          ? 'bg-[#ffdc73] border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
          : 'border-transparent hover:bg-[#f6f3ee]'
      } ${isLongDragActive ? 'scale-[1.01]' : ''}`}
    >
      <PlaylistCover covers={covers} sizeClass="w-10 h-10" iconSize="w-4 h-4" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-black text-[#1c1c19] truncate">{playlist.name}</p>
        <p className="text-[11px] font-semibold text-[#5c5a53] truncate">
          {isDropOn ? 'Soltar para añadir aquí' : `${(playlist.trackIds || []).length} canciones`}
        </p>
      </div>
    </button>
  );
}

function MusicAppInner() {
  const navigate = useNavigate();
  const { baseUrl, online, source, isLoading: isServerDiscovering, refresh: refreshServer } = useMediaServer();
  const {
    currentTrack,
    isPlaying,
    currentTime,
    playlists,
    favorites,
    recentlyPlayedIds,
    playTrack,
    playContextShuffled,
    togglePlayPause,
    seekTo,
    addToQueue,
    deletePlaylist,
    moveTrackInPlaylist,
    addItems,
    moveItems,
    removeItems,
    normalizationSettings,
    pendingNormalizationChange,
    isNormalizationSupported,
    isNormalizationOverridden,
    activeGainInfo,
    requestNormalizationChange,
    confirmNormalizationChange,
    cancelNormalizationChange
  } = useMusicPlayer();

  // Catalog state
  const [albums, setAlbums] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Navigation state inside player
  const [view, setView] = useState('home');
  const [selectedAlbumKey, setSelectedAlbumKey] = useState('');
  const [selectedArtistKey, setSelectedArtistKey] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('');

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [albumSort, setAlbumSort] = useState('az'); // 'az' (album) | 'artist' | 'tracks'
  const [albumSortDir, setAlbumSortDir] = useState('asc'); // 'asc' | 'desc'
  const [albumFilter, setAlbumFilter] = useState('');
  const [artistFilter, setArtistFilter] = useState('');
  const [artistSort, setArtistSort] = useState('name'); // 'name' | 'albums' | 'tracks'
  const [artistSortDir, setArtistSortDir] = useState('asc'); // 'asc' | 'desc'
  const [tracksFilter, setTracksFilter] = useState('');
  const [tracksSort, setTracksSort] = useState('title'); // 'title' | 'artist' | 'album'
  const [tracksSortDir, setTracksSortDir] = useState('asc'); // 'asc' | 'desc'
  const [playlistSortState, setPlaylistSortState] = useState(null); // null | 'title' | 'artist' | 'album'
  const [playlistSortDir, setPlaylistSortDir] = useState('asc'); // 'asc' | 'desc'

  // Selection store (useSyncExternalStore) for multi-select without full list re-renders
  const trackSelectionStore = useMemo(() => createSelectionStore(), []);
  const selectedTrackCount = useSelectionCount(trackSelectionStore);
  const [normModalOpen, setNormModalOpen] = useState(false);

  const buildSharedTrackDnd = useCallback(
    (track, contextUri) => ({
      canDrag: true,
      canReorder: false,
      contextUri,
      getDragItems: (item) => {
        const selectedIds = trackSelectionStore.getSelectedUids();
        const idsToDrag = selectedIds.includes(item.id) ? selectedIds : [item.id];
        return idsToDrag.map((id) => ({
          id,
          uid: id,
          uri: buildEntityUri('track', id),
          type: 'track',
          mimeType: MD_MIME.TRACKS
        }));
      },
      dragLabelText: (items) =>
        items.length === 1 ? track.title : `${items.length} canciones`
    }),
    [trackSelectionStore]
  );

  // Modals & toast
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState(null);
  const [addToPlTracks, setAddToPlTracks] = useState([]);
  const [addToPlLabel, setAddToPlLabel] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Dedications state
  const [dedications, setDedications] = useState([]);
  const [dedicationMsgSummaries, setDedicationMsgSummaries] = useState({});
  const [isLoadingDedications, setIsLoadingDedications] = useState(false);
  const [dedicateModalOpen, setDedicateModalOpen] = useState(false);
  const [dedicateTargetTrack, setDedicateTargetTrack] = useState(null);
  const [editingDedication, setEditingDedication] = useState(null);
  const [deletingDedication, setDeletingDedication] = useState(null);
  const [activeChatDedication, setActiveChatDedication] = useState(null);

  // Server library management state (merge albums, delete album/track, lyrics)
  const [albumSelectMode, setAlbumSelectMode] = useState(false);
  const [selectedAlbumKeys, setSelectedAlbumKeys] = useState([]);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [lyricsTrack, setLyricsTrack] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'album' | 'track', album?, track? }
  const [isDeletingTarget, setIsDeletingTarget] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteNeedsApiKey, setDeleteNeedsApiKey] = useState(false);
  const [deleteApiKeyInput, setDeleteApiKeyInput] = useState(() => getStoredMediaServerApiKey());
  const [tryLuckByAlbum, setTryLuckByAlbum] = useState({});

  // Global unified skin switcher synced with Proyecto Café Radio (localStorage + events + Supabase)
  const rootSkinRef = useRef(null);
  const [skinMorphing, setSkinMorphing] = useState(false);
  const [hoverTip, setHoverTip] = useState(null);
  const hoverTargetRef = useRef(null);
  const { skin: musicTheme, themeClass, setSkin: setHubSkin } = useHubSkin();

  const [retroBacklight, setRetroBacklight] = useState(() => {
    try {
      const saved = window.localStorage.getItem('pc_radio_music_retro_bl_v1');
      return saved === 'el' || saved === 'amber' ? saved : 'off';
    } catch {
      return 'off';
    }
  });

  const handleChangeRetroBacklight = useCallback((mode) => {
    setRetroBacklight(mode);
    try {
      window.localStorage.setItem('pc_radio_music_retro_bl_v1', mode);
    } catch {
      // ignore
    }
  }, []);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2400);
  }, []);

  const selectMusicTheme = useCallback(
    (next) => {
      const preset = HUB_SKINS.find((s) => s.id === next);
      let label = preset?.label;
      if (!label && typeof next === 'string' && next.startsWith('custom:')) {
        const custom = getCustomSkins().find((c) => c.id === next.slice(7));
        label = custom?.name || 'Custom';
      }
      setSkinMorphing(true);
      setHubSkin(next);
      window.setTimeout(() => setSkinMorphing(false), 360);
      if (label) {
        showToast(`Skin: ${label}`);
      }
    },
    [setHubSkin, showToast]
  );

  const cycleMusicTheme = useCallback(() => {
    const order = HUB_SKINS.map((s) => s.id);
    const currentIndex = order.indexOf(musicTheme);
    const next = order[(currentIndex + 1) % order.length];
    selectMusicTheme(next);
  }, [musicTheme, selectMusicTheme]);

  const handlePlayRandomTrack = useCallback(() => {
    if (!tracks.length) return;
    const idx = Math.floor(Math.random() * tracks.length);
    playTrack(tracks[idx], tracks, idx);
  }, [tracks, playTrack]);

  const handleSkinMouseMove = useCallback((e) => {
    const el = rootSkinRef.current;
    if (!el) return;
    el.style.setProperty('--skin-mx', `${e.clientX}px`);
    el.style.setProperty('--skin-my', `${e.clientY}px`);
  }, []);

  const refreshDedications = useCallback(async () => {
    setIsLoadingDedications(true);
    try {
      const res = await listDedications();
      const list = res.dedications || [];
      setDedications(list);
      const ids = list.filter((d) => !d.isEncodedLink).map((d) => d.id);
      if (ids.length > 0) {
        const summaries = await fetchDedicationMessageSummaries(ids);
        setDedicationMsgSummaries(summaries);
      } else {
        setDedicationMsgSummaries({});
      }
    } finally {
      setIsLoadingDedications(false);
    }
  }, []);

  useEffect(() => {
    refreshDedications();
  }, [refreshDedications]);

  useEffect(() => {
    document.title = currentTrack ? `${currentTrack.title} · ${currentTrack.artist}` : 'Música · Proyecto Café Radio';
  }, [currentTrack]);

  // Fetch catalog whenever baseUrl becomes available
  const loadCatalog = useCallback(async () => {
    if (!baseUrl) {
      setIsLoadingCatalog(false);
      return;
    }
    setIsLoadingCatalog(true);
    setCatalogError('');
    try {
      const data = await fetchMediaAudio({ baseUrl, groupBy: 'album' });
      setAlbums(data.albums || []);
      setTracks(data.tracks || []);
    } catch (err) {
      setCatalogError(err?.message || 'No se pudo cargar tu biblioteca de música.');
    } finally {
      setIsLoadingCatalog(false);
    }
  }, [baseUrl]);

  useEffect(() => {
    if (!isServerDiscovering) {
      if (online && baseUrl) {
        loadCatalog();
      } else {
        setIsLoadingCatalog(false);
      }
    }
  }, [isServerDiscovering, online, baseUrl, loadCatalog]);

  const handleReconnect = async () => {
    setIsLoadingCatalog(true);
    setCatalogError('');
    const res = await refreshServer({ force: true, verifyHealth: true });
    if (res?.online && res?.baseUrl) {
      try {
        const data = await fetchMediaAudio({ baseUrl: res.baseUrl, groupBy: 'album' });
        setAlbums(data.albums || []);
        setTracks(data.tracks || []);
      } catch (err) {
        setCatalogError(err?.message || 'Error al cargar la biblioteca.');
      }
    }
    setIsLoadingCatalog(false);
  };

  // Indexed lookups
  const tracksById = useMemo(() => {
    const map = new Map();
    for (const t of tracks) map.set(t.id, t);
    return map;
  }, [tracks]);

  const artists = useMemo(() => buildArtistsCatalog(albums, tracks), [albums, tracks]);

  const selectedAlbum = useMemo(
    () => albums.find((a) => getAlbumKey(a) === selectedAlbumKey) || null,
    [albums, selectedAlbumKey]
  );

  const selectedArtist = useMemo(
    () => artists.find((a) => a.key === selectedArtistKey) || null,
    [artists, selectedArtistKey]
  );

  const selectedPlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) || null,
    [playlists, selectedPlaylistId]
  );

  const likedTracks = useMemo(
    () => favorites.map((id) => tracksById.get(id)).filter(Boolean),
    [favorites, tracksById]
  );

  const recentlyPlayedTracks = useMemo(
    () => recentlyPlayedIds.map((id) => tracksById.get(id)).filter(Boolean),
    [recentlyPlayedIds, tracksById]
  );

  const openAlbumByName = useCallback(
    (albumName, artistName) => {
      const targetKey = getAlbumKey({ album: albumName, artist: artistName });
      let found = albums.find((a) => getAlbumKey(a) === targetKey);
      if (!found && albumName) {
        found = albums.find((a) => (a.album || '').toLowerCase() === albumName.toLowerCase());
      }
      if (found) {
        setSelectedAlbumKey(getAlbumKey(found));
        setView('album-detail');
      }
    },
    [albums]
  );

  const openArtistByName = useCallback(
    (artistName) => {
      const clean = (artistName || '').trim().toLowerCase();
      if (!clean) return;
      const found = artists.find(
        (a) => a.key === clean || (a.name || '').toLowerCase() === clean
      );
      if (found) {
        setSelectedArtistKey(found.key);
        setView('artist-detail');
      }
    },
    [artists]
  );

  const openAlbum = (alb) => {
    setSelectedAlbumKey(getAlbumKey(alb));
    setView('album-detail');
  };

  const openArtist = (art) => {
    setSelectedArtistKey(art.key);
    setView('artist-detail');
  };

  const openPlaylist = (pl) => {
    setSelectedPlaylistId(pl.id);
    setView('playlist-detail');
  };

  const handleOpenAddToPlaylist = (trackList, label = '') => {
    setAddToPlTracks(trackList);
    setAddToPlLabel(label);
  };

  const handleAddToQueue = (trackOrList) => {
    addToQueue(trackOrList);
    showToast(
      Array.isArray(trackOrList)
        ? `${trackOrList.length} canciones añadidas a la cola`
        : `"${trackOrList.title}" añadida a la cola`
    );
  };

  const handleOpenDedicateTrack = useCallback((trackObj) => {
    setEditingDedication(null);
    setDedicateTargetTrack(trackObj || null);
    setDedicateModalOpen(true);
  }, []);

  const handleOpenLyrics = useCallback((trackObj) => {
    if (!trackObj) return;
    setLyricsTrack(trackObj);
  }, []);

  const handleLyricsSaved = useCallback(({ trackId, hasLyrics }) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, hasLyrics } : t)));
    setAlbums((prev) =>
      prev.map((alb) => ({
        ...alb,
        tracks: Array.isArray(alb.tracks)
          ? alb.tracks.map((t) => (t.id === trackId ? { ...t, hasLyrics } : t))
          : alb.tracks
      }))
    );
    setLyricsTrack((prev) => (prev && prev.id === trackId ? { ...prev, hasLyrics } : prev));
    showToast(hasLyrics ? 'Letra guardada en el servidor' : 'Letra eliminada');
  }, [showToast]);

  const toggleAlbumSelect = useCallback((alb) => {
    const key = getAlbumKey(alb);
    setSelectedAlbumKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }, []);

  const selectedMergeAlbums = useMemo(
    () => albums.filter((alb) => selectedAlbumKeys.includes(getAlbumKey(alb))),
    [albums, selectedAlbumKeys]
  );

  const handleRequestDeleteAlbum = useCallback((alb) => {
    setDeleteError('');
    setDeleteNeedsApiKey(false);
    setDeleteTarget({ type: 'album', album: alb });
  }, []);

  const handleRequestDeleteTrack = useCallback((trackObj) => {
    setDeleteError('');
    setDeleteNeedsApiKey(false);
    setDeleteTarget({ type: 'track', track: trackObj });
  }, []);

  const handleConfirmDeleteTarget = useCallback(async () => {
    if (!deleteTarget) return;
    setIsDeletingTarget(true);
    setDeleteError('');
    try {
      if (deleteTarget.type === 'album') {
        const res = await deleteServerAlbum(deleteTarget.album.album, { baseUrl });
        if (selectedAlbumKey === getAlbumKey(deleteTarget.album)) {
          setSelectedAlbumKey('');
          setView('albums');
        }
        showToast(
          `Álbum "${deleteTarget.album.album}" eliminado (${res?.deletedTracks || 0} pistas)`
        );
      } else if (deleteTarget.type === 'track') {
        await deleteServerTrack(deleteTarget.track.id, { baseUrl });
        showToast(`Canción "${deleteTarget.track.title}" eliminada del servidor`);
      }
      setDeleteTarget(null);
      setDeleteNeedsApiKey(false);
      await loadCatalog();
    } catch (err) {
      if (err?.status === 401) {
        setDeleteNeedsApiKey(true);
        setDeleteError('Se requiere X-API-Key del servidor para eliminar desde túnel remoto.');
      } else {
        setDeleteError(err?.message || 'No se pudo eliminar del servidor.');
      }
    } finally {
      setIsDeletingTarget(false);
    }
  }, [deleteTarget, baseUrl, selectedAlbumKey, loadCatalog, showToast]);

  const handleTryMyLuck = useCallback(
    async (albumObj) => {
      if (!albumObj || !online || !baseUrl) {
        showToast('Conecta Local Server para buscar pistas en Soulseek.');
        return;
      }
      const key = getAlbumKey(albumObj);
      const artist =
        albumObj.artist && albumObj.artist !== 'Artista desconocido' ? albumObj.artist.trim() : '';
      const query = [artist, albumObj.album].filter(Boolean).join(' ').trim();
      if (!query) return;

      setTryLuckByAlbum((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] || {}),
          loading: true,
          error: ''
        }
      }));

      try {
        const data = await searchSoulseekAlbums({ query, format: 'any', baseUrl });
        const folders = Array.isArray(data?.folders) ? data.folders : [];
        const firstWithMissing = folders.findIndex((f) => (f.missingCount || 0) > 0);
        setTryLuckByAlbum((prev) => ({
          ...prev,
          [key]: {
            loading: false,
            error: '',
            folders,
            selectedFolderIdx: firstWithMissing >= 0 ? firstWithMissing : 0
          }
        }));
      } catch (err) {
        setTryLuckByAlbum((prev) => ({
          ...prev,
          [key]: {
            loading: false,
            error: err?.message || 'No se pudo buscar en Soulseek.',
            folders: prev[key]?.folders || [],
            selectedFolderIdx: prev[key]?.selectedFolderIdx || 0
          }
        }));
      }
    },
    [online, baseUrl, showToast]
  );

  const handleEditDedication = useCallback(
    (ded) => {
      const matchedTrack = tracksById.get(ded.trackId) || null;
      setEditingDedication(ded);
      setDedicateTargetTrack(matchedTrack);
      setDedicateModalOpen(true);
    },
    [tracksById]
  );

  const handleCopyDedicationUrl = useCallback(
    async (ded) => {
      const url = buildDedicationShareUrl(ded);
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(url);
        } else {
          const ta = document.createElement('textarea');
          ta.value = url;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        showToast('Enlace de dedicatoria copiado');
      } catch {
        showToast('No se pudo copiar automáticamente');
      }
    },
    [showToast]
  );

  const handleConfirmDeleteDedication = useCallback(
    async (pinHash) => {
      if (!deletingDedication) return;
      await deleteDedication({ pinHash, id: deletingDedication.id });
      setDedications((prev) => prev.filter((d) => d.id !== deletingDedication.id));
      showToast('Dedicatoria eliminada');
    },
    [deletingDedication, showToast]
  );

  const handlePlayDedicationAtTimestamp = useCallback(
    (ded, seconds) => {
      const matchedTrack = tracksById.get(ded.trackId);
      if (!matchedTrack) return;
      if (currentTrack?.id !== matchedTrack.id) {
        playTrack(matchedTrack, [matchedTrack], 0);
        setTimeout(() => {
          seekTo(seconds);
        }, 350);
      } else {
        seekTo(seconds);
      }
    },
    [tracksById, currentTrack?.id, playTrack, seekTo]
  );

  // Filtered & sorted albums
  const filteredAlbums = useMemo(() => {
    const q = albumFilter.trim().toLowerCase();
    const list = q
      ? albums.filter(
          (a) =>
            (a.album || '').toLowerCase().includes(q) ||
            (a.artist || '').toLowerCase().includes(q)
        )
      : [...albums];
    const dir = albumSortDir === 'desc' ? -1 : 1;

    list.sort((a, b) => {
      if (albumSort === 'artist') {
        return (
          (a.artist || '').localeCompare(b.artist || '', 'es', { sensitivity: 'base' }) * dir ||
          (a.album || '').localeCompare(b.album || '', 'es', { sensitivity: 'base' }) * dir
        );
      }
      if (albumSort === 'tracks') {
        return ((a.trackCount || 0) - (b.trackCount || 0)) * dir;
      }
      return (a.album || '').localeCompare(b.album || '', 'es', { sensitivity: 'base' }) * dir;
    });
    return list;
  }, [albums, albumFilter, albumSort, albumSortDir]);

  // Filtered & sorted artists
  const filteredArtists = useMemo(() => {
    const q = artistFilter.trim().toLowerCase();
    const list = q
      ? artists.filter((a) => (a.name || '').toLowerCase().includes(q))
      : [...artists];
    const dir = artistSortDir === 'desc' ? -1 : 1;

    list.sort((a, b) => {
      if (artistSort === 'albums') {
        return (
          ((a.albums?.length || 0) - (b.albums?.length || 0)) * dir ||
          (a.name || '').localeCompare(b.name || '', 'es', { sensitivity: 'base' })
        );
      }
      if (artistSort === 'tracks') {
        return (
          ((a.tracks?.length || 0) - (b.tracks?.length || 0)) * dir ||
          (a.name || '').localeCompare(b.name || '', 'es', { sensitivity: 'base' })
        );
      }
      return (a.name || '').localeCompare(b.name || '', 'es', { sensitivity: 'base' }) * dir;
    });
    return list;
  }, [artists, artistFilter, artistSort, artistSortDir]);

  // Filtered & sorted tracks for "Todas las canciones"
  const filteredAllTracks = useMemo(() => {
    const q = tracksFilter.trim().toLowerCase();
    const list = q
      ? tracks.filter(
          (t) =>
            (t.title || '').toLowerCase().includes(q) ||
            (t.artist || '').toLowerCase().includes(q) ||
            (t.album || '').toLowerCase().includes(q)
        )
      : [...tracks];
    const dir = tracksSortDir === 'desc' ? -1 : 1;

    list.sort((a, b) => {
      if (tracksSort === 'artist') {
        return (
          (a.artist || '').localeCompare(b.artist || '', 'es', { sensitivity: 'base' }) * dir ||
          (a.album || '').localeCompare(b.album || '', 'es', { sensitivity: 'base' }) * dir ||
          (a.title || '').localeCompare(b.title || '', 'es', { sensitivity: 'base' }) * dir
        );
      }
      if (tracksSort === 'album') {
        return (
          (a.album || '').localeCompare(b.album || '', 'es', { sensitivity: 'base' }) * dir ||
          (a.title || '').localeCompare(b.title || '', 'es', { sensitivity: 'base' }) * dir
        );
      }
      return (
        (a.title || '').localeCompare(b.title || '', 'es', { sensitivity: 'base' }) * dir ||
        (a.artist || '').localeCompare(b.artist || '', 'es', { sensitivity: 'base' }) * dir
      );
    });
    return list;
  }, [tracks, tracksFilter, tracksSort, tracksSortDir]);

  // Global search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { tracks: [], albums: [], artists: [] };

    const matchingTracks = tracks
      .filter(
        (t) =>
          (t.title || '').toLowerCase().includes(q) ||
          (t.artist || '').toLowerCase().includes(q) ||
          (t.album || '').toLowerCase().includes(q)
      )
      .slice(0, 40);

    const matchingAlbums = albums
      .filter(
        (a) =>
          (a.album || '').toLowerCase().includes(q) ||
          (a.artist || '').toLowerCase().includes(q)
      )
      .slice(0, 12);

    const matchingArtists = artists
      .filter((a) => (a.name || '').toLowerCase().includes(q))
      .slice(0, 12);

    return { tracks: matchingTracks, albums: matchingAlbums, artists: matchingArtists };
  }, [searchQuery, tracks, albums, artists]);

  // Offline / Loading screen
  const renderServerOffline = () => (
    <div className="flex flex-col items-center justify-center text-center px-6 py-20 max-w-md mx-auto">
      <div className="w-16 h-16 bg-rose-100 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] flex items-center justify-center mb-4">
        <WifiOff className="w-8 h-8 text-rose-700" />
      </div>
      <h2 className="text-xl font-black uppercase tracking-wider text-[#1c1c19] mb-2">
        Servidor desconectado
      </h2>
      <p className="text-sm font-medium text-[#5c5a53] mb-6">
        {catalogError ||
          'Enciende tu Personal Media Server en tu PC para escuchar tus canciones desde cualquier dispositivo.'}
      </p>
      <button
        type="button"
        onClick={handleReconnect}
        className="inline-flex items-center gap-2 px-6 py-3 bg-[#ffdc73] hover:bg-amber-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] font-black uppercase tracking-widest text-xs transition"
      >
        <RefreshCw className="w-4 h-4" />
        Reconectar servidor
      </button>
    </div>
  );

  // ==================== MAIN VIEW RENDERER ====================
  const renderMainContent = () => {
    if (view !== 'dedications' && (isServerDiscovering || isLoadingCatalog)) {
      return (
        <div className="flex flex-col items-center justify-center py-28 text-[#5c5a53] gap-3">
          <Loader2 className="w-9 h-9 animate-spin text-[#0f4369]" />
          <p className="text-xs font-black uppercase tracking-widest">
            Conectando con tu biblioteca musical...
          </p>
        </div>
      );
    }

    if (view !== 'dedications' && (!online || (albums.length === 0 && tracks.length === 0 && catalogError))) {
      return renderServerOffline();
    }

    // ---------- HOME ----------
    if (view === 'home') {
      const quickCards = [
        {
          id: '__liked',
          title: 'Tus Me Gusta',
          subtitle: `${likedTracks.length} canciones`,
          isLiked: true,
          onClick: () => setView('liked'),
          onPlay: () => likedTracks.length && playTrack(likedTracks[0], likedTracks, 0)
        },
        ...playlists.slice(0, 2).map((pl) => {
          const plTracks = (pl.trackIds || []).map((id) => tracksById.get(id)).filter(Boolean);
          return {
            id: pl.id,
            title: pl.name,
            subtitle: `${plTracks.length} canciones`,
            covers: getPlaylistCovers(pl, tracksById),
            onClick: () => openPlaylist(pl),
            onPlay: () => plTracks.length && playTrack(plTracks[0], plTracks, 0)
          };
        }),
        ...albums.slice(0, 6).map((alb) => ({
          id: getAlbumKey(alb),
          title: alb.album,
          subtitle: alb.artist,
          coverUrl: alb.coverUrl,
          onClick: () => openAlbum(alb),
          onPlay: () => alb.tracks?.length && playTrack(alb.tracks[0], alb.tracks, 0)
        }))
      ].slice(0, 6);

      return (
        <div className="p-4 sm:p-6 space-y-8">
          {/* Editorial Header Banner */}
          <div className="bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[5px_5px_0_0_#1c1c19] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-[#1c1c19]/75">
                Personal Media Server · Proyecto Café Radio
              </p>
              <h1 className="text-2xl sm:text-3xl font-black text-[#1c1c19] tracking-tight mt-0.5">
                {getTimeGreeting()}
              </h1>
              <p className="text-xs font-bold text-[#1c1c19]/80 mt-1">
                {tracks.length} canciones · {albums.length} álbumes · {artists.length} artistas
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleOpenDedicateTrack(null)}
                disabled={!tracks.length}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#fcf9f4] border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] text-[#1c1c19] font-black uppercase tracking-widest text-xs transition"
              >
                <Gift className="w-4 h-4" />
                Dedicar canción
              </button>
              <button
                type="button"
                onClick={() => playContextShuffled(tracks)}
                disabled={!tracks.length}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] text-[#1c1c19] font-black uppercase tracking-widest text-xs transition"
              >
                <Shuffle className="w-4 h-4" />
                Mezclar todo
              </button>
            </div>
          </div>

          {/* Spotify 2-col quick access grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {quickCards.map((card) => (
              <div
                key={card.id}
                onClick={card.onClick}
                className="group flex items-center gap-3 bg-white border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-[1px_1px_0_0_#1c1c19] hover:translate-x-[1px] hover:translate-y-[1px] overflow-hidden cursor-pointer transition pr-2.5"
              >
                {card.isLiked ? (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 bg-rose-500 border-r-2 border-[#1c1c19] flex items-center justify-center shrink-0">
                    <Heart className="w-6 h-6 text-white fill-current" />
                  </div>
                ) : card.covers ? (
                  <PlaylistCover
                    covers={card.covers}
                    sizeClass="w-14 h-14 sm:w-16 sm:h-16 border-0 border-r-2 border-[#1c1c19]"
                  />
                ) : (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 bg-[#f6f3ee] border-r-2 border-[#1c1c19] shrink-0 flex items-center justify-center overflow-hidden">
                    {card.coverUrl ? (
                      <img src={card.coverUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                    ) : (
                      <Disc3 className="w-6 h-6 text-[#0f4369]" />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1 py-1">
                  <p className="text-xs sm:text-sm font-black text-[#1c1c19] truncate">{card.title}</p>
                  <p className="text-[11px] font-semibold text-[#5c5a53] truncate">{card.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    card.onPlay();
                  }}
                  className="hidden sm:flex w-9 h-9 bg-emerald-400 border-2 border-[#1c1c19] text-[#1c1c19] items-center justify-center shadow-[2px_2px_0_0_#1c1c19] opacity-0 group-hover:opacity-100 transition shrink-0"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Recently Played */}
          {recentlyPlayedTracks.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-3 border-b-2 border-[#1c1c19] pb-1.5">
                <h2 className="text-sm sm:text-base font-black uppercase tracking-widest text-[#1c1c19]">
                  Escuchado recientemente
                </h2>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-3 snap-x">
                {recentlyPlayedTracks.slice(0, 12).map((t, idx) => (
                  <div
                    key={`${t.id}_${idx}`}
                    onClick={() => playTrack(t, recentlyPlayedTracks, idx)}
                    className="group w-36 sm:w-40 shrink-0 snap-start bg-white border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none p-2.5 cursor-pointer transition"
                  >
                    <div className="relative aspect-square border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] mb-2">
                      {t.coverUrl ? (
                        <img src={t.coverUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Music className="w-8 h-8 text-[#5c5a53]" />
                        </div>
                      )}
                      <span className="absolute right-1.5 bottom-1.5 w-8 h-8 bg-emerald-400 border-2 border-[#1c1c19] text-[#1c1c19] flex items-center justify-center shadow-[2px_2px_0_0_#1c1c19] opacity-0 group-hover:opacity-100 transition">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </div>
                    <p className="text-xs font-black text-[#1c1c19] truncate">{t.title}</p>
                    <p className="text-[11px] font-semibold text-[#5c5a53] truncate">{t.artist}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Featured Albums */}
          <section>
            <div className="flex items-center justify-between mb-3 border-b-2 border-[#1c1c19] pb-1.5">
              <h2 className="text-sm sm:text-base font-black uppercase tracking-widest text-[#1c1c19]">
                Álbumes
              </h2>
              <button
                type="button"
                onClick={() => setView('albums')}
                className="text-[11px] font-black uppercase tracking-widest text-[#0f4369] hover:underline"
              >
                Ver todos ({albums.length}) →
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
              {albums.slice(0, 10).map((alb) => (
                <AlbumCard
                  key={getAlbumKey(alb)}
                  album={alb}
                  onOpen={() => openAlbum(alb)}
                  onOpenArtist={openArtistByName}
                  onPlay={() => alb.tracks?.length && playTrack(alb.tracks[0], alb.tracks, 0)}
                />
              ))}
            </div>
          </section>

          {/* Featured Artists */}
          <section>
            <div className="flex items-center justify-between mb-3 border-b-2 border-[#1c1c19] pb-1.5">
              <h2 className="text-sm sm:text-base font-black uppercase tracking-widest text-[#1c1c19]">
                Artistas
              </h2>
              <button
                type="button"
                onClick={() => setView('artists')}
                className="text-[11px] font-black uppercase tracking-widest text-[#0f4369] hover:underline"
              >
                Ver todos ({artists.length}) →
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {artists.slice(0, 5).map((art) => (
                <div
                  key={art.key}
                  onClick={() => openArtist(art)}
                  className="group bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#0f4369] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] p-3 cursor-pointer transition text-center"
                >
                  <div className="relative aspect-square rounded-full border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] mb-3 mx-auto">
                    {art.coverUrl ? (
                      <img src={art.coverUrl} alt={art.name} className="w-full h-full object-cover" loading="lazy" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Users className="w-10 h-10 text-[#5c5a53]" />
                      </div>
                    )}
                  </div>
                  <p className="text-sm font-black text-[#1c1c19] truncate">{art.name}</p>
                  <p className="text-[11px] font-bold text-[#5c5a53] mt-0.5">
                    {art.tracks.length} canciones
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      );
    }

    // ---------- SEARCH ----------
    if (view === 'search') {
      const hasQuery = searchQuery.trim().length > 0;
      const topHit = searchResults.tracks[0] || null;

      return (
        <div className="p-4 sm:p-6 space-y-6">
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-[#1c1c19] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar canciones, álbumes, artistas..."
              className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] pl-10 pr-10 py-3 text-sm font-bold outline-none focus:shadow-[4px_4px_0_0_#0f4369] transition"
            />
            {hasQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#5c5a53] hover:text-[#1c1c19]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {!hasQuery ? (
            <div className="space-y-4">
              <h2 className="text-sm font-black uppercase tracking-widest text-[#1c1c19]">
                Explorar tu biblioteca
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setView('albums')}
                  className="h-28 p-4 text-left bg-emerald-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition flex flex-col justify-between"
                >
                  <Disc3 className="w-7 h-7 text-[#1c1c19]" />
                  <div>
                    <p className="font-black uppercase tracking-wider text-sm text-[#1c1c19]">Álbumes</p>
                    <p className="text-xs font-bold text-[#1c1c19]/75">{albums.length} álbumes</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setView('artists')}
                  className="h-28 p-4 text-left bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition flex flex-col justify-between"
                >
                  <Users className="w-7 h-7 text-[#1c1c19]" />
                  <div>
                    <p className="font-black uppercase tracking-wider text-sm text-[#1c1c19]">Artistas</p>
                    <p className="text-xs font-bold text-[#1c1c19]/75">{artists.length} artistas</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setView('tracks')}
                  className="h-28 p-4 text-left bg-sky-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition flex flex-col justify-between"
                >
                  <Music className="w-7 h-7 text-[#1c1c19]" />
                  <div>
                    <p className="font-black uppercase tracking-wider text-sm text-[#1c1c19]">Canciones</p>
                    <p className="text-xs font-bold text-[#1c1c19]/75">{tracks.length} pistas</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setView('liked')}
                  className="h-28 p-4 text-left bg-rose-400 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition flex flex-col justify-between text-white"
                >
                  <Heart className="w-7 h-7 fill-current" />
                  <div>
                    <p className="font-black uppercase tracking-wider text-sm">Me Gusta</p>
                    <p className="text-xs font-bold text-white/90">{likedTracks.length} favoritas</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setView('soulseek')}
                  className="col-span-2 sm:col-span-4 p-4 text-left bg-[#0f4369] border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition flex items-center justify-between text-white"
                >
                  <div>
                    <p className="font-black uppercase tracking-wider text-sm">Descargar desde Soulseek</p>
                    <p className="text-xs font-bold text-white/80">
                      Busca canciones o álbumes completos directo a tu servidor local
                    </p>
                  </div>
                  <HardDriveDownload className="w-7 h-7 shrink-0" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {searchResults.tracks.length === 0 &&
              searchResults.albums.length === 0 &&
              searchResults.artists.length === 0 ? (
                <div className="py-12 text-center space-y-4">
                  <p className="text-[#5c5a53] font-bold">
                    No encontramos resultados para "{searchQuery}" en tu biblioteca.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('soulseek')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ffdc73] hover:bg-[#ffe596] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] text-xs font-black uppercase tracking-wider text-[#1c1c19] transition"
                  >
                    <HardDriveDownload className="w-4 h-4" />
                    <span>Buscar "{searchQuery}" en Soulseek</span>
                  </button>
                </div>
              ) : (
                <>
                  {topHit && (
                    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-widest text-[#1c1c19] mb-2.5">
                          Mejor resultado
                        </h3>
                        <div
                          onClick={() => playTrack(topHit, searchResults.tracks, 0)}
                          className="group relative bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[5px_5px_0_0_#1c1c19] p-5 cursor-pointer transition hover:shadow-none"
                        >
                          <div className="w-24 h-24 border-2 border-[#1c1c19] overflow-hidden bg-white mb-4">
                            {topHit.coverUrl ? (
                              <img src={topHit.coverUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Music className="w-10 h-10 text-[#5c5a53]" />
                              </div>
                            )}
                          </div>
                          <p className="text-xl font-black text-[#1c1c19] truncate">{topHit.title}</p>
                          <p className="text-xs font-bold text-[#1c1c19]/75 truncate mt-1">
                            {topHit.artist} · {topHit.album}
                          </p>
                          <span className="absolute right-4 bottom-4 w-11 h-11 bg-emerald-400 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] text-[#1c1c19] flex items-center justify-center">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-black uppercase tracking-widest text-[#1c1c19] mb-2.5">
                          Canciones ({searchResults.tracks.length})
                        </h3>
                        <div className="border-2 border-[#1c1c19] bg-white shadow-[4px_4px_0_0_#1c1c19]">
                          {searchResults.tracks.slice(0, 6).map((t, idx) => (
                            <TrackRow
                              key={t.id}
                              track={t}
                              index={idx}
                              uid={t.id}
                              selectionStore={trackSelectionStore}
                              orderedUids={searchResults.tracks.slice(0, 6).map((x) => x.id)}
                              dndConfig={buildSharedTrackDnd(t, 'md:search')}
                              showAlbum={false}
                              onPlay={() => playTrack(t, searchResults.tracks, idx)}
                              onAddToPlaylist={handleOpenAddToPlaylist}
                              onAddToQueue={handleAddToQueue}
                              onOpenAlbum={openAlbumByName}
                              onOpenArtist={openArtistByName}
                  onDedicate={handleOpenDedicateTrack}
                              onOpenLyrics={handleOpenLyrics}
                              onDeleteTrack={handleRequestDeleteTrack}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {searchResults.albums.length > 0 && (
                    <section>
                      <h3 className="text-xs font-black uppercase tracking-widest text-[#1c1c19] mb-3">
                        Álbumes
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {searchResults.albums.map((alb) => (
                          <AlbumCard
                            key={getAlbumKey(alb)}
                            album={alb}
                            onOpen={() => openAlbum(alb)}
                  onOpenArtist={openArtistByName}
                            onPlay={() => alb.tracks?.length && playTrack(alb.tracks[0], alb.tracks, 0)}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {searchResults.artists.length > 0 && (
                    <section>
                      <h3 className="text-xs font-black uppercase tracking-widest text-[#1c1c19] mb-3">
                        Artistas
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {searchResults.artists.map((art) => (
                          <div
                            key={art.key}
                            onClick={() => openArtist(art)}
                            className="bg-white border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#0f4369] p-3 cursor-pointer transition text-center"
                          >
                            <div className="aspect-square rounded-full border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] mb-2">
                              {art.coverUrl ? (
                                <img src={art.coverUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <Users className="w-8 h-8 text-[#5c5a53]" />
                                </div>
                              )}
                            </div>
                            <p className="text-sm font-black text-[#1c1c19] truncate">{art.name}</p>
                            <p className="text-xs font-semibold text-[#5c5a53]">{art.tracks.length} canciones</p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      );
    }

    // ---------- SOULSEEK ----------
    if (view === 'soulseek') {
      return (
        <SoulseekPanel
          baseUrl={baseUrl}
          online={online}
          initialQuery={searchQuery}
          libraryTracks={tracks}
          onLibraryUpdated={loadCatalog}
        />
      );
    }

    // ---------- ALBUMS GRID ----------
    if (view === 'albums') {
      return (
        <div className="p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#1c1c19] pb-4">
            <div>
              <h1 className="text-2xl font-black uppercase tracking-wider text-[#1c1c19]">Álbumes</h1>
              <p className="text-xs font-bold text-[#5c5a53]">{filteredAlbums.length} álbumes en tu servidor</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#1c1c19] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={albumFilter}
                  onChange={(e) => setAlbumFilter(e.target.value)}
                  placeholder="Filtrar álbum o artista..."
                  className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] pl-8 pr-3 py-1.5 text-xs font-bold outline-none"
                />
              </div>

              <select
                value={albumSort}
                onChange={(e) => setAlbumSort(e.target.value)}
                className="bg-[#ffdc73] text-[#1c1c19] text-xs font-black uppercase border-2 border-[#1c1c19] px-3 py-1.5 outline-none"
                title="Criterio de orden"
              >
                <option value="az">Orden: Álbum</option>
                <option value="artist">Orden: Artista</option>
                <option value="tracks">Orden: Canciones</option>
              </select>

              <button
                type="button"
                onClick={() => setAlbumSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                className="px-2.5 py-1.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] text-xs font-black uppercase text-[#1c1c19] flex items-center gap-1 transition"
                title={albumSortDir === 'asc' ? 'Ascendente (A → Z)' : 'Descendente (Z → A)'}
              >
                {albumSortDir === 'asc' ? (
                  <ArrowUp className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDown className="w-3.5 h-3.5" />
                )}
                {albumSortDir === 'asc' ? 'ASC' : 'DESC'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAlbumSelectMode((prev) => {
                    if (prev) setSelectedAlbumKeys([]);
                    return !prev;
                  });
                }}
                className={`px-3 py-1.5 border-2 border-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition ${
                  albumSelectMode
                    ? 'bg-[#0f4369] text-white'
                    : 'bg-white hover:bg-[#ffdc73] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] hover:shadow-none'
                }`}
              >
                <FolderSync className="w-3.5 h-3.5" />
                {albumSelectMode ? 'Salir' : 'Unir álbumes'}
              </button>
            </div>
          </div>

          {albumSelectMode && (
            <div className="bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] p-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black text-[#1c1c19]">
                Selecciona 2 o más álbumes para unirlos en la carpeta del servidor (
                {selectedMergeAlbums.length} seleccionados)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAlbumSelectMode(false);
                    setSelectedAlbumKeys([]);
                  }}
                  className="px-3 py-1.5 bg-white border-2 border-[#1c1c19] text-xs font-black uppercase"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={selectedMergeAlbums.length < 2}
                  onClick={() => setMergeModalOpen(true)}
                  className="px-4 py-1.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] text-xs font-black uppercase flex items-center gap-1.5 disabled:opacity-40"
                >
                  <FolderSync className="w-3.5 h-3.5" />
                  Unir ({selectedMergeAlbums.length})
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {filteredAlbums.map((alb) => (
              <AlbumCard
                key={getAlbumKey(alb)}
                album={alb}
                selectable={albumSelectMode}
                selected={selectedAlbumKeys.includes(getAlbumKey(alb))}
                onToggleSelect={toggleAlbumSelect}
                onOpen={() => openAlbum(alb)}
                  onOpenArtist={openArtistByName}
                onPlay={() => alb.tracks?.length && playTrack(alb.tracks[0], alb.tracks, 0)}
              />
            ))}
          </div>
        </div>
      );
    }

    // ---------- ALBUM DETAIL ----------
    if (view === 'album-detail' && selectedAlbum) {
      const albTracks = selectedAlbum.tracks || [];
      const isAlbumPlaying =
        isPlaying && currentTrack && albTracks.some((t) => t.id === currentTrack.id);

      return (
        <div>
          <div
            className={`${getAccentGradient(
              selectedAlbum.album
            )} border-b-[3px] border-[#1c1c19] p-4 sm:p-6 pt-5`}
          >
            <button
              type="button"
              onClick={() => setView('albums')}
              className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[#1c1c19] bg-white border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] hover:shadow-none mb-4 px-3 py-1 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Álbumes
            </button>

            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5">
              <div className="w-44 h-44 sm:w-52 sm:h-52 bg-white p-1.5 border-[3px] border-[#1c1c19] shadow-[6px_6px_0_0_#1c1c19] shrink-0">
                <div className="w-full h-full border border-[#1c1c19] overflow-hidden bg-[#f6f3ee] flex items-center justify-center">
                  {selectedAlbum.coverUrl ? (
                    <img
                      src={selectedAlbum.coverUrl}
                      alt={selectedAlbum.album}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Disc3 className="w-20 h-20 text-[#0f4369]/40" />
                  )}
                </div>
              </div>

              <div className="text-center sm:text-left min-w-0">
                <span className="inline-block px-2 py-0.5 bg-[#1c1c19] text-white text-[10px] font-black uppercase tracking-widest">
                  Álbum
                </span>
                <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-[#1c1c19] mt-2 break-words leading-tight">
                  {selectedAlbum.album}
                </h1>
                <p className="text-sm font-bold text-[#1c1c19]/80 mt-2">
                  <button
                    type="button"
                    onClick={() => openArtistByName(selectedAlbum.artist)}
                    className="underline decoration-2 hover:text-[#0f4369] cursor-pointer"
                  >
                    {selectedAlbum.artist}
                  </button>
                  {' · '}
                  {albTracks.length} canciones · {formatTotalDuration(selectedAlbum.totalDuration)}
                </p>
              </div>
            </div>

            {/* Action bar */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => {
                  if (isAlbumPlaying) {
                    togglePlayPause();
                  } else if (albTracks.length) {
                    playTrack(albTracks[0], albTracks, 0);
                  }
                }}
                className="px-6 py-2.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] font-black uppercase tracking-widest text-xs flex items-center gap-2 transition"
              >
                {isAlbumPlaying ? (
                  <>
                    <Pause className="w-4 h-4 fill-current" />
                    Pausar
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Reproducir
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => playContextShuffled(albTracks)}
                className="px-4 py-2.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
              >
                <Shuffle className="w-4 h-4" />
                Aleatorio
              </button>

              <button
                type="button"
                onClick={() =>
                  handleOpenAddToPlaylist(albTracks, `Álbum: ${selectedAlbum.album}`)
                }
                className="px-4 py-2.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
              >
                <ListPlus className="w-4 h-4" />
                Añadir a playlist
              </button>

              <button
                type="button"
                onClick={() => handleAddToQueue(albTracks)}
                className="px-4 py-2.5 bg-white hover:bg-[#f6f3ee] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
              >
                <ListMusic className="w-4 h-4" />
                A la cola
              </button>

              <button
                type="button"
                disabled={!online || !baseUrl || Boolean(tryLuckByAlbum[selectedAlbumKey]?.loading)}
                onClick={() => handleTryMyLuck(selectedAlbum)}
                className="px-4 py-2.5 bg-[#ffdc73] hover:bg-amber-300 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition disabled:opacity-50"
                title="Buscar en Soulseek las canciones faltantes de este álbum (cualquier formato)"
              >
                {tryLuckByAlbum[selectedAlbumKey]?.loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Try my luck
              </button>

              <button
                type="button"
                onClick={() => handleRequestDeleteAlbum(selectedAlbum)}
                className="px-4 py-2.5 bg-rose-100 hover:bg-rose-200 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-rose-900 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-4 h-4" />
                Eliminar álbum
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-6">
            <div className="border-2 border-[#1c1c19] bg-white shadow-[5px_5px_0_0_#1c1c19] overflow-hidden">
              <div className="hidden sm:flex items-center justify-between px-3 py-2 bg-[#f6f3ee] border-b-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-widest text-[#5c5a53]">
                <div className="flex items-center gap-3">
                  <span className="w-6 text-center">#</span>
                  <span>Título</span>
                </div>
                <Clock className="w-3.5 h-3.5 mr-3" />
              </div>

              {albTracks.map((t, idx) => (
                <TrackRow
                  key={t.id}
                  track={t}
                  index={idx}
                  uid={t.id}
                  selectionStore={trackSelectionStore}
                  orderedUids={albTracks.map((x) => x.id)}
                  dndConfig={buildSharedTrackDnd(t, buildEntityUri('album', selectedAlbum.album))}
                  showCover={false}
                  showAlbum={false}
                  onPlay={() => playTrack(t, albTracks, idx)}
                  onAddToPlaylist={handleOpenAddToPlaylist}
                  onAddToQueue={handleAddToQueue}
                  onOpenAlbum={openAlbumByName}
                  onOpenArtist={openArtistByName}
                  onDedicate={handleOpenDedicateTrack}
                  onOpenLyrics={handleOpenLyrics}
                  onDeleteTrack={handleRequestDeleteTrack}
                />
              ))}

              <AlbumMissingTracks
                album={selectedAlbum}
                existingTracks={albTracks}
                state={tryLuckByAlbum[selectedAlbumKey] || null}
                baseUrl={baseUrl}
                online={online}
                onSelectFolderIdx={(idx) =>
                  setTryLuckByAlbum((prev) => ({
                    ...prev,
                    [selectedAlbumKey]: {
                      ...(prev[selectedAlbumKey] || {}),
                      selectedFolderIdx: idx
                    }
                  }))
                }
                onRetrySearch={() => handleTryMyLuck(selectedAlbum)}
                onOpenSoulseek={() => setView('soulseek')}
                onLibraryUpdated={loadCatalog}
                onDismiss={() =>
                  setTryLuckByAlbum((prev) => {
                    const next = { ...prev };
                    delete next[selectedAlbumKey];
                    return next;
                  })
                }
                onToast={showToast}
              />
            </div>
          </div>
        </div>
      );
    }

    // ---------- ARTISTS GRID ----------
    if (view === 'artists') {
      return (
        <div className="p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#1c1c19] pb-4">
            <div>
              <h1 className="text-2xl font-black uppercase tracking-wider text-[#1c1c19]">Artistas</h1>
              <p className="text-xs font-bold text-[#5c5a53]">
                {filteredArtists.length} artistas en tu colección
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#1c1c19] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={artistFilter}
                  onChange={(e) => setArtistFilter(e.target.value)}
                  placeholder="Filtrar artista..."
                  className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] pl-8 pr-3 py-1.5 text-xs font-bold outline-none"
                />
              </div>

              <select
                value={artistSort}
                onChange={(e) => setArtistSort(e.target.value)}
                className="bg-[#ffdc73] text-[#1c1c19] text-xs font-black uppercase border-2 border-[#1c1c19] px-3 py-1.5 outline-none"
                title="Criterio de orden"
              >
                <option value="name">Orden: Nombre</option>
                <option value="albums">Orden: Álbumes</option>
                <option value="tracks">Orden: Canciones</option>
              </select>

              <button
                type="button"
                onClick={() => setArtistSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                className="px-2.5 py-1.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] text-xs font-black uppercase text-[#1c1c19] flex items-center gap-1 transition"
                title={artistSortDir === 'asc' ? 'Ascendente (A → Z)' : 'Descendente (Z → A)'}
              >
                {artistSortDir === 'asc' ? (
                  <ArrowUp className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDown className="w-3.5 h-3.5" />
                )}
                {artistSortDir === 'asc' ? 'ASC' : 'DESC'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {filteredArtists.map((art) => (
              <div
                key={art.key}
                onClick={() => openArtist(art)}
                className="group bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#0f4369] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] p-3.5 cursor-pointer transition text-center"
              >
                <div className="relative aspect-square rounded-full border-2 border-[#1c1c19] overflow-hidden bg-[#f6f3ee] mb-3">
                  {art.coverUrl ? (
                    <img src={art.coverUrl} alt={art.name} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Users className="w-12 h-12 text-[#5c5a53]" />
                    </div>
                  )}
                </div>
                <p className="text-sm font-black text-[#1c1c19] truncate">{art.name}</p>
                <p className="text-[11px] font-bold text-[#5c5a53] mt-0.5">
                  {art.albums.length} {art.albums.length === 1 ? 'álbum' : 'álbumes'} · {art.tracks.length} pistas
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // ---------- ARTIST DETAIL ----------
    if (view === 'artist-detail' && selectedArtist) {
      return (
        <div>
          <div className={`${getAccentGradient(selectedArtist.name)} border-b-[3px] border-[#1c1c19] p-4 sm:p-6 pt-5`}>
            <button
              type="button"
              onClick={() => setView('artists')}
              className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[#1c1c19] bg-white border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] mb-4 px-3 py-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Artistas
            </button>

            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5">
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full border-[3px] border-[#1c1c19] shadow-[6px_6px_0_0_#1c1c19] overflow-hidden bg-white shrink-0">
                {selectedArtist.coverUrl ? (
                  <img src={selectedArtist.coverUrl} alt={selectedArtist.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Users className="w-16 h-16 text-[#5c5a53]" />
                  </div>
                )}
              </div>
              <div className="text-center sm:text-left">
                <span className="inline-block px-2 py-0.5 bg-[#0f4369] text-white text-[10px] font-black uppercase tracking-widest">
                  Artista
                </span>
                <h1 className="text-3xl sm:text-5xl font-black text-[#1c1c19] mt-1">{selectedArtist.name}</h1>
                <p className="text-sm font-bold text-[#1c1c19]/80 mt-2">
                  {selectedArtist.albums.length} álbumes · {selectedArtist.tracks.length} canciones ·{' '}
                  {formatTotalDuration(selectedArtist.totalDuration)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-2.5 mt-5">
              <button
                type="button"
                onClick={() =>
                  selectedArtist.tracks.length &&
                  playTrack(selectedArtist.tracks[0], selectedArtist.tracks, 0)
                }
                className="px-6 py-2.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] font-black uppercase tracking-widest text-xs flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                Reproducir
              </button>
              <button
                type="button"
                onClick={() => playContextShuffled(selectedArtist.tracks)}
                className="px-4 py-2.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
              >
                <Shuffle className="w-4 h-4" />
                Aleatorio
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-8">
            {selectedArtist.albums.length > 0 && (
              <section>
                <h2 className="text-sm font-black uppercase tracking-widest text-[#1c1c19] border-b-2 border-[#1c1c19] pb-1.5 mb-3">
                  Discografía
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {selectedArtist.albums.map((alb) => (
                    <AlbumCard
                      key={getAlbumKey(alb)}
                      album={alb}
                      onOpen={() => openAlbum(alb)}
                  onOpenArtist={openArtistByName}
                      onPlay={() => alb.tracks?.length && playTrack(alb.tracks[0], alb.tracks, 0)}
                    />
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className="text-sm font-black uppercase tracking-widest text-[#1c1c19] border-b-2 border-[#1c1c19] pb-1.5 mb-3">
                Canciones ({selectedArtist.tracks.length})
              </h2>
              <div className="border-2 border-[#1c1c19] bg-white shadow-[5px_5px_0_0_#1c1c19]">
                {selectedArtist.tracks.map((t, idx) => (
                  <TrackRow
                    key={t.id}
                    track={t}
                    index={idx}
                    uid={t.id}
                    selectionStore={trackSelectionStore}
                    orderedUids={selectedArtist.tracks.map((x) => x.id)}
                    dndConfig={buildSharedTrackDnd(t, buildEntityUri('artist', selectedArtist.key))}
                    onPlay={() => playTrack(t, selectedArtist.tracks, idx)}
                    onAddToPlaylist={handleOpenAddToPlaylist}
                    onAddToQueue={handleAddToQueue}
                    onOpenAlbum={openAlbumByName}
                    onOpenArtist={openArtistByName}
                  onDedicate={handleOpenDedicateTrack}
                    onOpenLyrics={handleOpenLyrics}
                    onDeleteTrack={handleRequestDeleteTrack}
                  />
                ))}
              </div>
            </section>

            <SimilarArtistsPanel
              artistName={selectedArtist.name}
              libraryArtists={artists}
              onOpenArtist={openArtistByName}
              onSearchSoulseek={(name) => {
                setSearchQuery(name);
                setView('soulseek');
              }}
            />
          </div>
        </div>
      );
    }

    // ---------- ALL TRACKS (Virtualized + Multi-select + Draggable) ----------
    if (view === 'tracks') {
      const orderedUids = filteredAllTracks.map((t) => t.id);
      const getDragTracks = (item) => {
        const selectedIds = trackSelectionStore.getSelectedUids();
        const idsToDrag = selectedIds.includes(item.id) ? selectedIds : [item.id];
        return idsToDrag.map((id) => ({
          id,
          uid: id,
          uri: buildEntityUri('track', id),
          type: 'track',
          mimeType: MD_MIME.TRACKS
        }));
      };

      return (
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#1c1c19] pb-4">
            <div>
              <h1 className="text-2xl font-black uppercase tracking-wider text-[#1c1c19]">
                Todas las canciones
              </h1>
              <p className="text-xs font-bold text-[#5c5a53]">
                {filteredAllTracks.length} de {tracks.length} pistas · Arrastra hacia tus playlists
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#1c1c19] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tracksFilter}
                  onChange={(e) => setTracksFilter(e.target.value)}
                  placeholder="Filtrar canciones..."
                  className="w-full bg-white text-[#1c1c19] placeholder-[#8b877d] border-2 border-[#1c1c19] pl-8 pr-3 py-1.5 text-xs font-bold outline-none"
                />
              </div>

              <select
                value={tracksSort}
                onChange={(e) => setTracksSort(e.target.value)}
                className="bg-[#ffdc73] text-[#1c1c19] text-xs font-black uppercase border-2 border-[#1c1c19] px-3 py-1.5 outline-none"
                title="Criterio de orden"
              >
                <option value="title">Orden: Nombre</option>
                <option value="artist">Orden: Artista</option>
                <option value="album">Orden: Álbum</option>
              </select>

              <button
                type="button"
                onClick={() => setTracksSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                className="px-2.5 py-1.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] text-xs font-black uppercase text-[#1c1c19] flex items-center gap-1 transition"
                title={tracksSortDir === 'asc' ? 'Ascendente (A → Z)' : 'Descendente (Z → A)'}
              >
                {tracksSortDir === 'asc' ? (
                  <ArrowUp className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDown className="w-3.5 h-3.5" />
                )}
                {tracksSortDir === 'asc' ? 'ASC' : 'DESC'}
              </button>

              <button
                type="button"
                onClick={() => playContextShuffled(filteredAllTracks)}
                className="px-4 py-1.5 bg-emerald-400 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] font-black uppercase tracking-wider text-xs flex items-center gap-1.5 shrink-0 transition"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Mezclar
              </button>
            </div>
          </div>

          {selectedTrackCount > 0 && (
            <div className="px-3.5 py-2 bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[#1c1c19]">
                {selectedTrackCount} {selectedTrackCount === 1 ? 'canción seleccionada' : 'canciones seleccionadas'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const selected = trackSelectionStore
                      .getSelectedUids()
                      .map((id) => tracksById.get(id))
                      .filter(Boolean);
                    if (selected.length) handleOpenAddToPlaylist(selected, `${selected.length} seleccionadas`);
                  }}
                  className="px-2.5 py-1 bg-white border-2 border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
                >
                  + Playlist
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const selected = trackSelectionStore
                      .getSelectedUids()
                      .map((id) => tracksById.get(id))
                      .filter(Boolean);
                    if (selected.length) handleAddToQueue(selected);
                  }}
                  className="px-2.5 py-1 bg-white border-2 border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
                >
                  + Cola
                </button>
                <button
                  type="button"
                  onClick={() => trackSelectionStore.clear()}
                  className="px-2.5 py-1 bg-[#1c1c19] text-white text-[11px] font-black uppercase"
                >
                  Limpiar
                </button>
              </div>
            </div>
          )}

          <div className="border-2 border-[#1c1c19] bg-white shadow-[5px_5px_0_0_#1c1c19]">
            <VirtualizedList
              totalCount={filteredAllTracks.length}
              getItems={(start, end) => filteredAllTracks.slice(start, end + 1)}
              itemHeight={58}
              overscan={8}
              maxHeight={620}
              ariaLabel="Todas las canciones"
              colCount={5}
              getItemKey={(t) => t.id}
              onSelectAll={() => trackSelectionStore.selectAll(orderedUids)}
              onRowOpen={(t, idx) => playTrack(t, filteredAllTracks, idx)}
              onRowPrimaryAction={(t, idx) => playTrack(t, filteredAllTracks, idx)}
              renderItem={(t, idx) => (
                <TrackRow
                  track={t}
                  index={idx}
                  uid={t.id}
                  selectionStore={trackSelectionStore}
                  orderedUids={orderedUids}
                  dndConfig={{
                    canDrag: true,
                    canReorder: false,
                    contextUri: 'md:library:tracks',
                    getDragItems: getDragTracks,
                    dragLabelText: (items) =>
                      items.length === 1 ? t.title : `${items.length} canciones`
                  }}
                  onPlay={() => playTrack(t, filteredAllTracks, idx)}
                  onAddToPlaylist={handleOpenAddToPlaylist}
                  onAddToQueue={handleAddToQueue}
                  onOpenAlbum={openAlbumByName}
                  onOpenArtist={openArtistByName}
                  onDedicate={handleOpenDedicateTrack}
                  onOpenLyrics={handleOpenLyrics}
                  onDeleteTrack={handleRequestDeleteTrack}
                />
              )}
            />
          </div>
        </div>
      );
    }

    // ---------- LIBRARY ----------
    if (view === 'library') {
      return (
        <div className="p-4 sm:p-6 space-y-6">
          <div className="flex items-center justify-between border-b-2 border-[#1c1c19] pb-3">
            <h1 className="text-2xl font-black uppercase tracking-wider text-[#1c1c19]">
              Tu Biblioteca
            </h1>
            <button
              type="button"
              onClick={() => {
                setEditingPlaylist(null);
                setPlaylistModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-400 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] text-[#1c1c19] font-black uppercase tracking-wider text-xs"
            >
              <Plus className="w-4 h-4" />
              Nueva playlist
            </button>
          </div>

          {/* Quick pills */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setView('albums')}
              className="px-3.5 py-1.5 bg-white border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] text-xs font-black uppercase text-[#1c1c19]"
            >
              Álbumes ({albums.length})
            </button>
            <button
              type="button"
              onClick={() => setView('artists')}
              className="px-3.5 py-1.5 bg-white border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] text-xs font-black uppercase text-[#1c1c19]"
            >
              Artistas ({artists.length})
            </button>
            <button
              type="button"
              onClick={() => setView('tracks')}
              className="px-3.5 py-1.5 bg-white border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] text-xs font-black uppercase text-[#1c1c19]"
            >
              Canciones ({tracks.length})
            </button>
          </div>

          <div className="space-y-2.5">
            {/* Liked Songs */}
            <div
              onClick={() => setView('liked')}
              className="flex items-center gap-3 p-2.5 bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:bg-[#f6f3ee] cursor-pointer transition"
            >
              <div className="w-14 h-14 bg-rose-500 border-2 border-[#1c1c19] flex items-center justify-center shrink-0">
                <Heart className="w-6 h-6 text-white fill-current" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-[#1c1c19]">Tus Me Gusta</p>
                <p className="text-xs font-semibold text-[#5c5a53]">
                  Playlist · {likedTracks.length} canciones
                </p>
              </div>
            </div>

            {/* Song Dedications */}
            <div
              onClick={() => setView('dedications')}
              className="flex items-center gap-3 p-2.5 bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:bg-[#f6f3ee] cursor-pointer transition"
            >
              <div className="w-14 h-14 bg-[#ffdc73] border-2 border-[#1c1c19] flex items-center justify-center shrink-0">
                <Gift className="w-6 h-6 text-[#1c1c19]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-[#1c1c19]">Dedicatorias</p>
                <p className="text-xs font-semibold text-[#5c5a53]">
                  Enlaces de 1 canción · {dedications.length}{' '}
                  {dedications.length === 1 ? 'creada' : 'creadas'}
                </p>
              </div>
            </div>

            {/* Custom Playlists */}
            {playlists.map((pl) => {
              const count = (pl.trackIds || []).length;
              const covers = getPlaylistCovers(pl, tracksById);
              return (
                <div
                  key={pl.id}
                  onClick={() => openPlaylist(pl)}
                  className="flex items-center gap-3 p-2.5 bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#0f4369] hover:bg-[#f6f3ee] cursor-pointer transition"
                >
                  <PlaylistCover covers={covers} sizeClass="w-14 h-14" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-[#1c1c19] truncate">{pl.name}</p>
                    <p className="text-xs font-semibold text-[#5c5a53] truncate">
                      Playlist · {count} {count === 1 ? 'canción' : 'canciones'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // ---------- LIKED SONGS ----------
    if (view === 'liked') {
      const totalDur = likedTracks.reduce((sum, t) => sum + (t.duration || 0), 0);
      return (
        <div>
          <div className="bg-rose-100 border-b-[3px] border-[#1c1c19] p-4 sm:p-6 pt-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5">
              <div className="w-40 h-40 sm:w-48 sm:h-48 bg-rose-500 border-[3px] border-[#1c1c19] shadow-[6px_6px_0_0_#1c1c19] flex items-center justify-center shrink-0">
                <Heart className="w-20 h-20 text-white fill-current" />
              </div>
              <div className="text-center sm:text-left">
                <span className="inline-block px-2 py-0.5 bg-[#1c1c19] text-white text-[10px] font-black uppercase tracking-widest">
                  Playlist
                </span>
                <h1 className="text-3xl sm:text-5xl font-black text-[#1c1c19] mt-2">Tus Me Gusta</h1>
                <p className="text-sm font-bold text-[#1c1c19]/80 mt-2">
                  {likedTracks.length} canciones · {formatTotalDuration(totalDur)}
                </p>
              </div>
            </div>

            {likedTracks.length > 0 && (
              <div className="flex items-center justify-center sm:justify-start gap-2.5 mt-6">
                <button
                  type="button"
                  onClick={() => playTrack(likedTracks[0], likedTracks, 0)}
                  className="px-6 py-2.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] font-black uppercase tracking-widest text-xs flex items-center gap-2 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Reproducir
                </button>
                <button
                  type="button"
                  onClick={() => playContextShuffled(likedTracks)}
                  className="px-4 py-2.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
                >
                  <Shuffle className="w-4 h-4" />
                  Aleatorio
                </button>
              </div>
            )}
          </div>

          <div className="p-3 sm:p-6">
            {likedTracks.length === 0 ? (
              <div className="py-16 text-center text-[#5c5a53] font-bold text-sm">
                Toca el corazón en cualquier canción para guardarla aquí.
              </div>
            ) : (
              <div className="border-2 border-[#1c1c19] bg-white shadow-[5px_5px_0_0_#1c1c19]">
                {likedTracks.map((t, idx) => (
                  <TrackRow
                    key={t.id}
                    track={t}
                    index={idx}
                    uid={t.id}
                    selectionStore={trackSelectionStore}
                    orderedUids={likedTracks.map((x) => x.id)}
                    dndConfig={buildSharedTrackDnd(t, 'md:library:liked')}
                    onPlay={() => playTrack(t, likedTracks, idx)}
                    onAddToPlaylist={handleOpenAddToPlaylist}
                    onAddToQueue={handleAddToQueue}
                    onOpenAlbum={openAlbumByName}
                    onOpenArtist={openArtistByName}
                  onDedicate={handleOpenDedicateTrack}
                    onOpenLyrics={handleOpenLyrics}
                    onDeleteTrack={handleRequestDeleteTrack}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    // ---------- PLAYLIST DETAIL (Dual Identity + Virtualized + DnD + Sort Lock) ----------
    if (view === 'playlist-detail' && selectedPlaylist) {
      const baseItems = reconcilePlaylistItems(
        selectedPlaylist.id,
        selectedPlaylist.trackIds || [],
        selectedPlaylist.items || []
      );
      const resolvedEntries = baseItems
        .map((item) => {
          const track = tracksById.get(item.id);
          return track ? { ...item, track } : null;
        })
        .filter(Boolean);

      const displayedEntries = playlistSortState
        ? [...resolvedEntries].sort((a, b) => {
            const dir = playlistSortDir === 'desc' ? -1 : 1;
            if (playlistSortState === 'title') {
              return (a.track.title || '').localeCompare(b.track.title || '', 'es', { sensitivity: 'base' }) * dir;
            }
            if (playlistSortState === 'artist') {
              return (
                (a.track.artist || '').localeCompare(b.track.artist || '', 'es', { sensitivity: 'base' }) * dir ||
                (a.track.title || '').localeCompare(b.track.title || '', 'es', { sensitivity: 'base' }) * dir
              );
            }
            if (playlistSortState === 'album') {
              return (
                (a.track.album || '').localeCompare(b.track.album || '', 'es', { sensitivity: 'base' }) * dir ||
                (a.track.title || '').localeCompare(b.track.title || '', 'es', { sensitivity: 'base' }) * dir
              );
            }
            return 0;
          })
        : resolvedEntries;

      const plTracks = displayedEntries.map((e) => e.track);
      const orderedUids = displayedEntries.map((e) => e.uid);
      const canReorderManual = playlistSortState === null;
      const playlistContextUri = buildEntityUri('playlist', selectedPlaylist.id);
      const totalDur = plTracks.reduce((sum, t) => sum + (t.duration || 0), 0);
      const covers = getPlaylistCovers(selectedPlaylist, tracksById);

      const getPlaylistDragItems = (item) => {
        const selectedUids = trackSelectionStore.getSelectedUids();
        const uidsToDrag = selectedUids.includes(item.uid) ? selectedUids : [item.uid];
        return displayedEntries
          .filter((e) => uidsToDrag.includes(e.uid))
          .map((e) => ({
            id: e.id,
            uid: e.uid,
            uri: e.uri,
            type: 'track',
            mimeType: MD_MIME.TRACKS
          }));
      };

      const handlePlaylistDrop = ({ payload, position, targetItem }) => {
        if (!payload || !targetItem) return;
        const isSamePlaylist = payload.contextUri === playlistContextUri;
        if (isSamePlaylist) {
          if (!canReorderManual) {
            showToast('Desactiva el ordenamiento activo para reordenar manualmente');
            return;
          }
          moveItems(selectedPlaylist.id, payload.itemIds, targetItem.uid, position, {
            onError: showToast
          });
        } else if (payload.rawIds?.length) {
          addItems(
            selectedPlaylist.id,
            payload.rawIds,
            position === DROP_POSITION.BEFORE
              ? { beforeUid: targetItem.uid, onError: showToast }
              : { afterUid: targetItem.uid, onError: showToast }
          );
          showToast(`${payload.rawIds.length} ${payload.rawIds.length === 1 ? 'canción añadida' : 'canciones añadidas'}`);
        }
      };

      const handleKeyboardReorder = (item, direction) => {
        if (!canReorderManual) return;
        const idx = displayedEntries.findIndex((e) => e.uid === item.uid);
        if (idx === -1) return;
        const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= displayedEntries.length) return;
        const targetUid = displayedEntries[targetIdx].uid;
        moveItems(
          selectedPlaylist.id,
          [item.uid],
          targetUid,
          direction === 'prev' ? DROP_POSITION.BEFORE : DROP_POSITION.AFTER,
          { onError: showToast }
        );
      };

      const handleDeleteSelectedInPlaylist = () => {
        const selectedUids = trackSelectionStore.getSelectedUids();
        if (!selectedUids.length) return;
        removeItems(selectedPlaylist.id, selectedUids, { onError: showToast });
        trackSelectionStore.clear();
        showToast(`${selectedUids.length} ${selectedUids.length === 1 ? 'canción quitada' : 'canciones quitadas'}`);
      };

      return (
        <div>
          <div
            className={`${getAccentGradient(selectedPlaylist.name)} border-b-[3px] border-[#1c1c19] p-4 sm:p-6 pt-5`}
          >
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5">
              <div className="bg-white p-1.5 border-[3px] border-[#1c1c19] shadow-[6px_6px_0_0_#1c1c19] shrink-0">
                <PlaylistCover covers={covers} sizeClass="w-44 h-44 sm:w-48 sm:h-48 border-0" iconSize="w-16 h-16" />
              </div>
              <div className="text-center sm:text-left min-w-0">
                <span className="inline-block px-2 py-0.5 bg-[#0f4369] text-white text-[10px] font-black uppercase tracking-widest">
                  Playlist
                </span>
                <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-[#1c1c19] mt-2 break-words">
                  {selectedPlaylist.name}
                </h1>
                {selectedPlaylist.description && (
                  <p className="text-sm font-medium text-[#1c1c19]/80 mt-1.5">{selectedPlaylist.description}</p>
                )}
                <p className="text-sm font-bold text-[#1c1c19]/80 mt-2">
                  {plTracks.length} canciones · {formatTotalDuration(totalDur)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-6">
              {plTracks.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => playTrack(plTracks[0], plTracks, 0)}
                    className="px-6 py-2.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] font-black uppercase tracking-widest text-xs flex items-center gap-2 transition"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Reproducir
                  </button>
                  <button
                    type="button"
                    onClick={() => playContextShuffled(plTracks)}
                    className="px-4 py-2.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
                  >
                    <Shuffle className="w-4 h-4" />
                    Aleatorio
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setEditingPlaylist(selectedPlaylist);
                  setPlaylistModalOpen(true);
                }}
                className="px-4 py-2.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-[#1c1c19] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar
              </button>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`¿Eliminar la playlist "${selectedPlaylist.name}"?`)) {
                    deletePlaylist(selectedPlaylist.id);
                    setView('library');
                    showToast('Playlist eliminada');
                  }
                }}
                className="px-4 py-2.5 bg-rose-100 hover:bg-rose-200 border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-rose-900 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-6 space-y-3">
            {/* Sort bar + Lock notice (`sortState === null`) */}
            {plTracks.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#5c5a53]">
                    Orden:
                  </span>
                  {[
                    { id: null, label: 'Manual (DnD)' },
                    { id: 'title', label: 'Título' },
                    { id: 'artist', label: 'Artista' },
                    { id: 'album', label: 'Álbum' }
                  ].map((opt) => {
                    const isActive = playlistSortState === opt.id;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          if (opt.id === null) {
                            setPlaylistSortState(null);
                          } else if (playlistSortState === opt.id) {
                            setPlaylistSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                          } else {
                            setPlaylistSortState(opt.id);
                            setPlaylistSortDir('asc');
                          }
                        }}
                        className={`px-2.5 py-1 border-2 border-[#1c1c19] text-[11px] font-black uppercase inline-flex items-center gap-1 transition ${
                          isActive
                            ? 'bg-[#ffdc73] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                            : 'bg-white text-[#5c5a53] hover:text-[#1c1c19]'
                        }`}
                        title={
                          opt.id === null
                            ? 'Orden manual'
                            : isActive
                            ? `Cambiar a ${playlistSortDir === 'asc' ? 'descendente' : 'ascendente'}`
                            : `Ordenar por ${opt.label}`
                        }
                      >
                        {opt.label}
                        {opt.id !== null && isActive && (
                          playlistSortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3" />
                          ) : (
                            <ArrowDown className="w-3 h-3" />
                          )
                        )}
                      </button>
                    );
                  })}
                </div>

                {!canReorderManual && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-100 border-2 border-[#1c1c19] text-[11px] font-bold text-[#1c1c19]">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>Reordenamiento manual bloqueado con orden activo</span>
                  </div>
                )}
              </div>
            )}

            {selectedTrackCount > 0 && (
              <div className="px-3.5 py-2 bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-[#1c1c19]">
                  {selectedTrackCount} {selectedTrackCount === 1 ? 'canción seleccionada' : 'canciones seleccionadas'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const selected = displayedEntries
                        .filter((e) => trackSelectionStore.isSelected(e.uid))
                        .map((e) => e.track);
                      if (selected.length) handleAddToQueue(selected);
                    }}
                    className="px-2.5 py-1 bg-white border-2 border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
                  >
                    + Cola
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelectedInPlaylist}
                    className="px-2.5 py-1 bg-rose-200 border-2 border-[#1c1c19] text-[11px] font-black uppercase text-rose-950"
                  >
                    Quitar de playlist
                  </button>
                  <button
                    type="button"
                    onClick={() => trackSelectionStore.clear()}
                    className="px-2.5 py-1 bg-[#1c1c19] text-white text-[11px] font-black uppercase"
                  >
                    Limpiar
                  </button>
                </div>
              </div>
            )}

            {plTracks.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <p className="text-[#5c5a53] font-bold text-sm">Esta playlist está vacía.</p>
                <button
                  type="button"
                  onClick={() => setView('search')}
                  className="px-5 py-2.5 bg-[#1c1c19] text-white font-black uppercase tracking-widest text-xs"
                >
                  Buscar canciones para añadir
                </button>
              </div>
            ) : (
              <div className="border-2 border-[#1c1c19] bg-white shadow-[5px_5px_0_0_#1c1c19]">
                <VirtualizedList
                  totalCount={displayedEntries.length}
                  getItems={(start, end) => displayedEntries.slice(start, end + 1)}
                  itemHeight={58}
                  overscan={6}
                  maxHeight={620}
                  ariaLabel={`Playlist ${selectedPlaylist.name}`}
                  colCount={5}
                  getItemKey={(entry) => entry.uid}
                  onSelectAll={() => trackSelectionStore.selectAll(orderedUids)}
                  onDeleteSelected={handleDeleteSelectedInPlaylist}
                  onRowOpen={(entry, idx) => playTrack(entry.track, plTracks, idx)}
                  onRowPrimaryAction={(entry, idx) => playTrack(entry.track, plTracks, idx)}
                  renderItem={(entry, idx) => (
                    <TrackRow
                      track={entry.track}
                      index={idx}
                      uid={entry.uid}
                      selectionStore={trackSelectionStore}
                      orderedUids={orderedUids}
                      dndConfig={{
                        canDrag: true,
                        canReorder: canReorderManual,
                        contextUri: playlistContextUri,
                        allowedMimeTypesByDropPosition: canReorderManual
                          ? {
                              [DROP_POSITION.BEFORE]: [MD_MIME.TRACKS],
                              [DROP_POSITION.AFTER]: [MD_MIME.TRACKS]
                            }
                          : {},
                        getDragItems: getPlaylistDragItems,
                        dragLabelText: (items) =>
                          items.length === 1 ? entry.track.title : `${items.length} canciones`,
                        onDropPayload: handlePlaylistDrop,
                        onKeyboardMove: handleKeyboardReorder
                      }}
                      onPlay={() => playTrack(entry.track, plTracks, idx)}
                      onAddToPlaylist={handleOpenAddToPlaylist}
                      onAddToQueue={handleAddToQueue}
                      onOpenAlbum={openAlbumByName}
                      onOpenArtist={openArtistByName}
                  onDedicate={handleOpenDedicateTrack}
                      onOpenLyrics={handleOpenLyrics}
                      playlistControls={
                        canReorderManual
                          ? {
                              canMoveUp: idx > 0,
                              canMoveDown: idx < plTracks.length - 1,
                              onMoveUp: () => moveTrackInPlaylist(selectedPlaylist.id, idx, idx - 1),
                              onMoveDown: () => moveTrackInPlaylist(selectedPlaylist.id, idx, idx + 1),
                              onRemove: () => removeItems(selectedPlaylist.id, [entry.uid], { onError: showToast })
                            }
                          : {
                              canMoveUp: false,
                              canMoveDown: false,
                              onRemove: () => removeItems(selectedPlaylist.id, [entry.uid], { onError: showToast })
                            }
                      }
                    />
                  )}
                />
              </div>
            )}
          </div>
        </div>
      );
    }

    // ---------- DEDICATIONS ----------
    if (view === 'dedications') {
      return (
        <div className="p-4 sm:p-6 space-y-6">
          <div className="bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[5px_5px_0_0_#1c1c19] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#1c1c19] text-white text-[10px] font-black uppercase tracking-widest">
                <Gift className="w-3 h-3 text-[#ffdc73]" />
                <span>Enlaces públicos de 1 canción</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#1c1c19] tracking-tight">
                Dedicatorias musicales
              </h1>
              <p className="text-xs font-bold text-[#1c1c19]/80 max-w-xl">
                Escribir o editar requiere el <strong>código general de la app</strong>, pero el
                enlace compartido permite escuchar esa única canción y leer la dedicatoria{' '}
                <strong>sin restricciones</strong>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleOpenDedicateTrack(null)}
              disabled={!tracks.length}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] text-[#1c1c19] font-black uppercase tracking-widest text-xs disabled:opacity-40 transition"
            >
              <Plus className="w-4 h-4" />
              Nueva dedicatoria
            </button>
          </div>

          {isLoadingDedications ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-[#5c5a53]">
              <Loader2 className="w-7 h-7 animate-spin text-[#0f4369]" />
              <p className="text-xs font-black uppercase tracking-widest">
                Cargando dedicatorias...
              </p>
            </div>
          ) : dedications.length === 0 ? (
            <div className="py-14 px-6 bg-white border-2 border-dashed border-[#1c1c19]/40 text-center space-y-3 max-w-lg mx-auto">
              <div className="w-14 h-14 mx-auto bg-[#ffdc73] border-2 border-[#1c1c19] flex items-center justify-center">
                <Gift className="w-7 h-7 text-[#1c1c19]" />
              </div>
              <h2 className="text-base font-black uppercase tracking-wider text-[#1c1c19]">
                Aún no has creado dedicatorias
              </h2>
              <p className="text-xs font-semibold text-[#5c5a53] leading-relaxed">
                Toca el ícono de regalo en cualquier canción o pulsa el botón de arriba para crear
                un link con 1 canción y tu dedicatoria personal.
              </p>
              <button
                type="button"
                onClick={() => handleOpenDedicateTrack(null)}
                disabled={!tracks.length}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1c1c19] text-white font-black uppercase tracking-widest text-xs hover:bg-[#0f4369] transition"
              >
                <Gift className="w-4 h-4 text-[#ffdc73]" />
                Crear mi primera dedicatoria
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {dedications.map((ded) => {
                const matchedTrack = tracksById.get(ded.trackId);
                const coverUrl =
                  matchedTrack?.coverUrl ||
                  (baseUrl && ded.hasCover !== false ? buildAudioUrls(ded.trackId, baseUrl).coverUrl : '');
                const shareUrl = buildDedicationShareUrl(ded);
                const theme = getDedicationTheme(ded.theme);
                const tone = getDedicationTone(ded.tone);
                const msgSummary = dedicationMsgSummaries[ded.id] || null;
                const msgCount = msgSummary?.count || 0;
                const showChatBtn = !ded.isEncodedLink && (ded.allowReplies || msgCount > 0);

                return (
                  <div
                    key={ded.id}
                    className="bg-white border-2 border-[#1c1c19] shadow-[5px_5px_0_0_#1c1c19] flex flex-col overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#f6f3ee] border-b-2 border-[#1c1c19]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-3 h-3 border border-[#1c1c19] shrink-0 ${theme.swatch}`}
                          title={theme.label}
                        />
                        <span className="text-[11px] font-black uppercase tracking-wider truncate">
                          {ded.recipientName ? `Para: ${ded.recipientName}` : 'Dedicatoria musical'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-white border border-[#1c1c19]/40 text-[9px] font-black uppercase tracking-wider shrink-0">
                          <DedicationToneIcon icon={tone.icon} className="w-2.5 h-2.5" />
                          <span>{tone.label}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {ded.allowReplies ? (
                          <span className="px-2 py-0.5 bg-[#ffdc73] border border-[#1c1c19] text-[10px] font-black uppercase">
                            Chat activo
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-white border border-[#1c1c19]/40 text-[10px] font-bold text-[#5c5a53] uppercase">
                            Solo lectura
                          </span>
                        )}
                        {!ded.isEncodedLink && ded.playCount > 0 && (
                          <span className="px-2 py-0.5 bg-emerald-100 border border-[#1c1c19] text-[10px] font-black uppercase">
                            {ded.playCount} {ded.playCount === 1 ? 'play' : 'plays'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 space-y-3 flex-1">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 border-2 border-[#1c1c19] bg-[#f6f3ee] overflow-hidden shrink-0 flex items-center justify-center">
                          {coverUrl ? (
                            <img src={coverUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                          ) : (
                            <Music className="w-5 h-5 text-[#0f4369]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-black text-[#1c1c19] truncate">
                            {ded.trackTitle}
                          </p>
                          <p className="text-xs font-semibold text-[#5c5a53] truncate">
                            {ded.trackArtist}
                            {ded.trackAlbum ? ` · ${ded.trackAlbum}` : ''}
                          </p>
                        </div>
                        {matchedTrack && (
                          <button
                            type="button"
                            onClick={() => playTrack(matchedTrack, [matchedTrack], 0)}
                            className="w-9 h-9 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19] hover:shadow-none flex items-center justify-center shrink-0 transition"
                            title="Reproducir canción aquí"
                          >
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </button>
                        )}
                      </div>

                      <div className="p-3 bg-[#fcf9f4] border-2 border-[#1c1c19]/20 text-xs font-medium text-[#1c1c19] leading-relaxed whitespace-pre-line line-clamp-4">
                        “{ded.dedicationText}”
                        {(ded.senderName || ded.closingPhrase) && (
                          <span className="block mt-1.5 text-[11px] font-black text-[#5c5a53]">
                            — {ded.closingPhrase || tone.defaultClosing}
                            {ded.senderName ? `, ${ded.senderName}` : ''}
                          </span>
                        )}
                      </div>

                      {msgSummary?.lastMessage && (
                        <button
                          type="button"
                          onClick={() => setActiveChatDedication(ded)}
                          className="w-full text-left p-2.5 bg-sky-50 hover:bg-sky-100 border-2 border-[#0f4369] transition flex items-start gap-2"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[#0f4369] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-black uppercase tracking-wider text-[#0f4369]">
                              Último mensaje · {msgSummary.lastMessage.senderName || (msgSummary.lastMessage.senderRole === 'creator' ? 'Autor' : 'Receptor')}
                            </p>
                            <p className="text-xs font-semibold text-[#1c1c19] truncate">
                              {msgSummary.lastMessage.messageText}
                            </p>
                          </div>
                        </button>
                      )}
                    </div>

                    <div className="px-4 py-2.5 bg-[#f6f3ee] border-t-2 border-[#1c1c19] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyDedicationUrl(ded)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#ffdc73] hover:bg-amber-300 border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-wider transition"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Copiar link
                        </button>
                        <a
                          href={buildWhatsAppShareUrl(ded, shareUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-wider transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                        {showChatBtn && (
                          <button
                            type="button"
                            onClick={() => setActiveChatDedication(ded)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0f4369] hover:bg-[#1c1c19] text-white border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-wider transition"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#ffdc73]" />
                            <span>Chat{msgCount > 0 ? ` (${msgCount})` : ''}</span>
                          </button>
                        )}
                        <a
                          href={shareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-[#fcf9f4] border-2 border-[#1c1c19] text-[10px] font-black uppercase tracking-wider transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Ver
                        </a>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditDedication(ded)}
                          className="p-1.5 bg-white hover:bg-[#ffdc73] border-2 border-[#1c1c19] text-[#1c1c19] transition"
                          title="Editar (requiere código general)"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingDedication(ded)}
                          className="p-1.5 bg-rose-100 hover:bg-rose-200 border-2 border-[#1c1c19] text-rose-900 transition"
                          title="Eliminar (requiere código general)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  const ThemeIcon =
    musicTheme === 'dark'
      ? NoirSkinIcon
      : musicTheme === 'light'
      ? FolieSkinIcon
      : musicTheme === 'midnight'
      ? NeonSkinIcon
      : musicTheme === 'nerv'
      ? NervSkinIcon
      : musicTheme === 'retro-ko'
      ? RetroKoSkinIcon
      : musicTheme === 'aeonik-fono'
      ? AeonikFonoSkinIcon
      : musicTheme === 'grid-amber'
      ? GridAmberSkinIcon
      : musicTheme === 'retro-os'
      ? RetroOsSkinIcon
      : typeof musicTheme === 'string' && musicTheme.startsWith('custom:')
      ? Sparkles
      : Moon;
  const BrandIcon =
    musicTheme === 'dark'
      ? NoirSkinIcon
      : musicTheme === 'light'
      ? FolieSkinIcon
      : musicTheme === 'midnight'
      ? NeonSkinIcon
      : musicTheme === 'nerv'
      ? NervSkinIcon
      : musicTheme === 'retro-ko'
      ? RetroKoSkinIcon
      : musicTheme === 'aeonik-fono'
      ? AeonikFonoSkinIcon
      : musicTheme === 'grid-amber'
      ? GridAmberSkinIcon
      : musicTheme === 'retro-os'
      ? RetroOsSkinIcon
      : Disc3;
  const activePreset = HUB_SKINS.find((s) => s.id === musicTheme);
  const themeLabel = activePreset
    ? `Tema ${activePreset.label}`
    : typeof musicTheme === 'string' && musicTheme.startsWith('custom:')
    ? `Tema ${getCustomSkins().find((c) => c.id === musicTheme.slice(7))?.name || 'Custom'}`
    : 'Tema Base';

  const handleSkinMouseOver = useCallback((e) => {
    const el = e.target?.closest?.('[title], [data-skin-tip]');
    if (!el) return;
    if (el === hoverTargetRef.current) return;
    hoverTargetRef.current = el;
    const rawTitle = el.getAttribute('title');
    if (rawTitle) {
      el.setAttribute('data-skin-tip', rawTitle);
      el.removeAttribute('title');
    }
    const text = el.getAttribute('data-skin-tip');
    if (!text) return;
    const rect = el.getBoundingClientRect();
    const showBelow = rect.top < 46;
    setHoverTip({
      text,
      left: Math.max(8, Math.min(window.innerWidth - 260, rect.left)),
      top: showBelow ? rect.bottom + 6 : rect.top - 32
    });
  }, []);

  const handleSkinMouseOut = useCallback((e) => {
    const cur = hoverTargetRef.current;
    if (!cur) return;
    const next = e.relatedTarget?.closest?.('[title], [data-skin-tip]');
    if (next === cur) return;
    hoverTargetRef.current = null;
    setHoverTip(null);
  }, []);

  return (
    <div
      ref={rootSkinRef}
      onMouseMove={handleSkinMouseMove}
      onMouseOver={handleSkinMouseOver}
      onMouseOut={handleSkinMouseOut}
      onMouseDown={() => setHoverTip(null)}
      data-music-skin={musicTheme}
      data-retro-backlight={musicTheme === 'retro-ko' ? retroBacklight : undefined}
      className={`${themeClass} ${
        skinMorphing ? 'music-skin-morphing' : ''
      } music-skin-root relative h-full w-full bg-[#fcf9f4] text-[#1c1c19] flex flex-col overflow-hidden select-none`}
    >
      {/* Main workspace row (Sidebar + Main content + optional Queue drawer) */}
      <div className="flex-1 flex min-h-0 gap-3 md:p-3 md:pb-3">
        {/* ==================== DESKTOP LEFT SIDEBAR ==================== */}
        <aside className="hidden md:flex flex-col w-64 lg:w-72 gap-3 shrink-0 min-h-0">
          {/* Top nav card */}
          <div className="bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] p-3 space-y-1">
            <div className="pb-2 mb-1.5 border-b-2 border-[#1c1c19]">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 bg-emerald-400 border-2 border-[#1c1c19] text-[#1c1c19] flex items-center justify-center">
                    <BrandIcon className="w-4 h-4" />
                  </div>
                  <span className="font-black text-xs uppercase tracking-widest">Mi Música</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={cycleMusicTheme}
                    className="p-1.5 bg-[#f6f3ee] border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-[#ffdc73] transition"
                    title={`${themeLabel} (clic para rotar)`}
                    aria-label="Cambiar tema de la radio"
                  >
                    <ThemeIcon className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/Radio')}
                    className="text-[10px] font-black uppercase tracking-widest bg-[#1c1c19] text-white px-2.5 py-1 hover:bg-[#0f4369] transition"
                    title="Volver a Proyecto Café Radio"
                  >
                    Hub
                  </button>
                </div>
              </div>
              <SkinSelectorStrip musicTheme={musicTheme} onSelectTheme={selectMusicTheme} />
            </div>

            {[
              { id: 'home', label: 'Inicio', icon: Home },
              { id: 'search', label: 'Buscar', icon: Search },
              { id: 'albums', label: 'Álbumes', icon: Disc3 },
              { id: 'artists', label: 'Artistas', icon: Users },
              { id: 'tracks', label: 'Canciones', icon: Music },
              { id: 'soulseek', label: 'Soulseek', icon: HardDriveDownload },
              { id: 'dedications', label: 'Dedicatorias', icon: Gift, badge: dedications.length }
            ].map((item) => {
              const Icon = getSkinNavIcon(musicTheme, item.id, item.icon);
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-xs font-black uppercase tracking-wider border-2 transition ${
                    active
                      ? 'bg-[#ffdc73] border-[#1c1c19] text-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                      : 'border-transparent text-[#5c5a53] hover:text-[#1c1c19] hover:bg-[#f6f3ee]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span className="px-1.5 py-0.5 bg-[#1c1c19] text-white text-[10px] font-mono font-black shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Library / Playlists card */}
          <div className="bg-white border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#f6f3ee] border-b-2 border-[#1c1c19]">
              <button
                type="button"
                onClick={() => setView('library')}
                className="flex items-center gap-2 text-[#1c1c19] font-black uppercase tracking-widest text-[11px]"
              >
                <Library className="w-4 h-4" />
                <span>Tu Biblioteca</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingPlaylist(null);
                  setPlaylistModalOpen(true);
                }}
                className="p-1 bg-emerald-400 border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-emerald-300 transition"
                title="Crear nueva playlist"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {/* Liked songs */}
              <button
                type="button"
                onClick={() => setView('liked')}
                className={`w-full flex items-center gap-2.5 p-2 text-left border-2 transition ${
                  view === 'liked'
                    ? 'bg-rose-100 border-[#1c1c19] shadow-[2px_2px_0_0_#1c1c19]'
                    : 'border-transparent hover:bg-[#f6f3ee]'
                }`}
              >
                <div className="w-10 h-10 bg-rose-500 border-2 border-[#1c1c19] flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4 text-white fill-current" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#1c1c19] truncate">Tus Me Gusta</p>
                  <p className="text-[11px] font-semibold text-[#5c5a53] truncate">
                    {likedTracks.length} canciones
                  </p>
                </div>
              </button>

              {/* Playlists (Drop-ON targets with onLongDragOver) */}
              {playlists.map((pl) => {
                const active = view === 'playlist-detail' && selectedPlaylistId === pl.id;
                const covers = getPlaylistCovers(pl, tracksById);
                return (
                  <PlaylistSidebarDropItem
                    key={pl.id}
                    playlist={pl}
                    active={active}
                    covers={covers}
                    onOpen={openPlaylist}
                    onLongHover={(targetPl) => {
                      setSelectedPlaylistId(targetPl.id);
                      setView('playlist-detail');
                    }}
                    onDropTracks={(targetPl, trackIds) => {
                      addItems(targetPl.id, trackIds, { after: 'end', onError: showToast });
                      showToast(
                        `${trackIds.length} ${trackIds.length === 1 ? 'canción añadida' : 'canciones añadidas'} a "${targetPl.name}"`
                      );
                    }}
                  />
                );
              })}

              {playlists.length === 0 && (
                <div className="m-1 p-3 bg-[#fcf9f4] border-2 border-dashed border-[#1c1c19]/40 space-y-2">
                  <p className="text-xs font-black text-[#1c1c19]">Crea tu primera playlist</p>
                  <p className="text-[11px] font-medium text-[#5c5a53]">
                    Se sincronizan entre tu PC y celular.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlaylist(null);
                      setPlaylistModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-[#1c1c19] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#0f4369] transition"
                  >
                    + Crear playlist
                  </button>
                </div>
              )}
            </div>

            {/* Server status footer */}
            <div
              className={`px-3 py-2 border-t-2 border-[#1c1c19] flex items-center justify-between text-[10px] font-black uppercase tracking-wider ${
                online ? 'bg-emerald-100 text-emerald-950' : 'bg-rose-100 text-rose-950'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    online ? 'bg-emerald-600 animate-pulse' : 'bg-rose-600'
                  }`}
                />
                <span className="truncate">
                  {online
                    ? source === 'tunnel'
                      ? 'Túnel activo'
                      : 'Local :4880'
                    : 'Offline'}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setNormModalOpen(true)}
                  className={`p-1 border border-[#1c1c19] transition ${
                    normalizationSettings.normalizeVolume
                      ? 'bg-emerald-300 text-[#1c1c19]'
                      : 'bg-white text-[#1c1c19] hover:bg-[#ffdc73]'
                  }`}
                  title="Normalización de volumen (LUFS)"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={handleReconnect}
                  className="p-1 bg-white border border-[#1c1c19] text-[#1c1c19] hover:bg-[#ffdc73] transition"
                  title="Actualizar biblioteca"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingCatalog ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* ==================== MAIN SCROLLABLE CONTENT ==================== */}
        <main className="flex-1 bg-[#fcf9f4] md:border-2 md:border-[#1c1c19] md:shadow-[4px_4px_0_0_#1c1c19] flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Mobile top header */}
          <header className="md:hidden flex items-center justify-between gap-2 px-3 py-2.5 bg-white border-b-2 border-[#1c1c19] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 bg-emerald-400 border-2 border-[#1c1c19] text-[#1c1c19] flex items-center justify-center shrink-0">
                <BrandIcon className="w-4 h-4" />
              </div>
              <span className="font-black text-sm uppercase tracking-wider truncate">Mi Música</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={cycleMusicTheme}
                className="p-2 bg-[#f6f3ee] border-2 border-[#1c1c19] text-[#1c1c19] hover:bg-[#ffdc73] transition"
                title={`${themeLabel} (clic para cambiar)`}
                aria-label="Cambiar tema de la radio"
              >
                <ThemeIcon className="w-4 h-4" />
              </button>
              <span
                className={`inline-flex items-center gap-1 px-2 py-1.5 border-2 border-[#1c1c19] text-[10px] font-black uppercase ${
                  online ? 'bg-emerald-100 text-emerald-950' : 'bg-rose-100 text-rose-950'
                }`}
                title={online ? 'Servidor conectado' : 'Servidor desconectado'}
              >
                {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span className="hidden min-[380px]:inline">{online ? 'Online' : 'Offline'}</span>
              </span>
              <button
                type="button"
                onClick={handleReconnect}
                className="p-2 bg-[#ffdc73] border-2 border-[#1c1c19] text-[#1c1c19]"
                aria-label="Actualizar"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingCatalog ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/Radio')}
                className="text-[11px] font-black uppercase tracking-wider bg-[#1c1c19] text-white px-3 py-2"
              >
                Hub
              </button>
            </div>
          </header>

          {/* Mobile skin quick picker */}
          <div className="md:hidden px-3 py-1 bg-white border-b border-[#1c1c19]/25 shrink-0">
            <SkinSelectorStrip musicTheme={musicTheme} onSelectTheme={selectMusicTheme} />
          </div>

          {/* Scroll area */}
          <div
            className={`flex-1 overflow-y-auto overscroll-contain ${
              currentTrack ? 'pb-36 md:pb-6' : 'pb-20 md:pb-6'
            }`}
          >
            <SkinDeviceHeader
              musicTheme={musicTheme}
              view={view}
              setView={setView}
              tracksCount={tracks.length}
              albumsCount={albums.length}
              likedCount={likedTracks.length}
              online={online}
              retroBacklight={retroBacklight}
              onChangeRetroBacklight={handleChangeRetroBacklight}
              onPlayRandom={handlePlayRandomTrack}
            />
            {selectedTrackCount > 0 && view !== 'tracks' && view !== 'playlist-detail' && (
              <div className="sticky top-0 z-30 mx-3 sm:mx-6 mt-3 px-3.5 py-2 bg-[#ffdc73] border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-[#1c1c19]">
                  {selectedTrackCount}{' '}
                  {selectedTrackCount === 1 ? 'canción seleccionada' : 'canciones seleccionadas'} ·
                  Arrastra a una playlist o Cola
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const selected = trackSelectionStore
                        .getSelectedUids()
                        .map((id) => tracksById.get(id))
                        .filter(Boolean);
                      if (selected.length) {
                        handleOpenAddToPlaylist(selected, `${selected.length} seleccionadas`);
                      }
                    }}
                    className="px-2.5 py-1 bg-white border-2 border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
                  >
                    + Playlist
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const selected = trackSelectionStore
                        .getSelectedUids()
                        .map((id) => tracksById.get(id))
                        .filter(Boolean);
                      if (selected.length) handleAddToQueue(selected);
                    }}
                    className="px-2.5 py-1 bg-emerald-400 border-2 border-[#1c1c19] text-[11px] font-black uppercase text-[#1c1c19]"
                  >
                    + Cola
                  </button>
                  <button
                    type="button"
                    onClick={() => trackSelectionStore.clear()}
                    className="px-2.5 py-1 bg-[#1c1c19] text-white text-[11px] font-black uppercase"
                  >
                    Limpiar
                  </button>
                </div>
              </div>
            )}
            <div key={`${musicTheme}-${view}`} className="skin-view-transition">
              {renderMainContent()}
            </div>
          </div>
        </main>

        {/* Optional right-side Queue Drawer */}
        <QueueDrawer
          tracksById={tracksById}
          onShowToast={showToast}
          onOpenAlbum={openAlbumByName}
          onOpenArtist={openArtistByName}
        />
      </div>

      {/* Desktop Player Bar + Mobile Mini-Player + Mobile Full-Screen Player */}
      <NowPlayingBar
        tracksById={tracksById}
        onShowToast={showToast}
        onOpenAddToPlaylist={handleOpenAddToPlaylist}
        onOpenAlbum={openAlbumByName}
        onOpenArtist={openArtistByName}
        onDedicateTrack={handleOpenDedicateTrack}
        onOpenLyrics={handleOpenLyrics}
      />

      {/* ==================== MOBILE BOTTOM NAVIGATION BAR ==================== */}
      <nav className="music-mobile-nav-dock md:hidden fixed bottom-0 left-0 right-0 z-40 h-[66px] bg-white border-t-[3px] border-[#1c1c19] grid grid-cols-4 items-center gap-1 px-2">
        {[
          { id: 'home', label: 'Inicio', icon: Home },
          { id: 'search', label: 'Buscar', icon: Search },
          { id: 'albums', label: 'Álbumes', icon: Disc3 },
          { id: 'library', label: 'Biblioteca', icon: Library }
        ].map((item) => {
          const Icon = getSkinNavIcon(musicTheme, item.id, item.icon);
          const active =
            view === item.id ||
            (item.id === 'albums' && view === 'album-detail') ||
            (item.id === 'library' &&
              (view === 'liked' ||
                view === 'playlist-detail' ||
                view === 'artists' ||
                view === 'artist-detail' ||
                view === 'tracks' ||
                view === 'dedications'));
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 mx-1 transition ${
                active
                  ? 'bg-[#ffdc73] border-2 border-[#1c1c19] text-[#1c1c19]'
                  : 'text-[#5c5a53]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-wider">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <CreateEditPlaylistModal
        isOpen={playlistModalOpen}
        onClose={() => {
          setPlaylistModalOpen(false);
          setEditingPlaylist(null);
        }}
        editingPlaylist={editingPlaylist}
        onSaved={(pl) => {
          if (pl && !editingPlaylist) {
            openPlaylist(pl);
            showToast(`Playlist "${pl.name}" creada`);
          } else if (pl) {
            showToast('Playlist actualizada');
          }
        }}
      />

      <AddToPlaylistModal
        isOpen={addToPlTracks.length > 0}
        onClose={() => {
          setAddToPlTracks([]);
          setAddToPlLabel('');
        }}
        tracks={addToPlTracks}
        label={addToPlLabel}
      />

      <DedicateTrackModal
        isOpen={dedicateModalOpen}
        onClose={() => {
          setDedicateModalOpen(false);
          setDedicateTargetTrack(null);
          setEditingDedication(null);
        }}
        track={dedicateTargetTrack}
        allTracks={tracks}
        editingDedication={editingDedication}
        onSaved={({ dedication: savedDed }) => {
          if (savedDed) {
            setDedications((prev) => {
              const filtered = prev.filter((d) => d.id !== savedDed.id);
              return [savedDed, ...filtered];
            });
            showToast(editingDedication ? 'Dedicatoria actualizada' : 'Link de dedicatoria creado');
          }
        }}
      />

      <GeneralPinConfirmModal
        isOpen={Boolean(deletingDedication)}
        onClose={() => setDeletingDedication(null)}
        title="Eliminar dedicatoria"
        subtitle={
          deletingDedication
            ? `Ingresa el código general de la app para eliminar la dedicatoria de "${deletingDedication.trackTitle}". El enlace dejará de funcionar.`
            : ''
        }
        confirmLabel="Eliminar"
        danger
        onConfirmed={handleConfirmDeleteDedication}
      />

      <DedicationChatModal
        isOpen={Boolean(activeChatDedication)}
        onClose={() => setActiveChatDedication(null)}
        dedication={activeChatDedication}
        currentTime={currentTime}
        isPlayingThisTrack={Boolean(
          activeChatDedication && currentTrack?.id === activeChatDedication.trackId
        )}
        onPlayAtTimestamp={
          activeChatDedication && tracksById.get(activeChatDedication.trackId)
            ? (secs) => handlePlayDedicationAtTimestamp(activeChatDedication, secs)
            : null
        }
        onMessagesChanged={(updatedMsgs) => {
          if (!activeChatDedication) return;
          const last = updatedMsgs.length > 0 ? updatedMsgs[updatedMsgs.length - 1] : null;
          setDedicationMsgSummaries((prev) => ({
            ...prev,
            [activeChatDedication.id]: {
              count: updatedMsgs.length,
              recipientCount: updatedMsgs.filter((m) => m.senderRole === 'recipient').length,
              lastMessage: last
            }
          }));
        }}
      />

      <LyricsModal
        isOpen={Boolean(lyricsTrack)}
        onClose={() => setLyricsTrack(null)}
        track={lyricsTrack}
        baseUrl={baseUrl}
        currentTime={currentTime}
        isCurrentTrack={Boolean(lyricsTrack && currentTrack?.id === lyricsTrack.id)}
        onSeek={seekTo}
        onSaved={handleLyricsSaved}
      />

      <AlbumMergeModal
        isOpen={mergeModalOpen}
        onClose={() => setMergeModalOpen(false)}
        selectedAlbums={selectedMergeAlbums}
        baseUrl={baseUrl}
        onMerged={async (res) => {
          setAlbumSelectMode(false);
          setSelectedAlbumKeys([]);
          await loadCatalog();
          showToast(
            `Álbumes unidos en "${res?.targetAlbum || 'destino'}" (${res?.movedCount || 0} movidas)`
          );
        }}
      />

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
          onClick={() => !isDeletingTarget && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md bg-[#fcf9f4] border-[3px] border-[#1c1c19] shadow-[8px_8px_0_0_#1c1c19] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 bg-rose-200 border-b-[3px] border-[#1c1c19]">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-950" />
                <h2 className="text-sm font-black uppercase tracking-wider text-rose-950">
                  {deleteTarget.type === 'album'
                    ? 'Eliminar álbum del servidor'
                    : 'Eliminar canción del servidor'}
                </h2>
              </div>
              <button
                type="button"
                disabled={isDeletingTarget}
                onClick={() => setDeleteTarget(null)}
                className="p-1 bg-white border-2 border-[#1c1c19]"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {deleteTarget.type === 'album' ? (
                <p className="text-xs font-semibold text-[#1c1c19] leading-relaxed">
                  Se eliminarán permanentemente del disco del servidor las{' '}
                  <strong>{deleteTarget.album.trackCount || deleteTarget.album.tracks?.length || 0} canciones</strong>{' '}
                  del álbum <strong>"{deleteTarget.album.album}"</strong> y su carpeta si queda vacía.
                </p>
              ) : (
                <p className="text-xs font-semibold text-[#1c1c19] leading-relaxed">
                  Se eliminará permanentemente del disco del servidor la canción{' '}
                  <strong>"{deleteTarget.track.title}"</strong> ({deleteTarget.track.fileName}).
                </p>
              )}

              {deleteError && (
                <div className="flex items-start gap-2 bg-rose-100 border-2 border-rose-700 text-rose-950 px-3 py-2 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{deleteError}</span>
                </div>
              )}

              {deleteNeedsApiKey && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setStoredMediaServerApiKey(deleteApiKeyInput);
                    handleConfirmDeleteTarget();
                  }}
                  className="bg-white border-2 border-[#1c1c19] p-3 space-y-2"
                >
                  <label className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#1c1c19]">
                    <KeyRound className="w-3.5 h-3.5" />
                    X-API-Key de Local Server
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={deleteApiKeyInput}
                      onChange={(e) => setDeleteApiKeyInput(e.target.value)}
                      placeholder="Pega tu API_KEY..."
                      className="flex-1 bg-[#fcf9f4] border-2 border-[#1c1c19] px-2.5 py-1.5 text-xs font-mono outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-emerald-400 border-2 border-[#1c1c19] text-xs font-black uppercase"
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="px-4 py-3 bg-[#f6f3ee] border-t-2 border-[#1c1c19] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingTarget}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 bg-white border-2 border-[#1c1c19] text-xs font-black uppercase"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingTarget}
                onClick={handleConfirmDeleteTarget}
                className="px-4 py-2 bg-rose-500 hover:bg-rose-400 text-white border-2 border-[#1c1c19] shadow-[3px_3px_0_0_#1c1c19] hover:shadow-none text-xs font-black uppercase flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeletingTarget ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Eliminando...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Eliminar definitivamente
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Volume Normalization Modal */}
      <VolumeNormalizationModal
        isOpen={normModalOpen}
        onClose={() => setNormModalOpen(false)}
        settings={normalizationSettings}
        isNormalizationSupported={isNormalizationSupported}
        isNormalizationOverridden={isNormalizationOverridden}
        activeGainInfo={activeGainInfo}
        pendingChange={pendingNormalizationChange}
        onRequestChange={requestNormalizationChange}
        onConfirmPending={() => {
          confirmNormalizationChange();
          showToast('Preferencia de volumen actualizada');
        }}
        onCancelPending={cancelNormalizationChange}
      />

      {/* Toast notification */}
      {toastMsg && (
        <div className="fixed top-4 right-4 z-[110] bg-emerald-400 text-[#1c1c19] border-2 border-[#1c1c19] shadow-[4px_4px_0_0_#1c1c19] font-black uppercase tracking-wider text-xs px-4 py-2.5 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {hoverTip && (
        <div
          className="skin-floating-tooltip"
          style={{ left: `${hoverTip.left}px`, top: `${hoverTip.top}px` }}
          role="tooltip"
        >
          {hoverTip.text}
        </div>
      )}
    </div>
  );
}

export { MusicAppInner };

export default function MusicView({ useParentProvider = false } = {}) {
  if (useParentProvider) {
    return <MusicAppInner />;
  }
  return (
    <MusicPlayerProvider>
      <MusicAppInner />
    </MusicPlayerProvider>
  );
}
