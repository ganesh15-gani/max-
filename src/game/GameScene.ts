import Phaser from 'phaser';
import {
  DIALOGUES,
  LevelConfig,
  TILE_SIZE,
  getLevelConfig,
} from './GameConfig';
import { GeneratedMaze, GridPoint, generateMaze } from './MazeGenerator';
import { ActivePowerUps, Player } from './Player';
import { DogAI } from './DogAI';
import { Church } from './Church';
import { POWERUP_INFO, PowerUpManager } from './PowerUps';
import { circleOverlap } from './CollisionSystem';
import { soundManager } from './SoundManager';

export interface MinimapSnapshot {
  cols: number;
  rows: number;
  grid: number[][];
  player: { x: number; y: number };
  dog: { x: number; y: number };
  exit: GridPoint;
  church: GridPoint;
}

export interface HudSnapshot {
  level: number;
  levelName: string;
  teluguTagline: string;
  elapsedSec: number;
  distanceTiles: number;
  dangerLevel: number; // 0..1
  activePowerUps: ActivePowerUps;
  dogFrozenSec: number;
  churchVisited: boolean;
  minimap: MinimapSnapshot;
}

export interface DialogueEvent {
  text: string;
  speaker: 'dog' | 'church' | 'harsha' | 'powerup';
  id: number;
}

export interface GameSceneCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onDialogue: (dialogue: DialogueEvent) => void;
  onCaught: (level: number, elapsedSec: number) => void;
  onLevelComplete: (level: number, elapsedSec: number) => void;
}

export class GameScene extends Phaser.Scene {
  private levelNumber = 1;
  private levelConfig!: LevelConfig;
  private maze!: GeneratedMaze;
  private player!: Player;
  private dog!: DogAI;
  private church!: Church;
  private powerUpManager!: PowerUpManager;
  private callbacks!: GameSceneCallbacks;

  private playerContainer!: Phaser.GameObjects.Container;
  private playerSprite!: Phaser.GameObjects.Image;
  private playerAura!: Phaser.GameObjects.Arc;
  private dogContainer!: Phaser.GameObjects.Container;
  private dogSprite!: Phaser.GameObjects.Image;
  private dogFreezeOverlay!: Phaser.GameObjects.Container;
  private dogQuestionBadge!: Phaser.GameObjects.Text;
  private dogAlertBadge!: Phaser.GameObjects.Text;
  private exitContainer!: Phaser.GameObjects.Container;
  private churchContainer!: Phaser.GameObjects.Container;
  private powerUpSprites = new Map<string, Phaser.GameObjects.Container>();
  private worldBubble: Phaser.GameObjects.Container | null = null;

  private keysPressed = new Set<string>();
  private touchDir = { x: 0, y: 0 };
  private isPaused = false;
  private isFinished = false;
  private elapsedMs = 0;
  private hudSyncTimer = 0;
  private chaseDialogueTimer = 2200;
  private chaseCount = 0;
  private dialogueSeq = 0;
  private animClock = 0;
  private lastShakeAt = 0;
  private lastDustAt = 0;

  private keyDownHandler = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      this.keysPressed.add(k);
    }
  };

  private keyUpHandler = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private blurHandler = () => {
    this.keysPressed.clear();
  };

  private orientationHandler = () => {
    window.setTimeout(() => this.updateCameraZoom(), 120);
  };

  constructor() {
    super({ key: 'GameScene' });
  }

  public init(data: { level: number; callbacks: GameSceneCallbacks }): void {
    this.levelNumber = data.level || 1;
    this.callbacks = data.callbacks;
    this.levelConfig = getLevelConfig(this.levelNumber);
    this.isPaused = false;
    this.isFinished = false;
    this.elapsedMs = 0;
    this.hudSyncTimer = 0;
    this.chaseDialogueTimer = 2200;
    this.chaseCount = 0;
    this.touchDir = { x: 0, y: 0 };
    this.keysPressed.clear();
    this.powerUpSprites.clear();
    this.worldBubble = null;
  }

  public preload(): void {
    if (!this.textures.exists('harsha-sticker')) {
      this.load.image('harsha-sticker', '/assets/harsha-sticker.png');
    }
    if (!this.textures.exists('maala-dog')) {
      this.load.image('maala-dog', '/assets/dog.png');
    }
    if (!this.textures.exists('harsha-face')) {
      this.load.image('harsha-face', '/assets/harsha-face.png');
    }
  }

  public create(): void {
    this.maze = generateMaze(this.levelConfig);
    this.player = new Player(this.maze.start, this.levelConfig.playerSpeed);
    this.dog = new DogAI(
      this.maze.dogSpawn,
      this.levelConfig.dogSpeed,
      this.levelConfig.repathMs
    );
    this.church = new Church(this.maze.church);
    this.powerUpManager = new PowerUpManager(this.maze.powerUps);

    const worldWidth = this.maze.cols * TILE_SIZE;
    const worldHeight = this.maze.rows * TILE_SIZE;

    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.setBackgroundColor('#090b14');

    this.drawMazeTiles();
    this.createChurchVisual();
    this.createExitVisual();
    this.createPowerUpVisuals();
    this.createDogVisual();
    this.createPlayerVisual();

    // Smart camera zoom: keep maze legible and responsive across desktop/mobile
    this.updateCameraZoom();
    this.cameras.main.startFollow(this.playerContainer, true, 0.16, 0.16);

    // Attach keyboard & viewport resize listeners cleanly
    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    window.addEventListener('blur', this.blurHandler);
    window.addEventListener('orientationchange', this.orientationHandler);
    this.scale.on('resize', this.updateCameraZoom, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', this.keyDownHandler);
      window.removeEventListener('keyup', this.keyUpHandler);
      window.removeEventListener('blur', this.blurHandler);
      window.removeEventListener('orientationchange', this.orientationHandler);
      this.scale.off('resize', this.updateCameraZoom, this);
      soundManager.stopMusic();
    });

    soundManager.unlock();
    soundManager.setMusicIntensity(0.15);
    soundManager.startMusic();

    this.emitHud();
    this.triggerDialogue(
      `లెవెల్ ${this.levelNumber}: ${this.levelConfig.teluguTagline}`,
      'harsha'
    );
  }

  private updateCameraZoom = (): void => {
    const w = this.scale.width;
    const h = this.scale.height;
    const worldW = this.maze.cols * TILE_SIZE;
    const worldH = this.maze.rows * TILE_SIZE;

    let zoom: number;
    if (w < 600) {
      // Mobile: show ~8.5-10.5 tiles so sprites stay crisp and corridors readable
      const targetZoom = Math.min(w / (TILE_SIZE * 8.5), h / (TILE_SIZE * 10.5));
      zoom = Phaser.Math.Clamp(targetZoom, 0.7, 1.08);
      this.cameras.main.setFollowOffset(0, -24);
    } else if (w < 1024) {
      // Tablet: balanced view of ~13-14 tiles
      const targetZoom = Math.min(w / (TILE_SIZE * 13.5), h / (TILE_SIZE * 10.5));
      zoom = Phaser.Math.Clamp(targetZoom, 0.85, 1.25);
      this.cameras.main.setFollowOffset(0, -10);
    } else {
      // Laptop / Desktop / 4K: fit maze comfortably without stretching sprites
      const fitZoom = Math.min((w * 0.92) / worldW, (h * 0.88) / worldH);
      zoom = Phaser.Math.Clamp(fitZoom, 0.92, 1.38);
      this.cameras.main.setFollowOffset(0, 0);
    }
    this.cameras.main.setZoom(zoom);
  };

  private drawMazeTiles(): void {
    const g = this.add.graphics();
    const { primary, highlight, floorA, floorB } = this.levelConfig.wallTheme;

    for (let r = 0; r < this.maze.rows; r++) {
      for (let c = 0; c < this.maze.cols; c++) {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const cell = this.maze.grid[r][c];

        if (cell === 0) {
          // Floor checkerboard
          const isEven = (r + c) % 2 === 0;
          g.fillStyle(isEven ? floorA : floorB, 1);
          g.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          g.lineStyle(1, 0xffffff, 0.03);
          g.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
        } else if (cell === 1) {
          // Maze wall block with subtle 3D top bevel
          g.fillStyle(0x070912, 1);
          g.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          g.fillStyle(primary, 1);
          g.fillRoundedRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 7);
          g.fillStyle(highlight, 0.35);
          g.fillRoundedRect(x + 4, y + 4, TILE_SIZE - 8, 10, 4);
          g.lineStyle(1.5, highlight, 0.45);
          g.strokeRoundedRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 7);
        } else {
          // Special obstacle block (wooden/stone barricade)
          g.fillStyle(floorA, 1);
          g.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          g.fillStyle(0x7c4a21, 1);
          g.fillRoundedRect(x + 5, y + 5, TILE_SIZE - 10, TILE_SIZE - 10, 8);
          g.lineStyle(2, 0xd97706, 0.85);
          g.strokeRoundedRect(x + 5, y + 5, TILE_SIZE - 10, TILE_SIZE - 10, 8);
          g.lineStyle(2, 0x451a03, 0.9);
          g.lineBetween(x + 10, y + 10, x + TILE_SIZE - 10, y + TILE_SIZE - 10);
          g.lineBetween(x + TILE_SIZE - 10, y + 10, x + 10, y + TILE_SIZE - 10);
        }
      }
    }
  }

  private createChurchVisual(): void {
    const cx = this.church.x;
    const cy = this.church.y;
    this.churchContainer = this.add.container(cx, cy);

    // Warm sanctuary floor glow
    const halo = this.add.circle(0, 0, TILE_SIZE * 0.62, 0xfef08a, 0.16);
    halo.setStrokeStyle(2, 0xfacc15, 0.55);

    const g = this.add.graphics();
    // Church body
    g.fillStyle(0xf8fafc, 1);
    g.fillRoundedRect(-18, -6, 36, 26, 4);
    g.lineStyle(2, 0xcbd5e1, 1);
    g.strokeRoundedRect(-18, -6, 36, 26, 4);

    // Roof
    g.fillStyle(0xdc2626, 1);
    g.fillTriangle(-22, -6, 0, -24, 22, -6);

    // Cross on steeple
    g.fillStyle(0xfacc15, 1);
    g.fillRect(-2, -32, 4, 12);
    g.fillRect(-6, -28, 12, 4);

    // Arched door
    g.fillStyle(0x78350f, 1);
    g.fillRoundedRect(-6, 4, 12, 16, { tl: 6, tr: 6, bl: 0, br: 0 });

    // Stained glass dot
    g.fillStyle(0x38bdf8, 1);
    g.fillCircle(0, -11, 3.5);

    const label = this.add
      .text(0, 26, '⛪ CHURCH', {
        fontFamily: 'Outfit, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#1e1b4bcc',
        padding: { x: 4, y: 1 },
      })
      .setOrigin(0.5);

    this.churchContainer.add([halo, g, label]);
    this.tweens.add({
      targets: halo,
      scale: 1.15,
      alpha: 0.28,
      duration: 900,
      yoyo: true,
      repeat: -1,
    });
  }

  private createExitVisual(): void {
    const ex = this.maze.exit.col * TILE_SIZE + TILE_SIZE / 2;
    const ey = this.maze.exit.row * TILE_SIZE + TILE_SIZE / 2;
    this.exitContainer = this.add.container(ex, ey);

    const outerGlow = this.add.circle(0, 0, TILE_SIZE * 0.52, 0x22c55e, 0.22);
    outerGlow.setStrokeStyle(2.5, 0x4ade80, 0.9);

    const innerPortal = this.add.circle(0, 0, 15, 0x16a34a, 0.85);
    innerPortal.setStrokeStyle(2, 0xbbf7d0, 1);

    const label = this.add
      .text(0, -26, 'EXIT 🚪', {
        fontFamily: 'Bungee, Outfit, sans-serif',
        fontSize: '11px',
        color: '#86efac',
        backgroundColor: '#052e16dd',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5);

    this.exitContainer.add([outerGlow, innerPortal, label]);

    this.tweens.add({
      targets: outerGlow,
      scale: 1.25,
      alpha: 0.42,
      duration: 750,
      yoyo: true,
      repeat: -1,
    });
    this.tweens.add({
      targets: label,
      y: -30,
      duration: 650,
      yoyo: true,
      repeat: -1,
    });
  }

  private createPowerUpVisuals(): void {
    for (const item of this.powerUpManager.items) {
      const info = POWERUP_INFO[item.type];
      const container = this.add.container(item.x, item.y);

      const glow = this.add.circle(0, 0, 17, info.color, 0.25);
      glow.setStrokeStyle(2, info.color, 0.9);

      const icon = this.add
        .text(0, 0, info.emoji, { fontSize: '19px' })
        .setOrigin(0.5);

      container.add([glow, icon]);
      this.tweens.add({
        targets: container,
        y: item.y - 4,
        duration: 850,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.powerUpSprites.set(item.id, container);
    }
  }

  private createPlayerVisual(): void {
    this.playerContainer = this.add.container(this.player.x, this.player.y);
    this.playerContainer.setDepth(20);

    const shadow = this.add.ellipse(0, 17, 26, 10, 0x000000, 0.45);
    this.playerAura = this.add.circle(0, 0, 22, 0x38bdf8, 0);
    this.playerAura.setStrokeStyle(2, 0x38bdf8, 0);

    this.playerSprite = this.add.image(0, -3, 'harsha-sticker');
    // harsha-sticker.png is tall sticker (88x267); scale to fit tile cleanly while keeping crisp silhouette
    const scale = 46 / this.playerSprite.height;
    this.playerSprite.setScale(scale);

    const tag = this.add
      .text(0, -31, 'HARSHA', {
        fontFamily: 'Outfit, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#0284c7cc',
        padding: { x: 4, y: 1 },
      })
      .setOrigin(0.5);

    this.playerContainer.add([shadow, this.playerAura, this.playerSprite, tag]);
  }

  private createDogVisual(): void {
    this.dogContainer = this.add.container(this.dog.x, this.dog.y);
    this.dogContainer.setDepth(21);

    const shadow = this.add.ellipse(0, 18, 30, 11, 0x000000, 0.5);
    const dangerRing = this.add.circle(0, 0, 23, 0xef4444, 0.22);
    dangerRing.setStrokeStyle(2.5, 0xf87171, 0.9);

    // Create a clean circular badge texture from dog.png so Maala Kukka's funny teeth pop clearly
    const dogTextureKey = 'maala-dog-badge';
    if (!this.textures.exists(dogTextureKey)) {
      const srcImg = this.textures.get('maala-dog').getSourceImage() as HTMLImageElement;
      const size = 96;
      const canvasTex = this.textures.createCanvas(dogTextureKey, size, size);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(srcImg, 0, 0, size, size);
        ctx.restore();
        canvasTex.refresh();
      }
    }

    this.dogSprite = this.add.image(
      0,
      0,
      this.textures.exists(dogTextureKey) ? dogTextureKey : 'maala-dog'
    );
    this.dogSprite.setDisplaySize(40, 40);

    const frameRing = this.add.circle(0, 0, 20);
    frameRing.setStrokeStyle(2.5, 0xfbbf24, 1);

    const label = this.add
      .text(0, -29, 'MAALA KUKKA 🐕', {
        fontFamily: 'Outfit, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#991b1bdd',
        padding: { x: 4, y: 1 },
      })
      .setOrigin(0.5);

    // Frozen overlay
    this.dogFreezeOverlay = this.add.container(0, 0);
    const iceBox = this.add.circle(0, 0, 23, 0x67e8f9, 0.45);
    iceBox.setStrokeStyle(2, 0xe0f2fe, 1);
    const iceText = this.add.text(0, 0, '🧊', { fontSize: '20px' }).setOrigin(0.5);
    this.dogFreezeOverlay.add([iceBox, iceText]);
    this.dogFreezeOverlay.setVisible(false);

    this.dogQuestionBadge = this.add
      .text(18, -18, '❓', { fontSize: '16px' })
      .setOrigin(0.5)
      .setVisible(false);

    this.dogAlertBadge = this.add
      .text(-19, -20, '❗', { fontSize: '16px' })
      .setOrigin(0.5)
      .setVisible(false);

    this.dogContainer.add([
      shadow,
      dangerRing,
      this.dogSprite,
      frameRing,
      label,
      this.dogFreezeOverlay,
      this.dogQuestionBadge,
      this.dogAlertBadge,
    ]);
  }

  public setTouchDirection(dx: number, dy: number): void {
    this.touchDir.x = dx;
    this.touchDir.y = dy;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      soundManager.stopMusic();
      this.keysPressed.clear();
    } else if (!this.isFinished) {
      soundManager.startMusic();
    }
  }

  public restartLevel(level: number): void {
    this.scene.restart({ level, callbacks: this.callbacks });
  }

  private getInputDirection(): { x: number; y: number } {
    let dx = this.touchDir.x;
    let dy = this.touchDir.y;

    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) dx -= 1;
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) dx += 1;
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) dy -= 1;
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) dy += 1;

    return {
      x: Phaser.Math.Clamp(dx, -1, 1),
      y: Phaser.Math.Clamp(dy, -1, 1),
    };
  }

  public update(_time: number, delta: number): void {
    if (this.isPaused || this.isFinished) return;

    const dtMs = Math.min(delta, 50);
    this.elapsedMs += dtMs;
    this.animClock += dtMs / 1000;

    // 1. Update Harsha
    const input = this.getInputDirection();
    this.player.update(dtMs, this.maze.grid, input.x, input.y);
    this.playerContainer.setPosition(this.player.x, this.player.y);

    if (this.player.isMoving) {
      soundManager.playFootstep();
      this.playerSprite.setAngle(Math.sin(this.animClock * 18) * 7);
      this.playerSprite.setY(-3 - Math.abs(Math.sin(this.animClock * 18)) * 4);
      if (this.elapsedMs - this.lastDustAt > 110) {
        this.lastDustAt = this.elapsedMs;
        const boostColor =
          this.player.activePowerUps.SPEED_BOOST > 0
            ? 0xfacc15
            : this.player.activePowerUps.RUN_FAST > 0
            ? 0x38bdf8
            : 0x94a3b8;
        this.spawnDust(this.player.x, this.player.y + 15, boostColor);
        if (this.dog.frozenRemaining <= 0) {
          this.spawnDust(this.dog.x, this.dog.y + 16, 0xf87171);
        }
      }
    } else {
      this.playerSprite.setAngle(0);
      this.playerSprite.setY(-3);
    }
    this.playerSprite.setFlipX(this.player.facingX < 0);

    // Visual aura for active power-ups
    if (this.player.isInvisible()) {
      this.playerSprite.setAlpha(0.38);
      this.playerAura.setFillStyle(0xc084fc, 0.22);
      this.playerAura.setStrokeStyle(2, 0xc084fc, 0.8);
    } else if (this.player.activePowerUps.SPEED_BOOST > 0) {
      this.playerSprite.setAlpha(1);
      this.playerAura.setFillStyle(0xfacc15, 0.25);
      this.playerAura.setStrokeStyle(2.5, 0xfacc15, 0.9);
    } else if (this.player.activePowerUps.RUN_FAST > 0) {
      this.playerSprite.setAlpha(1);
      this.playerAura.setFillStyle(0x38bdf8, 0.22);
      this.playerAura.setStrokeStyle(2, 0x38bdf8, 0.85);
    } else {
      this.playerSprite.setAlpha(1);
      this.playerAura.setFillStyle(0x38bdf8, 0);
      this.playerAura.setStrokeStyle(2, 0x38bdf8, 0);
    }

    // 2. Update Maala Kukka AI
    this.dog.update(
      dtMs,
      this.maze.grid,
      this.player.x,
      this.player.y,
      this.player.isInvisible()
    );
    this.dogContainer.setPosition(this.dog.x, this.dog.y);
    this.dogSprite.setFlipX(this.dog.facingX < 0);

    if (this.dog.frozenRemaining > 0) {
      this.dogFreezeOverlay.setVisible(true);
      this.dogSprite.setAngle(Math.sin(this.animClock * 35) * 3);
    } else {
      this.dogFreezeOverlay.setVisible(false);
      this.dogSprite.setAngle(Math.sin(this.animClock * 15) * 6);
    }
    this.dogQuestionBadge.setVisible(this.dog.isConfused && this.dog.frozenRemaining <= 0);
    this.dogAlertBadge.setVisible(this.dog.isSpotted && this.dog.frozenRemaining <= 0);

    if (this.worldBubble) {
      this.worldBubble.setPosition(this.dog.x, this.dog.y - 54);
    }

    // 3. Church interaction
    this.church.update(dtMs);
    const churchDialogue = this.church.checkEntry(
      this.player.x,
      this.player.y,
      this.player.radius
    );
    if (churchDialogue) {
      soundManager.playChurchSound();
      soundManager.playVoiceClip(
        'church',
        churchDialogue,
        'Harsha! Maala Kukka ee church nunche thechaaru!'
      );
      this.triggerDialogue(churchDialogue, 'church');
      this.cameras.main.flash(260, 254, 240, 138, false);
    }

    // 4. Power-up pickups
    const picked = this.powerUpManager.checkPickup(
      this.player.x,
      this.player.y,
      this.player.radius
    );
    if (picked) {
      const info = POWERUP_INFO[picked.type];
      soundManager.playPowerUp(picked.type);
      if (picked.type === 'DOG_FREEZE') {
        this.dog.freeze(info.durationSec);
        this.player.activatePowerUp('DOG_FREEZE', info.durationSec);
      } else {
        this.player.activatePowerUp(picked.type, info.durationSec);
      }
      const sprite = this.powerUpSprites.get(picked.id);
      if (sprite) {
        sprite.destroy();
        this.powerUpSprites.delete(picked.id);
      }
      this.triggerDialogue(`${info.emoji} ${info.teluguLabel}`, 'powerup');
    }

    // 5. Distance, Danger, Barking, Screen Shake, Music Intensity
    const distPx = Math.hypot(this.player.x - this.dog.x, this.player.y - this.dog.y);
    const distTiles = distPx / TILE_SIZE;
    const dangerLevel =
      this.dog.frozenRemaining > 0 || this.player.isInvisible()
        ? 0
        : Phaser.Math.Clamp(1 - (distTiles - 1.2) / 4.5, 0, 1);

    soundManager.setMusicIntensity(0.15 + dangerLevel * 0.85);

    if (dangerLevel > 0.35) {
      soundManager.playBark(dangerLevel > 0.72);
      if (dangerLevel > 0.55) {
        soundManager.playHeartbeat(dangerLevel);
      }
      if (dangerLevel > 0.68 && this.elapsedMs - this.lastShakeAt > 480) {
        this.lastShakeAt = this.elapsedMs;
        this.cameras.main.shake(120, 0.0045 * dangerLevel);
      }
    }

    // Random funny Telugu chase dialogues (prioritize real recorded chase.mp3 on first callout and close chases)
    this.chaseDialogueTimer -= dtMs;
    if (this.chaseDialogueTimer <= 0) {
      this.chaseDialogueTimer = 4800 + Math.random() * 2800;
      if (this.dog.frozenRemaining <= 0 && !this.player.isInvisible()) {
        const line =
          this.chaseCount === 0 || (this.dog.isSpotted && Math.random() < 0.7)
            ? DIALOGUES.chase[0]
            : DIALOGUES.chase[Math.floor(Math.random() * DIALOGUES.chase.length)];
        this.chaseCount++;
        this.showWorldDogBubble(line);
        this.triggerDialogue(line, 'dog');
        if (line === DIALOGUES.chase[0]) {
          soundManager.playVoiceClip('chase', line, 'Pattukunta raa Harsha!');
        } else {
          if (Math.random() < 0.55) {
            soundManager.playBark(dangerLevel > 0.5);
          }
          if (line === DIALOGUES.chase[1]) {
            soundManager.playVoiceClip('chase2', line, 'Ekkadiki paaripothav ra!');
          } else if (line === DIALOGUES.chase[2]) {
            soundManager.playVoiceClip('chase3', line, 'Maala Kukka vachesthondi!');
          }
        }
      }
    }

    // 6. Catch Detection!
    if (
      this.dog.frozenRemaining <= 0 &&
      !this.player.isInvisible() &&
      circleOverlap(
        this.player.x,
        this.player.y,
        this.player.radius - 2,
        this.dog.x,
        this.dog.y,
        this.dog.radius - 2
      )
    ) {
      this.handleCaught();
      return;
    }

    // 7. Exit Detection!
    const exitX = this.maze.exit.col * TILE_SIZE + TILE_SIZE / 2;
    const exitY = this.maze.exit.row * TILE_SIZE + TILE_SIZE / 2;
    if (circleOverlap(this.player.x, this.player.y, this.player.radius, exitX, exitY, 19)) {
      this.handleLevelComplete();
      return;
    }

    // 8. Periodic HUD sync
    this.hudSyncTimer += dtMs;
    if (this.hudSyncTimer >= 100) {
      this.hudSyncTimer = 0;
      this.emitHud(distTiles, dangerLevel);
    }
  }

  private spawnDust(x: number, y: number, color: number): void {
    const puff = this.add.circle(
      x + (Math.random() - 0.5) * 10,
      y + (Math.random() - 0.5) * 6,
      4 + Math.random() * 3,
      color,
      0.45
    );
    puff.setDepth(10);
    this.tweens.add({
      targets: puff,
      scale: 1.7,
      alpha: 0,
      duration: 280,
      onComplete: () => puff.destroy(),
    });
  }

  private handleCaught(): void {
    this.isFinished = true;
    soundManager.stopMusic();
    soundManager.playCatchSound();
    soundManager.playVoiceClip(
      'caught',
      DIALOGUES.caughtVoice,
      'Dorikipoyaa raa Maala Kukka ki!'
    );

    this.cameras.main.shake(380, 0.02);
    this.cameras.main.flash(220, 239, 68, 68);
    this.playerSprite.setAngle(-18);

    const elapsedSec = Math.round((this.elapsedMs / 1000) * 10) / 10;
    this.time.delayedCall(380, () => {
      this.callbacks.onCaught(this.levelNumber, elapsedSec);
    });
  }

  private handleLevelComplete(): void {
    this.isFinished = true;
    soundManager.stopMusic();
    soundManager.playVoiceClip(
      'escape',
      DIALOGUES.levelComplete,
      'Abbaa! Ee saari thappinchukunna!'
    );
    this.cameras.main.flash(300, 74, 222, 128);

    const elapsedSec = Math.round((this.elapsedMs / 1000) * 10) / 10;
    this.time.delayedCall(320, () => {
      this.callbacks.onLevelComplete(this.levelNumber, elapsedSec);
    });
  }

  private showWorldDogBubble(text: string): void {
    if (this.worldBubble) {
      this.worldBubble.destroy();
      this.worldBubble = null;
    }
    const container = this.add.container(this.dog.x, this.dog.y - 54);
    container.setDepth(50);

    const label = this.add
      .text(0, 0, text, {
        fontFamily: '"Noto Sans Telugu", Outfit, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#111827',
        backgroundColor: '#fef08a',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5);

    container.add(label);
    this.worldBubble = container;

    this.time.delayedCall(2300, () => {
      if (this.worldBubble === container) {
        container.destroy();
        this.worldBubble = null;
      }
    });
  }

  private triggerDialogue(
    text: string,
    speaker: DialogueEvent['speaker']
  ): void {
    this.dialogueSeq++;
    this.callbacks.onDialogue({
      text,
      speaker,
      id: this.dialogueSeq,
    });
  }

  private emitHud(distTiles?: number, dangerLevel?: number): void {
    const dTiles =
      distTiles ??
      Math.hypot(this.player.x - this.dog.x, this.player.y - this.dog.y) / TILE_SIZE;
    const danger =
      dangerLevel ??
      (this.dog.frozenRemaining > 0 || this.player.isInvisible()
        ? 0
        : Phaser.Math.Clamp(1 - (dTiles - 1.2) / 4.5, 0, 1));

    this.callbacks.onHudUpdate({
      level: this.levelNumber,
      levelName: this.levelConfig.name,
      teluguTagline: this.levelConfig.teluguTagline,
      elapsedSec: Math.floor(this.elapsedMs / 1000),
      distanceTiles: Math.round(dTiles * 10) / 10,
      dangerLevel: danger,
      activePowerUps: { ...this.player.activePowerUps },
      dogFrozenSec: Math.ceil(this.dog.frozenRemaining),
      churchVisited: this.church.visitedCount > 0,
      minimap: {
        cols: this.maze.cols,
        rows: this.maze.rows,
        grid: this.maze.grid,
        player: {
          x: this.player.x / TILE_SIZE,
          y: this.player.y / TILE_SIZE,
        },
        dog: {
          x: this.dog.x / TILE_SIZE,
          y: this.dog.y / TILE_SIZE,
        },
        exit: this.maze.exit,
        church: this.maze.church,
      },
    });
  }
}
