import React, { useEffect, useRef } from 'react';
import { Pause, Play, Volume2, VolumeX, Home } from 'lucide-react';
import { DialogueEvent, HudSnapshot } from '../game/GameScene';
import { POWERUP_INFO } from '../game/PowerUps';
import { PowerUpType } from '../game/GameConfig';

interface GameHUDProps {
  hud: HudSnapshot | null;
  dialogue: DialogueEvent | null;
  muted: boolean;
  paused: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onMainMenu: () => void;
  onRestart: () => void;
  onTouchDir: (dx: number, dy: number) => void;
}

function formatTimer(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  dialogue,
  muted,
  paused,
  onToggleMute,
  onTogglePause,
  onMainMenu,
  onRestart,
  onTouchDir,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas || !hud) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { cols, rows, grid, player, dog, exit, church } = hud.minimap;
    const isSmall = window.innerWidth < 600;
    const maxW = isSmall ? 76 : 116;
    const maxH = isSmall ? 58 : 86;
    const cellPx = Math.max(2, Math.floor(Math.min(maxW / cols, maxH / rows)));
    canvas.width = cols * cellPx;
    canvas.height = rows * cellPx;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = grid[r][c] === 0 ? '#111827' : '#3b4d8f';
        ctx.fillRect(c * cellPx, r * cellPx, cellPx, cellPx);
      }
    }

    // Church (gold)
    ctx.fillStyle = '#facc15';
    ctx.fillRect(church.col * cellPx, church.row * cellPx, cellPx, cellPx);

    // Exit (bright green)
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(exit.col * cellPx, exit.row * cellPx, cellPx, cellPx);

    // Dog (red dot)
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(dog.x * cellPx, dog.y * cellPx, Math.max(2.5, cellPx * 0.55), 0, Math.PI * 2);
    ctx.fill();

    // Harsha (cyan dot)
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(
      player.x * cellPx,
      player.y * cellPx,
      Math.max(2.5, cellPx * 0.55),
      0,
      Math.PI * 2
    );
    ctx.fill();
  }, [hud]);

  const activePowerUpList = hud
    ? (Object.keys(hud.activePowerUps) as PowerUpType[]).filter(
        (k) => hud.activePowerUps[k] > 0
      )
    : [];

  const danger = hud?.dangerLevel ?? 0;

  return (
    <>
      {danger > 0.3 && (
        <div
          className="danger-vignette"
          style={{ opacity: Math.min(0.95, danger) }}
        />
      )}

      <div className="hud-top">
        <div className="hud-panel">
          <div className="hud-pill" style={{ color: '#facc15' }}>
            LVL {hud?.level ?? 1}/10
          </div>
          <div className="hud-pill">⏱ {formatTimer(hud?.elapsedSec ?? 0)}</div>
          <div className={`hud-pill ${danger > 0.55 ? 'danger' : ''}`}>
            🐕 {hud ? `${hud.distanceTiles.toFixed(1)} tiles` : '--'}
            {danger > 0.55 ? ' ⚠️ NEAR!' : ''}
          </div>
          <button
            type="button"
            className="hud-icon-btn"
            onClick={onTogglePause}
            aria-label={paused ? 'Resume' : 'Pause'}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
            <span className="hud-btn-label">{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            className="hud-icon-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>

        <div className="hud-right-col">
          <div className="minimap-box">
            <div className="minimap-label">
              <span className="minimap-label-full">MINIMAP (🔵 You 🔴 Dog 🟢 Exit)</span>
              <span className="minimap-label-short">🔵 🔴 🟢</span>
            </div>
            <canvas ref={minimapRef} style={{ display: 'block', borderRadius: 6 }} />
          </div>
        </div>
      </div>

      {dialogue && (
        <div key={dialogue.id} className={`dialogue-toast ${dialogue.speaker}`}>
          {dialogue.text}
        </div>
      )}

      {activePowerUpList.length > 0 && (
        <div className="hud-powerups">
          {activePowerUpList.map((type) => {
            const info = POWERUP_INFO[type];
            const sec = Math.ceil(hud!.activePowerUps[type]);
            return (
              <div
                key={type}
                className="powerup-chip"
                style={{ borderColor: info.cssColor, color: info.cssColor }}
              >
                <span>{info.emoji}</span>
                <span>{info.label}</span>
                <span style={{ color: '#ffffff' }}>{sec}s</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile / Touch Directional Pad */}
      <div className="mobile-dpad" aria-label="Directional Controls">
        <div />
        <button
          type="button"
          className="dpad-btn"
          onPointerDown={() => onTouchDir(0, -1)}
          onPointerUp={() => onTouchDir(0, 0)}
          onPointerLeave={() => onTouchDir(0, 0)}
          onPointerCancel={() => onTouchDir(0, 0)}
          aria-label="Move Up"
        >
          ▲
        </button>
        <div />
        <button
          type="button"
          className="dpad-btn"
          onPointerDown={() => onTouchDir(-1, 0)}
          onPointerUp={() => onTouchDir(0, 0)}
          onPointerLeave={() => onTouchDir(0, 0)}
          onPointerCancel={() => onTouchDir(0, 0)}
          aria-label="Move Left"
        >
          ◀
        </button>
        <div
          className="dpad-btn"
          style={{ opacity: 0.45, fontSize: '0.7rem', pointerEvents: 'none' }}
        >
          WASD
        </div>
        <button
          type="button"
          className="dpad-btn"
          onPointerDown={() => onTouchDir(1, 0)}
          onPointerUp={() => onTouchDir(0, 0)}
          onPointerLeave={() => onTouchDir(0, 0)}
          onPointerCancel={() => onTouchDir(0, 0)}
          aria-label="Move Right"
        >
          ▶
        </button>
        <div />
        <button
          type="button"
          className="dpad-btn"
          onPointerDown={() => onTouchDir(0, 1)}
          onPointerUp={() => onTouchDir(0, 0)}
          onPointerLeave={() => onTouchDir(0, 0)}
          onPointerCancel={() => onTouchDir(0, 0)}
          aria-label="Move Down"
        >
          ▼
        </button>
        <div />
      </div>

      {paused && (
        <div className="overlay-screen">
          <div className="overlay-card">
            <h2
              style={{
                fontFamily: 'Bungee, sans-serif',
                fontSize: '1.6rem',
                color: '#facc15',
                marginBottom: 8,
              }}
            >
              GAME PAUSED ⏸️
            </h2>
            <p style={{ color: '#cbd5e1', marginBottom: 18 }}>
              Maala Kukka is waiting outside the corner...
            </p>
            <div className="overlay-btn-row">
              <button type="button" className="btn btn-play" style={{ gridColumn: 'unset' }} onClick={onTogglePause}>
                <Play size={18} /> RESUME
              </button>
              <button type="button" className="btn btn-gold" onClick={onRestart}>
                RESTART LEVEL
              </button>
              <button type="button" className="btn btn-secondary" onClick={onMainMenu}>
                <Home size={18} /> MAIN MENU
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
