// Sistema de Audio WebAudio procedural estilo N64 / Rareware (Banjo / Conker)
class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.isMuted = false;
    this.musicRunning = false;
    this.currentTrack = 'jungle'; // 'jungle' | 'industrial' | 'boss' | 'victory' | 'gameover'
    this.nextNoteTime = 0;
    this.step = 0;
    this.bpm = 120;
    this.timerId = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (this.musicElement?.paused && !this.isMuted && window.__game?.state !== 'start') {
        this.musicElement.play().catch(() => {});
      }
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.5;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.35;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.7;
    this.sfxGain.connect(this.masterGain);

    this.startMusic();
  }

  toggleMute() {
    if (!this.ctx) this.init();
    this.isMuted = !this.isMuted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.isMuted ? 0 : 0.5;
    }
    return this.isMuted;
  }

  // SFX: Pausa retro estilo N64
  playPause(isPausing = true) {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    if (isPausing) {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(880, now + 0.07);
    } else {
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(520, now + 0.07);
    }

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.17);
  }

  // SFX: Selección y navegación de menú retro estilo N64
  playMenuSelect() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain || this.masterGain);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  playMenuHover() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.sfxGain || this.masterGain);

    osc.start(now);
    osc.stop(now + 0.06);
  }

  // SFX: Salto con muelle / boing estilo Conker
  playJump(powerRatio = 0.5) {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    const startFreq = 140 + powerRatio * 80;
    const endFreq = 380 + powerRatio * 260;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.16);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.23);
  }

  // SFX: Aterrizaje
  playLand() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.1);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.11);
  }

  // SFX: Chapuzón en el agua del río (Splooosh!)
  playWaterSplash() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // 1. Ruido blanco / siseo de espuma
    try {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.35);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.08));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.3);
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.45, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.34);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.sfxGain);
      noise.start(now);
    } catch (_) {}

    // 2. Tono grave "plop / gloop" burbujeante
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
    oscGain.gain.setValueAtTime(0.4, now);
    oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
    osc.connect(oscGain);
    oscGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  // SFX: Disparo de lengua elástica (thwip!)
  playTongueShoot() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.09);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.11);
  }

  // SFX: Anclaje de lengua a rama (plock!)
  playTongueAttach() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(660, now + 0.04);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.13);
  }

  // SFX: Tragar bicho (slurp + chomp!)
  playEatBug() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Slurp
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(260, now);
    osc1.frequency.exponentialRampToValueAtTime(600, now + 0.08);
    gain1.gain.setValueAtTime(0.4, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc1.connect(gain1);
    gain1.connect(this.sfxGain);
    osc1.start(now);
    osc1.stop(now + 0.1);

    // Chime brillante retro (como recolectar plátano en DK64)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now + 0.07);
    osc2.frequency.setValueAtTime(1320, now + 0.13);
    gain2.gain.setValueAtTime(0.3, now + 0.07);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc2.connect(gain2);
    gain2.connect(this.sfxGain);
    osc2.start(now + 0.07);
    osc2.stop(now + 0.3);
  }

  // SFX: ¡1 Vida extra obtenida! Fanfarria Rareware 5 notas con realce sobre la música
  play1Up() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    if (this.musicGain) {
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.22, now, 0.015);
      this.musicGain.gain.setTargetAtTime(0.8, now + 0.55, 0.08);
    }
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51]; // C5, E5, G5, C6, E6
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      harm.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      harm.frequency.setValueAtTime(freq * 2, start);
      gain.gain.setValueAtTime(0.75, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      harm.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      harm.start(start);
      osc.stop(start + 0.3);
      harm.stop(start + 0.3);
    });
  }

  // Campanilla de moneda, con un pequeño hueco en la música para que destaque.
  playCoin() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(0.26, now, 0.012);
    this.musicGain.gain.setTargetAtTime(0.8, now + 0.22, 0.075);
    [1318.51, 1567.98, 2093.0].forEach((frequency, index) => {
      const start = now + index * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = index === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.48, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      osc.start(start);
      osc.stop(start + 0.32);
    });
  }

  // SFX: Hoja crujiendo / aviso de peligro
  playLeafCreak() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.linearRampToValueAtTime(70, now + 0.1);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // SFX: Daño recibido
  playHurt() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.25);
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  // SFX: Checkpoint
  playCheckpoint() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now); // D5
    osc.frequency.setValueAtTime(880.00, now + 0.12); // A5
    osc.frequency.setValueAtTime(1174.66, now + 0.24); // D6
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  // SFX: Voz cómica N64 Banjo/Conker estilo "croak-gabble"
  playBlab() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const f = 160 + Math.random() * 80;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.7, now + 0.06);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // SFX: Jefe golpeado (Butt-slam / Stomp)
  playBossHit() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Golpe metálico
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(150, now);
    osc1.frequency.exponentialRampToValueAtTime(40, now + 0.3);
    gain1.gain.setValueAtTime(0.6, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(this.sfxGain);
    osc1.start(now);
    osc1.stop(now + 0.36);
  }

  // Música dinámica sintetizada estilo N64 / 16-bit
  pauseMusic() {
    this.stopFinalBossSynth();
    if (this.musicElement && !this.musicElement.paused) {
      this.musicElement.pause();
    }
  }

  resetToMenu() {
    this.pauseMusic();
    this.currentTrack = 'jungle';
    this.bpm = 115;
    if (this.musicElement) {
      this.musicElement.pause();
      this.musicElement.loop = true;
      this.musicElement.src = `${import.meta.env.BASE_URL}audio/frogbert-theme.mp3`;
      this.musicElement.currentTime = 0;
    }
  }

  stopFinalBossSynth() {
    this.synthBossRunning = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  startFinalBossSynth() {
    if (!this.ctx || this.synthBossRunning) return;
    this.synthBossRunning = true;
    this.step = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.scheduler();
  }

  setTrack(track) {
    if (this.currentTrack === track) {
      if (this.musicElement && this.musicElement.paused && !this.isMuted) {
        this.musicElement.play().catch(() => { /* El siguiente gesto reintenta. */ });
      }
      return;
    }
    const prevTrack = this.currentTrack;
    this.currentTrack = track;
    this.stopFinalBossSynth();

    const fileFor = (t) => t === 'victory' ? 'victory-square.mp3'
      : t === 'gameover' ? 'game-over.mp3'
      : t === 'finalboss' ? 'corazon-de-volcan.mp3'
      : t === 'river' ? 'toxic-river-run.mp3'
      : 'frogbert-theme.mp3';

    const prevFile = fileFor(prevTrack);
    const nextFile = fileFor(track);
    const isEnding = track === 'victory' || track === 'gameover';

    // Un solo elemento pasa por masterGain: también se silencia la canción final.
    if (this.musicElement) {
      if (prevFile !== nextFile || isEnding || prevTrack === 'victory' || prevTrack === 'gameover') {
        this.musicElement.pause();
        this.musicElement.loop = !isEnding;
        this.musicElement.src = `${import.meta.env.BASE_URL}audio/${nextFile}`;
        this.musicElement.currentTime = 0;
      }
      if (!this.isMuted) {
        this.musicElement.play().catch(() => { /* El siguiente gesto reintenta. */ });
      }
    }
    this.bpm = track === 'finalboss' ? 158 : track === 'boss' ? 144 : track === 'industrial' ? 130 : 115;
  }

  startMusic() {
    if (this.musicRunning) return;
    this.musicRunning = true;
    const file = this.currentTrack === 'finalboss' ? 'corazon-de-volcan.mp3'
      : this.currentTrack === 'river' ? 'toxic-river-run.mp3'
      : this.currentTrack === 'victory' ? 'victory-square.mp3'
      : this.currentTrack === 'gameover' ? 'game-over.mp3'
      : 'frogbert-theme.mp3';
    // User-provided soundtrack, streamed rather than decoded into a large buffer.
    this.musicElement = new Audio(`${import.meta.env.BASE_URL}audio/${file}`);
    this.musicElement.loop = true;
    this.musicElement.preload = 'metadata';
    this.musicSource = this.ctx.createMediaElementSource(this.musicElement);
    this.musicSource.connect(this.musicGain);
    this.musicGain.gain.value = 0.8;
    if (window.__game?.state !== 'start') {
      this.musicElement.play().catch(() => { /* Next user gesture retries playback. */ });
    }
  }

  scheduler() {
    if (!this.synthBossRunning) return;
    this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime);
    while (this.nextNoteTime < this.ctx.currentTime + 0.15) {
      this.playNoteStep(this.step, this.nextNoteTime);
      const secondsPerBeat = 60.0 / this.bpm;
      this.nextNoteTime += 0.25 * secondsPerBeat; // semicorchea
      this.step = (this.step + 1) % 32;
    }
    this.timerId = setTimeout(() => this.scheduler(), 35);
  }

  playNoteStep(step, time) {
    if (this.isMuted || !this.ctx) return;

    // Bajo slap estilo N64
    if (step % 4 === 0 || step % 8 === 6) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      
      let baseFreq = 65.41; // C2
      if (this.currentTrack === 'finalboss') {
        const fbNotes = [73.42, 73.42, 87.31, 82.41]; // D2, D2, F2, E2 (épico 16-bit)
        baseFreq = fbNotes[Math.floor(step / 8) % 4];
      } else if (this.currentTrack === 'boss') {
        const bossNotes = [58.27, 58.27, 69.30, 77.78]; // A#1, D2, D#2
        baseFreq = bossNotes[Math.floor(step / 8) % 4];
      } else if (this.currentTrack === 'industrial') {
        const indNotes = [65.41, 65.41, 73.42, 61.74];
        baseFreq = indNotes[Math.floor(step / 8) % 4];
      } else {
        const jNotes = [65.41, 82.41, 98.00, 87.31]; // C2, E2, G2, F2
        baseFreq = jNotes[Math.floor(step / 8) % 4];
      }

      osc.frequency.setValueAtTime(baseFreq, time);
      gain.gain.setValueAtTime(0.35, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.19);
    }

    // Melodía tipo 16-bit épica / marimba de selva
    const melodySteps = this.currentTrack === 'finalboss'
      ? [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]
      : [0, 3, 6, 10, 12, 14, 18, 22, 26, 28];
    if (melodySteps.includes(step)) {
      const mOsc = this.ctx.createOscillator();
      const mGain = this.ctx.createGain();
      mOsc.type = this.currentTrack === 'finalboss' ? 'square' : this.currentTrack === 'boss' ? 'sawtooth' : 'sine';

      const jungleScale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];
      const bossScale = [233.08, 261.63, 277.18, 311.13, 349.23, 466.16];
      const finalBossScale = [293.66, 349.23, 440.00, 523.25, 587.33, 659.25, 587.33, 440.00]; // D minor 16-bit arpegio
      const scale = this.currentTrack === 'finalboss' ? finalBossScale : (this.currentTrack === 'boss') ? bossScale : jungleScale;
      const noteIdx = this.currentTrack === 'finalboss' ? (step % scale.length) : ((step * 3) % scale.length);

      mOsc.frequency.setValueAtTime(scale[noteIdx], time);
      mGain.gain.setValueAtTime(this.currentTrack === 'finalboss' ? 0.16 : this.currentTrack === 'boss' ? 0.18 : 0.22, time);
      mGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
      mOsc.connect(mGain);
      mGain.connect(this.musicGain);
      mOsc.start(time);
      mOsc.stop(time + 0.13);
    }

    // Percusión / hi-hat retro
    if (step % 2 === 0) {
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'square';
      bOsc.frequency.setValueAtTime(step % 4 === 2 ? 800 : 1200, time);
      bGain.gain.setValueAtTime(0.06, time);
      bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
      bOsc.connect(bGain);
      bGain.connect(this.musicGain);
      bOsc.start(time);
      bOsc.stop(time + 0.05);
    }
  }

  // SFX Cinemática: Ronquido tierno de Frogbert dormido
  playSnore() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.7);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.3);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.7);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  // SFX Cinemática: Pisada pesada de Pato Lemus y Talabots
  playHeavyStomp() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.25);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  // SFX Cinemática: Patada cómica ¡POW!
  playKickImpact() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Tono descendente contundente
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.22);

    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  // SFX Cinemática: Silbido de vuelo en arco parabólico
  playFlightWhoosh() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(750, now + 0.8);
    osc.frequency.exponentialRampToValueAtTime(120, now + 1.8);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.8);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.85);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 1.9);
  }

  // SFX Cinemática: Aterrizaje brusco de Frogbert en el suelo
  playCrashLanding() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.35);

    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  // SFX: Rotores de Helicóptero TALACORP (Batido rítmico whop-whop)
  playHelicopterBlade() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(65, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.08);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // SFX: Explosión masiva (Mina de púas estilo Mario vs Bowser 64)
  playExplosion() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Golpe de impacto grave
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(120, now);
    osc1.frequency.exponentialRampToValueAtTime(25, now + 0.6);

    gain1.gain.setValueAtTime(0.8, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc1.connect(gain1);
    gain1.connect(this.sfxGain);
    osc1.start(now);
    osc1.stop(now + 0.7);

    // Ruido crujiente / estruendo
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(280, now);
    osc2.frequency.exponentialRampToValueAtTime(45, now + 0.45);

    gain2.gain.setValueAtTime(0.5, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc2.connect(gain2);
    gain2.connect(this.sfxGain);
    osc2.start(now);
    osc2.stop(now + 0.52);
  }

  // SFX: Giro centrífugo de jefe (Estilo "So long King Bowser!")
  playSpinWhoosh(pitch = 1.0) {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 220 * pitch;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.1);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // SFX: Lanzamiento potente por los aires
  playThrow() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.22);

    gain.gain.setValueAtTime(0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  // SFX: Alarma de activación de jefe Talabot
  playBossAlarm() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [0, 0.18, 0.36].forEach(offset => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(660, now + offset);
      osc.frequency.setValueAtTime(440, now + offset + 0.09);

      gain.gain.setValueAtTime(0.3, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.01, now + offset + 0.17);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  }

  // SFX: Ronquido tierno de Frogbert durmiendo plácidamente (Zzz...)
  playFrogSnore() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(190, now + 0.35);
    osc.frequency.linearRampToValueAtTime(120, now + 0.7);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.76);
  }

  // SFX: Sobresalto cómico al despertar repentinamente (¡¿Eh?!)
  playStartledGasp() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.16);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  // SFX: Propulsores cohete de recuperación del jefe (rugido y silbido de escape)
  playRocketBoost() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Tono grave rugiente con modulación
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(65, now);
    osc1.frequency.linearRampToValueAtTime(140, now + 0.6);
    osc1.frequency.exponentialRampToValueAtTime(50, now + 1.4);

    gain1.gain.setValueAtTime(0.01, now);
    gain1.gain.linearRampToValueAtTime(0.35, now + 0.2);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

    osc1.connect(gain1);
    gain1.connect(this.sfxGain);
    osc1.start(now);
    osc1.stop(now + 1.48);

    // Silbido agudo de escape a reacción
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(220, now);
    osc2.frequency.exponentialRampToValueAtTime(680, now + 0.5);
    osc2.frequency.exponentialRampToValueAtTime(180, now + 1.3);

    gain2.gain.setValueAtTime(0.01, now);
    gain2.gain.linearRampToValueAtTime(0.2, now + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

    osc2.connect(gain2);
    gain2.connect(this.sfxGain);
    osc2.start(now);
    osc2.stop(now + 1.38);
  }

  // SFX: Impacto de pisotón del jefe y expansión de onda de choque
  playShockwaveSlam() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Golpe sordo contundente
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(150, now);
    osc1.frequency.exponentialRampToValueAtTime(32, now + 0.35);

    gain1.gain.setValueAtTime(0.65, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc1.connect(gain1);
    gain1.connect(this.sfxGain);
    osc1.start(now);
    osc1.stop(now + 0.42);

    // Resonancia expansiva (onda electromagnética/mecánica)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(90, now + 0.05);
    osc2.frequency.exponentialRampToValueAtTime(35, now + 0.6);

    gain2.gain.setValueAtTime(0.45, now + 0.05);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc2.connect(gain2);
    gain2.connect(this.sfxGain);
    osc2.start(now + 0.05);
    osc2.stop(now + 0.68);
  }
}

export const audio = new AudioManager();
