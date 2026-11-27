import { useCallback, useEffect, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { MainMenu } from './components/MainMenu';
import { GameHUD } from './components/GameHUD';
import { GameOver } from './components/GameOver';
import { LevelComplete } from './components/LevelComplete';
import type {
  DialogueEvent,
  GameScene,
  GameSceneCallbacks,
  HudSnapshot,
} from './game/GameScene';
import { LEVELS } from './game/GameConfig';
import { soundManager } from './game/SoundManager';

type ScreenState = 'menu' | 'playing' | 'caught' | 'levelComplete';

export function App() {
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [currentLevel, setCurrentLevel] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [dialogue, setDialogue] = useState<DialogueEvent | null>(null);
  const [resultTime, setResultTime] = useState<number>(0);
  const [engineReady, setEngineReady] = useState<boolean>(false);

  const phaserMountRef = useRef<HTMLDivElement | null>(null);
  const phaserGameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<GameScene | null>(null);
  const dialogueTimeoutRef = useRef<number | null>(null);

  // Prefetch Phaser chunk while user is on the Main Menu for instant Play startup
  useEffect(() => {
    if (screen === 'menu') {
      const timer = window.setTimeout(() => {
        void import('phaser');
        void import('./game/GameScene');
      }, 400);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [screen]);

  const destroyPhaser = useCallback(() => {
    soundManager.stopMusic();
    if (phaserGameRef.current) {
      phaserGameRef.current.destroy(true);
      phaserGameRef.current = null;
      sceneRef.current = null;
    }
    setEngineReady(false);
  }, []);

  const launchLevel = useCallback((levelNum: number) => {
    // Blur focused buttons so WASD/Arrows immediately drive gameplay
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundManager.unlock();
    setCurrentLevel(levelNum);
    setPaused(false);
    setDialogue(null);
    setHud(null);
    setScreen('playing');

    if (sceneRef.current && phaserGameRef.current) {
      sceneRef.current.restartLevel(levelNum);
    }
  }, []);

  // Mount Phaser lazily when entering 'playing', keep alive during overlays, destroy on 'menu'
  useEffect(() => {
    if (screen === 'menu') {
      destroyPhaser();
      return;
    }

    if (phaserGameRef.current || !phaserMountRef.current) return;

    let cancelled = false;

    const mountEngine = async () => {
      const [{ default: PhaserLib }, { GameScene: GameSceneClass }] =
        await Promise.all([import('phaser'), import('./game/GameScene')]);

      if (cancelled || !phaserMountRef.current || phaserGameRef.current) {
        return;
      }

      const callbacks: GameSceneCallbacks = {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onDialogue: (evt) => {
          setDialogue(evt);
          if (dialogueTimeoutRef.current !== null) {
            window.clearTimeout(dialogueTimeoutRef.current);
          }
          dialogueTimeoutRef.current = window.setTimeout(
            () => {
              setDialogue(null);
            },
            evt.speaker === 'church' ? 4200 : 2800
          );
        },
        onCaught: (lvl, elapsedSec) => {
          setCurrentLevel(lvl);
          setResultTime(elapsedSec);
          setScreen('caught');
        },
        onLevelComplete: (lvl, elapsedSec) => {
          setCurrentLevel(lvl);
          setResultTime(elapsedSec);
          setScreen('levelComplete');
        },
      };

      const scene = new GameSceneClass();
      sceneRef.current = scene;

      const game = new PhaserLib.Game({
        type: PhaserLib.CANVAS,
        parent: phaserMountRef.current,
        width: window.innerWidth,
        height: window.innerHeight,
        backgroundColor: '#070912',
        scale: {
          mode: PhaserLib.Scale.RESIZE,
          autoCenter: PhaserLib.Scale.CENTER_BOTH,
        },
        render: {
          antialias: true,
          pixelArt: false,
        },
        scene: [],
      });

      game.scene.add('GameScene', scene, true, {
        level: currentLevel,
        callbacks,
      });

      phaserGameRef.current = game;
      setEngineReady(true);
    };

    void mountEngine();

    return () => {
      cancelled = true;
    };
  }, [screen, currentLevel, destroyPhaser]);

  useEffect(() => {
    return () => {
      destroyPhaser();
      if (dialogueTimeoutRef.current !== null) {
        window.clearTimeout(dialogueTimeoutRef.current);
      }
    };
  }, [destroyPhaser]);

  const handleToggleSound = useCallback(() => {
    setMuted((prev) => {
      const nextMuted = !prev;
      soundManager.setMuted(nextMuted);
      if (!nextMuted && screen === 'playing' && !paused) {
        soundManager.unlock();
        soundManager.startMusic();
      }
      return nextMuted;
    });
  }, [screen, paused]);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const nextPaused = !prev;
      sceneRef.current?.setPaused(nextPaused);
      return nextPaused;
    });
  }, []);

  const handleMainMenu = useCallback(() => {
    setPaused(false);
    setDialogue(null);
    setScreen('menu');
  }, []);

  const handleTryAgain = useCallback(() => {
    launchLevel(currentLevel);
  }, [launchLevel, currentLevel]);

  const handleNextLevel = useCallback(() => {
    const next = currentLevel >= LEVELS.length ? 1 : currentLevel + 1;
    launchLevel(next);
  }, [launchLevel, currentLevel]);

  const handleTouchDir = useCallback((dx: number, dy: number) => {
    sceneRef.current?.setTouchDirection(dx, dy);
  }, []);

  if (screen === 'menu') {
    return (
      <MainMenu
        muted={muted}
        onToggleSound={handleToggleSound}
        onStartLevel={launchLevel}
      />
    );
  }

  return (
    <div className="game-shell">
      <div ref={phaserMountRef} className="phaser-mount" />

      {!engineReady && screen === 'playing' && (
        <div className="overlay-screen" style={{ zIndex: 30 }}>
          <div className="overlay-card" style={{ maxWidth: 320 }}>
            <p style={{ fontWeight: 800, color: '#facc15', fontSize: '1.1rem' }}>
              🐕 Loading Level {currentLevel}...
            </p>
          </div>
        </div>
      )}

      {screen === 'playing' && (
        <GameHUD
          hud={hud}
          dialogue={dialogue}
          muted={muted}
          paused={paused}
          onToggleMute={handleToggleSound}
          onTogglePause={handleTogglePause}
          onMainMenu={handleMainMenu}
          onRestart={handleTryAgain}
          onTouchDir={handleTouchDir}
        />
      )}

      {screen === 'caught' && (
        <GameOver
          level={currentLevel}
          timeSec={resultTime}
          onTryAgain={handleTryAgain}
          onMainMenu={handleMainMenu}
        />
      )}

      {screen === 'levelComplete' && (
        <LevelComplete
          level={currentLevel}
          timeSec={resultTime}
          onNextLevel={handleNextLevel}
          onMainMenu={handleMainMenu}
        />
      )}
    </div>
  );
}

export default App;
