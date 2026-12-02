export class InputManager {
  constructor() {
    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      jumpPressed: false,
      jumpReleased: false,
      isJumpHeld: false,
      tonguePressed: false,
      cLeft: false,
      cRight: false
    };

    this.mouse = {
      isDown: false,
      deltaX: 0,
      deltaY: 0
    };

    this.cameraYaw = 0;
    this.onDialogueAdvance = null;
    this.onPauseToggle = null;
    this.touchPointers = new Map();
    this.activeGamepadIndex = null;
    this.gpState = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      cLeft: false,
      cRight: false,
      jumpHeld: false,
      tongueHeld: false,
      pauseHeld: false
    };
    this.hintKeycaps = new Map();
    document.querySelectorAll('#controls-hint [data-hint-key]').forEach((el) => {
      this.hintKeycaps.set(el.dataset.hintKey, el);
    });
    this.tongueHintHeld = false;

    this.setupListeners();
    this.setupTouchControls();
  }

  setupListeners() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') this.keys.forward = true;
      if (code === 'KeyS' || code === 'ArrowDown') this.keys.backward = true;
      if (code === 'KeyA') this.keys.left = true;
      if (code === 'KeyD') this.keys.right = true;

      if (code === 'Space') {
        if (document.body.classList.contains('in-dialogue')) {
          e.preventDefault();
          if (this.onDialogueAdvance) this.onDialogueAdvance();
          return;
        }
        if (!this.keys.isJumpHeld) {
          this.keys.jumpPressed = true;
        }
        this.keys.isJumpHeld = true;
        if (this.onDialogueAdvance) this.onDialogueAdvance();
      }

      if (code === 'KeyE' || code === 'KeyF') {
        this.keys.tonguePressed = true;
        this.tongueHintHeld = true;
      }

      if (code === 'KeyQ') this.keys.cLeft = true;
      if (code === 'KeyR') this.keys.cRight = true;

      if (code === 'Enter' || code === 'NumpadEnter') {
        if (document.body.classList.contains('in-dialogue')) {
          if (this.onDialogueAdvance) this.onDialogueAdvance();
        } else {
          this.keys.tonguePressed = true;
          this.tongueHintHeld = true;
        }
      }

      if (code === 'Escape') {
        if (this.onPauseToggle) this.onPauseToggle();
      }

      this.syncHintKeycaps();
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') this.keys.forward = false;
      if (code === 'KeyS' || code === 'ArrowDown') this.keys.backward = false;
      if (code === 'KeyA') this.keys.left = false;
      if (code === 'KeyD') this.keys.right = false;

      if (code === 'Space') {
        this.keys.jumpReleased = true;
        this.keys.isJumpHeld = false;
      }

      if (code === 'KeyE' || code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter') {
        this.tongueHintHeld = false;
      }

      if (code === 'KeyQ') this.keys.cLeft = false;
      if (code === 'KeyR') this.keys.cRight = false;

      this.syncHintKeycaps();
    });

    // Control de ratón para órbita de cámara y disparo de lengua
    window.addEventListener('mousedown', (e) => {
      if (!e.target.closest('#canvas-container')) return;
      if (e.button === 0) {
        // Clic izquierdo: disparar lengua
        this.keys.tonguePressed = true;
        if (this.onDialogueAdvance) this.onDialogueAdvance();
      }
      if (e.button === 2 || e.button === 0) {
        this.mouse.isDown = true;
      }
    });

    window.addEventListener('mouseup', () => {
      this.mouse.isDown = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.mouse.isDown || document.pointerLockElement) {
        this.mouse.deltaX += e.movementX || 0;
        this.mouse.deltaY += e.movementY || 0;
      }
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => this.releaseInputs());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseInputs();
    });
    window.addEventListener('gamepadconnected', (e) => {
      this.activeGamepadIndex = e.gamepad.index;
      console.log('🎮 Gamepad conectado:', e.gamepad.id, 'mapping:', e.gamepad.mapping);
    });
    window.addEventListener('gamepaddisconnected', (e) => {
      if (this.activeGamepadIndex === e.gamepad.index) {
        this.activeGamepadIndex = null;
      }
    });
  }

  releaseInputs() {
    if (this.keys.isJumpHeld) this.keys.jumpReleased = true;
    this.tongueHintHeld = false;
    for (const key of ['forward', 'backward', 'left', 'right', 'cLeft', 'cRight', 'jumpPressed', 'isJumpHeld', 'tonguePressed']) {
      this.keys[key] = false;
    }
    this.syncHintKeycaps();
    this.mouse.isDown = false;
    this.mouse.deltaX = this.mouse.deltaY = 0;
    this.touchPointers.clear();
    document.querySelectorAll('[data-touch-action]').forEach(button => button.classList.remove('is-held'));
  }

  /** Actualiza el resaltado visual de las teclas activas en el HUD. */
  syncHintKeycaps() {
    if (!this.hintKeycaps || this.hintKeycaps.size === 0) return;
    const state = {
      forward: this.keys.forward,
      left: this.keys.left,
      backward: this.keys.backward,
      right: this.keys.right,
      jump: this.keys.isJumpHeld,
      tongue: this.tongueHintHeld || this.gpState.tongueHeld,
      cLeft: this.keys.cLeft,
      cRight: this.keys.cRight
    };
    for (const [key, el] of this.hintKeycaps) {
      el.classList.toggle('is-active', Boolean(state[key]));
    }
  }

  setupTouchControls() {
    document.querySelectorAll('[data-touch-action]').forEach(button => {
      const action = button.dataset.touchAction;
      button.addEventListener('pointerdown', event => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.touchPointers.set(event.pointerId, action);
        button.classList.add('is-held');
        if (action === 'jump') {
          if (!this.keys.isJumpHeld) this.keys.jumpPressed = true;
          this.keys.isJumpHeld = true;
        } else if (action === 'tongue') {
          this.keys.tonguePressed = true;
        } else {
          this.keys[action] = true;
        }
      });
      const release = event => {
        if (!this.touchPointers.has(event.pointerId)) return;
        this.touchPointers.delete(event.pointerId);
        if ([...this.touchPointers.values()].includes(action)) return;
        button.classList.remove('is-held');
        if (action === 'jump') {
          this.keys.isJumpHeld = false;
          this.keys.jumpReleased = true;
        } else if (action !== 'tongue') {
          this.keys[action] = false;
        }
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    });
  }

  updateGamepad() {
    const rawPads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pads = Array.from(rawPads).filter(g => g && g.connected !== false);

    // Si hay varios mandos registrados (o drivers virtuales en Windows/Mac), elegir automáticamente el que tenga actividad real
    for (const pad of pads) {
      const hasBtn = pad.buttons.some(b => b && (b.pressed || b.value > 0.35));
      const hasAxis = pad.axes.slice(0, 4).some(a => Math.abs(a) > 0.28 && Math.abs(a) <= 1.05);
      if (hasBtn || hasAxis) {
        this.activeGamepadIndex = pad.index;
        break;
      }
    }

    const gp = (this.activeGamepadIndex !== null && rawPads[this.activeGamepadIndex])
      || pads[0]
      || null;

    if (!gp) {
      if (this.gpState.jumpHeld) {
        this.keys.jumpReleased = true;
        this.keys.isJumpHeld = false;
      }
      for (const dir of ['forward', 'backward', 'left', 'right', 'cLeft', 'cRight']) {
        if (this.gpState[dir]) this.keys[dir] = false;
        this.gpState[dir] = false;
      }
      this.gpState.jumpHeld = false;
      this.gpState.tongueHeld = false;
      this.gpState.pauseHeld = false;
      return;
    }

    const btnDown = (idx) => {
      const b = gp.buttons[idx];
      return Boolean(b && (b.pressed || b.value > 0.45));
    };

    const deadzone = 0.22;
    const ax0 = gp.axes[0] || 0;
    const ax1 = gp.axes[1] || 0;
    let dpadUp = btnDown(12);
    let dpadDown = btnDown(13);
    let dpadLeft = btnDown(14);
    let dpadRight = btnDown(15);

    // Soporte para cruceta en modo D-Input / macOS HID (axes[6]/axes[7] o axes[9] hat switch)
    if (gp.mapping !== 'standard' && gp.axes.length >= 8) {
      if ((gp.axes[6] || 0) < -0.5) dpadLeft = true;
      if ((gp.axes[6] || 0) > 0.5) dpadRight = true;
      if ((gp.axes[7] || 0) < -0.5) dpadUp = true;
      if ((gp.axes[7] || 0) > 0.5) dpadDown = true;
    }
    if (gp.axes.length > 9 && gp.axes[9] <= 1.05) {
      const hat = gp.axes[9];
      if (hat >= -1.05 && hat <= -0.75) dpadUp = true;
      else if (hat > -0.75 && hat <= -0.25) { dpadUp = true; dpadRight = true; }
      else if (hat > -0.25 && hat <= 0.05) dpadRight = true;
      else if (hat > 0.05 && hat <= 0.35) { dpadRight = true; dpadDown = true; }
      else if (hat > 0.35 && hat <= 0.6) dpadDown = true;
      else if (hat > 0.6 && hat <= 0.85) { dpadDown = true; dpadLeft = true; }
      else if (hat > 0.85 && hat <= 1.05) dpadLeft = true;
    }

    const nextDirs = {
      left: ax0 < -deadzone || dpadLeft,
      right: ax0 > deadzone || dpadRight,
      forward: ax1 < -deadzone || dpadUp,
      backward: ax1 > deadzone || dpadDown,
      cLeft: btnDown(4),
      cRight: btnDown(5)
    };

    for (const [dir, active] of Object.entries(nextDirs)) {
      if (active) {
        this.keys[dir] = true;
      } else if (this.gpState[dir]) {
        this.keys[dir] = false;
      }
      this.gpState[dir] = active;
    }

    // Stick derecho para girar cámara suavemente
    const rx = gp.axes[2] || 0;
    const ry = gp.axes[3] || 0;
    if (Math.abs(rx) > deadzone) this.mouse.deltaX += rx * 14;
    if (Math.abs(ry) > deadzone) this.mouse.deltaY += ry * 10;

    // Botón A (salto y diálogo)
    const jumpDown = btnDown(0);
    if (jumpDown) {
      if (!this.gpState.jumpHeld) {
        if (document.body.classList.contains('in-dialogue')) {
          if (this.onDialogueAdvance) this.onDialogueAdvance();
        } else {
          if (!this.keys.isJumpHeld) this.keys.jumpPressed = true;
          this.keys.isJumpHeld = true;
          if (this.onDialogueAdvance) this.onDialogueAdvance();
        }
      }
      this.gpState.jumpHeld = true;
    } else if (this.gpState.jumpHeld) {
      this.gpState.jumpHeld = false;
      this.keys.jumpReleased = true;
      this.keys.isJumpHeld = false;
    }

    // Botón X / B / Gatillo RT (lengua, agarrar/lanzar y diálogo)
    const tongueDown = btnDown(2) || btnDown(1) || btnDown(7);
    if (tongueDown && !this.gpState.tongueHeld) {
      if (document.body.classList.contains('in-dialogue')) {
        if (this.onDialogueAdvance) this.onDialogueAdvance();
      } else {
        this.keys.tonguePressed = true;
      }
    }
    this.gpState.tongueHeld = tongueDown;

    // Botón Start / Options (pausa)
    const pauseDown = btnDown(9);
    if (pauseDown && !this.gpState.pauseHeld) {
      if (this.onPauseToggle) this.onPauseToggle();
    }
    this.gpState.pauseHeld = pauseDown;

    this.syncHintKeycaps();
  }

  resetOneShots() {
    this.keys.jumpPressed = false;
    this.keys.jumpReleased = false;
    this.keys.tonguePressed = false;
    this.mouse.deltaX = 0;
    this.mouse.deltaY = 0;
  }
}
