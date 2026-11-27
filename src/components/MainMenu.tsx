import React, { useState } from 'react';
import { HelpCircle, Play, Volume2, VolumeX, Map } from 'lucide-react';
import { LEVELS } from '../game/GameConfig';

interface MainMenuProps {
  muted: boolean;
  onToggleSound: () => void;
  onStartLevel: (level: number) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  muted,
  onToggleSound,
  onStartLevel,
}) => {
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  return (
    <div className="menu-screen">
      <div className="menu-dog-backdrop" aria-hidden="true">
        <img src="/assets/dog.png" alt="" className="menu-dog-tile pos-1" />
        <img src="/assets/dog.png" alt="" className="menu-dog-tile pos-2" />
        <img src="/assets/dog.png" alt="" className="menu-dog-tile pos-3" />
        <img src="/assets/dog.png" alt="" className="menu-dog-tile pos-4" />
      </div>

      <div className="menu-card">
        <div className="menu-hero">
          <div className="menu-title-block">
            <div className="menu-badge">🔥 TELUGU COMEDY MAZE CHASE</div>
            <h1 className="menu-title">MAALA KUKKA 🐕</h1>
            <div className="menu-subtitle-main">THE GREAT ESCAPE</div>
            <p className="menu-tagline">
              &ldquo;Harsha escape avuthada? Leka Maala Kukka ki dorikipothada?&rdquo;
            </p>
          </div>

          <div className="menu-characters-preview">
            <div className="preview-harsha-wrap">
              <img
                src="/assets/harsha-sticker.png"
                alt="Harsha character"
                className="preview-harsha-img"
              />
            </div>
            <div className="preview-dog-wrap">
              <img
                src="/assets/dog.png"
                alt="Maala Kukka"
                className="preview-dog-img"
              />
            </div>
          </div>
        </div>

        <div className="menu-actions">
          <button
            type="button"
            className="btn btn-play"
            onClick={() => onStartLevel(1)}
          >
            <Play size={20} fill="currentColor" /> PLAY GAME (LEVEL 1)
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowHowToPlay(true)}
          >
            <HelpCircle size={18} /> HOW TO PLAY
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onToggleSound}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            {muted ? 'SOUND: OFF' : 'SOUND: ON'}
          </button>
        </div>

        <div className="level-grid-section">
          <div className="level-grid-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Map size={16} /> LEVEL SELECTION (10 LEVELS)
            </span>
            <span style={{ color: '#facc15', fontSize: '0.78rem' }}>
              Click any level to jump in!
            </span>
          </div>
          <div className="level-grid">
            {LEVELS.map((lvl) => (
              <button
                key={lvl.level}
                type="button"
                className="level-tile"
                onClick={() => onStartLevel(lvl.level)}
                title={`${lvl.name} - ${lvl.teluguTagline}`}
              >
                <span className="level-tile-num">L{lvl.level}</span>
                <span className="level-tile-name">{lvl.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {showHowToPlay && (
        <div className="modal-backdrop" onClick={() => setShowHowToPlay(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2>HOW TO PLAY 🏃‍♂️💨</h2>
            <ul className="howto-list">
              <li>
                <strong>Controls:</strong> Use <strong>W A S D</strong> or{' '}
                <strong>Arrow Keys</strong> on desktop, or <strong>Swipe Up / Down / Left / Right</strong> on mobile!
              </li>
              <li>
                <strong>Goal:</strong> Reach the glowing green <strong>EXIT 🚪</strong>{' '}
                before Maala Kukka catches you!
              </li>
              <li>
                <strong>⛪ Special Church:</strong> Visit the Church inside the maze to
                discover the secret Telugu origin of Maala Kukka!
              </li>
              <li>
                <strong>Power-Ups:</strong> Grab <strong>⚡ Run Fast</strong>,{' '}
                <strong>🧊 Dog Freeze</strong> (5s), <strong>👻 Invisible Mode</strong>,
                and <strong>🚀 Speed Boost</strong> to outsmart the dog!
              </li>
            </ul>
            <button
              type="button"
              className="btn btn-gold"
              style={{ width: '100%' }}
              onClick={() => setShowHowToPlay(false)}
            >
              GOT IT – LET&apos;S RUN!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
