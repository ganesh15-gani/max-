import { PowerUpType } from './GameConfig';

export type VoiceClipKey = 'caught' | 'church' | 'chase' | 'chase2' | 'chase3' | 'escape';

const VOICE_CLIP_PATHS: Record<VoiceClipKey, string> = {
  caught: '/assets/sounds/caught.mp3',
  church: '/assets/sounds/church.mp3',
  chase: '/assets/sounds/chase.mp3',
  chase2: '/assets/sounds/chase2.mp3',
  chase3: '/assets/sounds/chase3.mp3',
  escape: '/assets/sounds/escape.mp3',
};

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private musicIntensity = 0; // 0..1 based on dog proximity
  private musicStep = 0;
  private lastFootstepAt = 0;
  private lastBarkAt = 0;
  private lastHeartbeatAt = 0;
  private duckUntilMs = 0;
  private voiceAudios = new Map<VoiceClipKey, HTMLAudioElement>();
  private activeVoice: HTMLAudioElement | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    this.preloadVoices();
  }

  private preloadVoices(): void {
    if (typeof Audio === 'undefined') return;
    (Object.keys(VOICE_CLIP_PATHS) as VoiceClipKey[]).forEach((key) => {
      if (!this.voiceAudios.has(key)) {
        const audio = new Audio(VOICE_CLIP_PATHS[key]);
        audio.preload = 'auto';
        audio.volume = 0.95;
        this.voiceAudios.set(key, audio);
      }
    });
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
      if (this.activeVoice) {
        this.activeVoice.pause();
        this.activeVoice.currentTime = 0;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicIntensity(intensity: number): void {
    this.musicIntensity = Math.max(0, Math.min(1, intensity));
  }

  public startMusic(): void {
    if (this.muted || this.musicTimer !== null) return;
    this.ensureContext();
    const tick = () => {
      if (this.muted) {
        this.musicTimer = null;
        return;
      }
      this.playMusicBeat();
      // Tempo accelerates from 300ms down to 145ms as Maala Kukka gets dangerously close
      const intervalMs = Math.round(300 - this.musicIntensity * 155);
      this.musicTimer = window.setTimeout(tick, intervalMs);
    };
    this.musicTimer = window.setTimeout(tick, 180);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bassNotes = [110, 110, 130.81, 146.83, 110, 164.81, 146.83, 130.81];
    const urgentNotes = [220, 246.94, 261.63, 293.66, 329.63, 293.66, 261.63, 246.94];
    const idx = this.musicStep % bassNotes.length;
    this.musicStep++;

    // Funky chase bassline
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = this.musicIntensity > 0.55 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(bassNotes[idx], now);

    const duckMultiplier = performance.now() < this.duckUntilMs ? 0.22 : 1;
    const vol = (0.045 + this.musicIntensity * 0.035) * duckMultiplier;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    // Extra tension lead note when dog is near
    if (this.musicIntensity > 0.4 && this.musicStep % 2 === 0) {
      const lead = ctx.createOscillator();
      const leadGain = ctx.createGain();
      lead.type = 'square';
      lead.frequency.setValueAtTime(urgentNotes[idx] * (1 + this.musicIntensity * 0.12), now);
      leadGain.gain.setValueAtTime(0.025 * this.musicIntensity * duckMultiplier, now);
      leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      lead.connect(leadGain);
      leadGain.connect(ctx.destination);
      lead.start(now);
      lead.stop(now + 0.1);
    }
  }

  public playHeartbeat(intensity: number): void {
    const nowMs = performance.now();
    const gap = 680 - intensity * 260;
    if (nowMs - this.lastHeartbeatAt < gap) return;
    this.lastHeartbeatAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const thump = (delay: number, peak: number) => {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(68, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.11);
      g.gain.setValueAtTime(peak, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    };
    const vol = 0.08 + intensity * 0.1;
    thump(0, vol);
    thump(0.14, vol * 0.72);
  }

  public playFootstep(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastFootstepAt < 175) return;
    this.lastFootstepAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175 + Math.random() * 45, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.045);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playBark(urgent = false): void {
    const nowMs = performance.now();
    const minGap = urgent ? 650 : 1400;
    if (nowMs - this.lastBarkAt < minGap) return;
    this.lastBarkAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const doSingleBark = (offsetSec: number, pitchBase: number) => {
      const t = ctx.currentTime + offsetSec;
      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(pitchBase, t);
      osc.frequency.exponentialRampToValueAtTime(pitchBase * 1.45, t + 0.035);
      osc.frequency.exponentialRampToValueAtTime(pitchBase * 0.58, t + 0.14);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(34, t);
      modGain.gain.setValueAtTime(45, t);
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(urgent ? 0.18 : 0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      mod.start(t);
      osc.stop(t + 0.16);
      mod.stop(t + 0.16);
    };

    doSingleBark(0, urgent ? 330 : 280);
    doSingleBark(0.18, urgent ? 390 : 320);
  }

  public playChurchSound(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Funny church bells + dramatic comedy organ chord
    const bells = [
      { freq: 659.25, delay: 0, dur: 0.7 },
      { freq: 523.25, delay: 0.22, dur: 0.75 },
      { freq: 587.33, delay: 0.44, dur: 0.85 },
    ];
    for (const b of bells) {
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      over.type = 'triangle';
      osc.frequency.setValueAtTime(b.freq, now + b.delay);
      over.frequency.setValueAtTime(b.freq * 2.01, now + b.delay);

      gain.gain.setValueAtTime(0.16, now + b.delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + b.delay + b.dur);

      osc.connect(gain);
      over.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + b.delay);
      over.start(now + b.delay);
      osc.stop(now + b.delay + b.dur);
      over.stop(now + b.delay + b.dur);
    }
  }

  public playPowerUp(type: PowerUpType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes =
      type === 'DOG_FREEZE'
        ? [880, 1046.5, 1318.5]
        : type === 'INVISIBLE'
        ? [523.25, 659.25, 783.99, 1046.5]
        : [440, 554.37, 659.25, 880];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playCatchSound(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Cartoon dramatic horn + slide whistle drop
    const horn = ctx.createOscillator();
    const hornGain = ctx.createGain();
    horn.type = 'sawtooth';
    horn.frequency.setValueAtTime(340, now);
    horn.frequency.exponentialRampToValueAtTime(85, now + 0.65);
    hornGain.gain.setValueAtTime(0.22, now);
    hornGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    horn.connect(hornGain);
    hornGain.connect(ctx.destination);
    horn.start(now);
    horn.stop(now + 0.72);

    // Comedy "wah-wah-waaah" notes
    const wah = [293.66, 277.18, 261.63, 246.94];
    wah.forEach((f, i) => {
      const t = now + 0.28 + i * 0.18;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      if (i === 3) {
        o.frequency.linearRampToValueAtTime(f * 0.85, t + 0.38);
      }
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (i === 3 ? 0.42 : 0.16));
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.44);
    });
  }

  public playLevelComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, i) => {
      const t = now + i * 0.1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (i === 3 ? 0.45 : 0.15));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  /**
   * Plays pre-generated real Telugu voice audio clip, falling back to speechSynthesis if needed.
   */
  public playVoiceClip(
    key: VoiceClipKey,
    teluguFallback: string,
    romanizedFallback?: string
  ): void {
    if (this.muted || typeof window === 'undefined') return;
    this.preloadVoices();
    this.duckUntilMs = performance.now() + 4200;

    if (this.activeVoice) {
      this.activeVoice.pause();
      this.activeVoice.currentTime = 0;
    }

    const audio = this.voiceAudios.get(key) ?? new Audio(VOICE_CLIP_PATHS[key]);
    audio.currentTime = 0;
    audio.volume = 1.0;
    this.activeVoice = audio;

    audio.play().catch(() => {
      this.speakTelugu(teluguFallback, romanizedFallback);
    });
  }

  /**
   * Speaks Telugu dialogue using Web Speech API if available, with graceful fallback.
   */
  public speakTelugu(teluguText: string, romanizedFallback?: string): boolean {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const voices = synth.getVoices();
      const teluguVoice = voices.find(
        (v) => v.lang.toLowerCase().startsWith('te') || v.name.toLowerCase().includes('telugu')
      );

      if (teluguVoice) {
        const utter = new SpeechSynthesisUtterance(teluguText);
        utter.voice = teluguVoice;
        utter.lang = teluguVoice.lang || 'te-IN';
        utter.rate = 1.02;
        utter.pitch = 1.08;
        synth.speak(utter);
        return true;
      }

      // Fallback: if no Telugu voice is installed on OS, speak expressive Indian-English/phonetic line if supplied
      if (romanizedFallback) {
        const fallbackVoice =
          voices.find((v) => v.lang.toLowerCase().includes('in')) || voices[0] || null;
        const utter = new SpeechSynthesisUtterance(romanizedFallback);
        if (fallbackVoice) utter.voice = fallbackVoice;
        utter.rate = 1.05;
        utter.pitch = 1.12;
        synth.speak(utter);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

export const soundManager = new SoundManager();
