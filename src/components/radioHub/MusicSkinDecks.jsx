import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMusicPlayer } from './MusicPlayerContext';
import { formatDuration } from './musicUtils';

/* ==================== BRAND ICONS (one bespoke SVG per skin) ==================== */

export function NoirSkinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="miter" className={className} aria-hidden="true">
      <path d="M1.8 2.5H14.2V10.5H8.6L5 14V10.5H1.8Z" />
      <path d="M4.5 5.2H11.5M4.5 7.8H9" strokeWidth="1.3" />
    </svg>
  );
}

export function FolieSkinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1" className={className} aria-hidden="true">
      <path d="M8 1.5L14 4.8V11.2L8 14.5L2 11.2V4.8Z" />
      <path d="M2 4.8L8 8.1L14 4.8M8 8.1V14.5" />
      <path d="M8 14.5L14 4.8" stroke="#e10600" strokeWidth="1.4" />
    </svg>
  );
}

export function NeonSkinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" style={{ filter: 'drop-shadow(0 0 2px currentColor)' }}>
      <path d="M9.4 1.5L3.6 9H8L6.8 14.5L12.4 7H8Z" />
    </svg>
  );
}

export function NervSkinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="miter" className={className} aria-hidden="true">
      <path d="M8 1.2L13.8 4.6V11.4L8 14.8L2.2 11.4V4.6Z" />
      <path d="M8 4.2C10.6 4.4 11.6 6.4 11 8.8C9.6 8.6 8.4 7.6 8 4.2ZM8 4.2C5.4 4.4 4.4 6.4 5 8.8" strokeWidth="1.1" />
      <path d="M8 8V12" strokeWidth="1.1" />
    </svg>
  );
}

/* ==================== SHARED HELPERS ==================== */

function useCanvasLoop(canvasRef, draw, deps) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let rafId = null;
    let frame = 0;
    const tick = () => {
      frame += 1;
      draw(ctx, canvas.width, canvas.height, frame);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function toCanvasPoint(e, cw, ch) {
  const rect = e.currentTarget.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (cw / rect.width),
    y: (e.clientY - rect.top) * (ch / rect.height)
  };
}

/* ==================== 1. NOIR (dark) — black & white comic ==================== */

function NoirCityCanvas({ isPlaying, flashTick }) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: -999, y: -999, active: false });
  const flashRef = useRef(0);
  const dropsRef = useRef(
    Array.from({ length: 110 }, () => ({
      x: Math.random() * 520,
      y: Math.random() * 140,
      l: 6 + Math.random() * 12,
      s: 3.5 + Math.random() * 5
    }))
  );
  const city = useMemo(() => {
    const out = [];
    let x = 0;
    let seed = 7;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    while (x < 480) {
      const w = 26 + Math.floor(rnd() * 34);
      const h = 34 + Math.floor(rnd() * 60);
      const wins = [];
      for (let wx = 5; wx < w - 5; wx += 8) {
        for (let wy = 7; wy < h - 6; wy += 10) {
          wins.push({ x: wx, y: wy, on: rnd() > 0.62, t: Math.floor(rnd() * 400) });
        }
      }
      out.push({ x, w, h, wins });
      x += w + 2;
    }
    return out;
  }, []);

  useEffect(() => {
    if (flashTick > 0) flashRef.current = 1;
  }, [flashTick]);

  useCanvasLoop(
    canvasRef,
    (ctx, w, h, frame) => {
      if (Math.random() < 0.0018) flashRef.current = 1;
      flashRef.current *= 0.9;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#303030');
      sky.addColorStop(1, '#0b0b0b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Moon with comic ink ring
      ctx.fillStyle = '#f4f4ef';
      ctx.beginPath();
      ctx.arc(w - 56, 28, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Skyline
      city.forEach((b) => {
        const by = h - b.h;
        ctx.fillStyle = '#000';
        ctx.fillRect(b.x, by, b.w, b.h);
        ctx.strokeStyle = '#6a6a6a';
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x + 0.5, by + 0.5, b.w - 1, b.h);
        b.wins.forEach((wn) => {
          if ((frame + wn.t) % 400 === 0) wn.on = Math.random() > 0.5;
          if (wn.on) {
            ctx.fillStyle = '#f4f4ef';
            ctx.fillRect(b.x + wn.x, by + wn.y, 4, 5);
          }
        });
      });

      // Rain
      const speed = isPlaying ? 1.5 : 1;
      ctx.strokeStyle = 'rgba(244,244,239,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      dropsRef.current.forEach((d) => {
        d.y += d.s * speed;
        d.x -= 1.6 * speed;
        if (d.y > h) {
          d.y = -10;
          d.x = Math.random() * (w + 40);
        }
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 2, d.y + d.l);
      });
      ctx.stroke();

      // Flashlight cone follows the mouse
      if (mouseRef.current.active) {
        const g = ctx.createRadialGradient(mouseRef.current.x, mouseRef.current.y, 4, mouseRef.current.x, mouseRef.current.y, 74);
        g.addColorStop(0, 'rgba(255,255,255,0.4)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Lightning flash
      if (flashRef.current > 0.02) {
        ctx.fillStyle = `rgba(255,255,255,${(flashRef.current * 0.5).toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
      }
    },
    [isPlaying, city]
  );

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={132}
      className="absolute inset-0 w-full h-full block"
      onMouseMove={(e) => {
        mouseRef.current = { ...toCanvasPoint(e, 480, 132), active: true };
      }}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
    />
  );
}

export function NoirDeck({ tracksCount, albumsCount, likedCount, onPlayRandom }) {
  const { currentTrack, isPlaying, togglePlayPause } = useMusicPlayer();
  const [pop, setPop] = useState(null);
  const [flashTick, setFlashTick] = useState(0);

  const fire = (text) => {
    setPop({ text, key: Date.now() });
    setFlashTick((t) => t + 1);
    window.setTimeout(() => setPop(null), 900);
  };

  return (
    <section className="noir-deck mx-3 sm:mx-6 mt-3 mb-2 select-none skin-panel-enter">
      <div className="grid grid-cols-1 md:grid-cols-[1.7fr_1fr] gap-3">
        {/* Panel 1: the city */}
        <div className="noir-panel noir-tilt-a relative overflow-hidden h-[132px]">
          <NoirCityCanvas isPlaying={isPlaying} flashTick={flashTick} />
          <div className="noir-halftone pointer-events-none absolute inset-0" />
          <div className="noir-blinds pointer-events-none absolute inset-0" />
          <span className="noir-caption absolute top-2 left-2">
            {isPlaying ? 'THE MUSIC NEVER STOPS...' : 'THE CITY HOLDS ITS BREATH...'}
          </span>
          <h2 className="noir-title pointer-events-none absolute bottom-1 left-3">MI MÚSICA</h2>
          {pop && (
            <span key={pop.key} className="noir-pop pointer-events-none absolute right-5 top-4">
              {pop.text}
            </span>
          )}
        </div>

        {/* Panel 2: dialogue + controls */}
        <div className="flex flex-col gap-2.5">
          <div className="noir-bubble noir-tilt-b">
            <p className="noir-bubble-text">
              {currentTrack ? `“${currentTrack.title}”` : '“Nobody’s playing tonight, pal.”'}
            </p>
            <p className="noir-bubble-sub">
              {currentTrack ? `— ${currentTrack.artist}` : '— Hit the button.'}
            </p>
          </div>
          <div className="noir-case-box">
            CASE FILE · {tracksCount} TRACKS · {albumsCount} ALBUMS · {likedCount} FAVS
          </div>
          <button
            type="button"
            onClick={() => {
              if (currentTrack) {
                togglePlayPause();
                fire(isPlaying ? 'ZZZ...' : 'POW!');
              } else {
                onPlayRandom?.();
                fire('BAM!');
              }
            }}
            className="noir-action"
          >
            {isPlaying ? '❚❚ PAUSE THE SCENE' : '▶ ROLL THE FILM'}
          </button>
        </div>
      </div>
    </section>
  );
}

/* ==================== 2. FOLIE (light) — Tschumi, Parc de la Villette ==================== */

function FolieCube({ playing }) {
  return (
    <svg viewBox="0 0 64 64" className={`folie-cube w-[72px] h-[72px] shrink-0 ${playing ? 'is-playing' : ''}`} fill="none" strokeLinejoin="miter" aria-hidden="true">
      <polygon className="folie-p1" points="32,8 56,20 32,32 8,20" fill="#e10600" stroke="#e10600" strokeWidth="1" />
      <polygon className="folie-p2" points="8,20 32,32 32,58 8,46" stroke="#111" strokeWidth="1.1" />
      <polygon className="folie-p3" points="32,32 56,20 56,46 32,58" stroke="#111" strokeWidth="1.1" />
      <polyline className="folie-p4" points="8,46 14,43 14,40 20,37 20,34 26,31" stroke="#e10600" strokeWidth="1.4" />
      <line className="folie-p5" x1="56" y1="20" x2="62" y2="8" stroke="#111" strokeWidth="1.1" />
      <circle className="folie-p5" cx="62" cy="8" r="2" fill="#e10600" />
      <line className="folie-p6" x1="32" y1="58" x2="56" y2="20" stroke="#e10600" strokeWidth="1.2" />
    </svg>
  );
}

function FolieGridCanvas({ progress, isPlaying }) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: -1, y: -1, active: false });
  const follies = useRef(new Map());
  const stepX = 32;
  const stepY = 28;
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const seed = ['2,1', '5,2', '8,1', '11,2', '13,1'];
    seed.forEach((k) => follies.current.set(k, performance.now() - 2000));
  }, []);

  const drawFolly = (ctx, cx, cy, s, bob) => {
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.scale(s, s);
    ctx.fillStyle = '#e10600';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(9, -4);
    ctx.lineTo(0, 1);
    ctx.lineTo(-9, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.lineTo(-9, 6);
    ctx.lineTo(0, 11);
    ctx.lineTo(0, 1);
    ctx.moveTo(0, 11);
    ctx.lineTo(9, 6);
    ctx.lineTo(9, -4);
    ctx.stroke();
    ctx.restore();
  };

  useCanvasLoop(
    canvasRef,
    (ctx, w, h, frame) => {
      ctx.fillStyle = '#fbfbf8';
      ctx.fillRect(0, 0, w, h);

      // Point grid (the "points" system)
      ctx.fillStyle = '#111';
      for (let gx = 0; gx * stepX < w; gx += 1) {
        for (let gy = 0; gy * stepY < h; gy += 1) {
          ctx.fillRect(gx * stepX + 15, gy * stepY + 14, 1.5, 1.5);
        }
      }

      // Promenade line ("lines" system), revealed with playback progress
      const reach = Math.max(0.04, progressRef.current) * w;
      ctx.strokeStyle = '#e10600';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      let lastY = h / 2;
      for (let x = 0; x <= reach; x += 3) {
        lastY = h / 2 + Math.sin(x * 0.024) * 24 + Math.sin(x * 0.07) * 6;
        if (x === 0) ctx.moveTo(x, lastY);
        else ctx.lineTo(x, lastY);
      }
      ctx.stroke();
      const walkerX = Math.min(reach, w - 4);
      const pulse = 3 + Math.sin(frame * 0.12) * (isPlaying ? 1.6 : 0.5);
      ctx.fillStyle = '#e10600';
      ctx.beginPath();
      ctx.arc(walkerX, lastY, pulse, 0, Math.PI * 2);
      ctx.fill();

      // Follies
      const now = performance.now();
      follies.current.forEach((born, key) => {
        const [c, r] = key.split(',').map(Number);
        const age = Math.min(1, (now - born) / 320);
        const ease = 1 - Math.pow(1 - age, 3);
        const bob = isPlaying ? Math.sin(frame * 0.06 + c) * 2 : 0;
        drawFolly(ctx, c * stepX + 15.7, r * stepY + 17, 0.4 + ease * 0.6, bob);
      });

      // Mouse: axis lines + coordinates
      if (mouseRef.current.active) {
        const c = Math.round((mouseRef.current.x - 15) / stepX);
        const r = Math.round((mouseRef.current.y - 14) / stepY);
        const px = c * stepX + 15.7;
        const py = r * stepY + 14.7;
        ctx.strokeStyle = 'rgba(225,6,0,0.55)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
        ctx.stroke();
        ctx.strokeStyle = '#e10600';
        ctx.strokeRect(px - 5, py - 5, 10, 10);
        ctx.fillStyle = '#111';
        ctx.font = '10px "Space Grotesk", sans-serif';
        ctx.fillText(`x${c} · y${r}`, Math.min(px + 8, w - 52), Math.max(py - 7, 11));
      }
    },
    [isPlaying]
  );

  return (
    <div
      className="folie-grid relative w-full h-[112px] border-t border-b border-[#111] cursor-crosshair overflow-hidden"
      onMouseMove={(e) => {
        mouseRef.current = { ...toCanvasPoint(e, 480, 112), active: true };
      }}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
      onClick={(e) => {
        const p = toCanvasPoint(e, 480, 112);
        const c = Math.round((p.x - 15) / stepX);
        const r = Math.round((p.y - 14) / stepY);
        const key = `${c},${r}`;
        if (follies.current.has(key)) follies.current.delete(key);
        else follies.current.set(key, performance.now());
      }}
      title="Haz clic para construir o demoler una folie"
    >
      <canvas ref={canvasRef} width={480} height={112} className="w-full h-full block" />
    </div>
  );
}

export function FolieDeck({ tracksCount, albumsCount, likedCount }) {
  const { currentTrack, isPlaying, currentTime, duration } = useMusicPlayer();
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <section className="folie-deck mx-3 sm:mx-6 mt-3 mb-2 select-none skin-panel-enter">
      <div className="flex items-end gap-4 pb-2">
        <FolieCube playing={isPlaying} />
        <div className="min-w-0">
          <p className="folie-kicker">Parc de la Villette · Folie N°{String((tracksCount % 26) + 1).padStart(2, '0')}</p>
          <h2 className="folie-title">
            Mi Música<span className="folie-dot">.</span>
          </h2>
          <p className="folie-now truncate">
            {currentTrack ? `${currentTrack.title} — ${currentTrack.artist}` : 'Choose a point on the grid'}
          </p>
        </div>
      </div>
      <FolieGridCanvas progress={progress} isPlaying={isPlaying} />
      <div className="folie-stats grid grid-cols-4">
        {[
          ['POINTS', `${tracksCount}`],
          ['SURFACES', `${albumsCount}`],
          ['FAVORITES', `${likedCount}`],
          ['ELAPSED', formatDuration(currentTime || 0)]
        ].map(([label, val]) => (
          <div key={label} className="folie-stat">
            <p>{label}</p>
            <strong>{val}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ==================== 3. NEON (midnight) — neon tubes & synthwave floor ==================== */

function NeonWaveCanvas({ isPlaying }) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: -999, y: -999, active: false });
  const ripplesRef = useRef([]);

  useCanvasLoop(
    canvasRef,
    (ctx, w, h, frame) => {
      ctx.fillStyle = '#07040f';
      ctx.fillRect(0, 0, w, h);

      // Synthwave floor
      const horizon = h * 0.58;
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,43,214,0.35)';
      ctx.beginPath();
      for (let k = 0; k < 7; k += 1) {
        const t = ((k + (frame * (isPlaying ? 0.012 : 0.004))) % 7) / 7;
        const y = horizon + t * t * (h - horizon);
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      for (let i = -8; i <= 8; i += 1) {
        ctx.moveTo(w / 2 + i * 6, horizon);
        ctx.lineTo(w / 2 + i * 62, h);
      }
      ctx.stroke();

      // Neon sun
      ctx.fillStyle = 'rgba(255,43,214,0.18)';
      ctx.beginPath();
      ctx.arc(w / 2, horizon, 34, Math.PI, 0);
      ctx.fill();

      // Tube waves
      const tubes = [
        { c: '#ff2bd6', f: 0.021, a: 14, p: 0 },
        { c: '#19e3ff', f: 0.029, a: 11, p: 1.8 },
        { c: '#a65bff', f: 0.017, a: 17, p: 3.4 }
      ];
      tubes.forEach((t) => {
        ctx.strokeStyle = t.c;
        ctx.shadowColor = t.c;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 3) {
          const bump = mouseRef.current.active
            ? Math.exp(-Math.pow((x - mouseRef.current.x) / 40, 2)) * (mouseRef.current.y - h / 2) * 0.5
            : 0;
          const y =
            h * 0.4 +
            Math.sin(x * t.f + frame * (isPlaying ? 0.06 : 0.02) + t.p) * (isPlaying ? t.a : t.a * 0.35) +
            bump;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.shadowBlur = 0;

      // Click ripples (neon rings)
      ripplesRef.current = ripplesRef.current.filter((r) => r.r < 90);
      ripplesRef.current.forEach((r) => {
        r.r += 2.4;
        ctx.strokeStyle = `rgba(25,227,255,${(1 - r.r / 90).toFixed(2)})`;
        ctx.shadowColor = '#19e3ff';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.shadowBlur = 0;
    },
    [isPlaying]
  );

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={118}
      className="absolute inset-0 w-full h-full block cursor-crosshair"
      onMouseMove={(e) => {
        mouseRef.current = { ...toCanvasPoint(e, 480, 118), active: true };
      }}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
      onClick={(e) => {
        const p = toCanvasPoint(e, 480, 118);
        ripplesRef.current.push({ x: p.x, y: p.y, r: 4 });
      }}
    />
  );
}

export function NeonDeck({ tracksCount, albumsCount, likedCount, onPlayRandom }) {
  const { currentTrack, isPlaying, togglePlayPause } = useMusicPlayer();
  const letters = 'MI MÚSICA'.split('');

  return (
    <section className="neon-deck mx-3 sm:mx-6 mt-3 mb-2 select-none skin-panel-enter">
      <div className="neon-frame relative h-[118px] overflow-hidden">
        <NeonWaveCanvas isPlaying={isPlaying} />
        <button
          type="button"
          onClick={() => (currentTrack ? togglePlayPause() : onPlayRandom?.())}
          className="neon-sign absolute left-4 top-3"
          title="Encender / apagar el letrero"
        >
          {letters.map((ch, i) => (
            <span
              key={`${ch}-${i}`}
              className={`neon-letter ${isPlaying ? 'is-on' : ''} ${i % 4 === 1 ? 'is-buzz' : ''}`}
              style={{ animationDelay: `${((i * 0.41) % 2.3).toFixed(2)}s` }}
            >
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          ))}
        </button>
        <span className={`neon-onair absolute right-4 top-4 ${isPlaying ? 'is-on' : ''}`}>
          {isPlaying ? 'ON AIR' : 'OFF AIR'}
        </span>
        <p className="neon-track pointer-events-none absolute left-4 bottom-2 right-4 truncate">
          {currentTrack
            ? `${currentTrack.title} · ${currentTrack.artist}`
            : `${tracksCount} tracks · ${albumsCount} albums · ${likedCount} favs`}
        </p>
      </div>
    </section>
  );
}

/* ==================== 4. NERV — Evangelion command-center ==================== */

const HEX_R = 15;

function drawHex(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function snapHex(x, y) {
  const w = Math.sqrt(3) * HEX_R;
  const row = Math.round(y / (1.5 * HEX_R));
  const off = (row % 2 !== 0 ? w / 2 : 0);
  const col = Math.round((x - off) / w);
  return { x: col * w + off, y: row * 1.5 * HEX_R };
}

function NervSyncCanvas({ isPlaying }) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: -999, y: -999, active: false });
  const fieldsRef = useRef([]);

  useCanvasLoop(
    canvasRef,
    (ctx, w, h, frame) => {
      ctx.fillStyle = '#050302';
      ctx.fillRect(0, 0, w, h);

      // Honeycomb
      ctx.strokeStyle = 'rgba(255,122,0,0.16)';
      ctx.lineWidth = 1;
      const cw = Math.sqrt(3) * HEX_R;
      for (let row = 0; row * 1.5 * HEX_R < h + HEX_R; row += 1) {
        const off = row % 2 ? cw / 2 : 0;
        for (let col = 0; col * cw < w + cw; col += 1) {
          drawHex(ctx, col * cw + off, row * 1.5 * HEX_R, HEX_R - 1);
          ctx.stroke();
        }
      }

      // Hover hex
      if (mouseRef.current.active) {
        const s = snapHex(mouseRef.current.x, mouseRef.current.y);
        ctx.fillStyle = 'rgba(255,122,0,0.25)';
        ctx.strokeStyle = '#ff7a00';
        drawHex(ctx, s.x, s.y, HEX_R - 1);
        ctx.fill();
        ctx.stroke();
      }

      // A.T. Field ripples
      fieldsRef.current = fieldsRef.current.filter((f) => f.r < 110);
      fieldsRef.current.forEach((f) => {
        f.r += 2.6;
        ctx.strokeStyle = `rgba(255,154,46,${(1 - f.r / 110).toFixed(2)})`;
        ctx.lineWidth = 2;
        drawHex(ctx, f.x, f.y, f.r);
        ctx.stroke();
        drawHex(ctx, f.x, f.y, f.r * 0.62);
        ctx.stroke();
      });

      // Synchro waveform (EVA-01 green)
      const amp = isPlaying ? 24 : 7;
      ctx.strokeStyle = '#9dff3a';
      ctx.shadowColor = '#9dff3a';
      ctx.shadowBlur = 6;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const y =
          h / 2 +
          Math.sin(x * 0.045 + frame * 0.09) * amp * 0.6 +
          Math.sin(x * 0.11 - frame * 0.15) * amp * 0.28 +
          (isPlaying ? Math.sin(x * 0.33 + frame * 0.4) * 3 : 0);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#ff9a2e';
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillText('PATTERN BLUE · 青', 8, 13);
      if (fieldsRef.current.length) ctx.fillText('A.T. FIELD DEPLOYED', w - 128, h - 8);
    },
    [isPlaying]
  );

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={104}
      className="w-full h-[104px] block cursor-crosshair"
      onMouseMove={(e) => {
        mouseRef.current = { ...toCanvasPoint(e, 480, 104), active: true };
      }}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
      onClick={(e) => {
        const p = toCanvasPoint(e, 480, 104);
        fieldsRef.current.push({ x: p.x, y: p.y, r: 6 });
      }}
    />
  );
}

function MagiNode({ name, index, approved, onClick }) {
  return (
    <button type="button" onClick={onClick} className={`nerv-magi ${approved ? 'is-ok' : ''}`} title={`${name}-${index}`}>
      <svg viewBox="0 0 120 104" className="w-full h-auto" aria-hidden="true">
        <polygon
          points="30,4 90,4 116,52 90,100 30,100 4,52"
          fill={approved ? '#ff7a00' : '#080402'}
          stroke="#ff7a00"
          strokeWidth="4"
        />
        <text x="60" y="34" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fill={approved ? '#050302' : '#ff9a2e'}>
          {name}·{index}
        </text>
        <text x="60" y="68" textAnchor="middle" fontSize="26" fontFamily="Shippori Mincho B1, serif" fontWeight="800" fill={approved ? '#050302' : '#ff9a2e'}>
          {approved ? '承認' : '否決'}
        </text>
        <text x="60" y="88" textAnchor="middle" fontSize="9" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fill={approved ? '#050302' : '#ff9a2e'}>
          {approved ? 'APPROVED' : 'DENIED'}
        </text>
      </svg>
    </button>
  );
}

export function NervDeck({ tracksCount, albumsCount, onPlayRandom }) {
  const { currentTrack, isPlaying, togglePlayPause, currentTime, duration, shuffle, toggleShuffle, repeat, cycleRepeat } =
    useMusicPlayer();
  const sync = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const remaining = Math.max(0, Math.floor((duration || 0) - (currentTime || 0)));
  const hh = String(Math.floor(remaining / 3600)).padStart(2, '0');
  const mm = String(Math.floor((remaining % 3600) / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const cells = 20;
  const lit = Math.round((sync / 100) * cells);
  const votes = [isPlaying, shuffle, repeat !== 'off'].filter(Boolean).length;

  return (
    <section className="nerv-deck mx-3 sm:mx-6 mt-3 mb-2 select-none skin-panel-enter">
      {/* Header strip */}
      <div className="nerv-head grid grid-cols-[auto_1fr_auto] items-stretch gap-3">
        <div className="nerv-brand flex items-center gap-2">
          <NervSkinIcon className="w-9 h-9" />
          <div className="leading-none">
            <p className="nerv-wordmark">NERV</p>
            <p className="nerv-tiny">特務機関ネルフ</p>
          </div>
        </div>
        <div className="nerv-time text-center">
          <p className="nerv-tiny">ACTIVATION TIME</p>
          <p className="nerv-clock">
            {hh}:{mm}:{ss}
          </p>
        </div>
        <div className="nerv-sync text-right">
          <p className="nerv-tiny">SYNC RATE</p>
          <p className="nerv-sync-num">{sync.toFixed(1)}%</p>
        </div>
      </div>

      {/* Sync cells */}
      <div className="nerv-cells grid gap-[3px] my-2" style={{ gridTemplateColumns: `repeat(${cells}, 1fr)` }}>
        {Array.from({ length: cells }).map((_, i) => (
          <span key={i} className={i < lit ? 'is-lit' : ''} />
        ))}
      </div>

      {/* Warning banner */}
      <div className={`nerv-warning ${isPlaying ? 'is-sync' : ''}`}>
        <span>
          {isPlaying ? 'LCL SYNCHRONIZATION · 同期中' : 'STANDBY · 待機中 · WARNING'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-3 mt-2">
        <div className="nerv-graph">
          <NervSyncCanvas isPlaying={isPlaying} />
        </div>
        <div>
          <div className="grid grid-cols-3 gap-2">
            <MagiNode
              name="MELCHIOR"
              index={1}
              approved={isPlaying}
              onClick={() => (currentTrack ? togglePlayPause() : onPlayRandom?.())}
            />
            <MagiNode name="BALTHASAR" index={2} approved={shuffle} onClick={toggleShuffle} />
            <MagiNode name="CASPER" index={3} approved={repeat !== 'off'} onClick={cycleRepeat} />
          </div>
          <p className="nerv-verdict mt-1.5">
            MAGI SYSTEM · {votes}-{3 - votes} {votes === 3 ? 'UNANIMOUS' : 'SPLIT DECISION'}
          </p>
        </div>
      </div>

      <p className="nerv-line mt-2 truncate">
        PILOT: {currentTrack ? `${currentTrack.artist} / ${currentTrack.title}` : 'NO ENTRY PLUG INSERTED'} · {tracksCount} TRK · {albumsCount} ALB
      </p>
    </section>
  );
}
