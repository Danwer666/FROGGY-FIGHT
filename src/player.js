import { WORLD, trunkRadiusAt } from './world-config.js';
import * as THREE from 'three';
import { Textures } from './textures.js';
import { paintedTexture } from './ps2-art.js';
import { audio } from './audio.js';

export class Player {
  constructor(scene, particles = null) {
    this.scene = scene;
    this.particles = particles;
    this.mesh = new THREE.Group();

    // Físicas y movimiento
    this.position = new THREE.Vector3(0, 1.6, 11);
    this.prevPosition = this.position.clone();
    this.velocity = new THREE.Vector3();
    this.platformImpulse = new THREE.Vector3();
    this.speed = 10.5;
    this.jumpForce = 13.8;
    this.gravity = -32;
    this.isGrounded = false;
    this.wasGrounded = false;
    this.coyoteTime = 0;
    this.jumpBuffer = 0;
    this.chargeTime = 0;
    this.airChargeTime = 0;
    this.isChargingJump = false;
    this.isChargedJumpAir = false;
    this.hitstopTimer = 0;

    // Estado de la lengua (mecánica de balanceo y caza)
    this.tongueState = 'idle'; // 'idle' | 'shooting' | 'attached' | 'retracting' | 'grab_boss'
    this.tongueTarget = null;
    this.tongueTargetType = null; // 'anchor' | 'bug' | 'boss'
    this.tongueAnchorPos = new THREE.Vector3();
    this.tongueLength = 0;
    this.maxTongueDist = 17;
    this.swingRopeLength = 0;
    this.swingVelocity = new THREE.Vector3();
    this.isSwingingBoss = false;
    this.currentBoss = null;

    // Sistema de vidas, bichos y monedas
    this.lives = 3;
    this.bugsEaten = 0;
    this.coins = 0;
    this.totalBugsForLife = 10;
    this.lastCheckpoint = new THREE.Vector3(0, 1.6, 11);
    this.invulnerableTimer = 0;
    this.fallPeakY = this.position.y;
    this.fallDamageUnlocked = false;
    this.fallDamageFlash = 0;
    this.lastFallDamage = 0;
    this.hasTrunkCollision = true;

    // Componentes visuales estilo Conker / N64
    this.modelContainer = null;
    this.body = null;
    this.belly = null;
    this.eyes = [];
    this.pupils = [];
    this.eyelids = [];
    this.cheeks = [];
    this.mouth = null;
    this.legs = [];
    this.arms = [];
    this.shadow = null;
    this.shadowRing = null;
    this.chargeRingGroup = null;
    this.chargeSegments = [];
    this.oneUpSprite = null;
    this.oneUpTimer = 0;
    this.heartBreakLeft = null;
    this.heartBreakRight = null;
    this.heartBreakTimer = 0;
    this.tongueMesh = null;

    // Pociones activas (Tienda del Pantano)
    this.highJumpTimer = 0;
    this.hasWaterBounce = false;
    this.hasRobotDisguise = false;
    this.spinThrowTimer = 0;
    this.frogMat = null;
    this.bellyMat = null;
    this.robotGear = null;

    // Animación
    this.animTime = 0;
    this.facingAngle = 0;
    this.squashStretch = new THREE.Vector3(1, 1, 1);

    this.createModel();
    this.createShadow();
    this.createChargeRing();
    this.createOneUpBadge();
    this.createHeartBreakBadge();
    this.createTongueVisual();
    this.scene.add(this.mesh);
  }

  createModel() {
    // Paleta Rareware / Conker: verde saturado con pancita amarilla y ojos expresivos
    const frogMat = new THREE.MeshLambertMaterial({ color: 0xb5e65b, map: paintedTexture('skin'), flatShading: true });
    const bellyMat = new THREE.MeshLambertMaterial({ color: 0xe8ce74, flatShading: true });
    this.frogMat = frogMat;
    this.bellyMat = bellyMat;
    const eyeWhiteMat = new THREE.MeshLambertMaterial({ color: 0xfff6dc, emissive: 0x242318 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const eyelidMat = new THREE.MeshLambertMaterial({ color: 0x2e8623, flatShading: true });
    const mouthMat = new THREE.MeshLambertMaterial({ color: 0xc23616, flatShading: true });
    const padMat = new THREE.MeshLambertMaterial({ color: 0xe1b12c, flatShading: true });

    // Contenedor principal elevado a 0.60 para que la base de las patas coincida exactamente con y = 0
    this.modelContainer = new THREE.Group();
    this.modelContainer.position.y = 0.60;
    this.mesh.add(this.modelContainer);

    // 1. Cuerpo rechoncho
    const bodyGeo = new THREE.DodecahedronGeometry(0.72, 1);
    this.body = new THREE.Mesh(bodyGeo, frogMat);
    this.body.scale.set(1.1, 0.85, 1.0);
    this.modelContainer.add(this.body);

    // Pancita amarilla prominente
    const bellyGeo = new THREE.SphereGeometry(0.52, 6, 6);
    this.belly = new THREE.Mesh(bellyGeo, bellyMat);
    this.belly.position.set(0, -0.15, 0.4);
    this.belly.scale.set(0.92, 0.82, 0.52);
    this.body.add(this.belly);

    // Sacos vocales de las mejillas (se inflan al cargar el salto)
    [-0.58, 0.58].forEach(x => {
      const cheekGeo = new THREE.SphereGeometry(0.24, 5, 5);
      const cheek = new THREE.Mesh(cheekGeo, bellyMat);
      cheek.position.set(x, 0.1, 0.2);
      this.body.add(cheek);
      this.cheeks.push(cheek);
    });

    // 2. Ojos saltones gigantes estilo Conker / N64
    const eyeGeo = new THREE.DodecahedronGeometry(0.36, 1);
    const pupilGeo = new THREE.SphereGeometry(0.13, 8, 6);
    // Párpados ligeramente más amplios y suaves para evitar colisión/traslape con la esclera
    const eyelidGeo = new THREE.SphereGeometry(0.405, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);

    [-0.38, 0.38].forEach(x => {
      const eyeBall = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      eyeBall.position.set(x, 0.56, 0.26);
      this.modelContainer.add(eyeBall);
      this.eyes.push(eyeBall);

      // Párpados expresivos
      const eyelid = new THREE.Mesh(eyelidGeo, eyelidMat);
      eyelid.position.set(x, 0.56, 0.26);
      eyelid.rotation.x = -Math.PI / 2.8;
      this.modelContainer.add(eyelid);
      this.eyelids.push(eyelid);

      // Pupila cómica
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(x, 0.58, 0.57);
      this.modelContainer.add(pupil);
      this.pupils.push(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(.035, 5, 4), eyeWhiteMat);
      glint.position.set(-.035, .045, .105); pupil.add(glint);
    });

    // 3. Boca cómica con lengua asomando
    const mouthGeo = new THREE.BoxGeometry(0.72, 0.12, 0.4);
    this.mouth = new THREE.Mesh(mouthGeo, mouthMat);
    this.mouth.position.set(0, 0.05, 0.6);
    this.modelContainer.add(this.mouth);

    // Pequeña puntita de lengua rosa
    const tongueTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.12), new THREE.MeshBasicMaterial({ color: 0xff4757 }));
    tongueTip.position.set(0, 0, 0.24);
    this.mouth.add(tongueTip);

    // 4. Patitas traseras con dedos palmeados
    [-0.56, 0.56].forEach(x => {
      const legGroup = new THREE.Group();
      const thighGeo = new THREE.SphereGeometry(0.33, 8, 6);
      const thigh = new THREE.Mesh(thighGeo, frogMat);
      thigh.position.set(0, 0, -0.1);
      thigh.rotation.x = 0.4;
      legGroup.add(thigh);

      // Pie con almohadillas
      const footGeo = new THREE.BoxGeometry(0.44, 0.1, 0.55);
      const foot = new THREE.Mesh(footGeo, frogMat);
      foot.position.set(0, -0.35, 0.2);
      legGroup.add(foot);

      // 3 dedos con ventosas
      [-0.14, 0, 0.14].forEach(tx => {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 5), padMat);
        pad.position.set(tx, 0.06, 0.24);
        foot.add(pad);
      });

      legGroup.position.set(x, -0.2, -0.2);
      this.modelContainer.add(legGroup);
      this.legs.push(legGroup);
    });

    // 5. Patitas delanteras / brazos
    [-0.46, 0.46].forEach(x => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.48, 6), frogMat);
      arm.position.set(x, -0.2, 0.4);
      arm.rotation.x = -0.2;
      this.modelContainer.add(arm);
      this.arms.push(arm);
    });

    // 6. Mochilita marrón de explorador (diseño oficial de Frogbert según arte de referencia)
    const backpackMat = new THREE.MeshLambertMaterial({ color: 0x8b4513, flatShading: true });
    const flapMat = new THREE.MeshLambertMaterial({ color: 0x5c2c10, flatShading: true });
    const buckleMat = new THREE.MeshBasicMaterial({ color: 0xf1c40f });

    this.backpack = new THREE.Group();
    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.32), backpackMat);
    packBody.position.set(0, 0.05, -0.68);
    this.backpack.add(packBody);

    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.34), flapMat);
    flap.position.set(0, 0.22, -0.68);
    this.backpack.add(flap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.06), buckleMat);
    buckle.position.set(0, 0.08, -0.85);
    this.backpack.add(buckle);

    [-0.24, 0.24].forEach(x => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.65), flapMat);
      strap.position.set(x, 0.12, -0.32);
      strap.rotation.x = -0.3;
      this.backpack.add(strap);
    });

    this.modelContainer.add(this.backpack);

    // 7. Disfraz de Robot completo (casco, pechera, hombreras, antena y visor para camuflarse)
    this.robotGear = new THREE.Group();
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x64748b, flatShading: true });
    const armorMat = new THREE.MeshLambertMaterial({ color: 0x475569, flatShading: true });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.42, 8), armorMat);
    helmet.position.set(0, 0.82, 0.08);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 1.05), metalMat);
    chestPlate.position.set(0, 0.05, 0.05);
    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.34), armorMat);
    shoulderL.position.set(-0.68, 0.28, 0.05);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 0.68;
    const antennaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.65, 6), metalMat);
    antennaPole.position.set(0, 1.32, 0.06);
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), visorMat);
    antennaTip.position.set(0, 1.68, 0.06);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.2, 0.22), visorMat);
    visor.position.set(0, 0.58, 0.62);
    this.robotGear.add(helmet, chestPlate, shoulderL, shoulderR, antennaPole, antennaTip, visor);
    this.robotGear.visible = false;
    this.modelContainer.add(this.robotGear);
  }

  createShadow() {
    const shadowGeo = new THREE.PlaneGeometry(1.75, 1.75);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: Textures.createBlobShadow(),
      transparent: true,
      depthWrite: false,
      opacity: 0.85
    });
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 2;
    this.scene.add(this.shadow);

    // Aro indicador de aterrizaje: visible cuando Frogbert está en el aire para ubicar la caída con precisión
    const ringGeo = new THREE.RingGeometry(0.45, 0.57, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x86efac,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.shadowRing = new THREE.Mesh(ringGeo, ringMat);
    this.shadowRing.rotation.x = -Math.PI / 2;
    this.shadowRing.renderOrder = 3;
    this.shadowRing.visible = false;
    this.scene.add(this.shadowRing);
  }

  createChargeRing() {
    this.chargeRingGroup = new THREE.Group();
    this.chargeRingGroup.rotation.x = -Math.PI / 2;
    this.chargeRingGroup.visible = false;

    // Fondo circular redondeado debajo de Frogbert
    const bgGeo = new THREE.RingGeometry(0.64, 0.88, 32);
    const bgMat = new THREE.MeshBasicMaterial({
      color: 0x0b1f1c,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const bg = new THREE.Mesh(bgGeo, bgMat);
    bg.renderOrder = 4;
    this.chargeRingGroup.add(bg);

    // 16 segmentos circulares que se llenan progresivamente
    const segCount = 16;
    const step = (Math.PI * 2) / segCount;
    for (let i = 0; i < segCount; i++) {
      const segGeo = new THREE.RingGeometry(0.67, 0.85, 4, 1, Math.PI / 2 - (i + 1) * step + 0.03, step - 0.06);
      const segMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      });
      const seg = new THREE.Mesh(segGeo, segMat);
      seg.renderOrder = 5;
      seg.visible = false;
      this.chargeRingGroup.add(seg);
      this.chargeSegments.push(seg);
    }
    this.scene.add(this.chargeRingGroup);
  }

  createOneUpBadge() {
    // Canvas pixel-art 8-bit (64x20) con NearestFilter para bordes nítidos
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 20;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const glyphs = {
        '+': ['00000', '00100', '01110', '00100', '00000'],
        '1': ['01100', '00100', '00100', '00100', '01110'],
        'V': ['10001', '10001', '10001', '01010', '00100'],
        'I': ['01110', '00100', '00100', '00100', '01110'],
        'D': ['11100', '10010', '10010', '10010', '11100'],
        'A': ['01110', '10001', '11111', '10001', '10001']
      };
      const drawWord = (text, startX, startY) => {
        let cx = startX;
        for (const ch of text) {
          const g = glyphs[ch];
          if (g) {
            for (let r = 0; r < g.length; r++) {
              for (let c = 0; c < g[r].length; c++) {
                if (g[r][c] === '1') {
                  ctx.fillStyle = '#052e16';
                  ctx.fillRect(cx + c + 1, startY + r + 1, 1, 1);
                  ctx.fillStyle = '#4ade80';
                  ctx.fillRect(cx + c, startY + r, 1, 1);
                }
              }
            }
            cx += 6;
          } else {
            cx += 3;
          }
        }
      };
      drawWord('+1 VIDA', 4, 7);

      // Corazón pixel-art rojo (9x8)
      const heart = [
        '.OO...OO.',
        'ORRO.ORRO',
        'ORWROORRO',
        'ORRRRRRRO',
        '.ORRRRRO.',
        '..ORRRO..',
        '...ORO...',
        '....O....'
      ];
      const hx = 50;
      const hy = 6;
      for (let r = 0; r < heart.length; r++) {
        for (let c = 0; c < heart[r].length; c++) {
          const px = heart[r][c];
          if (px === 'O') {
            ctx.fillStyle = '#450a0a';
            ctx.fillRect(hx + c, hy + r, 1, 1);
          } else if (px === 'R') {
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(hx + c, hy + r, 1, 1);
          } else if (px === 'W') {
            ctx.fillStyle = '#fecaca';
            ctx.fillRect(hx + c, hy + r, 1, 1);
          }
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    this.oneUpSprite = new THREE.Sprite(mat);
    this.oneUpSprite.scale.set(2.5, 0.78, 1);
    this.oneUpSprite.renderOrder = 10;
    this.oneUpSprite.visible = false;
    this.scene.add(this.oneUpSprite);
  }

  createHeartBreakBadge() {
    const makeHalf = (rows) => {
      const canvas = document.createElement('canvas');
      canvas.width = 10;
      canvas.height = 12;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        for (let r = 0; r < rows.length; r++) {
          for (let c = 0; c < rows[r].length; c++) {
            const px = rows[r][c];
            if (px === 'O') {
              ctx.fillStyle = '#450a0a';
              ctx.fillRect(c + 1, r + 2, 1, 1);
            } else if (px === 'R') {
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(c + 1, r + 2, 1, 1);
            } else if (px === 'W') {
              ctx.fillStyle = '#fecaca';
              ctx.fillRect(c + 1, r + 2, 1, 1);
            }
          }
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.65, 0.78, 1);
      sprite.renderOrder = 10;
      sprite.visible = false;
      this.scene.add(sprite);
      return sprite;
    };

    this.heartBreakLeft = makeHalf([
      '.OO..',
      'ORRO.',
      'ORWRO',
      'ORRR.',
      '.ORRO',
      '..ORR',
      '...OR',
      '....O'
    ]);
    this.heartBreakRight = makeHalf([
      '..OO.',
      '.ORRO',
      'ORRR.',
      '.ORRO',
      '.ORRO',
      'ORRO.',
      'ORO..',
      'O....'
    ]);
  }

  triggerHeartBreakAnimation() {
    this.heartBreakTimer = 1.15;
  }

  triggerOneUpAnimation() {
    this.oneUpTimer = 1.6;
    this.squashStretch.set(0.72, 1.42, 0.72);
    if (this.particles) {
      this.particles.spawnShockwave(this.position, 0x4ade80);
      this.particles.spawnSparks(this.position, 16);
    }
  }

  createTongueVisual() {
    const tongueGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 6);
    tongueGeo.translate(0, 0.5, 0);
    tongueGeo.rotateX(Math.PI / 2);
    const tongueMat = new THREE.MeshBasicMaterial({ color: 0xff4757 });
    this.tongueMesh = new THREE.Mesh(tongueGeo, tongueMat);
    this.tongueMesh.visible = false;
    this.scene.add(this.tongueMesh);
  }

  update(dt, input, platforms, anchors, bugs, boss, camera = null) {
    if (this.highJumpTimer > 0) {
      this.highJumpTimer = Math.max(0, this.highJumpTimer - dt);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.prevPosition.copy(this.position);
    this.animTime += dt * 8;
    this.fallDamageFlash = Math.max(0, this.fallDamageFlash - dt);
    if (this.lastCheckpoint.y >= WORLD.FIRST_CHECKPOINT_Y) this.fallDamageUnlocked = true;
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer -= dt;
      this.mesh.visible = Math.floor(this.invulnerableTimer * 15) % 2 === 0;
    } else {
      this.mesh.visible = true;
    }

    if (this.isSwingingBoss || (boss && boss.state === 'grabbed')) {
      if (!this.isSwingingBoss && boss) {
        this.onBossGrabbed(boss);
      }
      this.handleBossSwing(dt, boss, input);
    } else if (this.tongueState === 'attached') {
      this.handleTongueSwing(dt, input);
      this.fallPeakY = this.position.y;
    } else {
      this.handleMovement(dt, input);
      this.handleJump(dt, input, camera);
    }

    this.handleTongueActions(dt, input, anchors, bugs, boss, camera);
    this.handleCollisions(dt, platforms, camera, input);
    this.mesh.position.copy(this.position);
    this.updateAnimation(dt, input, boss);
    if (this.spinThrowTimer > 0) {
      this.spinThrowTimer = Math.max(0, this.spinThrowTimer - dt);
      const spinProgress = 1 - this.spinThrowTimer / 0.28;
      this.modelContainer.rotation.y = spinProgress * Math.PI * 2;
    } else if (!this.isSwingingBoss) {
      this.modelContainer.rotation.y = 0;
    }
    this.updateShadow(platforms);

    if (this.oneUpSprite) {
      if (this.oneUpTimer > 0) {
        this.oneUpTimer = Math.max(0, this.oneUpTimer - dt);
        const progress = 1 - this.oneUpTimer / 1.6;
        const bob = Math.sin(progress * Math.PI * 3) * 0.12;
        this.oneUpSprite.visible = true;
        this.oneUpSprite.position.set(this.position.x, this.position.y + 1.85 + progress * 1.4 + bob, this.position.z);
        this.oneUpSprite.material.opacity = this.oneUpTimer < 0.4 ? this.oneUpTimer / 0.4 : 1;
      } else {
        this.oneUpSprite.visible = false;
      }
    }

    if (this.heartBreakLeft && this.heartBreakRight) {
      if (this.heartBreakTimer > 0) {
        this.heartBreakTimer = Math.max(0, this.heartBreakTimer - dt);
        const progress = 1 - this.heartBreakTimer / 1.15;
        const spread = 0.2 + progress * 0.75;
        const arcY = this.position.y + 1.9 + progress * 0.45 - progress * progress * 1.05;
        const opacity = this.heartBreakTimer < 0.35 ? this.heartBreakTimer / 0.35 : 1;

        this.heartBreakLeft.visible = true;
        this.heartBreakRight.visible = true;
        this.heartBreakLeft.position.set(this.position.x - spread, arcY, this.position.z);
        this.heartBreakRight.position.set(this.position.x + spread, arcY, this.position.z);
        this.heartBreakLeft.material.rotation = progress * 0.55;
        this.heartBreakRight.material.rotation = -progress * 0.55;
        this.heartBreakLeft.material.opacity = opacity;
        this.heartBreakRight.material.opacity = opacity;
      } else {
        this.heartBreakLeft.visible = false;
        this.heartBreakRight.visible = false;
      }
    }
  }

  handleMovement(dt, input) {
    this.prevPosition.copy(this.position);

    const moveDir = new THREE.Vector3();
    if (input.keys.forward) moveDir.z -= 1;
    if (input.keys.backward) moveDir.z += 1;
    if (input.keys.left) moveDir.x -= 1;
    if (input.keys.right) moveDir.x += 1;

    if (moveDir.lengthSq() > 0) {
      moveDir.normalize();
      const camAngle = input.cameraYaw || 0;
      moveDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), camAngle);

      this.velocity.x = moveDir.x * this.speed;
      this.velocity.z = moveDir.z * this.speed;

      // Giro suave (varios frames de transición) para que no se vea tosco
      const targetAngle = Math.atan2(moveDir.x, moveDir.z);
      let diff = (targetAngle - this.facingAngle) % (Math.PI * 2);
      if (diff < -Math.PI) diff += Math.PI * 2;
      if (diff > Math.PI) diff -= Math.PI * 2;
      this.facingAngle += diff * (1 - Math.exp(-dt * 14));
      this.mesh.rotation.y = this.facingAngle;
    } else {
      this.velocity.x *= 0.8;
      this.velocity.z *= 0.8;
    }

    this.velocity.y += this.gravity * dt;
    this.position.x += (this.velocity.x + this.platformImpulse.x) * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += (this.velocity.z + this.platformImpulse.z) * dt;
    this.platformImpulse.multiplyScalar(Math.exp(-dt * 2.6));
  }

  handleJump(dt, input, camera) {
    if (this.isGrounded) {
      this.coyoteTime = 0.14;
    } else {
      this.coyoteTime = Math.max(0, this.coyoteTime - dt);
    }

    if (this.jumpBuffer > 0) {
      this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    }

    if (input.keys.jumpPressed) {
      if (this.isGrounded || this.coyoteTime > 0) {
        this.isChargingJump = true;
        this.chargeTime = 0;
        this.airChargeTime = 0;
      } else {
        // Buffer en el aire: si mantiene presionado, carga al aterrizar sin apretarse en el aire
        this.jumpBuffer = 0.16;
        this.airChargeTime = 0;
      }
    }

    if (!this.isGrounded && !this.isChargingJump) {
      if (input.keys.isJumpHeld) {
        this.airChargeTime = Math.min(this.airChargeTime + dt, 0.45);
      } else if (input.keys.jumpReleased) {
        this.airChargeTime = 0;
      }
    }

    if (this.isChargingJump) {
      this.chargeTime += dt;
      if (this.chargeTime >= 0.1) {
        const chargePct = Math.min((this.chargeTime - 0.1) / 0.35, 1.0);
        this.squashStretch.set(1 + chargePct * 0.28, 0.84 - chargePct * 0.34, 1 + chargePct * 0.28);
        this.cheeks.forEach(c => c.scale.setScalar(1 + chargePct * 1.2));

        if (this.chargeRingGroup) {
          this.chargeRingGroup.visible = true;
          this.chargeRingGroup.position.set(this.position.x, this.position.y + 0.06, this.position.z);
          const lit = Math.max(1, Math.round(chargePct * this.chargeSegments.length));
          const col = chargePct >= 1 ? 0x4ade80 : 0xfacc15;
          this.chargeSegments.forEach((seg, idx) => {
            seg.visible = idx < lit;
            seg.material.color.setHex(col);
          });
        }
      }
    } else {
      if (this.chargeRingGroup) this.chargeRingGroup.visible = false;
      this.cheeks.forEach(c => c.scale.lerp(new THREE.Vector3(1, 1, 1), dt * 10));
    }

    if (input.keys.jumpReleased && this.isChargingJump) {
      this.isChargingJump = false;
      if (this.chargeRingGroup) this.chargeRingGroup.visible = false;
      const isShortTap = this.chargeTime < 0.12;
      const chargeRatio = isShortTap ? 0 : Math.min((this.chargeTime - 0.1) / 0.35, 1.0);

      if (this.coyoteTime > 0 || this.isGrounded) {
        const activeJump = this.highJumpTimer > 0 ? this.jumpForce * 1.4 : this.jumpForce;
        const jumpVel = isShortTap
          ? activeJump * 0.85
          : activeJump * (0.85 + chargeRatio * 0.45);
        this.velocity.y = jumpVel;
        this.isChargedJumpAir = !isShortTap;
        this.isGrounded = false;
        this.coyoteTime = 0;
        this.jumpBuffer = 0;
        audio.playJump(isShortTap ? 0.55 : 0.7 + chargeRatio * 0.3);
        this.squashStretch.set(0.80, 1.38, 0.80);
        if (this.particles) {
          this.particles.spawnDustPuff(this.position, 6);
        }
        if (camera && chargeRatio > 0.7) {
          camera.addTrauma(0.18);
        }
      }
    }

    // Altura variable solo en saltos rápidos (no recortar cargados al soltar)
    if (!input.keys.isJumpHeld && !this.isChargingJump && !this.isChargedJumpAir && this.velocity.y > 5.0 && this.tongueState !== 'attached') {
      this.velocity.y *= Math.exp(-dt * 12);
    }
  }

  handleTongueActions(dt, input, anchors, bugs, boss, camera) {
    if (input.keys.tonguePressed && this.tongueState === 'idle') {
      audio.playTongueShoot();
      this.findTongueTarget(anchors, bugs, boss);
    }

    if (this.tongueState === 'shooting') {
      this.tongueLength += dt * 48;
      const distToTarget = this.position.distanceTo(this.tongueAnchorPos);

      this.updateTongueMesh(this.position, this.tongueAnchorPos, Math.min(this.tongueLength / distToTarget, 1.0));

      if (this.tongueLength >= distToTarget) {
        if (this.tongueTargetType === 'anchor') {
          this.tongueState = 'attached';
          // Limitar largo de cuerda para no sumergir a Frogbert bajo el agua al columpiarse
          const maxSafeRope = Math.max(2.8, this.tongueAnchorPos.y - 1.1);
          this.swingRopeLength = Math.min(Math.max(distToTarget, 2.5), maxSafeRope);
          this.isGrounded = false;
          this.swingVelocity.copy(this.velocity);
          const fwd = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
          if (Math.hypot(this.swingVelocity.x, this.swingVelocity.z) < 6) {
            this.swingVelocity.addScaledVector(fwd, 9.0);
          }
          audio.playTongueAttach();
          if (this.particles) this.particles.spawnSparks(this.tongueAnchorPos, 5);
        } else if (this.tongueTargetType === 'bug') {
          this.tongueState = 'retracting';
          if (this.tongueTarget && this.tongueTarget.alive) {
            this.tongueTarget.alive = false;
            this.bugsEaten++;
            audio.playEatBug();
            this.hitstopTimer = 0.05; // Hitstop de 50ms para impacto crujiente

            if (this.particles) {
              this.particles.spawnDustPuff(this.tongueAnchorPos, 5, 0x2ecc71);
            }

            if (this.bugsEaten % this.totalBugsForLife === 0) {
              this.lives++;
              audio.play1Up();
              this.triggerOneUpAnimation();
              if (camera) camera.addTrauma(0.35);
            }
          }
        } else if (this.tongueTargetType === 'boss') {
          if (boss) {
            if (boss.startGrab) {
              boss.startGrab(this);
              this.onBossGrabbed(boss);
            } else if (boss.takeHit) {
              boss.takeHit();
              this.tongueState = 'retracting';
            } else {
              this.tongueState = 'retracting';
            }
          } else {
            this.tongueState = 'retracting';
          }
          this.hitstopTimer = 0.08;
          if (this.particles) this.particles.spawnSparks(this.tongueAnchorPos, 14);
          if (camera) camera.addTrauma(0.5);
        } else {
          this.tongueState = 'retracting';
        }
      }
    } else if (this.tongueState === 'retracting') {
      this.tongueLength -= dt * 55;
      this.updateTongueMesh(this.position, this.tongueAnchorPos, Math.max(this.tongueLength / 10, 0));
      if (this.tongueLength <= 0) {
        this.tongueState = 'idle';
        this.tongueMesh.visible = false;
      }
    } else if (this.tongueState === 'attached') {
      this.updateTongueMesh(this.position, this.tongueAnchorPos, 1.0);

      if (input.keys.jumpPressed || input.keys.tonguePressed) {
        this.tongueState = 'idle';
        this.tongueMesh.visible = false;
        this.velocity.copy(this.swingVelocity);
        // Mini salto al soltarse para acomodar el aterrizaje con comodidad
        this.velocity.y = Math.max(this.velocity.y + 5.5, 9.5);
        this.squashStretch.set(0.82, 1.28, 0.82);
        audio.playJump(0.75);

        if (this.particles) this.particles.spawnDustPuff(this.position, 6);
        if (camera) camera.addTrauma(0.2);
      }
    }
  }

  findTongueTarget(anchors, bugs, boss) {
    const headPos = this.position.clone().add(new THREE.Vector3(0, 0.85, 0));
    const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.facingAngle);

    let closestBug = null;
    let closestBugDist = 9.5;
    bugs.forEach(bug => {
      if (!bug.alive) return;
      const toBug = bug.position.clone().sub(headPos);
      const dist = toBug.length();
      if (dist < closestBugDist) {
        const dot = forward.dot(toBug.clone().normalize());
        if (dot > 0.25) {
          closestBug = bug;
          closestBugDist = dist;
        }
      }
    });

    if (closestBug) {
      this.tongueState = 'shooting';
      this.tongueTarget = closestBug;
      this.tongueTargetType = 'bug';
      this.tongueAnchorPos.copy(closestBug.position);
      this.tongueLength = 0;
      return;
    }

    if (boss && boss.isVulnerable) {
      const bossDist = headPos.distanceTo(boss.weakSpotPos);
      if (bossDist < this.maxTongueDist) {
        this.tongueState = 'shooting';
        this.tongueTarget = boss;
        this.tongueTargetType = 'boss';
        this.tongueAnchorPos.copy(boss.weakSpotPos);
        this.tongueLength = 0;
        return;
      }
    }

    let closestAnchor = null;
    let closestAnchorDist = this.maxTongueDist;
    anchors.forEach(anc => {
      const dist = headPos.distanceTo(anc.position);
      if (dist < closestAnchorDist && anc.position.y > this.position.y - 0.5) {
        const toAnc = anc.position.clone().sub(headPos).normalize();
        const dot = forward.dot(toAnc);
        if (dot > -0.15 || dist < 5.0) {
          closestAnchor = anc;
          closestAnchorDist = dist;
        }
      }
    });

    if (closestAnchor) {
      this.tongueState = 'shooting';
      this.tongueTarget = closestAnchor;
      this.tongueTargetType = 'anchor';
      this.tongueAnchorPos.copy(closestAnchor.position);
      this.tongueLength = 0;
    } else {
      this.tongueState = 'shooting';
      this.tongueTarget = null;
      this.tongueTargetType = 'none';
      this.tongueAnchorPos.copy(headPos).add(forward.clone().multiplyScalar(7.5));
      this.tongueLength = 0;
    }
  }

  handleTongueSwing(dt, input) {
    this.prevPosition.copy(this.position);

    const swingPush = new THREE.Vector3();
    if (input.keys.forward) swingPush.z -= 26;
    if (input.keys.backward) swingPush.z += 26;
    if (input.keys.left) swingPush.x -= 26;
    if (input.keys.right) swingPush.x += 26;
    swingPush.applyAxisAngle(new THREE.Vector3(0, 1, 0), input.cameraYaw || 0);

    this.swingVelocity.y += this.gravity * dt;
    this.swingVelocity.addScaledVector(swingPush, dt);
    this.swingVelocity.multiplyScalar(Math.exp(-dt * 1.1));

    this.position.addScaledVector(this.swingVelocity, dt);

    // Restringir suavemente al arco del péndulo y proyectar velocidad tangencial
    const ropeDir = this.position.clone().sub(this.tongueAnchorPos);
    const curLen = ropeDir.length();
    if (curLen > 0.001) {
      ropeDir.divideScalar(curLen);
      this.position.copy(this.tongueAnchorPos).addScaledVector(ropeDir, this.swingRopeLength);
      const radialSpeed = this.swingVelocity.dot(ropeDir);
      if (radialSpeed > 0) {
        this.swingVelocity.addScaledVector(ropeDir, -radialSpeed);
      }
    }

    this.mesh.position.copy(this.position);

    if (Math.hypot(this.swingVelocity.x, this.swingVelocity.z) > 0.8) {
      this.facingAngle = Math.atan2(this.swingVelocity.x, this.swingVelocity.z);
      this.mesh.rotation.y = this.facingAngle;
    }
  }

  updateTongueMesh(start, target, progress) {
    this.tongueMesh.visible = true;
    const mouthPos = start.clone().add(new THREE.Vector3(0, 0.65, 0));
    const curEnd = mouthPos.clone().lerp(target, progress);

    const dist = mouthPos.distanceTo(curEnd);
    if (dist < 0.1) {
      this.tongueMesh.visible = false;
      return;
    }

    this.tongueMesh.position.copy(mouthPos);
    this.tongueMesh.scale.set(1, 1, dist);
    this.tongueMesh.lookAt(curEnd);
  }

  onBossGrabbed(boss) {
    this.isSwingingBoss = true;
    this.currentBoss = boss;
    this.tongueState = 'grab_boss';
    this.velocity.set(0, 0, 0);
    if (boss) {
      this.facingAngle = boss.spinAngle;
      this.mesh.rotation.y = boss.spinAngle;
      if (boss.tailHandlePos) {
        this.tongueAnchorPos.copy(boss.tailHandlePos);
      }
    }
  }

  onBossReleased(boss, throwVel) {
    this.isSwingingBoss = false;
    this.currentBoss = null;
    this.tongueState = 'retracting';
    this.tongueLength = 3.6;
    if (boss && boss.tailHandlePos) {
      this.tongueAnchorPos.copy(boss.tailHandlePos);
    }
    // Rebote cómico elástico de Frogbert al soltar la mole
    this.squashStretch.set(0.75, 1.35, 0.75);
  }

  handleBossSwing(dt, boss, input) {
    // 1. Inmovilizar desplazamiento mientras gira el robot gigante (anclado como en Mario 64)
    this.velocity.set(0, 0, 0);

    // 2. Girar y mirar directamente al robot en sincronía 360°
    if (boss) {
      this.currentBoss = boss;
      this.facingAngle = boss.spinAngle;
      this.mesh.rotation.y = boss.spinAngle;

      // 3. Extender y mantener la lengua conectada desde la boca hasta la manija de la cola
      const mouthPos = new THREE.Vector3();
      if (this.mouth) {
        this.mouth.getWorldPosition(mouthPos);
      } else {
        mouthPos.copy(this.position).add(new THREE.Vector3(0, 0.65, 0));
      }

      const targetPos = boss.tailHandlePos || boss.mesh.position;
      this.tongueAnchorPos.copy(targetPos);
      this.updateBossTongueMesh(mouthPos, targetPos);

      // 4. Polvo centrífugo en las patas según la velocidad de giro
      if (this.particles && Math.random() < Math.min(0.85, (boss.spinSpeed || 4) / 10)) {
        const offset = (Math.random() - 0.5) * 0.9;
        const footPos = this.position.clone().add(new THREE.Vector3(offset, 0.05, offset));
        this.particles.spawnDustPuff(footPos, 2, 0xe1b12c);
      }
    }
  }

  updateBossTongueMesh(mouthWorld, targetWorld) {
    if (!this.tongueMesh) return;
    this.tongueMesh.visible = true;

    const dist = mouthWorld.distanceTo(targetWorld);
    if (dist < 0.1) {
      this.tongueMesh.visible = false;
      return;
    }

    this.tongueMesh.position.copy(mouthWorld);
    // Grosor cómico destacado (1.4x) y longitud exacta hasta la cola
    this.tongueMesh.scale.set(1.4, 1.4, dist);
    this.tongueMesh.lookAt(targetWorld);
  }

  handleCollisions(dt, platforms, camera, input = null) {
    this.fallPeakY = Math.max(this.fallPeakY, this.position.y, this.prevPosition.y);
    // 1. Colisión sólida contra el tronco central del árbol (cilindro cónico)
    if (this.hasTrunkCollision && this.position.y < WORLD.TRUNK_HEIGHT + .2) {
      const trunkRadius = trunkRadiusAt(this.position.y);
      const distXZ = Math.hypot(this.position.x, this.position.z);
      const minTrunkDist = trunkRadius + 0.35;
      if (distXZ < minTrunkDist && distXZ > 0.001) {
        const nx = this.position.x / distXZ;
        const nz = this.position.z / distXZ;
        this.position.x = nx * minTrunkDist;
        this.position.z = nz * minTrunkDist;

        const inwardVel = this.velocity.x * nx + this.velocity.z * nz;
        if (inwardVel < 0) {
          this.velocity.x -= inwardVel * nx;
          this.velocity.z -= inwardVel * nz;
        }
      }
    }

    // 2. Apoyo y aterrizaje vertical sobre plataformas (Detección continua fluida)
    this.wasGrounded = this.isGrounded;
    this.isGrounded = false;
    const footRadius = 0.55;

    let bestGroundY = -9999;
    let bestPlatform = null;

    platforms.forEach(p => {
      if (p.isWalkable === false) return;
      if (p.supportsFoot && !p.supportsFoot(this.position, footRadius)) return;

      const box = p.getBounds ? p.getBounds() : (p.box || (p.box = new THREE.Box3().setFromObject(p.mesh)));

      // Huella horizontal sobre la plataforma
      if (
        this.position.x >= box.min.x - footRadius &&
        this.position.x <= box.max.x + footRadius &&
        this.position.z >= box.min.z - footRadius &&
        this.position.z <= box.max.z + footRadius
      ) {
        const topY = box.max.y;
        // Colisión horizontal contra el borde de hojas/plataformas al caminar o caer (nunca frena al saltar hacia arriba)
        if (p.requiresLanding && this.velocity.y <= 0 && this.position.y < topY - 0.25 && this.position.y + 0.9 > box.min.y) {
          const cx = (box.min.x + box.max.x) * 0.5;
          const cz = (box.min.z + box.max.z) * 0.5;
          const halfX = (box.max.x - box.min.x) * 0.5 + footRadius * 0.7;
          const halfZ = (box.max.z - box.min.z) * 0.5 + footRadius * 0.7;
          const dx = this.position.x - cx;
          const dz = this.position.z - cz;
          const penX = halfX - Math.abs(dx);
          const penZ = halfZ - Math.abs(dz);
          if (penX > 0 && penZ > 0) {
            if (penX < penZ) {
              this.position.x += dx >= 0 ? penX : -penX;
              this.velocity.x = 0;
            } else {
              this.position.z += dz >= 0 ? penZ : -penZ;
              this.velocity.z = 0;
            }
            return;
          }
        }
        if (p.requiresLanding && this.prevPosition.y < topY - .22) return;
        const dy = this.position.y - topY;
        const fallStep = Math.max(0.65, Math.abs(this.velocity.y * dt) + 0.35);

        // Aterrizaje suave o pisada sobre la plataforma
        if (this.velocity.y <= 0 && dy >= -fallStep && dy <= 0.85) {
          if (topY > bestGroundY) {
            bestGroundY = topY;
            bestPlatform = p;
          }
        }
      }
    });

    if (bestPlatform !== null) {
      const previousVy = this.velocity.y;
      this.position.y = bestGroundY;
      this.velocity.y = 0;
      this.isGrounded = true;
      this.isChargedJumpAir = false;

      const fallDrop = this.fallPeakY - bestGroundY;
      this.fallPeakY = bestGroundY;
      if (!this.wasGrounded && this.fallDamageUnlocked && previousVy < -12 && fallDrop > WORLD.FALL_SAFE_DROP) {
        const damage = fallDrop >= 28 ? 3 : fallDrop >= 16 ? 2 : 1;
        if (this.takeHit(null, damage)) {
          this.lastFallDamage = damage;
          this.fallDamageFlash = 1.8;
          camera?.addTrauma(.55);
          this.particles?.spawnShockwave(this.position, 0xe76b55);
        }
      }

      // Impacto de aterrizaje
      if (!this.wasGrounded) {
        if (previousVy < -4) {
          audio.playLand();
          this.squashStretch.set(1.28, 0.72, 1.28);
          if (this.particles) {
            this.particles.spawnDustPuff(this.position, 6);
          }
          if (camera && previousVy < -16) {
            camera.addTrauma(0.35);
          }
        }

        // Al aterrizar: si mantuvo el botón en el aire, transferir a carga en suelo; si fue tap corto, saltito inmediato
        if (this.lives > 0 && input?.keys?.isJumpHeld && this.airChargeTime >= 0.12) {
          this.isChargingJump = true;
          this.chargeTime = Math.min(this.airChargeTime, 0.45);
          this.airChargeTime = 0;
          this.jumpBuffer = 0;
        } else if (this.jumpBuffer > 0 && this.lives > 0) {
          const activeJump = this.highJumpTimer > 0 ? this.jumpForce * 1.4 : this.jumpForce;
          this.velocity.y = activeJump * 0.85;
          this.isGrounded = false;
          this.jumpBuffer = 0;
          this.coyoteTime = 0;
          audio.playJump(0.85);
          this.squashStretch.set(0.76, 1.36, 0.76);
          if (this.particles) {
            this.particles.spawnDustPuff(this.position, 6);
          }
        }
      }

      if (bestPlatform.onFrogStep) {
        bestPlatform.onFrogStep(dt, this);
      }
    }

    if (this.position.y < -8) {
      this.respawnAtCheckpoint();
    }
  }

  collectCoin() {
    audio.playCoin();
    this.coins++;
  }

  applyPotion(type) {
    if (type === 'jump') {
      this.highJumpTimer = 20.0;
    } else if (type === 'water') {
      this.hasWaterBounce = true;
    } else if (type === 'robot') {
      this.hasRobotDisguise = true;
    }
    this.syncPotionVisuals();
  }

  consumeWaterBounce() {
    if (!this.hasWaterBounce) return false;
    this.hasWaterBounce = false;
    this.velocity.y = 19.5;
    this.isGrounded = false;
    this.invulnerableTimer = 0.6;
    audio.playJump(1.0);
    if (this.particles) {
      this.particles.spawnWaterSplash(this.position, 22);
      this.particles.spawnShockwave(this.position, 0x38bdf8);
    }
    this.syncPotionVisuals();
    return true;
  }

  breakRobotDisguise() {
    if (!this.hasRobotDisguise) return;
    this.hasRobotDisguise = false;
    if (this.particles) {
      this.particles.spawnSparks(this.position, 14);
    }
    this.syncPotionVisuals();
  }

  triggerSpinThrow() {
    this.spinThrowTimer = 0.28;
  }

  syncPotionVisuals() {
    if (!this.frogMat || !this.bellyMat) return;
    if (this.robotGear) this.robotGear.visible = this.hasRobotDisguise;
    if (this.hasRobotDisguise) {
      this.frogMat.color.setHex(0x94a3b8);
      this.bellyMat.color.setHex(0x475569);
    } else if (this.hasWaterBounce) {
      this.frogMat.color.setHex(0x38bdf8);
      this.bellyMat.color.setHex(0xbae6fd);
    } else {
      this.frogMat.color.setHex(0xb5e65b);
      this.bellyMat.color.setHex(0xe8ce74);
    }
  }

  takeHit(knockbackDir = null, damage = 1) {
    if (this.invulnerableTimer > 0) return false;
    this.lives = Math.max(0, this.lives - damage);
    audio.playHurt();
    this.triggerHeartBreakAnimation();
    this.invulnerableTimer = 1.6;
    this.tongueState = 'idle';
    if (this.tongueMesh) this.tongueMesh.visible = false;

    if (this.particles) {
      this.particles.spawnSparks(this.position, 8);
    }
    this.squashStretch.set(1.3, 0.7, 1.3);

    if (knockbackDir) {
      this.velocity.x += knockbackDir.x * 6;
      this.velocity.z += knockbackDir.z * 6;
      this.velocity.y = Math.max(this.velocity.y, 4.5);
    }

    return true;
  }

  respawnAtCheckpoint() {
    this.lives = Math.max(0, this.lives - 1);
    audio.playHurt();
    this.triggerHeartBreakAnimation();
    this.position.copy(this.lastCheckpoint);
    this.prevPosition.copy(this.lastCheckpoint);
    this.fallPeakY = this.position.y;
    this.platformImpulse.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    this.invulnerableTimer = 1.8;
    this.tongueState = 'idle';
    if (this.tongueMesh) this.tongueMesh.visible = false;
  }

  setCheckpoint(pos) {
    this.lastCheckpoint.copy(pos);
    if (pos.y >= WORLD.FIRST_CHECKPOINT_Y) this.fallDamageUnlocked = true;
    audio.playCheckpoint();
    if (this.particles) {
      this.particles.spawnSparks(pos, 15);
      this.particles.spawnShockwave(pos, 0x2ecc71);
    }
  }

  updateAnimation(dt, input, boss = null) {
    // Restaurar squash & stretch suavemente con curva de retorno
    this.squashStretch.lerp(new THREE.Vector3(1, 1, 1), dt * 10);
    if (this.modelContainer) {
      this.modelContainer.scale.set(
        this.squashStretch.x,
        this.squashStretch.y,
        this.squashStretch.z
      );
    }
    this.body.scale.set(1.1, 0.85, 1.0);

    const activeBoss = boss || this.currentBoss;
    const isGrabbing = this.isSwingingBoss || (activeBoss && activeBoss.state === 'grabbed');

    if (isGrabbing && activeBoss) {
      const spinSpeed = activeBoss.spinSpeed || 4.0;
      const speedRatio = Math.min(1.0, spinSpeed / 14.0);

      // 1. Inclinación de contrapeso hacia atrás contra el arrastre inercial del robot
      const targetLeanX = -0.25 - speedRatio * 0.18;
      const targetTiltZ = -0.06 - speedRatio * 0.08;
      this.modelContainer.rotation.x = THREE.MathUtils.lerp(this.modelContainer.rotation.x, targetLeanX, dt * 12);
      this.modelContainer.rotation.z = THREE.MathUtils.lerp(this.modelContainer.rotation.z, targetTiltZ, dt * 12);
      this.modelContainer.position.y = THREE.MathUtils.lerp(this.modelContainer.position.y, 0.50 - speedRatio * 0.08, dt * 12);

      // 2. Boca cómica bien abierta sosteniendo la lengua tensa
      if (this.mouth) {
        this.mouth.scale.set(1.3, 1.85, 1.25);
        this.mouth.position.set(0, 0.08, 0.65);
      }

      // 3. Mejillas infladas al máximo por la tensión de agarre
      this.cheeks.forEach(c => {
        const s = 1.25 + speedRatio * 0.35;
        c.scale.set(s, s, s);
      });

      // 4. Ojos decididos, concentrados y fijos en el robot
      this.eyelids.forEach((el, i) => {
        el.rotation.x = -Math.PI / 3.0;
        el.rotation.z = (i === 0) ? -0.35 : 0.35;
      });
      this.pupils.forEach(p => {
        p.scale.set(1.25, 1.25, 1.25);
        p.visible = true;
      });

      // 5. Patas flexionadas en postura atlética de giro y soporte
      if (this.legs.length >= 2) {
        this.legs[0].rotation.x = -0.35 + Math.sin(this.animTime * 4) * 0.12;
        this.legs[1].rotation.x = 0.35 - Math.sin(this.animTime * 4) * 0.12;
      }

      // 6. Brazos extendidos hacia adelante sosteniendo la tensión
      this.arms.forEach(arm => {
        arm.rotation.x = -0.75;
        arm.position.y = -0.08;
      });

      return;
    }

    // Regreso suave de rotaciones de contrapeso al estado normal
    if (this.modelContainer) {
      this.modelContainer.rotation.x = THREE.MathUtils.lerp(this.modelContainer.rotation.x, 0, dt * 8);
      this.modelContainer.rotation.z = THREE.MathUtils.lerp(this.modelContainer.rotation.z, 0, dt * 8);
      this.modelContainer.position.y = THREE.MathUtils.lerp(this.modelContainer.position.y, 0.60, dt * 8);
    }
    if (this.mouth) {
      this.mouth.scale.lerp(new THREE.Vector3(1, 1, 1), dt * 10);
      this.mouth.position.set(0, 0.05, 0.6);
    }
    this.cheeks.forEach(c => c.scale.lerp(new THREE.Vector3(1, 1, 1), dt * 10));
    this.arms.forEach((a, i) => {
      a.rotation.x = -0.2;
      a.position.set(i === 0 ? -0.46 : 0.46, -0.2, 0.4);
    });
    this.eyelids.forEach(el => {
      el.rotation.z = THREE.MathUtils.lerp(el.rotation.z, 0, dt * 10);
      el.rotation.x = THREE.MathUtils.lerp(el.rotation.x, -Math.PI / 2.8, dt * 10);
    });

    // Parpadeo y reacción de ojos
    const blinkPhase = (this.animTime / 8) % 4.7;
    const blink = blinkPhase > 4.5;
    this.eyes.forEach(eye => { eye.scale.y = blink ? .12 : 1; });
    this.eyelids.forEach(el => { el.rotation.x = blink ? .25 : -Math.PI / 2.8; });
    this.pupils.forEach(p => {
      p.scale.y = blink ? 0.1 : 1.0;
    });

    if (this.isGrounded) {
      const moving = Math.hypot(this.velocity.x, this.velocity.z) > 0.5;
      if (moving) {
        const hop = Math.abs(Math.sin(this.animTime * 1.5));
        this.body.position.y = hop * 0.25;
        this.legs[0].rotation.x = Math.sin(this.animTime * 1.5) * 0.6;
        this.legs[1].rotation.x = -Math.sin(this.animTime * 1.5) * 0.6;
      } else if (!this.isChargingJump) {
        const breathe = 1 + Math.sin(this.animTime * 0.32) * 0.035;
        this.belly.scale.set(0.92 * breathe, 0.82 / breathe, 0.52 * breathe);
        this.body.position.y = Math.sin(this.animTime * .32) * .025;
        this.legs.forEach(leg => { leg.rotation.x *= Math.exp(-dt * 9); });
      }
    } else {
      this.legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(this.animTime * 2 + i) * 0.5 - 0.4;
      });
    }
  }

  updateShadow(platforms) {
    let groundY = -999;
    const checkRadius = 0.55;

    platforms.forEach(p => {
      if (p.isWalkable === false || (p.supportsFoot && !p.supportsFoot(this.position, checkRadius))) return;
      const box = p.getBounds ? p.getBounds() : (p.box || (p.box = new THREE.Box3().setFromObject(p.mesh)));
      if (
        this.position.x >= box.min.x - checkRadius &&
        this.position.x <= box.max.x + checkRadius &&
        this.position.z >= box.min.z - checkRadius &&
        this.position.z <= box.max.z + checkRadius
      ) {
        if (box.max.y <= this.position.y + 0.15 && box.max.y > groundY) {
          groundY = box.max.y;
        }
      }
    });

    if (groundY > -900) {
      const heightAbove = Math.max(0, this.position.y - groundY);
      const scale = Math.max(0.55, 1.18 - heightAbove * 0.035);
      this.shadow.visible = true;
      this.shadow.position.set(this.position.x, groundY + 0.04, this.position.z);
      this.shadow.scale.set(scale, scale, 1);
      this.shadow.material.opacity = Math.max(0.45, 0.85 - heightAbove * 0.025);

      if (this.shadowRing) {
        if (heightAbove > 0.18) {
          const ringScale = Math.min(1.35, 0.92 + heightAbove * 0.03);
          this.shadowRing.visible = true;
          this.shadowRing.position.set(this.position.x, groundY + 0.045, this.position.z);
          this.shadowRing.scale.set(ringScale, ringScale, 1);
          this.shadowRing.material.opacity = Math.max(0.18, 0.44 - heightAbove * 0.012);
        } else {
          this.shadowRing.visible = false;
        }
      }
    } else {
      this.shadow.visible = false;
      if (this.shadowRing) this.shadowRing.visible = false;
    }
  }

  setSleepingPose(sleeping) {
    if (sleeping) {
      // Frogbert tumbado plácidamente de lado / boca arriba con los ojos cerrados
      this.modelContainer.rotation.z = Math.PI * 0.42;
      this.modelContainer.rotation.x = -Math.PI * 0.12;
      this.modelContainer.position.y = 0.28;
      // Cerrar párpados completamente
      this.eyelids.forEach(el => {
        el.rotation.x = 0;
      });
      // Ocultar pupilas para simular sueño
      this.pupils.forEach(p => { p.visible = false; });
    } else {
      this.modelContainer.rotation.z = 0;
      this.modelContainer.rotation.x = 0;
      this.modelContainer.position.y = 0.60;
      this.eyelids.forEach(el => {
        el.rotation.x = -Math.PI / 2.8;
      });
      this.pupils.forEach(p => { p.visible = true; });
    }
  }

  setAngryPose(angry) {
    if (angry) {
      // Párpados enojados inclinados y ceño fruncido
      this.eyelids.forEach((el, i) => {
        el.rotation.x = -Math.PI / 3.2;
        el.rotation.z = (i === 0) ? -0.35 : 0.35;
      });
      // Inflar ligeramente las mejillas
      this.cheeks.forEach(c => c.scale.set(1.4, 1.4, 1.4));
      // Postura erguida y desafiante
      this.modelContainer.scale.set(1.05, 1.15, 1.05);
    } else {
      this.eyelids.forEach(el => {
        el.rotation.z = 0;
        el.rotation.x = -Math.PI / 2.8;
      });
      this.cheeks.forEach(c => c.scale.set(1, 1, 1));
      this.modelContainer.scale.set(1, 1, 1);
    }
  }
}
