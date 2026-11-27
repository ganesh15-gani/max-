import React from 'react';
import { RotateCcw, Home } from 'lucide-react';
import { DIALOGUES } from '../game/GameConfig';

interface GameOverProps {
  level: number;
  timeSec: number;
  onTryAgain: () => void;
  onMainMenu: () => void;
}

export const GameOver: React.FC<GameOverProps> = ({
  level,
  timeSec,
  onTryAgain,
  onMainMenu,
}) => {
  return (
    <div className="overlay-screen">
      <div className="overlay-card caught-card">
        <div className="harsha-caught-stage">
          <span className="caught-sweat-emoji" aria-hidden="true">
            💦
          </span>
          <div className="harsha-face-frame">
            <img
              src="/assets/harsha-face.png"
              alt="Harsha caught reaction"
              className="harsha-face-img"
            />
            <div className="harsha-mouth-fx" aria-hidden="true" />
          </div>
          <img
            src="/assets/dog.png"
            alt="Maala Kukka smiling"
            className="caught-dog-peek"
          />
        </div>

        <h2 className="caught-telugu-big">{DIALOGUES.caughtBig}</h2>
        <p className="caught-telugu-sub">{DIALOGUES.caughtSub}</p>
        <div className="caught-voice-caption">
          🔊 &ldquo;{DIALOGUES.caughtVoice}&rdquo; • Level {level} • {timeSec}s
        </div>

        <div className="overlay-btn-row">
          <button type="button" className="btn btn-danger" onClick={onTryAgain}>
            <RotateCcw size={18} /> TRY AGAIN
          </button>
          <button type="button" className="btn btn-secondary" onClick={onMainMenu}>
            <Home size={18} /> MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
