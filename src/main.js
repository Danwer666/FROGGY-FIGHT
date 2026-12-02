import { WORLD } from './world-config.js';
import * as THREE from 'three';
import { audio } from './audio.js';
import { InputManager } from './input.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { BossBugZapper } from './boss.js';
import { ThirdPersonCamera } from './camera.js';
import { ParticleSystem } from './particles.js';
import { HUD } from './hud.js';
import { CinematicIntro } from './cinematic.js';
import { TitleRoutine } from './title-routine.js';
import { DeathSequence } from './death-sequence.js';
import { VictoryCelebration } from './victory-celebration.js';
import { SummitCutscene } from './summit-cutscene.js';
import { RiverLevel } from './river-level.js';
import { Level3 } from './level3.js';

const BOSS_DEFEAT_DELAY = 2;

class Game {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.state = 'start'; // 'start' | 'cinematic' | 'playing' | 'boss-defeat' | 'dying' | 'gameover' | 'victory'

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.tpCamera = null;

    this.currentLevel = 1;
    this.level1 = null;
    this.level2 = null;
    this.level3 = null;
    this.level1Group = null;
    this.level2Group = null;
    this.level3Group = null;
    this.victoryLevel = 1;

    this.menuNavCooldown = 0;
    this.input = new InputManager();
    this.hud = new HUD();
    this.level = null;
    this.player = null;
    this.boss = null;
    this.particles = null;
    this.cinematic = null;
    this.summitCutscene = null;

    this.clock = new THREE.Clock();
    this.dialogueTriggeredBoss = false;

    window.__game = this;

    this.initThree();
    this.setupUI();
    this.checkAutoStart();
    this.animate();
  }

  checkAutoStart() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('level') === '2') {
      this.titleRoutine?.dispose();
      this.titleRoutine = null;
      audio.init();
      const startScreen = document.getElementById('start-screen');
      if (startScreen) startScreen.style.display = 'none';
      const utilBtns = document.getElementById('utility-buttons');
      if (utilBtns) utilBtns.style.display = 'flex';
      this.switchLevel(2);
    }
  }

  initThree() {
    // 1. Escena y Niebla N64
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x193f3c);
    this.scene.fog = new THREE.FogExp2(0x193f3c, 0.019);

    // 2. Cámara
    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(65, aspect, 0.2, 350);

    // 3. Renderer con estética retro
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
    this.container.appendChild(this.renderer.domElement);

    // 4. Iluminación estilo años 90
    const hemiLight = new THREE.HemisphereLight(0x8cbeb6, 0x24372d, 0.95);
    this.scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffcf87, 2.2);
    sunLight.position.set(-18, 35, 26);
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x70c8b7, 0.65);
    rimLight.position.set(20, 24, -30);
    this.scene.add(rimLight);

    // Luz industrial verde secundaria para la zona media
    const toxicLight = new THREE.PointLight(0x00ff88, 1.3, 35);
    toxicLight.position.set(10, 22, 0);
    this.scene.add(toxicLight);

    // 5. Grupos de Nivel y Partículas
    this.particles = new ParticleSystem(this.scene);

    this.level1Group = new THREE.Group();
    this.level2Group = new THREE.Group();
    this.scene.add(this.level1Group);
    this.scene.add(this.level2Group);

    this.level1 = new Level(this.level1Group);
    this.level2 = new RiverLevel(this.level2Group, this.particles);
    this.level2Group.visible = false;
    this.level = this.level1;
    this.currentLevel = 1;

    this.level2.onVictoryCallback = () => {
      this.startVictory(2);
    };

    // Nivel 3: Frogbert vs Pato Lemus en Helicóptero
    this.level3Group = new THREE.Group();
    this.scene.add(this.level3Group);
    this.level3 = new Level3(this.level3Group, this.particles);
    this.level3Group.visible = false;
    this.level3.onVictoryCallback = () => {
      this.startVictory(3);
    };

    this.player = new Player(this.scene, this.particles);
    this.player.mesh.position.copy(this.player.position);
    this.boss = new BossBugZapper(this.scene, new THREE.Vector3(0, WORLD.BOSS_Y, 0), this.particles);
    this.tpCamera = new ThirdPersonCamera(this.camera, this.player);
    this.tpCamera.resetPosition();
    this.titleRoutine = new TitleRoutine(this.player, this.camera);

    window.addEventListener('resize', () => this.onWindowResize());
  }

  setupUI() {
    const startBtn = document.getElementById('btn-start');
    const skipBtn = document.getElementById('btn-skip-cinematic');
    const optionsBtn = document.getElementById('btn-options');
    const controlsBtn = document.getElementById('btn-controls');
    const creditsBtn = document.getElementById('btn-credits');
    const exitBtn = document.getElementById('btn-exit');

    const modalOptions = document.getElementById('modal-options');
    const modalControls = document.getElementById('modal-controls');
    const modalCredits = document.getElementById('modal-credits');
    const modalExit = document.getElementById('modal-exit');

    const audioBtn = document.getElementById('btn-audio');
    const pauseAudioBtn = document.getElementById('btn-pause-audio');
    const optAudioBtn = document.getElementById('btn-options-audio');

    const crtBtn = document.getElementById('btn-crt');
    const optCrtBtn = document.getElementById('btn-options-crt');
    const crtOverlay = document.getElementById('crt-screen');

    // Sincronización de Audio en todos los botones
    const syncAudioUI = (isMuted) => {
      const label = isMuted ? '🔇 AUDIO: OFF' : '🔊 AUDIO: ON';
      if (audioBtn) audioBtn.textContent = label;
      if (pauseAudioBtn) pauseAudioBtn.textContent = label;
      if (optAudioBtn) optAudioBtn.textContent = label;
    };

    // Sincronización de CRT en todos los botones
    const syncCrtUI = (isOn) => {
      crtOverlay.style.display = isOn ? 'block' : 'none';
      const label = isOn ? '📺 CRT: ON' : '📺 CRT: OFF';
      if (crtBtn) crtBtn.textContent = label;
      if (optCrtBtn) optCrtBtn.textContent = label;
    };

    // Sonidos hover en botones de la pantalla de inicio
    [startBtn, optionsBtn, controlsBtn, creditsBtn].forEach((btn) => {
      if (btn) {
        btn.addEventListener('mouseenter', () => audio.playMenuHover());
        btn.addEventListener('focus', () => audio.playMenuHover());
      }
    });

    // 1. Botón JUGAR
    if (startBtn) {
      startBtn.onclick = () => {
        this.titleRoutine?.dispose();
        this.titleRoutine = null;
        this.state = 'cinematic';
        audio.init();
        audio.playMenuSelect();
        document.getElementById('start-screen').style.display = 'none';
        const utilBtns = document.getElementById('utility-buttons');
        if (utilBtns) utilBtns.style.display = 'flex';
        if (skipBtn) skipBtn.style.display = 'block';

        this.cinematic = new CinematicIntro(
          this.scene,
          this.camera,
          this.player,
          this.hud,
          () => {
            this.state = 'playing';
            if (skipBtn) skipBtn.style.display = 'none';
            this.cinematic = null;
            this.tpCamera.resetPosition();
          }
        );
      };
    }

    // Botón JUGAR DIRECTAMENTE NIVEL 2
    const startLvl2Btn = document.getElementById('btn-start-level2');
    if (startLvl2Btn) {
      startLvl2Btn.addEventListener('mouseenter', () => audio.playMenuHover());
      startLvl2Btn.addEventListener('focus', () => audio.playMenuHover());
      startLvl2Btn.onclick = () => {
        this.titleRoutine?.dispose();
        this.titleRoutine = null;
        audio.init();
        audio.playMenuSelect();
        document.getElementById('start-screen').style.display = 'none';
        const utilBtns = document.getElementById('utility-buttons');
        if (utilBtns) utilBtns.style.display = 'flex';
        this.switchLevel(2);
      };
    }

    // Botón JUGAR DIRECTAMENTE NIVEL 3
    const startLvl3Btn = document.getElementById('btn-start-level3');
    if (startLvl3Btn) {
      startLvl3Btn.addEventListener('mouseenter', () => audio.playMenuHover());
      startLvl3Btn.addEventListener('focus', () => audio.playMenuHover());
      startLvl3Btn.onclick = () => {
        this.titleRoutine?.dispose();
        this.titleRoutine = null;
        audio.init();
        audio.playMenuSelect();
        document.getElementById('start-screen').style.display = 'none';
        const utilBtns = document.getElementById('utility-buttons');
        if (utilBtns) utilBtns.style.display = 'flex';
        this.switchLevel(3);
      };
    }

    // 2. Botón OPCIONES
    if (optionsBtn) {
      optionsBtn.onclick = () => {
        audio.init();
        audio.playMenuSelect();
        if (modalOptions) modalOptions.style.display = 'flex';
      };
    }

    // 3. Botón CONTROLES
    if (controlsBtn) {
      controlsBtn.onclick = () => {
        audio.init();
        audio.playMenuSelect();
        if (modalControls) modalControls.style.display = 'flex';
      };
    }

    // 4. Botón CRÉDITOS
    if (creditsBtn) {
      creditsBtn.onclick = () => {
        audio.init();
        audio.playMenuSelect();
        if (modalCredits) modalCredits.style.display = 'flex';
      };
    }

    // 5. Botón SALIR
    if (exitBtn) {
      exitBtn.addEventListener('mouseenter', () => audio.playMenuHover());
      exitBtn.addEventListener('focus', () => audio.playMenuHover());
      exitBtn.onclick = () => {
        audio.init();
        audio.playMenuSelect();
        if (modalExit) modalExit.style.display = 'flex';
      };
    }

    // Cerrar submodales
    const closeSubmodals = () => {
      audio.playMenuSelect();
      if (modalOptions) modalOptions.style.display = 'none';
      if (modalControls) modalControls.style.display = 'none';
      if (modalCredits) modalCredits.style.display = 'none';
      if (modalExit) modalExit.style.display = 'none';
    };

    const closeOptBtn = document.getElementById('btn-close-options');
    if (closeOptBtn) closeOptBtn.onclick = closeSubmodals;

    const closeCtrlBtn = document.getElementById('btn-close-controls');
    if (closeCtrlBtn) closeCtrlBtn.onclick = closeSubmodals;

    const closeCredBtn = document.getElementById('btn-close-credits');
    if (closeCredBtn) closeCredBtn.onclick = closeSubmodals;

    const closeExitBtn = document.getElementById('btn-close-exit');
    if (closeExitBtn) closeExitBtn.onclick = closeSubmodals;
    if (closeCredBtn) closeCredBtn.onclick = closeSubmodals;

    const reloadBtn = document.getElementById('btn-action-reload');
    if (reloadBtn) {
      reloadBtn.onclick = () => {
        window.location.reload();
      };
    }

    // Botones de audio
    const toggleAudioAction = () => {
      const isMuted = audio.toggleMute();
      syncAudioUI(isMuted);
    };
    if (audioBtn) audioBtn.onclick = toggleAudioAction;
    if (pauseAudioBtn) pauseAudioBtn.onclick = toggleAudioAction;
    if (optAudioBtn) optAudioBtn.onclick = toggleAudioAction;

    // Botones de CRT
    const toggleCrtAction = (event) => {
      // Return pointer users to gameplay so Space charges a jump.
      if (event?.detail > 0) event.currentTarget.blur();
      const willBeOn = crtOverlay.style.display === 'none';
      syncCrtUI(willBeOn);
    };
    if (crtBtn) crtBtn.onclick = toggleCrtAction;
    if (optCrtBtn) optCrtBtn.onclick = toggleCrtAction;

    // Botones de Dificultad (Fácil / Normal)
    window.__gameDifficulty = window.__gameDifficulty || 'normal';
    const diffStartBtn = document.getElementById('btn-difficulty-toggle');
    const diffOptBtn = document.getElementById('btn-options-difficulty');
    const syncDifficultyUI = () => {
      const isEasy = window.__gameDifficulty === 'easy';
      if (diffStartBtn) {
        const lbl = diffStartBtn.querySelector('.menu-label');
        if (lbl) lbl.textContent = isEasy ? '🌱 DIFICULTAD: FÁCIL' : '⚔️ DIFICULTAD: NORMAL';
        diffStartBtn.style.borderColor = isEasy ? '#4ade80' : '#2ecc71';
        diffStartBtn.style.color = isEasy ? '#bbf7d0' : '#86efac';
      }
      if (diffOptBtn) {
        diffOptBtn.textContent = isEasy ? '🌱 FÁCIL (PRIMERIZOS)' : '⚔️ NORMAL';
      }
      this.applyDifficulty();
    };
    const toggleDifficultyAction = (event) => {
      if (event?.detail > 0) event.currentTarget.blur();
      audio.init();
      audio.playMenuSelect();
      window.__gameDifficulty = window.__gameDifficulty === 'easy' ? 'normal' : 'easy';
      syncDifficultyUI();
    };
    if (diffStartBtn) {
      diffStartBtn.addEventListener('mouseenter', () => audio.playMenuHover());
      diffStartBtn.addEventListener('focus', () => audio.playMenuHover());
      diffStartBtn.onclick = toggleDifficultyAction;
    }
    if (diffOptBtn) diffOptBtn.onclick = toggleDifficultyAction;
    syncDifficultyUI();

    if (skipBtn) {
      skipBtn.onclick = () => {
        skipBtn.blur();
        if (this.cinematic) {
          this.cinematic.skip();
        }
      };
    }

    this.input.onDialogueAdvance = () => {
      if (document.getElementById('n64-dialogue-box').style.display === 'flex') {
        this.hud.advanceDialogue();
      }
    };

    // Pausa (tecla ESC o botones en pantalla)
    this.input.onPauseToggle = () => {
      // Si estamos en la pantalla de inicio con algún submodal abierto, cerrarlo con ESC
      if (modalOptions && modalOptions.style.display === 'flex') {
        closeSubmodals();
        return;
      }
      if (modalControls && modalControls.style.display === 'flex') {
        closeSubmodals();
        return;
      }
      if (modalCredits && modalCredits.style.display === 'flex') {
        closeSubmodals();
        return;
      }
      if (this.state === 'playing' || this.isPaused) {
        this.togglePause();
      }
    };

    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      pauseBtn.onclick = (e) => {
        e.stopPropagation();
        pauseBtn.blur();
        this.togglePause();
      };
    }

    const resumeBtn = document.getElementById('btn-resume');
    if (resumeBtn) {
      resumeBtn.onclick = () => this.togglePause();
    }

    const pauseRestartBtn = document.getElementById('btn-pause-restart');
    if (pauseRestartBtn) {
      pauseRestartBtn.onclick = () => {
        this.togglePause();
        this.restartGame();
      };
    }

    const pauseSwitchBtn = document.getElementById('btn-pause-switch-level');
    if (pauseSwitchBtn) {
      pauseSwitchBtn.onclick = () => {
        this.togglePause();
        if (this.currentLevel === 3) {
      this.switchLevel(1);
      return;
    } else if (this.currentLevel === 1) {
          this.switchLevel(2);
        } else {
          this.switchLevel(1);
        }
      };
    }

    const pauseLevel3Btn = document.getElementById('btn-pause-level3');
    if (pauseLevel3Btn) {
      pauseLevel3Btn.onclick = () => {
        this.togglePause();
        this.switchLevel(3);
      };
    }

    const pauseMenuBtn = document.getElementById('btn-pause-menu');
    if (pauseMenuBtn) {
      pauseMenuBtn.onclick = () => {
        audio.playMenuSelect();
        this.returnToMainMenu();
      };
    }

    const warpBtn = document.getElementById('btn-warp');
    if (warpBtn) {
      warpBtn.onclick = (e) => {
        e.stopPropagation();
        warpBtn.blur();
        this.warpPlayer();
      };
    }

    this.renderer.domElement.addEventListener('click', () => {
      if (this.state === 'playing') {
        if (window.matchMedia('(pointer: fine)').matches) {
          this.renderer.domElement.requestPointerLock?.();
        }
      }
    });
  }

  togglePause() {
    if (this.state === 'playing') {
      this.prevState = 'playing';
      this.state = 'paused';
      const pauseModal = document.getElementById('pause-screen');
      if (pauseModal) pauseModal.style.display = 'flex';
      const pauseBtn = document.getElementById('btn-pause');
      if (pauseBtn) pauseBtn.textContent = '▶️ CONTINUAR';
      if (document.exitPointerLock) document.exitPointerLock();
      audio.playPause(true);
    } else if (this.state === 'paused') {
      this.state = this.prevState || 'playing';
      const pauseModal = document.getElementById('pause-screen');
      if (pauseModal) pauseModal.style.display = 'none';
      const pauseBtn = document.getElementById('btn-pause');
      if (pauseBtn) pauseBtn.textContent = '⏸️ PAUSA [ESC]';
      this.clock.getDelta(); // Limpiar acumulador para evitar saltos temporales
      audio.playPause(false);
    }
  }

  returnToMainMenu() {
    document.exitPointerLock?.();
    this.input?.releaseInputs();

    const pauseModal = document.getElementById('pause-screen');
    if (pauseModal) pauseModal.style.display = 'none';
    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) pauseBtn.textContent = '⏸️ PAUSA [ESC]';
    const utilBtns = document.getElementById('utility-buttons');
    if (utilBtns) utilBtns.style.display = 'none';

    this.hud.dialogueBox.style.display = 'none';
    if (this.hud.interactBtn) this.hud.interactBtn.style.display = 'none';
    if (this.hud.bossBarContainer) this.hud.bossBarContainer.style.display = 'none';

    this.level1Group.visible = true;
    this.level2Group.visible = false;
    this.level3Group.visible = false;
    this.level = this.level1;
    this.currentLevel = 1;
    this.tpCamera.mode = 'orbit';

    this.titleRoutine?.dispose();
    this.titleRoutine = new TitleRoutine(this.player, this.camera);
    this.celebration?.dispose();
    this.celebration = null;
    this.victoryLevel = null;
    this.bossDefeatTime = 0;
    this.dialogueTriggeredBoss = false;
    this.boss?.reset();
    this.level2?.reset();
    this.level3?.reset();
    this.player.lives = 3;
    this.state = 'start';
    document.body.classList.remove('is-playing', 'is-victory', 'is-dying', 'in-dialogue');
    document.body.classList.add('is-start');

    const startScreen = document.getElementById('start-screen');
    if (startScreen) startScreen.style.display = 'flex';
    this.scene?.background?.setHex(0x193f3c);
    if (this.scene?.fog) {
      this.scene.fog.color.setHex(0x193f3c);
      this.scene.fog.density = 0.019;
    }
    audio.resetToMenu();
  }

  warpPlayer() {
    if (!this.player || this.state !== 'playing') return;
    const warpBtn = document.getElementById('btn-warp');

    if (this.currentLevel === 3) {
      this.switchLevel(1);
      return;
    } else if (this.currentLevel === 1) {
      const toSummit = this.player.position.y < WORLD.TRUNK_HEIGHT - 10;
      if (toSummit) {
        // Teletransportar directamente a la cima frente a la arena del jefe
        this.player.position.set(0, WORLD.SUMMIT_Y + .4, 5.0);
        this.player.prevPosition.copy(this.player.position);
        this.player.velocity.set(0, 0, 0);
        this.player.platformImpulse.set(0, 0, 0);
        this.player.lastCheckpoint.set(0, WORLD.SUMMIT_Y + .4, 5.0);
        if (warpBtn) warpBtn.textContent = '🌊 IR A NIVEL 2';
      } else {
        // Desde la cima, pasar al Nivel 2
        this.switchLevel(2);
        return;
      }
    } else {
      // En Nivel 2: Alternar entre la meta del río y el Nivel 1
      const nearGoal = this.player.position.z <= -200;
      if (!nearGoal) {
        this.player.position.set(0, 2.5, -211.0);
        this.player.prevPosition.copy(this.player.position);
        this.player.velocity.set(0, 0, 0);
        this.player.platformImpulse.set(0, 0, 0);
        this.player.lastCheckpoint.set(0, 2.5, -211.0);
        if (warpBtn) warpBtn.textContent = '🌀 VOLVER A NIVEL 1';
      } else {
        this.switchLevel(1);
        return;
      }
    }

    if (this.particles) {
      this.particles.spawnShockwave(this.player.position, 0x00ff88);
      this.particles.spawnDustPuff(this.player.position, 25, 0x00ffff);
      this.particles.spawnSparks(this.player.position, 20);
    }
    audio.playTongueShoot();
    audio.play1Up();

    this.player.fallPeakY = this.player.position.y;
    if (this.tpCamera) {
      this.tpCamera.resetPosition(this.currentLevel === 2 ? 0 : null);
    }
  }

  switchLevel(targetLevel, { fromCheckpoint = false } = {}) {
    this.celebration?.dispose();
    this.celebration = null;
    this.victoryLevel = null;
    this.bossDefeatTime = 0;
    document.body.classList.remove('is-victory');
    this.hud.victoryScreen.style.display = 'none';

    this.deathSequence?.dispose();
    this.deathSequence = null;
    this.celebration?.dispose();
    this.celebration = null;
    this.victoryLevel = null;
    this.bossDefeatTime = 0;
    document.body.classList.remove('is-dying', 'is-victory');
    this.hud.gameOverScreen.style.display = 'none';
    this.hud.victoryScreen.style.display = 'none';
    this.input?.releaseInputs();

    this.boss?.shockwaves?.forEach(wave => wave.dispose());
    if (this.boss) this.boss.shockwaves = [];
    this.player.lives = 3;
    this.player.fallDamageFlash = 0;
    this.player.isSwingingBoss = false;
    this.player.currentBoss = null;
    this.player.isChargingJump = false;
    this.player.chargeTime = 0;

    this.currentLevel = targetLevel;

    const pauseSwitchBtn = document.getElementById('btn-pause-switch-level');
    const warpBtn = document.getElementById('btn-warp');

    if (targetLevel === 3) {
      this.level1Group.visible = false;
      this.level2Group.visible = false;
      this.level3Group.visible = true;
      this.level = this.level3;
      this.boss.mesh.visible = false;
      this.player.hasTrunkCollision = false;
      this.tpCamera.mode = 'level3';
      this.scene.background.setHex(0x1f0b12);
      this.scene.fog.color.setHex(0x1f0b12);
      this.scene.fog.density = 0.012;

      if (pauseSwitchBtn) pauseSwitchBtn.textContent = '🌲 CAMBIAR A NIVEL 1 (ÁRBOL)';
      if (warpBtn) warpBtn.textContent = '🌲 VOLVER A NIVEL 1';

      if (!fromCheckpoint) {
        this.level3.reset();
      }
      const spawn = new THREE.Vector3(0, 1.8, 8.0);
      this.player.position.copy(spawn);
      this.player.prevPosition.copy(spawn);
      this.player.lastCheckpoint.copy(spawn);
      this.player.velocity.set(0, 0, 0);
      this.player.platformImpulse.set(0, 0, 0);
      this.player.fallPeakY = spawn.y;
      this.player.fallDamageUnlocked = false;
      this.player.isGrounded = true;
      this.player.facingAngle = Math.PI;
      this.player.mesh.rotation.y = Math.PI;

      this.tpCamera.resetPosition(0);
      audio.setTrack('finalboss');

      this.hud.showDialogue(
        'NIVEL 3: PATO LEMUS EN EL HELICÓPTERO',
        [
          '¡Pato Lemus intenta escapar sobre el desagüe contaminado!',
          'Con ayuda de tu LENGUA [CLIC / E / X], atrapa los desechos del desagüe y vuélvelo a pulsar para arrojarlos hacia Pato Lemus y derribarlo.'
        ]
      );
    } else if (targetLevel === 2) {
      this.level1Group.visible = false;
      this.level2Group.visible = true;
      this.level3Group.visible = false;
      this.level = this.level2;
      this.boss.mesh.visible = false;
      this.player.hasTrunkCollision = false;
      this.tpCamera.mode = 'level2';
      this.scene.background.setHex(0x193f3c);
      this.scene.fog.color.setHex(0x193f3c);
      this.scene.fog.density = 0.019;

      if (pauseSwitchBtn) pauseSwitchBtn.textContent = '🌲 CAMBIAR A NIVEL 1 (ÁRBOL)';
      if (warpBtn) warpBtn.textContent = '🌊 META DEL RÍO';

      const riverStart = new THREE.Vector3(0, 1.6, 8.0);
      const hasValidRiverCheckpoint = fromCheckpoint && this.player.lastCheckpoint && this.player.lastCheckpoint.y <= 5.0;
      const spawn = hasValidRiverCheckpoint ? this.player.lastCheckpoint.clone() : riverStart;
      if (!fromCheckpoint) {
        this.level2.reset();
      }
      this.player.position.copy(spawn);
      this.player.prevPosition.copy(spawn);
      this.player.lastCheckpoint.copy(spawn);
      this.player.velocity.set(0, 0, 0);
      this.player.platformImpulse.set(0, 0, 0);
      this.player.fallPeakY = spawn.y;
      this.player.fallDamageUnlocked = false;
      this.player.isGrounded = true;
      this.player.facingAngle = Math.PI; // Mirar río abajo (hacia -Z)
      this.player.mesh.rotation.y = Math.PI;

      this.tpCamera.resetPosition(0);
      audio.setTrack('river');

      this.hud.showDialogue(
        'NIVEL 2: EL RÍO CAUDALOSO',
        [
          '¡Has llegado al Río Caudaloso! La corriente arrastra decenas de troncos.',
          'Salta de tronco en tronco hacia adelante. ¡Evita caer al agua y alcanza el Santuario al final del río!'
        ]
      );
    } else {
      this.level1Group.visible = true;
      this.level2Group.visible = false;
      this.level3Group.visible = false;
      this.level = this.level1;
      this.boss.mesh.visible = true;
      this.player.hasTrunkCollision = true;
      this.tpCamera.mode = 'orbit';
      this.scene.background.setHex(0x193f3c);
      this.scene.fog.color.setHex(0x193f3c);
      this.scene.fog.density = 0.019;

      if (pauseSwitchBtn) pauseSwitchBtn.textContent = '🌊 CAMBIAR A NIVEL 2 (RÍO)';
      if (warpBtn) warpBtn.textContent = '🌀 PORTAL: CIMA';

      const spawn = fromCheckpoint ? this.player.lastCheckpoint.clone() : new THREE.Vector3(0, 1.6, 11.0);
      if (!fromCheckpoint) {
        this.boss?.reset();
        this.dialogueTriggeredBoss = false;
        if (this.summitCutscene) {
          this.summitCutscene.finish();
          this.summitCutscene = null;
        }
        this.player.bugsEaten = 0;
        this.player.coins = 0;
        this.level1.coins.forEach(coin => {
          coin.alive = true;
          coin.mesh.visible = true;
          coin.mesh.position.copy(coin.basePos);
          this.level1Group.add(coin.mesh);
        });
        this.level1.bugs.forEach(bug => {
          bug.alive = true;
          bug.mesh.visible = true;
          bug.position.copy(bug.center);
          bug.mesh.position.copy(bug.center);
          if (bug.type === 'wasp') bug.state = 'patrol';
        });
        this.level1.dynamicPlatforms.forEach(platform => platform.reset());
      }
      this.player.position.copy(spawn);
      this.player.prevPosition.copy(spawn);
      this.player.lastCheckpoint.copy(spawn);
      this.player.velocity.set(0, 0, 0);
      this.player.platformImpulse.set(0, 0, 0);
      this.player.fallPeakY = spawn.y;
      this.player.facingAngle = 0;
      this.player.mesh.rotation.y = 0;

      this.tpCamera.resetPosition();
      audio.setTrack(spawn.y >= WORLD.TRUNK_HEIGHT - 2 ? 'boss' : spawn.y > 18 ? 'industrial' : 'jungle');
    }

    this.player.mesh.position.copy(this.player.position);
    this.player.mesh.visible = true;
    this.player.updateShadow(this.level.platforms);
    this.player.invulnerableTimer = 1.0;
    this.player.tongueState = 'idle';
    this.player.tongueMesh.visible = false;
    this.player.syncPotionVisuals();
    this.applyDifficulty();
    this.state = 'playing';
  }

  applyDifficulty() {
    const isEasy = window.__gameDifficulty === 'easy';
    const factor = isEasy ? 1.38 : 1.0;
    this.level1?.platforms?.forEach(p => p.setScaleFactor?.(factor));
    this.level1?.dynamicPlatforms?.forEach(p => p.setScaleFactor?.(factor));
    this.level2?.applyDifficulty?.();
    this.level3?.applyDifficulty?.();
  }

  openShop(nextLevel) {
    const shopScreen = document.getElementById('shop-screen');
    const coinsLabel = document.getElementById('shop-coins-count');
    const feedback = document.getElementById('shop-feedback');
    const continueBtn = document.getElementById('btn-shop-continue');
    if (!shopScreen) {
      this.switchLevel(nextLevel);
      return;
    }

    const refreshShop = () => {
      if (coinsLabel) coinsLabel.textContent = String(this.player.coins);
      shopScreen.querySelectorAll('.shop-buy-btn').forEach((btn) => {
        const potion = btn.dataset.potion;
        const cost = Number(btn.dataset.cost || 0);
        const alreadyActive =
          (potion === 'jump' && this.player.highJumpTimer > 0) ||
          (potion === 'water' && this.player.hasWaterBounce) ||
          (potion === 'robot' && this.player.hasRobotDisguise);
        btn.disabled = alreadyActive || this.player.coins < cost;
        btn.textContent = alreadyActive ? '✅ ACTIVA' : `🪙 ${cost} MONEDAS`;
      });
    };

    if (feedback) feedback.textContent = 'Elige tus pociones antes de continuar.';
    refreshShop();
    shopScreen.style.display = 'flex';

    shopScreen.querySelectorAll('.shop-buy-btn').forEach((btn) => {
      btn.onclick = () => {
        const potion = btn.dataset.potion;
        const cost = Number(btn.dataset.cost || 0);
        if (this.player.coins < cost) return;
        this.player.coins -= cost;
        this.player.applyPotion(potion);
        audio.playCoin();
        if (feedback) {
          const names = {
            jump: '🦘 ¡Poción de Salto Alto activada (20s)!',
            water: '💧 ¡Poción Azul Acuática activada (1 rebote en agua)!',
            robot: '🤖 ¡Disfraz Robot equipado para engañar a Pato Lemus!'
          };
          feedback.textContent = names[potion] || '¡Poción comprada!';
        }
        refreshShop();
      };
    });

    if (continueBtn) {
      continueBtn.textContent = nextLevel === 3
        ? '🚁 CONTINUAR AL NIVEL 3 (PATO LEMUS)'
        : '🌊 CONTINUAR AL NIVEL 2 (EL RÍO)';
      continueBtn.onclick = () => {
        audio.playMenuSelect();
        shopScreen.style.display = 'none';
        this.switchLevel(nextLevel);
      };
    }
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.celebration?.resize(this.camera.aspect);
    this.deathSequence?.resize(this.camera.aspect);
  }

  beginDeath() {
    this.state = 'dying';
    document.exitPointerLock?.();
    this.hud.dialogueBox.style.display = 'none';
    this.hud.gameOverScreen.style.display = 'none';
    document.body.classList.add('is-dying');
    audio.setTrack('gameover');
    this.deathSequence = new DeathSequence(this.player, this.camera.aspect);
  }

  beginBossDefeat() {
    this.state = 'boss-defeat';
    this.bossDefeatTime = 0;
    this.bossDefeatStartedAt = performance.now();
    this.player.mesh.position.copy(this.player.position);
    this.player.mesh.visible = true;
    this.player.updateShadow(this.level.platforms);
    this.player.tongueState = 'idle';
    this.player.tongueMesh.visible = false;
    document.exitPointerLock?.();
    this.hud.dialogueBox.style.display = 'none';
  }

  startVictory(level = null) {
    if (this.state === 'victory') return;
    this.victoryLevel = level || this.currentLevel;
    this.state = 'victory';
    document.exitPointerLock?.();
    this.hud.dialogueBox.style.display = 'none';
    document.body.classList.add('is-victory');
    this.celebration = new VictoryCelebration(this.player, this.camera.aspect, this.victoryLevel);
    audio.init();
    audio.setTrack('victory');
  }

  restartGame({ fromCheckpoint = false } = {}) {
    if (this.currentLevel === 2 || this.currentLevel === 3) {
      this.switchLevel(this.currentLevel, { fromCheckpoint });
      return;
    }

    const spawn = fromCheckpoint ? this.player.lastCheckpoint.clone() : new THREE.Vector3(0, 1.6, 11);
    this.deathSequence?.dispose();
    this.deathSequence = null;
    document.body.classList.remove('is-dying');
    this.hud.gameOverScreen.style.display = 'none';
    this.bossDefeatTime = 0;
    this.celebration?.dispose();
    this.celebration = null;
    document.body.classList.remove('is-victory');
    this.hud.victoryScreen.style.display = 'none';
    audio.setTrack(spawn.y >= WORLD.TRUNK_HEIGHT - 2 ? 'boss' : spawn.y > 18 ? 'industrial' : 'jungle');
    this.player.lives = 3;
    if (!fromCheckpoint) {
      this.player.bugsEaten = 0;
      this.player.coins = 0;
      this.level1.coins.forEach(coin => {
        coin.alive = true;
        coin.mesh.visible = true;
        coin.mesh.position.copy(coin.basePos);
        this.level1Group.add(coin.mesh);
      });
      this.level1.bugs.forEach(bug => {
        bug.alive = true;
        bug.mesh.visible = true;
        bug.position.copy(bug.center);
        bug.mesh.position.copy(bug.center);
        if (bug.type === 'wasp') bug.state = 'patrol';
      });
    }
    this.player.position.copy(spawn);
    this.player.fallPeakY = spawn.y;
    this.player.fallDamageUnlocked = fromCheckpoint && (this.player.fallDamageUnlocked || spawn.y >= WORLD.FIRST_CHECKPOINT_Y);
    this.player.fallDamageFlash = 0;
    this.level1.dynamicPlatforms.forEach(platform => platform.reset());
    this.player.prevPosition.copy(this.player.position);
    this.player.mesh.position.copy(this.player.position);
    this.player.mesh.position.copy(this.player.position);
    this.player.mesh.visible = true;
    this.player.updateShadow(this.level.platforms);
    this.player.invulnerableTimer = fromCheckpoint ? 1.8 : 0;
    this.player.tongueState = 'idle';
    this.player.tongueMesh.visible = false;
    this.player.isSwingingBoss = false;
    this.player.currentBoss = null;
    this.player.isChargingJump = false;
    this.player.chargeTime = 0;
    this.player.velocity.set(0, 0, 0);
    this.player.platformImpulse.set(0, 0, 0);
    this.player.lastCheckpoint.copy(spawn);
    this.player.isGrounded = false;
    this.player.wasGrounded = false;
    this.player.coyoteTime = 0;
    this.player.jumpBuffer = 0;
    this.player.setSleepingPose(false);
    this.player.setAngryPose(true);
    this.tpCamera.resetPosition();
    this.boss.reset();
    if (!fromCheckpoint) {
      this.dialogueTriggeredBoss = false;
    }
    if (this.summitCutscene) {
      this.summitCutscene.finish();
      this.summitCutscene = null;
    }
    this.state = 'playing';
  }

  updateMenuGamepad(dt) {
    if (this.state === 'playing' || this.state === 'cinematic') return;
    if (this.menuNavCooldown > 0) this.menuNavCooldown = Math.max(0, this.menuNavCooldown - dt);

    const modalIds = ['modal-options', 'modal-controls', 'modal-credits', 'modal-exit', 'shop-screen', 'pause-screen', 'game-over-screen', 'victory-screen', 'start-screen'];
    let activeContainer = null;
    for (const id of modalIds) {
      const el = document.getElementById(id);
      if (el && getComputedStyle(el).display !== 'none') {
        activeContainer = el;
        break;
      }
    }
    if (!activeContainer) return;

    const buttons = Array.from(activeContainer.querySelectorAll('button')).filter(b => !b.disabled && getComputedStyle(b).display !== 'none');
    if (buttons.length === 0) return;

    if (!buttons.includes(document.activeElement)) {
      buttons[0].focus();
    }

    const move = (this.input.keys.backward || this.input.keys.right) ? 1 : (this.input.keys.forward || this.input.keys.left) ? -1 : 0;
    if (move !== 0 && this.menuNavCooldown <= 0) {
      const idx = buttons.indexOf(document.activeElement);
      const nextIdx = (idx + move + buttons.length) % buttons.length;
      buttons[nextIdx].focus();
      audio.playMenuHover();
      this.menuNavCooldown = 0.2;
    }

    if (this.input.keys.jumpPressed) {
      const targetBtn = buttons.includes(document.activeElement) ? document.activeElement : buttons[0];
      targetBtn?.click();
      this.menuNavCooldown = 0.22;
    } else if (this.input.gpState?.tongueHeld && this.menuNavCooldown <= 0 && activeContainer.id.startsWith('modal-')) {
      const closeBtn = activeContainer.querySelector('.btn-close-submodal');
      closeBtn?.click();
      this.menuNavCooldown = 0.25;
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.08);
    document.body.classList.toggle('is-playing', this.state === 'playing');
    document.body.classList.toggle('is-start', this.state === 'start');
    this.input.updateGamepad();
    this.updateMenuGamepad(dt);

    if ((this.state === 'dying' || this.state === 'gameover') && this.deathSequence) {
      this.deathSequence.update();
      const song = audio.musicElement;
      // Espera la pose final y el cierre musical; un fallo de carga no bloquea reintentar.
      if (this.state === 'dying' && this.deathSequence.time >= 2.65 &&
          (song?.ended || song?.error || this.deathSequence.time >= 6)) {
        this.state = 'gameover';
        this.hud.showGameOver(
          () => this.restartGame(),
          () => this.restartGame({ fromCheckpoint: true })
        );
      }
      this.renderer.render(this.deathSequence.scene, this.deathSequence.camera);
      this.input.resetOneShots();
      return;
    }

    if (this.state === 'boss-defeat') {
      // Conserva la arena y actualiza las explosiones antes de pasar al baile.
      this.bossDefeatTime = (performance.now() - this.bossDefeatStartedAt) / 1000;
      this.particles.update(dt);
      this.level.forestArt?.update(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.bossDefeatTime >= BOSS_DEFEAT_DELAY) this.startVictory(1);
      this.input.resetOneShots();
      return;
    }

    if (this.state === 'victory' && this.celebration) {
      this.celebration.update(dt);
      if (this.celebration.time >= 3.0 && this.hud.victoryScreen.style.display !== 'flex') {
        const wonLevel = this.victoryLevel || this.currentLevel;
        this.hud.showVictory({
          level: wonLevel,
          onNextLevel: () => {
            this.switchLevel(wonLevel === 2 ? 3 : 2);
          },
          onOpenShop: () => {
            this.openShop(wonLevel === 2 ? 3 : 2);
          },
          onRestartLevel1: () => {
            this.switchLevel(1);
          },
          onRestartGame: () => {
            this.switchLevel(1);
          },
          onReplayLevel2: () => {
            this.switchLevel(2);
          },
          onReplayLevel3: () => {
            this.switchLevel(3);
          },
          onReturnToMenu: () => {
            this.returnToMainMenu();
          }
        });
      }
      this.renderer.render(this.celebration.scene, this.celebration.camera);
      this.input.resetOneShots();
      return;
    }

    if (this.state === 'paused') {
      this.renderer.render(this.scene, this.camera);
      this.input.resetOneShots();
      return;
    }

    if (this.state === 'start') {
      this.level.forestArt?.update(dt);
      this.titleRoutine?.update(dt);
    }
    if (this.state === 'cinematic' && this.cinematic) {
      this.particles.update(dt);
      this.cinematic.update(dt);
      if (this.input.keys.jumpPressed && this.hud.dialogueBox.style.display !== 'flex') {
        this.cinematic.skip();
      }
    } else if (this.state === 'playing') {
      // Cinemática en la cima del árbol (Pato Lemus y el Helicóptero)
      if (this.summitCutscene && this.summitCutscene.isActive) {
        this.particles.update(dt);
        this.summitCutscene.update(dt);
        if (this.input.keys.jumpPressed && this.hud.dialogueBox.style.display !== 'flex') {
          this.summitCutscene.skip();
        }
        this.renderer.render(this.scene, this.camera);
        this.input.resetOneShots();
        return;
      }

      // Pausar simulación del nivel, movimiento de Frogbert y ataques enemigos mientras haya un diálogo abierto
      if (this.hud.dialogueBox.style.display === 'flex') {
        this.tpCamera.update(dt);
        this.hud.update(this.player, this.level, this.boss);
        this.input.resetOneShots();
        this.renderer.render(this.scene, this.camera);
        return;
      }

      if (this.input.mouse.deltaX !== 0 || this.input.mouse.deltaY !== 0) {
        this.tpCamera.handleMouseMove(this.input.mouse.deltaX, this.input.mouse.deltaY);
      }
      if (this.input.keys.cLeft) this.tpCamera.rotateCButtons(1, dt);
      if (this.input.keys.cRight) this.tpCamera.rotateCButtons(-1, dt);

      this.input.cameraYaw = this.tpCamera.yaw;

      // Actualizar entidades con cámara y partículas
      this.particles.update(dt);
      this.player.update(dt, this.input, this.level.platforms, this.level.anchors, this.level.bugs, this.boss, this.tpCamera);
      this.level.update(dt, this.player, this.hud, this.input, this.tpCamera);
      this.tpCamera.update(dt);

      if (this.currentLevel === 3) {
        const warpBtn = document.getElementById('btn-warp');
        if (warpBtn && warpBtn.textContent !== '🌲 VOLVER A NIVEL 1') {
          warpBtn.textContent = '🌲 VOLVER A NIVEL 1';
        }
      } else if (this.currentLevel === 2) {
        const warpBtn = document.getElementById('btn-warp');
        if (warpBtn) {
          const nearGoal = this.player.position.z <= -200;
          const targetLabel = nearGoal ? '🌀 VOLVER A NIVEL 1' : '🌊 META DEL RÍO';
          if (warpBtn.textContent !== targetLabel) {
            warpBtn.textContent = targetLabel;
          }
        }
      } else {
        const height = this.player.position.y;

        const warpBtn = document.getElementById('btn-warp');
        if (warpBtn) {
          const toSummit = height < WORLD.TRUNK_HEIGHT - 10;
          const targetLabel = toSummit ? '🌀 PORTAL: CIMA' : '🌊 IR A NIVEL 2';
          if (warpBtn.textContent !== targetLabel) {
            warpBtn.textContent = targetLabel;
          }
        }

        const reachedSummit = height >= WORLD.SUMMIT_Y - .1 && this.player.isGrounded;
        const isBossActive = this.dialogueTriggeredBoss || reachedSummit;
        if (isBossActive && height >= WORLD.TRUNK_HEIGHT - 2) {
          audio.setTrack('boss');
          this.boss.update(dt, this.player, this.tpCamera, this.input);

          if (!this.dialogueTriggeredBoss && reachedSummit) {
            this.dialogueTriggeredBoss = true;
            this.summitCutscene = new SummitCutscene(
              this.scene,
              this.camera,
              this.player,
              this.boss,
              this.hud,
              () => {
                this.summitCutscene = null;
                this.tpCamera.resetPosition();
              }
            );
          }

          // Guía dinámica durante el agarre estilo Mario vs Bowser
          const controlsHint = document.getElementById('controls-hint');
          if (controlsHint) {
            if (this.boss.state === 'grabbed') {
              controlsHint.innerHTML = '💥 <b>¡AGARRADO!</b> [A/D o Ratón]: Girar más rápido &nbsp;|&nbsp; <b>[ESPACIO / Clic]: LANZAR A UNA MINA CON PÚAS</b>';
              controlsHint.style.borderColor = '#f1c40f';
            } else if (this.boss.state === 'dizzy') {
              controlsHint.innerHTML = '⚡ <b>¡TALABOT ATURDIDO!</b> Acércate por la espalda o dispara tu lengua <b>[E / Clic]</b> a su cola para agarrarlo';
              controlsHint.style.borderColor = '#2ecc71';
            }
          }

        } else if (height > 18) {
          audio.setTrack('industrial');
        } else {
          audio.setTrack('jungle');
        }

        if (this.boss.state === 'defeated') {
          this.beginBossDefeat();
          this.input.resetOneShots();
          return;
        }
      }

      if (this.player.lives <= 0) {
        this.beginDeath();
        this.input.resetOneShots();
        return;
      }

      this.hud.update(this.player, this.level, this.boss);
    }

    this.input.resetOneShots();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
