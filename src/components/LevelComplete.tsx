import React from 'react';
import { ArrowRight, Home, Trophy } from 'lucide-react';
import { DIALOGUES, LEVELS } from '../game/GameConfig';

interface LevelCompleteProps {
  level: number;
  timeSec: number;
  onNextLevel: () => void;
  onMainMenu: () => void;
}

export const LevelComplete: React.FC<LevelCompleteProps> = ({
  level,
  timeSec,
  onNextLevel,
  onMainMenu,
}) => {
  const isFinalLevel = level >= LEVELS.length;

  return (
    <div className="overlay-screen">
      <div className="overlay-card victory-card">
        <div className="victory-stage">
          <img
            src="/assets/harsha-sticker.png"
            alt="Harsha running free"
            className="victory-harsha-side"
          />
          <div className="victory-face-frame">
            <img
              src="/assets/harsha-escape-2.png"
              alt="Harsha escaped smiling"
              className="victory-face-img"
            />
          </div>
          <img
            src="/assets/harsha-escape.png"
            alt="Harsha second celebration portrait"
            className="victory-dog-defeat"
            style={{ borderColor: '#facc15', filter: 'none' }}
          />
        </div>

        <h2 className="victory-telugu">{DIALOGUES.levelComplete}</h2>
        <p style={{ color: '#e2e8f0', fontWeight: 700, marginBottom: 12 }}>
          {isFinalLevel
            ? '🏆 MAALA KUKKA – GRAND ESCAPE CHAMPION!'
            : `Level ${level} Completed!`}
        </p>

        <div className="victory-stats">
          <div className="stat-box">
            <div className="label">Level</div>
            <div className="val">{level} / 10</div>
          </div>
          <div className="stat-box">
            <div className="label">Time Taken</div>
            <div className="val">{timeSec}s</div>
          </div>
        </div>

        <div className="overlay-btn-row">
          {!isFinalLevel ? (
            <button type="button" className="btn btn-gold" onClick={onNextLevel}>
              NEXT LEVEL <ArrowRight size={18} />
            </button>
          ) : (
            <button type="button" className="btn btn-gold" onClick={onNextLevel}>
              <Trophy size={18} /> PLAY AGAIN (L1)
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onMainMenu}>
            <Home size={18} /> MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
