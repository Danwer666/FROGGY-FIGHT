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
      tongue: this.tongueHintHeld,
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
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gamepads[0];
    if (!gp) return;

    // Stick izquierdo
    const deadzone = 0.2;
    const ax0 = gp.axes[0];
    const ax1 = gp.axes[1];

    if (Math.abs(ax0) > deadzone) {
      if (ax0 < -deadzone) this.keys.left = true;
      if (ax0 > deadzone) this.keys.right = true;
    }
    if (Math.abs(ax1) > deadzone) {
      if (ax1 < -deadzone) this.keys.forward = true;
      if (ax1 > deadzone) this.keys.backward = true;
    }

    // Botones A (salto) y X/Gatillo (lengua)
    if (gp.buttons[0] && gp.buttons[0].pressed) {
      if (!this.keys.isJumpHeld) this.keys.jumpPressed = true;
      this.keys.isJumpHeld = true;
    } else if (this.keys.isJumpHeld) {
      this.keys.jumpReleased = true;
      this.keys.isJumpHeld = false;
    }

    if (gp.buttons[2] && gp.buttons[2].pressed) {
      this.keys.tonguePressed = true;
    }
  }

  resetOneShots() {
    this.keys.jumpPressed = false;
    this.keys.jumpReleased = false;
    this.keys.tonguePressed = false;
    this.mouse.deltaX = 0;
    this.mouse.deltaY = 0;
  }
}
