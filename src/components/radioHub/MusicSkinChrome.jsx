import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useMusicPlayer } from './MusicPlayerContext';
import { formatDuration } from './musicUtils';
import { NoirDeck, FolieDeck, NeonDeck, NervDeck } from './MusicSkinDecks';
import { HUB_SKINS, getCustomSkins } from '../../utils/skinManager';

/* ==================== SKIN BRAND & SELECTOR SVG ICONS ==================== */

export function RetroKoSkinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="1.5" y="1.5" width="13" height="13" />
      <path d="M4.5 11.5V4.5H11.5V11.5H6.5V6.5H9.5V9.5H8" />
    </svg>
  );
}

export function AeonikFonoSkinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="5.75" strokeOpacity="0.28" />
      <path d="M8 2.25A5.75 5.75 0 1 1 3.1 11.05" />
      <circle cx="8" cy="8" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function GridAmberSkinIcon({ className = 'w-4 h-4' }) {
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
      <rect x="1.5" y="2" width="13" height="12" />
      <path d="M1.5 5.2H14.5" />
      <rect x="3.2" y="7.2" width="9.6" height="2.2" fill="currentColor" stroke="none" />
      <path d="M3.2 11.4H8.8" />
    </svg>
  );
}

/* ==================== BESPOKE NAVIGATION SVG ICONS PER SKIN ==================== */

function PixelNavIcon({ id, className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {id === 'home' && (
        <>
          <rect x="7" y="2" width="2" height="2" />
          <rect x="5" y="4" width="6" height="2" />
          <rect x="3" y="6" width="10" height="2" />
          <rect x="4" y="8" width="2" height="6" />
          <rect x="10" y="8" width="2" height="6" />
          <rect x="6" y="10" width="4" height="4" />
        </>
      )}
      {id === 'search' && (
        <>
          <rect x="5" y="2" width="5" height="2" />
          <rect x="3" y="4" width="2" height="5" />
          <rect x="10" y="4" width="2" height="5" />
          <rect x="5" y="9" width="5" height="2" />
          <rect x="10" y="10" width="2" height="2" />
          <rect x="12" y="12" width="2" height="2" />
        </>
      )}
      {id === 'albums' && (
        <>
          <rect x="2" y="2" width="12" height="2" />
          <rect x="2" y="12" width="12" height="2" />
          <rect x="2" y="4" width="2" height="8" />
          <rect x="12" y="4" width="2" height="8" />
          <rect x="6" y="6" width="4" height="4" />
        </>
      )}
      {id === 'artists' && (
        <>
          <rect x="6" y="2" width="4" height="4" />
          <rect x="4" y="8" width="8" height="2" />
          <rect x="3" y="10" width="10" height="4" />
        </>
      )}
      {id === 'tracks' && (
        <>
          <rect x="6" y="2" width="8" height="2" />
          <rect x="6" y="4" width="2" height="7" />
          <rect x="12" y="4" width="2" height="6" />
          <rect x="3" y="10" width="5" height="4" />
          <rect x="9" y="9" width="5" height="4" />
        </>
      )}
      {id === 'soulseek' && (
        <>
          <rect x="7" y="2" width="2" height="6" />
          <rect x="5" y="6" width="6" height="2" />
          <rect x="6" y="8" width="4" height="2" />
          <rect x="2" y="12" width="12" height="2" />
          <rect x="2" y="10" width="2" height="2" />
          <rect x="12" y="10" width="2" height="2" />
        </>
      )}
      {id === 'dedications' && (
        <>
          <rect x="3" y="4" width="4" height="3" />
          <rect x="9" y="4" width="4" height="3" />
          <rect x="2" y="6" width="12" height="3" />
          <rect x="4" y="9" width="8" height="2" />
          <rect x="6" y="11" width="4" height="2" />
          <rect x="7" y="13" width="2" height="1" />
        </>
      )}
      {id === 'library' && (
        <>
          <rect x="2" y="2" width="3" height="12" />
          <rect x="6" y="3" width="3" height="11" />
          <rect x="10" y="4" width="4" height="10" />
        </>
      )}
    </svg>
  );
}

function AeonikNavIcon({ id, className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {id === 'home' && (
        <>
          <circle cx="8" cy="8" r="6" />
          <circle cx="8" cy="8" r="2" />
        </>
      )}
      {id === 'search' && (
        <>
          <circle cx="7.2" cy="7.2" r="4.7" />
          <path d="M10.8 10.8L14 14" />
          <path d="M7.2 4.8V9.6M4.8 7.2H9.6" strokeOpacity="0.55" />
        </>
      )}
      {id === 'albums' && (
        <>
          <circle cx="8" cy="8" r="6" />
          <path d="M5.2 8A2.8 2.8 0 0 1 8 5.2" />
          <circle cx="8" cy="8" r="1" fill="currentColor" />
        </>
      )}
      {id === 'artists' && (
        <>
          <circle cx="6.2" cy="6" r="2.5" />
          <circle cx="10.5" cy="6.5" r="2" strokeOpacity="0.65" />
          <path d="M2.5 13.2C2.9 10.9 4.4 9.8 6.5 9.8C8.6 9.8 10.1 10.9 10.5 13.2" />
        </>
      )}
      {id === 'tracks' && (
        /* Serpentine radiator wave from Aeonik Fono reference */
        <path d="M2 12V4.5C2 3.7 3.2 3.7 3.2 4.5V11.5C3.2 12.3 4.5 12.3 4.5 11.5V4.5C4.5 3.7 5.8 3.7 5.8 4.5V11.5C5.8 12.3 7.1 12.3 7.1 11.5V4.5C7.1 3.7 8.4 3.7 8.4 4.5V11.5C8.4 12.3 9.7 12.3 9.7 11.5V4.5C9.7 3.7 11 3.7 11 4.5V11.5C11 12.3 12.3 12.3 12.3 11.5V4.5C12.3 3.7 13.6 3.7 13.6 4.5V12" />
      )}
      {id === 'soulseek' && (
        <>
          <circle cx="8" cy="8" r="6" />
          <path d="M8 4.8V11.2M5.4 8.6L8 11.2L10.6 8.6" />
        </>
      )}
      {id === 'dedications' && (
        <>
          <rect x="2.5" y="3.5" width="11" height="9" rx="2" />
          <path d="M3.5 5L8 8.5L12.5 5" />
        </>
      )}
      {id === 'library' && (
        /* Solar matrix grid from Aeonik Fono reference */
        <>
          <rect x="2.5" y="2.5" width="4.5" height="11" rx="0.8" />
          <rect x="9" y="2.5" width="4.5" height="11" rx="0.8" />
          <path d="M2.5 6.2H7M2.5 9.8H7M9 6.2H13.5M9 9.8H13.5" />
        </>
      )}
    </svg>
  );
}

function GridTerminalNavIcon({ id, className = 'w-4 h-4' }) {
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
      {id === 'home' && (
        <>
          <rect x="2" y="2.5" width="12" height="11" />
          <path d="M2 5.5H14M4.5 8.5H11.5M4.5 11H9" />
        </>
      )}
      {id === 'search' && (
        <>
          <rect x="2.5" y="2.5" width="8.5" height="8.5" />
          <path d="M11 11L14 14M5 6.8H8.5" />
        </>
      )}
      {id === 'albums' && (
        <>
          <rect x="2.5" y="2" width="11" height="12" />
          <rect x="5" y="2" width="6" height="4" />
          <rect x="4.5" y="8.5" width="7" height="3.5" fill="currentColor" stroke="none" />
        </>
      )}
      {id === 'artists' && (
        <>
          <rect x="5.5" y="2.5" width="5" height="4.5" />
          <path d="M3 13.5V9.5H13V13.5" />
        </>
      )}
      {id === 'tracks' && (
        <>
          <path d="M3 12.5H6V7.5H9.5V4H13V12.5" />
          <rect x="3" y="4" width="3" height="2" fill="currentColor" stroke="none" />
        </>
      )}
      {id === 'soulseek' && (
        <>
          <rect x="2" y="2.5" width="12" height="11" />
          <path d="M8 4.8V10.5M5.5 8.2L8 10.7L10.5 8.2" />
        </>
      )}
      {id === 'dedications' && (
        <>
          <rect x="2" y="3.5" width="12" height="9" />
          <path d="M2.5 4L8 8.5L13.5 4" />
        </>
      )}
      {id === 'library' && (
        <>
          <rect x="2" y="2.5" width="12" height="11" />
          <path d="M6 2.5V13.5M6 6.2H14M6 9.8H14" />
        </>
      )}
    </svg>
  );
}

export function getSkinNavIcon(musicTheme, navId, FallbackIcon) {
  if (musicTheme === 'retro-ko') {
    return (props) => <PixelNavIcon id={navId} {...props} />;
  }
  if (musicTheme === 'aeonik-fono') {
    return (props) => <AeonikNavIcon id={navId} {...props} />;
  }
  if (musicTheme === 'grid-amber') {
    return (props) => <GridTerminalNavIcon id={navId} {...props} />;
  }
  return FallbackIcon;
}

/* ==================== RETRO-KO PIXEL CAT SPRITE ==================== */

function PixelCatSprite({ hopping = false, frame = 0, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Retro-Ko Cat · ¡Haz clic para saludar!"
      className={`group relative inline-flex items-center justify-center p-1 transition-transform duration-200 cursor-pointer select-none ${
        hopping ? '-translate-y-2 scale-110' : 'hover:-translate-y-0.5'
      }`}
    >
      {hopping && (
        <span className="retro-pixel-font absolute -top-3.5 right-0 text-[9px] font-bold animate-bounce pointer-events-none">
          ♫
        </span>
      )}
      <svg
        viewBox="0 0 20 16"
        className="w-8 h-6"
        shapeRendering="crispEdges"
        aria-label="Pixel Cat"
      >
        {/* Tail */}
        <rect x={frame % 2 === 0 ? 2 : 1} y={frame % 2 === 0 ? 6 : 5} width="2" height="4" fill="currentColor" />
        <rect x="3" y="9" width="2" height="2" fill="currentColor" />
        {/* Body */}
        <rect x="5" y="7" width="9" height="5" fill="currentColor" />
        {/* Stripes (LCD cutout) */}
        <rect x="7" y="7" width="1" height="3" fill="var(--retro-lcd-card, #b1b8a0)" />
        <rect x="10" y="7" width="1" height="3" fill="var(--retro-lcd-card, #b1b8a0)" />
        {/* Ears */}
        <rect x="11" y="2" width="2" height="2" fill="currentColor" />
        <rect x="16" y="2" width="2" height="2" fill="currentColor" />
        {/* Head */}
        <rect x="11" y="4" width="7" height="5" fill="currentColor" />
        {/* Eyes */}
        <rect
          x="13"
          y="6"
          width="1"
          height={hopping ? '1' : '1.5'}
          fill="var(--retro-lcd-card, #b1b8a0)"
        />
        <rect
          x="16"
          y="6"
          width="1"
          height={hopping ? '1' : '1.5'}
          fill="var(--retro-lcd-card, #b1b8a0)"
        />
        {/* Legs */}
        <rect x="5" y="12" width="2" height={frame % 2 === 0 ? 3 : 2} fill="currentColor" />
        <rect x="8" y="12" width="2" height={frame % 2 === 0 ? 2 : 3} fill="currentColor" />
        <rect x="11" y="12" width="2" height={frame % 2 === 0 ? 3 : 2} fill="currentColor" />
        <rect x="14" y="12" width="2" height={frame % 2 === 0 ? 2 : 3} fill="currentColor" />
      </svg>
    </button>
  );
}

/* ==================== RETRO-KO INTERACTIVE LCD PLASMA VISUALIZER ==================== */

function RetroKoPlasmaCanvas({ isPlaying, mode, onCycleMode }) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let rafId = null;
    let phase = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      phase += isPlaying ? 0.065 : 0.018;

      // Dark LCD background
      ctx.fillStyle = '#252b20';
      ctx.fillRect(0, 0, w, h);

      const mx = mouseRef.current.x * w;
      const my = mouseRef.current.y * h;

      if (mode === 'plasma') {
          // Cloudy dithered field
          for (let x = 0; x < w; x += 4) {
            const distM = mouseRef.current.active ? Math.exp(-Math.pow((x - mx) / 48, 2)) : 0;
            const centerWave =
              h * 0.5 +
              Math.sin(x * 0.032 + phase) * (isPlaying ? 9 : 4) +
              Math.cos(x * 0.07 - phase * 1.3) * (isPlaying ? 6 : 2.5) +
              (mouseRef.current.active ? (my - h * 0.5) * 0.45 * distM : 0);

            const spread = (isPlaying ? 15 : 9) + distM * 10;
            ctx.fillStyle = 'rgba(177, 186, 158, 0.14)';
            ctx.fillRect(x, centerWave - spread, 3, spread * 2);
            ctx.fillStyle = 'rgba(195, 204, 176, 0.24)';
            ctx.fillRect(x, centerWave - spread * 0.55, 3, spread * 1.1);
          }

          // Crisp electric filaments
          for (let strand = 0; strand < 2; strand += 1) {
            ctx.fillStyle = strand === 0 ? '#cdd6bc' : '#8f9880';
            for (let x = 0; x < w; x += 2) {
              const distM = mouseRef.current.active ? Math.exp(-Math.pow((x - mx) / 38, 2)) : 0;
              const jitter = isPlaying ? Math.sin(x * 0.29 + phase * (3.2 + strand)) * 2.2 : 0;
              const y =
                h * 0.5 +
                Math.sin(x * 0.038 + phase * (1 + strand * 0.35) + strand * 1.4) *
                  (isPlaying ? 9 : 3.5) +
                jitter +
                (mouseRef.current.active ? (my - h * 0.5) * 0.65 * distM : 0);
              ctx.fillRect(x, Math.round(y), 2, 1.5);
            }
          }
      } else if (mode === 'bars') {
        const bars = 28;
        const step = Math.floor(w / bars);
        for (let i = 0; i < bars; i += 1) {
          const bx = i * step + 2;
          const distM = mouseRef.current.active
            ? Math.max(0, 1 - Math.abs(bx - mx) / 70)
            : 0;
          const amp = isPlaying
            ? 0.28 +
              0.45 * Math.abs(Math.sin(i * 0.55 + phase * 1.7)) +
              0.25 * Math.abs(Math.cos(i * 0.9 - phase * 2.3))
            : 0.15 + 0.06 * Math.sin(i * 0.5 + phase);
          const totalH = Math.min(h - 6, Math.round((amp + distM * 0.35) * (h - 8)));
          for (let y = h - 4; y > h - 4 - totalH; y -= 3) {
            ctx.fillStyle = y < h * 0.35 ? '#d8e0c8' : '#a9b297';
            ctx.fillRect(bx, y, step - 3, 2);
          }
        }
      } else {
        // Sine oscilloscope
        ctx.fillStyle = '#d8e0c8';
        for (let x = 0; x < w; x += 2) {
          const distM = mouseRef.current.active ? Math.exp(-Math.pow((x - mx) / 45, 2)) : 0;
          const freq = 0.055 + distM * 0.05;
          const amp = (isPlaying ? 16 : 5) + distM * 8;
          const y = h * 0.5 + Math.sin(x * freq + phase * 2.1) * amp;
          ctx.fillRect(x, Math.round(y), 2, 2);
        }
      }

      // LCD pixel matrix overlay lines
      ctx.fillStyle = 'rgba(18, 22, 15, 0.28)';
      for (let y = 0; y < h; y += 3) {
        ctx.fillRect(0, y, w, 1);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, mode]);

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseRef.current = {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
      active: true
    };
  };

  return (
    <div
      onClick={onCycleMode}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
      title="Mueve el mouse para modular la onda LCD · Haz clic para cambiar visualizador (Plasma / Barras / Seno)"
      className="relative w-full h-[68px] sm:h-[78px] border-2 border-[#1b2017] p-[2px] bg-[#aeb59d] cursor-crosshair overflow-hidden group"
    >
      <canvas
        ref={canvasRef}
        width={360}
        height={64}
        className="w-full h-full block"
        style={{ imageRendering: 'pixelated' }}
      />
      <span className="retro-pixel-font pointer-events-none absolute bottom-1.5 right-2 px-1.5 py-0.5 text-[9px] uppercase bg-[#1b2017]/85 text-[#cdd5be] opacity-75 group-hover:opacity-100 transition-opacity">
        VIS: {mode}
      </span>
    </div>
  );
}

/* ==================== INTERACTIVE VERTEX & EDGE TOPOLOGY CANVAS (AEONIK & GRiD) ==================== */

function VertexEdgeTopologyCanvas({ variant = 'aeonik', isPlaying = false }) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0, active: false, pulse: 0 });
  const statsRef = useRef({ edges: 0, mx: 0, my: 0 });
  const readoutRef = useRef(null);

  const nodesRef = useRef(
    Array.from({ length: 16 }, (_, i) => ({
      x: 24 + ((i * 61) % 440),
      y: 12 + ((i * 23) % 40),
      vx: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.14),
      vy: ((i % 3) - 1) * 0.24 || 0.2
    }))
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let rafId = null;
    let frameCount = 0;

    const isGrid = variant === 'grid';

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const speed = isPlaying ? 1.35 : 0.45;
      frameCount += 1;

      ctx.clearRect(0, 0, w, h);
      if (isGrid) {
        ctx.fillStyle = '#070501';
        ctx.fillRect(0, 0, w, h);
        // Subtle 1987 vector grid ticks
        ctx.fillStyle = 'rgba(246, 196, 69, 0.14)';
        for (let gx = 16; gx < w; gx += 32) {
          for (let gy = 16; gy < h; gy += 16) {
            ctx.fillRect(gx, gy, 1, 1);
          }
        }
      }

      if (mouseRef.current.pulse > 0.02) {
        mouseRef.current.pulse *= 0.92;
      } else {
        mouseRef.current.pulse = 0;
      }

      const nodes = nodesRef.current;
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        n.x += n.vx * speed;
        n.y += n.vy * speed;
        if (n.x < 8 || n.x > w - 8) n.vx *= -1;
        if (n.y < 8 || n.y > h - 8) n.vy *= -1;
        n.x = Math.max(8, Math.min(w - 8, n.x));
        n.y = Math.max(8, Math.min(h - 8, n.y));

        if (mouseRef.current.active) {
          const dx = mx - n.x;
          const dy = my - n.y;
          const d = Math.hypot(dx, dy);
          if (d < 115 && d > 1) {
            const force = mouseRef.current.pulse > 0.1 ? -1.8 * mouseRef.current.pulse : 0.48;
            n.x += (dx / d) * force;
            n.y += (dy / d) * force;
          }
        }
      }

      let edgeCount = 0;
      const threshold = 92;

      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
          if (d < threshold) {
            edgeCount += 1;
            const alpha = (1 - d / threshold) * (isGrid ? 0.85 : 0.65);
            ctx.strokeStyle = isGrid
              ? `rgba(246, 196, 69, ${alpha.toFixed(2)})`
              : `rgba(25, 27, 23, ${alpha.toFixed(2)})`;
            ctx.lineWidth = isGrid ? 1 : 0.95;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }

        if (mouseRef.current.active) {
          const dm = Math.hypot(nodes[i].x - mx, nodes[i].y - my);
          if (dm < 120) {
            edgeCount += 1;
            const alpha = (1 - dm / 120) * 0.9;
            ctx.strokeStyle = isGrid
              ? `rgba(255, 214, 92, ${alpha.toFixed(2)})`
              : `rgba(25, 27, 23, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(mx, my);
            ctx.stroke();
          }
        }
      }

      // Draw vertices
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        if (isGrid) {
          ctx.fillStyle = '#f6c445';
          ctx.fillRect(Math.round(n.x) - 2, Math.round(n.y) - 2, 4, 4);
        } else {
          ctx.fillStyle = '#eaede5';
          ctx.strokeStyle = '#191b17';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#191b17';
          ctx.beginPath();
          ctx.arc(n.x, n.y, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Mouse cursor vertex reticle
      if (mouseRef.current.active) {
        if (isGrid) {
          ctx.strokeStyle = '#f6c445';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(mx) - 4, Math.round(my) - 4, 8, 8);
        } else {
          ctx.strokeStyle = '#191b17';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(mx, my, 5.5 + mouseRef.current.pulse * 12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      statsRef.current = { edges: edgeCount, mx: Math.round(mx), my: Math.round(my) };
      if (frameCount % 6 === 0 && readoutRef.current) {
        readoutRef.current.textContent = isGrid
          ? `VTX:16  EDG:${String(edgeCount).padStart(2, '0')}${
              mouseRef.current.active ? `  XY:${Math.round(mx)},${Math.round(my)}` : ''
            }`
          : `V:16 · E:${String(edgeCount).padStart(2, '0')}`;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [variant, isPlaying]);

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = 480 / rect.width;
    const scaleY = 56 / rect.height;
    mouseRef.current.x = (e.clientX - rect.left) * scaleX;
    mouseRef.current.y = (e.clientY - rect.top) * scaleY;
    mouseRef.current.active = true;
  };

  const isGrid = variant === 'grid';

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
      onClick={() => {
        mouseRef.current.pulse = 1;
      }}
      title="Mueve el cursor para conectar vértices y aristas · Haz clic para emitir pulso"
      className={
        isGrid
          ? 'relative w-full h-[54px] border-t border-b border-[#e8b532] cursor-crosshair overflow-hidden'
          : 'aeonik-wire-card relative w-full h-[56px] border border-[#1e201b] rounded-[16px] cursor-crosshair overflow-hidden px-1'
      }
    >
      <canvas ref={canvasRef} width={480} height={56} className="w-full h-full block" />
      <div
        className={
          isGrid
            ? 'pointer-events-none absolute top-1 right-2 text-[11px] px-1.5 bg-[#090702]/85 text-[#cfa032]'
            : 'pointer-events-none absolute top-1.5 left-3 right-3 flex items-center justify-between text-[9px] uppercase tracking-wider text-[#5a5d54]'
        }
      >
        {!isGrid && <span>VERTEX / EDGE TOPOLOGY</span>}
        <span ref={readoutRef}>{isGrid ? 'VTX:16  EDG:00' : 'V:16 · E:00'}</span>
      </div>
    </div>
  );
}

/* ==================== GRiD AMBER BUBBLE MEMORY SHIFT-REGISTER CANVAS ==================== */

function BubbleMemoryCanvas({ isPlaying = false }) {
  const canvasRef = useRef(null);
  const readoutRef = useRef(null);
  const mouseRef = useRef({ x: -1, y: -1, active: false });
  const offsetRef = useRef(0);
  const tracksRef = useRef(
    Array.from({ length: 3 }, (_, t) =>
      Array.from({ length: 34 }, (_, i) => ((i * 7 + t * 3) % 5 < 2 ? 1 : 0))
    )
  );
  const slot = 18;
  const rails = [13, 28, 43];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let rafId = null;
    let addr = 0x1000;
    let frame = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      frame += 1;
      offsetRef.current += isPlaying ? 0.85 : 0.22;
      if (offsetRef.current >= slot) {
        offsetRef.current -= slot;
        tracksRef.current.forEach((tr) => {
          tr.pop();
          tr.unshift(Math.random() < 0.46 ? 1 : 0);
        });
        addr = (addr + 1) & 0xffff;
      }

      ctx.fillStyle = '#070501';
      ctx.fillRect(0, 0, w, h);

      const off = offsetRef.current;
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      tracksRef.current.forEach((tr, t) => {
        const y = rails[t];
        // Permalloy rail + T-bar propagation ticks
        ctx.fillStyle = 'rgba(246, 196, 69, 0.22)';
        ctx.fillRect(0, y, w, 1);
        for (let i = -1; i < tr.length; i += 1) {
          const x = i * slot + off;
          ctx.fillStyle = 'rgba(246, 196, 69, 0.3)';
          ctx.fillRect(Math.round(x + slot / 2), y - 4, 1, 3);
          ctx.fillRect(Math.round(x + slot / 2) - 2, y - 4, 5, 1);
          if (!tr[i] && i >= 0) continue;
          if (i < 0) continue;
          const cx = x + slot / 2;
          const hover =
            mouseRef.current.active && Math.abs(cx - mx) < slot / 2 && Math.abs(y - my) < 8;
          ctx.fillStyle = hover ? '#ffe28a' : '#f6c445';
          ctx.shadowColor = 'rgba(246, 196, 69, 0.7)';
          ctx.shadowBlur = hover ? 10 : 5;
          ctx.beginPath();
          ctx.arc(cx, y, hover ? 4.6 : 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        // Hover ghost slot for empty cell
        if (mouseRef.current.active && Math.abs(y - my) < 8) {
          const gi = Math.floor((mx - off) / slot);
          if (gi >= 0 && gi < tr.length && !tr[gi]) {
            ctx.strokeStyle = 'rgba(246, 196, 69, 0.7)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(gi * slot + off + slot / 2, y, 3.6, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      });

      // Magnetic sense detector at the right edge
      const lit = tracksRef.current.some((tr) => tr[Math.floor((w - 16 - off) / slot)]);
      ctx.fillStyle = lit ? '#f6c445' : 'rgba(246, 196, 69, 0.18)';
      ctx.fillRect(w - 10, 6, 6, h - 12);

      // CRT refresh sweep line
      const sweepY = (frame * 0.7) % (h + 14);
      ctx.fillStyle = 'rgba(246, 196, 69, 0.07)';
      ctx.fillRect(0, sweepY - 7, w, 7);

      if (frame % 6 === 0 && readoutRef.current) {
        readoutRef.current.textContent = `BUBBLE MEM 128K  ADDR:${addr
          .toString(16)
          .toUpperCase()
          .padStart(4, '0')}H`;
      }
      rafId = window.requestAnimationFrame(draw);
    };
    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying]);

  const toLocal = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (480 / rect.width),
      y: (e.clientY - rect.top) * (56 / rect.height)
    };
  };

  return (
    <div
      onMouseMove={(e) => {
        const p = toLocal(e);
        mouseRef.current = { ...p, active: true };
      }}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
      onClick={(e) => {
        const p = toLocal(e);
        const t = rails.findIndex((ry) => Math.abs(ry - p.y) < 8);
        const gi = Math.floor((p.x - offsetRef.current) / slot);
        if (t >= 0 && gi >= 0 && gi < tracksRef.current[t].length) {
          tracksRef.current[t][gi] = tracksRef.current[t][gi] ? 0 : 1;
        }
      }}
      title="Haz clic en un carril para escribir / borrar una burbuja magnética"
      className="relative w-full h-[54px] border-t border-b border-[#e8b532] cursor-crosshair overflow-hidden"
    >
      <canvas ref={canvasRef} width={480} height={56} className="w-full h-full block" />
      <span
        ref={readoutRef}
        className="pointer-events-none absolute top-0.5 right-6 text-[11px] px-1.5 bg-[#090702]/85 text-[#cfa032]"
      >
        BUBBLE MEM 128K  ADDR:1000H
      </span>
    </div>
  );
}

/* ==================== MAIN SKIN DEVICE HEADER ==================== */

export function SkinDeviceHeader({
  musicTheme,
  view,
  setView,
  tracksCount = 0,
  albumsCount = 0,
  likedCount = 0,
  online = false,
  retroBacklight = 'off',
  onChangeRetroBacklight,
  onPlayRandom
}) {
  const {
    currentTrack,
    isPlaying,
    togglePlayPause,
    currentTime,
    duration,
    volume,
    isMuted,
    setVolume,
    toggleMute,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat
  } = useMusicPlayer();

  const [now, setNow] = useState(() => new Date());
  const [visMode, setVisMode] = useState('plasma');
  const [catFrame, setCatFrame] = useState(0);
  const [catHop, setCatHop] = useState(false);
  const [catVisit, setCatVisit] = useState(false);
  const [coilMouseX, setCoilMouseX] = useState(0.5);
  const [coilHover, setCoilHover] = useState(false);
  const [hoveredCell, setHoveredCell] = useState(-1);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
      setCatFrame((f) => (f + 1) % 4);
    }, 1200);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (musicTheme !== 'retro-ko') return undefined;
    let hideId = null;
    const visit = () => {
      setCatVisit(true);
      hideId = window.setTimeout(() => setCatVisit(false), 7200);
    };
    const firstId = window.setTimeout(visit, 2500);
    const loopId = window.setInterval(visit, 24000);
    return () => {
      window.clearTimeout(firstId);
      window.clearInterval(loopId);
      if (hideId) window.clearTimeout(hideId);
    };
  }, [musicTheme]);

  const progressPct = useMemo(() => {
    if (!duration || duration <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((currentTime / duration) * 100)));
  }, [currentTime, duration]);

  /* -------------------- 1. RETRO-KO RADIO HARDWARE DECK -------------------- */
  if (musicTheme === 'retro-ko') {
    const hours12 = now.getHours() % 12 || 12;
    const mins = String(now.getMinutes()).padStart(2, '0');
    const ampm = now.getHours() >= 12 ? 'PM' : 'AM';
    const hourStr = String(hours12);

    const tabs = [
      { id: 'liked', label: 'Favourites' },
      { id: 'albums', label: 'Albums' },
      { id: 'artists', label: 'Artists' },
      { id: 'tracks', label: 'Tracks' },
      { id: 'search', label: 'Search' }
    ];

    return (
      <section className="mx-3 sm:mx-6 mt-3 mb-1 select-none skin-panel-enter">
        {/* Top Retro-Ko Segmented Clock + Backlight Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b-2 border-[#1b2017]">
          {/* Segmented LCD Clock [ 6 | : | 0 | 4 | PM ] */}
          <div className="inline-flex items-stretch border-2 border-[#1b2017] bg-[#b7bea7] shadow-[1px_1px_0_0_#1b2017]">
            <span className="w-2.5 border-r border-[#1b2017]/50 bg-[#9da48d]" />
            {hourStr.split('').map((ch, idx) => (
              <span
                key={`h-${idx}`}
                className="retro-pixel-font px-1.5 py-0.5 text-xs font-bold border-r border-[#1b2017]/50 text-[#1b2017]"
              >
                {ch}
              </span>
            ))}
            <span className="retro-pixel-font px-1 py-0.5 text-xs font-bold border-r border-[#1b2017]/50 text-[#1b2017]">
              :
            </span>
            {mins.split('').map((ch, idx) => (
              <span
                key={`m-${idx}`}
                className="retro-pixel-font px-1.5 py-0.5 text-xs font-bold border-r border-[#1b2017]/50 text-[#1b2017]"
              >
                {ch}
              </span>
            ))}
            <span className="retro-pixel-font px-1.5 py-0.5 text-[9px] leading-none flex flex-col justify-center font-bold text-[#1b2017]">
              <span>{ampm[0]}</span>
              <span>{ampm[1]}</span>
            </span>
          </div>

          {/* Interactive Backlight Switcher (Off | EL | Amber) + Signal/Globe */}
          <div className="flex items-center gap-2">
            <div
              className="inline-flex items-center border-2 border-[#1b2017] rounded-[4px] overflow-hidden text-[10px] font-bold"
              role="group"
              aria-label="Backlight LCD"
            >
              {[
                { id: 'off', label: 'Off' },
                { id: 'el', label: 'EL' },
                { id: 'amber', label: 'Amber' }
              ].map((b, idx) => {
                const active = retroBacklight === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onChangeRetroBacklight?.(b.id)}
                    style={{ borderRadius: 0 }}
                    className={`px-2 py-0.5 transition-colors ${
                      idx > 0 ? 'border-l border-[#1b2017]' : ''
                    } ${
                      active
                        ? 'bg-[#282e23] text-[#cdd5be]'
                        : 'bg-[#b1b8a0] text-[#1b2017] hover:bg-[#9fa68e]'
                    }`}
                    title={`Retroiluminación LCD: ${b.label}`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>

            {/* Signal + Globe pill from Retro-Ko Radio */}
            <div className="hidden sm:inline-flex items-center border-2 border-[#1b2017] rounded-[4px] overflow-hidden">
              <span className="px-2 py-1 bg-[#282e23] text-[#cdd5be] flex items-end gap-[2px] h-6">
                <span className="w-[2px] h-2 bg-current" />
                <span className={`w-[2px] bg-current transition-all ${isPlaying ? 'h-3.5' : 'h-2.5'}`} />
                <span className={`w-[2px] bg-current transition-all ${isPlaying ? 'h-2.5' : 'h-3.5'}`} />
              </span>
              <span className="px-2 py-1 bg-[#b1b8a0] text-[#1b2017] border-l border-[#1b2017] h-6 flex items-center">
                <svg viewBox="0 0 14 14" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.3">
                  <circle cx="7" cy="7" r="5.2" />
                  <ellipse cx="7" cy="7" rx="2.4" ry="5.2" />
                  <path d="M2 7H12" />
                </svg>
              </span>
            </div>
          </div>
        </div>

        {/* Station Header + Pixel Cat */}
        <div className="retro-double-bezel bg-[#aeb59d] p-3 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => (currentTrack ? togglePlayPause() : onPlayRandom?.())}
                title={currentTrack ? 'Pausar / Reproducir' : 'Sintonizar pista aleatoria'}
                className="w-12 h-12 border-2 border-[#1b2017] bg-[#8d947d] p-1 shrink-0 flex items-center justify-center group cursor-pointer active:translate-y-[1px]"
              >
                <RetroKoSkinIcon
                  className={`w-8 h-8 text-[#1b2017] transition-transform duration-500 ${
                    isPlaying ? 'rotate-90' : 'group-hover:scale-105'
                  }`}
                />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#1b2017] truncate">
                    Retro-Ko Radio
                  </h2>
                </div>
                <p className="text-xs text-[#2d3326] truncate flex items-center gap-1.5">
                  <span>♦</span>
                  <span>
                    {online ? 'Local Server · 4880 Hz' : 'Offline Buffer'} · {tracksCount} tracks
                  </span>
                </p>
                <p className="text-xs font-semibold text-[#1b2017] truncate mt-0.5">
                  ♫{' '}
                  {currentTrack
                    ? `${currentTrack.artist} - ${currentTrack.title}`
                    : 'Selecciona una canción o pulsa la espiral para sintonizar'}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end justify-between shrink-0">
              <PixelCatSprite
                frame={catFrame}
                hopping={catHop || isPlaying}
                onClick={() => {
                  setCatHop(true);
                  window.setTimeout(() => setCatHop(false), 700);
                }}
              />
            </div>
          </div>

          {/* LIVE + Bitrate + Timer bar */}
          <div className="flex items-center justify-between text-[11px] pt-0.5">
            <div className="flex items-center gap-2">
              <span className="retro-pixel-font px-1.5 py-0.5 bg-[#282e23] text-[#cdd5be] rounded-[3px] text-[9px] font-bold tracking-wider">
                {isPlaying ? 'LIVE' : 'STBY'}
              </span>
              <span className="text-[#383e31] font-medium">
                MP3 · 320 kbps · {albumsCount} albums
              </span>
            </div>
            <span className="retro-pixel-font text-xs font-bold text-[#1b2017]">
              0:{formatDuration(currentTime || 0)}
            </span>
          </div>

          {/* Interactive LCD Plasma / Bars / Oscilloscope Screen + visiting pixel cat */}
          <div className="relative">
            <RetroKoPlasmaCanvas
              isPlaying={isPlaying}
              mode={visMode}
              onCycleMode={() =>
                setVisMode((prev) =>
                  prev === 'plasma' ? 'bars' : prev === 'bars' ? 'sine' : 'plasma'
                )
              }
            />
            {catVisit && (
              <div
                className="retro-cat-walk pointer-events-none absolute bottom-1 left-0 text-[#d5ddc6]"
                aria-hidden="true"
              >
                <PixelCatSprite frame={catFrame} hopping={false} />
              </div>
            )}
          </div>

          {/* Connected Folder Tabs (Favourites | Albums | Artists | Tracks | Search) */}
          <div className="grid grid-cols-5 pt-1 gap-0.5">
            {tabs.map((t) => {
              const active = view === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setView(t.id)}
                  className={`py-1.5 px-1 text-[11px] font-bold border-2 border-[#1b2017] rounded-t-[5px] rounded-b-none transition-all truncate ${
                    active
                      ? 'bg-[#282e23] text-[#cdd5be] -translate-y-[1px]'
                      : 'bg-[#b7bea7] text-[#1b2017] hover:bg-[#9fa68e]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  /* -------------------- 2. AEONIK FONO TECHNICAL TELEMETRY DECK -------------------- */
  if (musicTheme === 'aeonik-fono') {
    const time24 = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const effectiveVol = isMuted ? 0 : Math.round(volume * 100);
    const radius = 21;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference - (progressPct / 100) * circumference;

    const adjustVol = (delta) => {
      const base = isMuted ? 0 : volume;
      const next = Math.min(1, Math.max(0, Math.round((base + delta) * 20) / 20));
      if (isMuted && next > 0) toggleMute();
      setVolume(next);
    };

    return (
      <section className="mx-3 sm:mx-6 mt-3 mb-2 space-y-3 select-none skin-panel-enter aeonik-fono-deck">
        {/* Top Mobile/Device Telemetry Bar (14:41 + Aeonik Fono title) */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-baseline gap-3">
            <span className="text-lg sm:text-xl font-medium tracking-tight text-[#191b17]">
              Aeonik Fono
            </span>
            <span className="text-xs text-[#5a5d54]">{time24}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#191b17]">
            {/* Signal bars + battery technical SVG */}
            <svg viewBox="0 0 46 14" className="w-11 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.2">
              <rect x="1" y="9" width="2" height="4" fill="currentColor" />
              <rect x="5" y="7" width="2" height="6" fill="currentColor" />
              <rect x="9" y="4.5" width="2" height="8.5" fill="currentColor" />
              <rect x="13" y="2" width="2" height="11" fill={online ? 'currentColor' : 'none'} />
              <rect x="24" y="3" width="18" height="8" rx="1.5" />
              <rect x="26" y="5" width={Math.max(2, Math.round((effectiveVol / 100) * 14))} height="4" fill="currentColor" stroke="none" />
              <path d="M43.5 5.5V8.5" strokeWidth="1.5" />
            </svg>
          </div>
        </div>

        {/* Full Stadium Pill Bar: ( ⊖ 75.0% ⊕   Streaming desired frequency....   (68%) ) */}
        <div className="aeonik-stadium-pill border border-[#1e201b] px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-colors hover:bg-[#e3e7dd]/55">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => adjustVol(-0.05)}
              aria-label="Bajar volumen"
              className="aeonik-circle-btn w-7 h-7 rounded-full border border-[#1e201b] flex items-center justify-center text-[#191b17] hover:bg-[#191b17] hover:text-[#eaede5] transition-all active:scale-90"
            >
              <span className="text-sm leading-none">−</span>
            </button>

            <span className="text-2xl sm:text-[28px] font-normal tracking-tight text-[#191b17] min-w-[92px] text-center">
              {effectiveVol}.0%
            </span>

            <button
              type="button"
              onClick={() => adjustVol(0.05)}
              aria-label="Subir volumen"
              className="aeonik-circle-btn w-7 h-7 rounded-full border border-[#1e201b] flex items-center justify-center text-[#191b17] hover:bg-[#191b17] hover:text-[#eaede5] transition-all active:scale-90"
            >
              <span className="text-sm leading-none">+</span>
            </button>
          </div>

          <div className="flex-1 min-w-[160px] px-1">
            <p className="text-xs text-[#191b17] leading-snug truncate">
              {currentTrack
                ? `${isPlaying ? 'Playing' : 'Paused'}: ${currentTrack.title}`
                : 'Awaiting desired audio track....'}
            </p>
            <p className="text-[11px] text-[#5a5d54] truncate">
              {currentTrack
                ? `${currentTrack.artist}....`
                : 'Select frequency from catalog....'}
            </p>
          </div>

          {/* Circular Progress Gauge (68%) */}
          <button
            type="button"
            onClick={() => (currentTrack ? togglePlayPause() : onPlayRandom?.())}
            title={currentTrack ? 'Alternar reproducción' : 'Reproducir pista aleatoria'}
            className="relative w-13 h-13 shrink-0 flex items-center justify-center group cursor-pointer"
          >
            <svg viewBox="0 0 50 50" className="w-13 h-13 -rotate-90">
              <circle
                cx="25"
                cy="25"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.18"
                strokeWidth="3"
              />
              <circle
                cx="25"
                cy="25"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <span className="absolute text-[11px] font-medium text-[#191b17] group-hover:scale-110 transition-transform">
              {progressPct}%
            </span>
          </button>
        </div>

        {/* Two Architectural Wireframe Cards: ACOUSTICS (Radiator Coil) & PANELS (Matrix Grid) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Card 1: Serpentine Acoustic Coil */}
          <div
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setCoilMouseX((e.clientX - r.left) / r.width);
              setCoilHover(true);
            }}
            onMouseLeave={() => setCoilHover(false)}
            className="aeonik-wire-card border border-[#1e201b] rounded-[20px] p-4 grid grid-cols-[1fr_1.15fr] gap-3 items-end"
          >
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[#191b17]">
                  ACOUSTICS
                </p>
                <p className="text-[10px] text-[#5a5d54]">
                  {coilHover ? 'Interactive coil' : isPlaying ? 'Active wave' : 'Standby'}
                </p>
              </div>

              {/* Interactive Serpentine Radiator SVG */}
              <svg
                viewBox="0 0 88 58"
                className="w-full max-w-[104px] h-14 text-[#191b17] overflow-visible"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
              >
                {Array.from({ length: 8 }).map((_, idx) => {
                  const baseX = 5 + idx * 10.5;
                  const dist = coilHover ? coilMouseX * 88 - baseX : 0;
                  const shift = coilHover
                    ? Math.sin((dist / 88) * Math.PI) * 2.4
                    : isPlaying
                    ? Math.sin(now.getSeconds() + idx * 0.9) * 1.1
                    : 0;
                  const x1 = baseX + shift;
                  const x2 = baseX + 5.25 + shift * 0.8;
                  const x3 = baseX + 10.5 + shift * 0.5;
                  return (
                    <path
                      key={idx}
                      d={`M ${x1.toFixed(2)} 52 V 9 A 2.6 2.6 0 0 1 ${x2.toFixed(
                        2
                      )} 9 V 52 A 2.6 2.6 0 0 0 ${x3.toFixed(2)} 52`}
                      className="transition-all duration-200"
                    />
                  );
                })}
              </svg>
            </div>

            <div className="space-y-2">
              <div>
                <p className="text-[9px] uppercase tracking-wider text-[#5a5d54]">ELAPSED</p>
                <p className="text-lg font-normal text-[#191b17] leading-tight">
                  {formatDuration(currentTime || 0)}
                </p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wider text-[#5a5d54]">DURATION</p>
                <p className="text-base font-normal text-[#191b17] leading-tight">
                  {formatDuration(duration || 0)}
                </p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wider text-[#5a5d54]">SIGNAL</p>
                <button
                  type="button"
                  onClick={() => (currentTrack ? togglePlayPause() : onPlayRandom?.())}
                  style={{ borderRadius: 0 }}
                  className="text-base tracking-tight flex items-center gap-2 cursor-pointer bg-transparent border-0 p-0"
                >
                  <span className={isPlaying ? 'text-[#191b17] font-medium' : 'text-[#8c9085]'}>
                    ON
                  </span>
                  <span className={!isPlaying ? 'text-[#191b17] font-medium' : 'text-[#8c9085]'}>
                    OFF
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Dual Solar Matrix Grid (CATALOG / PANELS) */}
          <div className="aeonik-wire-card border border-[#1e201b] rounded-[20px] p-4 grid grid-cols-[1fr_1.15fr] gap-3 items-end">
            <div className="space-y-1.5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[#191b17]">
                  PANELS
                </p>
                <p className="text-[10px] text-[#5a5d54]">{online ? 'Active' : 'Cached'}</p>
              </div>

              <div className="flex items-center gap-3 pt-1">
                {['WEST', 'EAST'].map((side, pIdx) => (
                  <div key={side} className="space-y-1">
                    <p className="text-[8px] tracking-wider text-[#5a5d54] text-center">{side}</p>
                    <div className="grid grid-cols-4 border border-[#1e201b]">
                      {Array.from({ length: 16 }).map((_, cIdx) => {
                        const globalIdx = pIdx * 16 + cIdx;
                        const lit =
                          hoveredCell === globalIdx ||
                          (isPlaying && (globalIdx + now.getSeconds()) % 5 === 0);
                        return (
                          <span
                            key={cIdx}
                            onMouseEnter={() => setHoveredCell(globalIdx)}
                            onMouseLeave={() => setHoveredCell(-1)}
                            className={`w-2.5 h-3 border-[0.5px] border-[#1e201b]/55 transition-colors duration-150 ${
                              lit ? 'bg-[#191b17]' : 'bg-transparent'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <p className="text-[9px] text-[#5a5d54] text-center">
                      {pIdx === 0 ? `${effectiveVol}%` : `${progressPct}%`}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <p className="text-[9px] uppercase tracking-wider text-[#5a5d54]">CAPACITY</p>
                <p className="text-lg font-normal text-[#191b17] leading-tight">
                  {tracksCount}trk
                </p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wider text-[#5a5d54]">ALBUMS</p>
                <p className="text-base font-normal text-[#191b17] leading-tight">
                  +{albumsCount}
                </p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wider text-[#5a5d54]">FAVORITES</p>
                <p className="text-base font-normal text-[#191b17] leading-tight">
                  {likedCount}fav
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Vertex & Edge Topology Wireframe Strip */}
        <VertexEdgeTopologyCanvas variant="aeonik" isPlaying={isPlaying} />

        {/* Aeonik Schedule-Style Hairline Row with Authentic ON / OFF Pill Toggles */}
        <div className="border-t border-b border-[#1e201b] py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4">
            <span className="font-medium uppercase text-[#191b17]">SHUFFLE MODE</span>
            <button
              type="button"
              onClick={toggleShuffle}
              aria-pressed={shuffle}
              className="aeonik-pill-switch inline-flex items-center justify-between w-14 h-6 px-1 rounded-full bg-[#191b17] text-[#eaede5] text-[9px] font-medium cursor-pointer transition-transform active:scale-95"
            >
              {shuffle ? (
                <>
                  <span className="pl-1.5">ON</span>
                  <span className="w-4 h-4 rounded-full bg-[#eaede5]" />
                </>
              ) : (
                <>
                  <span className="w-4 h-4 rounded-full bg-[#eaede5]" />
                  <span className="pr-1">OFF</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-medium uppercase text-[#191b17]">REPEAT LOOP</span>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-pressed={repeat !== 'off'}
              className="aeonik-pill-switch inline-flex items-center justify-between w-14 h-6 px-1 rounded-full bg-[#191b17] text-[#eaede5] text-[9px] font-medium cursor-pointer transition-transform active:scale-95"
            >
              {repeat !== 'off' ? (
                <>
                  <span className="pl-1">{repeat === 'one' ? 'ONE' : 'ON'}</span>
                  <span className="w-4 h-4 rounded-full bg-[#eaede5]" />
                </>
              ) : (
                <>
                  <span className="w-4 h-4 rounded-full bg-[#eaede5]" />
                  <span className="pr-1">OFF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    );
  }

  /* -------------------- 3. GRiD AMBER 1987 BUBBLE MEMORY TERMINAL -------------------- */
  if (musicTheme === 'grid-amber') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const gridDate = `${now.getDate()}-${months[now.getMonth()]}-87`;
    const h12 = now.getHours() % 12 || 12;
    const m2 = String(now.getMinutes()).padStart(2, '0');
    const ampm = now.getHours() >= 12 ? 'pm' : 'am';
    const gridClock = `${h12}:${m2} ${ampm}`;

    return (
      <section className="mx-3 sm:mx-6 mt-3 mb-2 border border-[#e8b532] bg-[#090702] select-none skin-panel-enter grid-amber-deck">
        {/* Top 1-Jan-87 / 1:44 am Status Rule */}
        <div className="flex items-center justify-between px-3 py-1 border-b border-[#e8b532] text-sm tracking-wide text-[#f6c445]">
          <span>{gridDate}</span>
          <span className="hidden sm:inline text-xs uppercase tracking-widest text-[#cfa032]">
            GRiD-OS Executive · Audio ROM
          </span>
          <span>{gridClock}</span>
        </div>

        {/* Bubble Memory Metadata Table + 3D Hollow Selection Box */}
        <div className="px-3 py-2.5 space-y-1 text-sm leading-snug">
          <div className="grid grid-cols-[95px_1fr] sm:grid-cols-[130px_1fr] items-center">
            <span className="text-[#cfa032]">Device</span>
            <span className="text-[#f6c445] truncate">
              Bubble Memory ({online ? 'Local :4880' : 'Offline Cache'})
            </span>
          </div>
          <div className="grid grid-cols-[95px_1fr] sm:grid-cols-[130px_1fr] items-center">
            <span className="text-[#cfa032]">Subject</span>
            <span className="text-[#f6c445] truncate">
              Programs / {view.toUpperCase()} ({tracksCount} files)
            </span>
          </div>
          <div className="grid grid-cols-[95px_1fr] sm:grid-cols-[130px_1fr] items-center py-0.5">
            <span className="text-[#cfa032]">Title</span>
            <button
              type="button"
              onClick={() => (currentTrack ? togglePlayPause() : onPlayRandom?.())}
              title="Haz clic para ejecutar / pausar programa de audio"
              className="grid-bevel-box text-left px-2 py-0.5 text-[#f6c445] truncate cursor-pointer flex items-center justify-between gap-2 group"
            >
              <span className="truncate">
                {currentTrack ? currentTrack.title : 'GRiD 80 — Click to Run Random'}
                <span className="inline-block w-2 h-3.5 bg-[#f6c445] ml-1.5 align-middle animate-pulse" />
              </span>
              <span className="text-xs uppercase shrink-0 opacity-85 group-hover:opacity-100">
                {isPlaying ? 'Run' : 'Exec'}
              </span>
            </button>
          </div>
          <div className="grid grid-cols-[95px_1fr] sm:grid-cols-[130px_1fr] items-center">
            <span className="text-[#cfa032]">Kind</span>
            <span className="text-[#f6c445] truncate">
              {currentTrack
                ? `${currentTrack.artist} · ${formatDuration(currentTime)} / ${formatDuration(
                    duration
                  )}`
                : 'PCM Audio Font · Ready'}
            </span>
          </div>
        </div>

        {/* Interactive 1987 Vector Amber Vertex & Edge Scope */}
        <BubbleMemoryCanvas isPlaying={isPlaying} />

        {/* Bottom Solid Amber Prompt Bar */}
        <div className="bg-[#e8b532] text-[#080601] px-3 py-1 text-center text-xs sm:text-sm leading-tight font-semibold flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5">
          <span>Select a file and confirm</span>
          <span>·</span>
          <button
            type="button"
            onClick={() => onPlayRandom?.()}
            className="underline font-bold cursor-pointer hover:opacity-80 bg-transparent border-0 p-0 text-[#080601]"
          >
            Or click CODE-RUN for random track
          </button>
        </div>
      </section>
    );
  }

  if (musicTheme === 'dark') {
    return (
      <NoirDeck
        tracksCount={tracksCount}
        albumsCount={albumsCount}
        likedCount={likedCount}
        onPlayRandom={onPlayRandom}
      />
    );
  }
  if (musicTheme === 'light') {
    return (
      <FolieDeck tracksCount={tracksCount} albumsCount={albumsCount} likedCount={likedCount} />
    );
  }
  if (musicTheme === 'midnight') {
    return (
      <NeonDeck
        tracksCount={tracksCount}
        albumsCount={albumsCount}
        likedCount={likedCount}
        onPlayRandom={onPlayRandom}
      />
    );
  }
  if (musicTheme === 'nerv') {
    return <NervDeck tracksCount={tracksCount} albumsCount={albumsCount} onPlayRandom={onPlayRandom} />;
  }

  return null;
}

/* ==================== INTERACTIVE SKIN QUICK-SWITCHER PILLS ==================== */

export const MUSIC_SKINS = HUB_SKINS;

export function SkinSelectorStrip({ musicTheme, onSelectTheme }) {
  const customActive =
    typeof musicTheme === 'string' && musicTheme.startsWith('custom:')
      ? getCustomSkins().find((c) => c.id === musicTheme.slice(7))
      : null;
  const skinsToShow = customActive
    ? [
        ...HUB_SKINS,
        {
          id: musicTheme,
          label: customActive.name || 'Custom',
          swatch: customActive.bg || '#141a26',
          ring: customActive.accent || '#ff7a00'
        }
      ]
    : HUB_SKINS;

  return (
    <div
      className="flex items-center gap-1 pt-1.5 pb-0.5 px-1 overflow-x-auto no-scrollbar"
      role="radiogroup"
      aria-label="Seleccionar skin visual"
    >
      {skinsToShow.map((s) => {
        const active = musicTheme === s.id;
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onSelectTheme(s.id)}
            title={`Skin: ${s.label}`}
            className={`group inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-bold border transition-all shrink-0 cursor-pointer ${
              active
                ? 'bg-[#ffdc73] border-[#1c1c19] text-[#1c1c19] scale-[1.03]'
                : 'bg-[#f6f3ee] border-[#1c1c19]/30 text-[#5c5a53] hover:text-[#1c1c19] hover:border-[#1c1c19]'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0 border"
              style={{ backgroundColor: s.swatch, borderColor: s.ring }}
            />
            <span>{s.label}</span>
          </button>
        );
      })}
    </div>
  );
}
