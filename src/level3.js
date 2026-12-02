import * as THREE from 'three';
import { TalacorpHelicopter } from './helicopter.js';
import { createPatoLemusModel } from './pato-lemus-model.js';
import { SwampFly } from './bugs.js';
import { audio } from './audio.js';
import { createLemusBanner } from './banner.js';

export class Level3 {
  constructor(scene, particles = null) {
    this.scene = scene;
    this.particles = particles;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.platforms = [];
    this.dynamicPlatforms = [];
    this.anchors = [];
    this.bugs = [];
    this.coins = [];
    this.trashItems = [];
    this.miniRobots = [];
    this.thrownTrash = [];
    this.bossBombs = [];

    this.heldTrash = null;
    this.pendingThrowTimer = 0;
    this.tongueGrabTimer = 0;
    this.tongueGrabTarget = new THREE.Vector3();
    this.time = 0;
    this.isVictory = false;
    this.onVictoryCallback = null;

    // Estado del jefe aéreo (Pato Lemus en Helicóptero)
    this.bossHp = 8;
    this.bossMaxHp = 8;
    this.bossPhase = 1;
    this.bossState = 'intro'; // 'intro' | 'flying' | 'hurt' | 'crashing' | 'defeated'
    this.introTimer = 2.4;
    this.bossAngle = 0;
    this.bossTimer = 0;
    this.attackTimer = 2.6;
    this.shockwaveTimer = 4.5;
    this.phaseBannerTimer = 0;
    this.hurtTimer = 0;
    this.crashTimer = 0;
    this.bladeSoundTimer = 0;
    this.camera = null;
    this.bossPos = new THREE.Vector3(0, 7.8, -5.5);
    this.shockwaves = [];
    this.embers = [];
    this.beacons = [];
    this.floatingBarrels = [];
    this.toxicBubbles = [];
    this.companion = null;
    this.companionCooldown = 4.0;
    this.companionDistractTimer = 0;

    this.buildArena();
    this.buildBossHelicopter();
    this.spawnCompanion();
    this.spawnTrash(6);
    this.spawnMiniRobots();
    this.spawnFlies();
  }

  buildArena() {
    // Agua tóxica rodeando la arena
    const waterMat = new THREE.MeshLambertMaterial({
      color: 0x163832,
      transparent: true,
      opacity: 0.9,
      flatShading: true
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(140, 140, 12, 12), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.2;
    this.group.add(water);

    // Arena principal octogonal (desembocadura / helipuerto del pantano)
    const arenaRadius = 15.5;
    const arenaMat = new THREE.MeshLambertMaterial({ color: 0x3b4d3b, flatShading: true });
    const rimMat = new THREE.MeshLambertMaterial({ color: 0x5c4732, flatShading: true });

    const arenaBase = new THREE.Mesh(new THREE.CylinderGeometry(arenaRadius, arenaRadius + 1.4, 2.4, 16), rimMat);
    arenaBase.position.set(0, -0.2, 0);
    this.group.add(arenaBase);

    const arenaTop = new THREE.Mesh(new THREE.CylinderGeometry(arenaRadius - 0.3, arenaRadius - 0.3, 0.4, 16), arenaMat);
    arenaTop.position.set(0, 0.85, 0);
    this.group.add(arenaTop);

    // Círculo central decorativo TALACORP
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xd97706 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.7, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1.07;
    this.group.add(ring);

    const arenaBox = new THREE.Box3(
      new THREE.Vector3(-arenaRadius, -1, -arenaRadius),
      new THREE.Vector3(arenaRadius, 1.05, arenaRadius)
    );
    this.platforms.push({
      mesh: arenaTop,
      isWalkable: true,
      getBounds: () => arenaBox,
      supportsFoot: (pos, r = 0.55) => Math.hypot(pos.x, pos.z) <= arenaRadius + r * 0.5
    });

    // 4 torres de tierra elevadas (zonas seguras contra los mini-robots y mejor ángulo de tiro)
    this.towerColliders = [];
    this.towerPlatforms = [];
    const platMat = new THREE.MeshLambertMaterial({ color: 0x6b4c35, flatShading: true });
    const platTopMat = new THREE.MeshLambertMaterial({ color: 0x2f7d44, flatShading: true });
    const towerRadius = 3.15;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const px = Math.cos(ang) * 10.6;
      const pz = Math.sin(ang) * 10.6;
      const platGroup = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(towerRadius - 0.1, towerRadius + 0.3, 2.3, 8), platMat);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(towerRadius, towerRadius, 0.38, 8), platTopMat);
      top.position.y = 1.25;
      platGroup.add(base, top);
      platGroup.position.set(px, 2.0, pz);
      this.group.add(platGroup);

      const collider = { x: px, z: pz, radius: towerRadius + 0.15, baseRadius: towerRadius };
      this.towerColliders.push(collider);
      const towerBox = new THREE.Box3(
        new THREE.Vector3(px - towerRadius, 0.8, pz - towerRadius),
        new THREE.Vector3(px + towerRadius, 3.44, pz + towerRadius)
      );
      const platEntry = {
        mesh: platGroup,
        px,
        pz,
        box: towerBox,
        collider,
        radius: towerRadius,
        isWalkable: true,
        requiresLanding: true,
        getBounds: () => towerBox,
        supportsFoot: (pos, r = 0.55) => Math.hypot(pos.x - px, pos.z - pz) <= platEntry.radius + r * 0.4
      };
      this.towerPlatforms.push(platEntry);
      this.platforms.push(platEntry);
    }

    // Barriles tóxicos y desechos decorativos alrededor de la arena
    const barrelMat = new THREE.MeshLambertMaterial({ color: 0x3b6e28, flatShading: true });
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const dist = 19 + (i % 3) * 3.5;
      const barrel = new THREE.Group();
      barrel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.4, 10), barrelMat));
      barrel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.25, 10), hazardMat));
      barrel.position.set(Math.cos(ang) * dist, 0.0, Math.sin(ang) * dist);
      barrel.rotation.set(0.4, ang, 0.3);
      this.group.add(barrel);
      this.floatingBarrels.push({ mesh: barrel, baseY: 0.0, phase: i * 0.85 });
    }

    // Burbujas tóxicas en el agua alrededor de la arena
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xa3e635, transparent: true, opacity: 0.72 });
    const bubbleGeo = new THREE.SphereGeometry(0.26, 6, 5);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.2;
      const dist = 17.5 + (i % 4) * 2.8;
      const b = new THREE.Mesh(bubbleGeo, bubbleMat);
      b.position.set(Math.cos(ang) * dist, -0.4 + (i % 3) * 0.3, Math.sin(ang) * dist);
      this.group.add(b);
      this.toxicBubbles.push({ mesh: b, speed: 0.8 + (i % 3) * 0.35 });
    }

    // Banderas de Pato Lemus alrededor de la arena y luciérnagas ambientales
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x78350f, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.25;
      const bx = Math.cos(ang) * 14.3;
      const bz = Math.sin(ang) * 14.3;
      const stand = new THREE.Group();
      stand.position.set(bx, 2.8, bz);
      stand.rotation.y = -ang + Math.PI / 2;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 4.4, 6), poleMat);
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.75, 6), poleMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(0.8, 2.05, 0);

      const banner = createLemusBanner(1.5, 2.7, { dirty: i % 2 === 1 });
      banner.position.set(0.9, 0.7, 0);
      stand.add(post, crossbar, banner);
      this.group.add(stand);
    }

    this.fireflies = [];
    const ffMat = new THREE.MeshBasicMaterial({ color: 0xd9f99d });
    const ffGeo = new THREE.SphereGeometry(0.11, 5, 4);
    for (let i = 0; i < 20; i++) {
      const ff = new THREE.Mesh(ffGeo, ffMat);
      const base = new THREE.Vector3((Math.random() - 0.5) * 24, 2.0 + Math.random() * 4.5, (Math.random() - 0.5) * 24);
      ff.position.copy(base);
      this.group.add(ff);
      this.fireflies.push({ mesh: ff, base, phase: i * 1.1 });
    }

    // Brasas volcánicas ascendentes y balizas de peligro en el borde de la arena
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const emberGeo = new THREE.SphereGeometry(0.09, 4, 4);
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 6 + Math.random() * 14;
      const ember = new THREE.Mesh(emberGeo, emberMat);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const y = 0.5 + Math.random() * 10;
      ember.position.set(x, y, z);
      this.group.add(ember);
      this.embers.push({ mesh: ember, x, z, speed: 1.8 + Math.random() * 2.4, phase: i * 0.7 });
    }

    const beaconPostMat = new THREE.MeshLambertMaterial({ color: 0x334155, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const bx = Math.cos(ang) * 14.8;
      const bz = Math.sin(ang) * 14.8;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.4, 6), beaconPostMat);
      post.position.set(bx, 1.7, bz);
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), bulbMat);
      bulb.position.set(bx, 2.55, bz);
      this.group.add(post, bulb);
      this.beacons.push({ bulb, mat: bulbMat, phase: i * 1.5 });
    }
  }

  buildBossHelicopter() {
    this.helicopter = new TalacorpHelicopter(this.group);
    this.helicopter.mesh.visible = true;
    this.helicopter.mesh.scale.setScalar(1.45);
    this.helicopter.isFlying = true;
    this.helicopter.rotorSpeed = 28;
    this.helicopter.mesh.position.copy(this.bossPos);

    // Reflector aéreo del helicóptero y luz dramática de jefe final
    const spotGeo = new THREE.ConeGeometry(3.8, 9.5, 16, 1, true);
    this.bossSpotlightMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.bossSpotlight = new THREE.Mesh(spotGeo, this.bossSpotlightMat);
    this.bossSpotlight.position.set(0, -5.0, 1.2);
    this.helicopter.mesh.add(this.bossSpotlight);

    this.bossLight = new THREE.PointLight(0xf97316, 2.4, 28);
    this.bossLight.position.set(0, -1.2, 0);
    this.helicopter.mesh.add(this.bossLight);

    // Pato Lemus pilotando / asomado en la cabina del helicóptero (oculto durante la intro de abordaje)
    const patoModel = createPatoLemusModel();
    this.patoPilot = patoModel.mesh;
    this.patoPilot.scale.setScalar(0.55);
    this.patoPilot.position.set(0, 0.85, 0.65);
    this.patoPilot.visible = false;
    this.helicopter.mesh.add(this.patoPilot);

    // Pato Lemus abajo del helicóptero para la animación inicial de subida
    const patoGroundModel = createPatoLemusModel();
    this.patoGround = patoGroundModel.mesh;
    this.patoGround.scale.setScalar(0.68);
    this.patoGround.position.set(0, 1.05, -3.5);
    this.group.add(this.patoGround);
  }

  createMiniRobotMesh() {
    const group = new THREE.Group();
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8, flatShading: true });
    const armorMat = new THREE.MeshLambertMaterial({ color: 0x475569, flatShading: true });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.95), metalMat);
    body.position.y = 0.65;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.6, 0.42, 8), armorMat);
    head.position.set(0, 1.25, 0.04);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 0.18), visorMat);
    visor.position.set(0, 1.24, 0.48);

    // Misma antena roja que el disfraz de Frogbert
    const antennaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.65, 6), metalMat);
    antennaPole.position.set(0, 1.72, 0.04);
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), visorMat);
    antennaTip.position.set(0, 2.08, 0.04);

    [-0.58, 0.58].forEach(x => {
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.34), armorMat);
      shoulder.position.set(x, 0.9, 0.04);
      group.add(shoulder);
    });
    [-0.3, 0.3].forEach(x => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 0.45), armorMat);
      foot.position.set(x, 0.12, 0.05);
      group.add(foot);
    });

    group.add(body, head, visor, antennaPole, antennaTip);
    return group;
  }

  spawnMiniRobots() {
    const spawns = [
      new THREE.Vector3(-7.5, 1.05, -4.5),
      new THREE.Vector3(7.5, 1.05, -4.5),
      new THREE.Vector3(0, 1.05, -9.5)
    ];
    spawns.forEach((pos, idx) => {
      const mesh = this.createMiniRobotMesh();
      mesh.position.copy(pos);
      this.group.add(mesh);
      this.miniRobots.push({
        mesh,
        spawn: pos.clone(),
        position: pos.clone(),
        active: true,
        respawnTimer: 0,
        isRobot: true,
        phase: idx * 2.1
      });
    });
  }

  createTrashMesh(variant) {
    const group = new THREE.Group();
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xa3e635, wireframe: true, transparent: true, opacity: 0.5 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.05, 14), glowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);

    const slimeMat = new THREE.MeshLambertMaterial({ color: 0x65a30d, flatShading: true });
    const rustMat = new THREE.MeshLambertMaterial({ color: 0x7c2d12, flatShading: true });

    // Charco de lodo/desagüe debajo de cada desecho
    const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.78, 0.06, 9), slimeMat);
    puddle.position.y = 0.03;
    group.add(puddle);

    if (variant === 0) {
      // Lata/tambo oxidado de desagüe con etiqueta y tapa abierta
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.48, 0.96, 10),
        new THREE.MeshLambertMaterial({ color: 0x94a3b8, flatShading: true })
      );
      can.position.y = 0.54;
      can.rotation.z = 0.28;
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.47, 0.48, 0.34, 10),
        new THREE.MeshLambertMaterial({ color: 0xdc2626, flatShading: true })
      );
      band.position.y = 0.54;
      band.rotation.z = 0.28;
      const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 5, 10), rustMat);
      rimTop.rotation.x = Math.PI / 2;
      rimTop.rotation.y = -0.28;
      rimTop.position.set(-0.13, 0.99, 0);
      const ooze = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), slimeMat);
      ooze.position.set(-0.22, 0.95, 0.12);
      group.add(can, band, rimTop, ooze);
    } else if (variant === 1) {
      // Botella/garrafón tóxico de alcantarilla
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.42, 0.85, 8),
        new THREE.MeshLambertMaterial({ color: 0x16a34a, flatShading: true })
      );
      bottle.position.y = 0.48;
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 0.32, 8),
        new THREE.MeshLambertMaterial({ color: 0x15803d, flatShading: true })
      );
      neck.position.y = 1.02;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.12, 8),
        new THREE.MeshLambertMaterial({ color: 0xfacc15, flatShading: true })
      );
      cap.position.y = 1.22;
      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.37, 0.41, 0.28, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      label.position.y = 0.46;
      group.add(bottle, neck, cap, label);
    } else {
      // Llanta vieja con tubo oxidado de drenaje atravesado
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.22, 7, 12),
        new THREE.MeshLambertMaterial({ color: 0x1e293b, flatShading: true })
      );
      tire.rotation.x = Math.PI / 2 - 0.2;
      tire.position.y = 0.34;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.35, 8), rustMat);
      pipe.rotation.set(0.35, 0.2, 1.15);
      pipe.position.set(0.05, 0.44, 0);
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), slimeMat);
      moss.position.set(-0.32, 0.46, 0.18);
      group.add(tire, pipe, moss);
    }

    return group;
  }

  spawnTrash(count = 6) {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 5.5 + (i % 2) * 4.5;
      const pos = new THREE.Vector3(Math.cos(ang) * dist, 1.05, Math.sin(ang) * dist);
      const mesh = this.createTrashMesh(i % 3);
      mesh.position.copy(pos);
      this.group.add(mesh);
      this.trashItems.push({
        mesh,
        position: pos,
        active: true,
        respawnTimer: 0,
        variant: i % 3
      });
    }
  }

  spawnFlies() {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const fly = new SwampFly(this.group, new THREE.Vector3(Math.cos(ang) * 8.5, 2.4, Math.sin(ang) * 8.5));
      this.bugs.push(fly);
    }
  }

  spawnCompanion() {
    const group = new THREE.Group();
    const skinMat = new THREE.MeshLambertMaterial({ color: 0x22d3ee, flatShading: true });
    const bellyMat = new THREE.MeshLambertMaterial({ color: 0xfef08a, flatShading: true });
    const bandanaMat = new THREE.MeshLambertMaterial({ color: 0xf97316, flatShading: true });
    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), skinMat);
    body.scale.set(1.05, 0.88, 1.1);
    body.position.y = 0.45;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), bellyMat);
    belly.position.set(0, 0.42, 0.2);

    // Pañuelo naranja de explorador y campana dorada para llamar la atención
    const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.14, 8), bandanaMat);
    bandana.position.set(0, 0.68, 0);
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    bell.position.set(0, 0.96, 0.06);

    [-0.18, 0.18].forEach(x => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), eyeWhite);
      eye.position.set(x, 0.78, 0.24);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.065, 5, 4), pupilMat);
      pupil.position.set(x, 0.79, 0.34);
      group.add(eye, pupil);
    });

    const decoyRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide
    });
    const decoyRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.25, 24), decoyRingMat);
    decoyRing.rotation.x = -Math.PI / 2;
    decoyRing.position.y = 0.08;
    decoyRing.visible = false;

    group.add(body, belly, bandana, bell, decoyRing);
    const startPos = new THREE.Vector3(-3.5, 1.05, 6.5);
    group.position.copy(startPos);
    this.group.add(group);

    this.companion = {
      mesh: group,
      bell,
      decoyRing,
      decoyRingMat,
      position: startPos.clone(),
      targetPos: startPos.clone(),
      hopPhase: 0
    };
  }

  updateCompanion(dt, frog) {
    if (!this.companion) return;
    const comp = this.companion;
    const isFighting = this.bossState === 'flying' || this.bossState === 'hurt';

    if (this.companionDistractTimer > 0) {
      this.companionDistractTimer = Math.max(0, this.companionDistractTimer - dt);
      comp.decoyRing.visible = true;
      const pulse = 1 + Math.sin(this.time * 14) * 0.22;
      comp.decoyRing.scale.setScalar(pulse);
      comp.decoyRingMat.opacity = 0.55 + Math.sin(this.time * 14) * 0.25;
      comp.bell.scale.setScalar(1.35 + Math.sin(this.time * 18) * 0.25);
      if (this.companionDistractTimer <= 0) {
        comp.decoyRing.visible = false;
        comp.bell.scale.setScalar(1);
      }
    } else if (isFighting) {
      this.companionCooldown -= dt;
      if (this.companionCooldown <= 0) {
        this.companionCooldown = 8.0;
        this.companionDistractTimer = 4.0;
        // Elegir un punto en el lado opuesto de Frogbert para alejar a los bots
        if (frog) {
          const awayX = -frog.position.x * 0.72;
          const awayZ = -frog.position.z * 0.72;
          const len = Math.hypot(awayX, awayZ);
          const scale = len > 11.5 ? 11.5 / len : (len < 4 ? 7 / Math.max(len, 0.1) : 1);
          comp.targetPos.set(awayX * scale, 1.05, awayZ * scale);
        }
        audio.playBlab();
        if (this.particles) {
          this.particles.spawnShockwave(comp.position, 0x22d3ee);
          this.particles.spawnSparks(comp.position, 14);
        }
      } else if (frog) {
        // Seguir cerca de Frogbert mientras recarga
        const ang = this.time * 1.1;
        comp.targetPos.set(
          THREE.MathUtils.clamp(frog.position.x + Math.cos(ang) * 3.8, -12.5, 12.5),
          1.05,
          THREE.MathUtils.clamp(frog.position.z + Math.sin(ang) * 3.8, -12.5, 12.5)
        );
      }
    }

    const toTarget = new THREE.Vector3(comp.targetPos.x - comp.position.x, 0, comp.targetPos.z - comp.position.z);
    const dist = toTarget.length();
    if (dist > 0.25) {
      toTarget.divideScalar(dist);
      const speed = this.companionDistractTimer > 0 ? 11.5 : 6.5;
      comp.position.addScaledVector(toTarget, Math.min(dist, speed * dt));
      comp.mesh.rotation.y = Math.atan2(toTarget.x, toTarget.z);
      comp.hopPhase += dt * 14;
    } else {
      comp.hopPhase += dt * 5;
    }

    // Evitar meterse dentro de las 4 torres de tierra
    for (const tower of this.towerColliders) {
      const dx = comp.position.x - tower.x;
      const dz = comp.position.z - tower.z;
      const tDist = Math.hypot(dx, dz);
      const minDist = tower.radius + 0.55;
      if (tDist < minDist) {
        const nx = tDist > 0.001 ? dx / tDist : 1;
        const nz = tDist > 0.001 ? dz / tDist : 0;
        comp.position.x = tower.x + nx * minDist;
        comp.position.z = tower.z + nz * minDist;
      }
    }

    const hopY = Math.abs(Math.sin(comp.hopPhase)) * (this.companionDistractTimer > 0 ? 0.45 : 0.22);
    comp.mesh.position.set(comp.position.x, 1.05 + hopY, comp.position.z);
  }

  update(dt, frog, hud = null, input = null, camera = null) {
    this.time += dt;
    if (camera) this.camera = camera;

    // Actualizar moscas y luciérnagas
    for (const bug of this.bugs) {
      if (bug.update) bug.update(dt);
    }
    if (this.fireflies) {
      for (const ff of this.fireflies) {
        ff.mesh.position.y = ff.base.y + Math.sin(this.time * 2.2 + ff.phase) * 0.5;
        ff.mesh.position.x = ff.base.x + Math.cos(this.time * 1.5 + ff.phase) * 0.7;
      }
    }
    if (this.embers) {
      for (const em of this.embers) {
        em.mesh.position.y += em.speed * dt;
        em.mesh.position.x = em.x + Math.sin(this.time * 2.0 + em.phase) * 0.6;
        if (em.mesh.position.y > 14) {
          em.mesh.position.y = 0.4;
        }
      }
    }
    if (this.beacons) {
      const pulseSpeed = this.bossPhase === 2 ? 12 : 5;
      for (const bc of this.beacons) {
        const s = 0.85 + Math.abs(Math.sin(this.time * pulseSpeed + bc.phase)) * 0.45;
        bc.bulb.scale.setScalar(s);
        bc.mat.color.setHex(this.bossPhase === 2 ? 0xef4444 : 0xf59e0b);
      }
    }
    if (this.floatingBarrels) {
      for (const fb of this.floatingBarrels) {
        fb.mesh.position.y = fb.baseY + Math.sin(this.time * 2.1 + fb.phase) * 0.22;
        fb.mesh.rotation.z = 0.3 + Math.sin(this.time * 1.5 + fb.phase) * 0.14;
      }
    }
    if (this.toxicBubbles) {
      for (const tb of this.toxicBubbles) {
        tb.mesh.position.y += tb.speed * dt;
        const s = 0.55 + ((tb.mesh.position.y + 0.5) / 1.1) * 0.8;
        tb.mesh.scale.setScalar(s);
        if (tb.mesh.position.y > 0.55) {
          tb.mesh.position.y = -0.45;
        }
      }
    }
    if (this.phaseBannerTimer > 0) {
      this.phaseBannerTimer = Math.max(0, this.phaseBannerTimer - dt);
    }

    // Reaparición y animación de la basura en la arena
    for (const item of this.trashItems) {
      if (!item.active) {
        item.respawnTimer -= dt;
        if (item.respawnTimer <= 0 && this.heldTrash !== item) {
          item.active = true;
          item.mesh.visible = true;
          item.mesh.position.copy(item.position);
        }
      } else {
        item.mesh.rotation.y += dt * 1.6;
      }
    }

    // Si Frogbert sostiene basura o un mini-robot, mantenerlo sobre su cabeza
    if (this.heldTrash && frog) {
      this.heldTrash.mesh.visible = true;
      this.heldTrash.mesh.position.set(frog.position.x, frog.position.y + 1.45, frog.position.z);
      this.heldTrash.mesh.rotation.y += dt * (this.pendingThrowTimer > 0 ? 18 : 4);
    }

    // Animación breve de lengua al agarrar objeto
    if (this.tongueGrabTimer > 0 && frog && frog.tongueMesh) {
      this.tongueGrabTimer = Math.max(0, this.tongueGrabTimer - dt);
      frog.updateTongueMesh(frog.position, this.tongueGrabTarget, this.tongueGrabTimer > 0.04 ? 1.0 : 0.4);
      if (this.tongueGrabTimer <= 0 && frog.tongueState === 'idle') {
        frog.tongueMesh.visible = false;
      }
    }

    // Esperar que termine la vuelta 360° de impulso antes de soltar el objeto
    if (this.pendingThrowTimer > 0 && frog) {
      this.pendingThrowTimer = Math.max(0, this.pendingThrowTimer - dt);
      if (this.pendingThrowTimer <= 0 && this.heldTrash) {
        this.launchHeldItem(frog);
      }
    }

    // Actualizar compañero aliado y mini-robots
    this.updateCompanion(dt, frog);
    this.updateMiniRobots(dt, frog);

    // Interacción con basura o mini-robots: agarrar con la lengua o lanzar dando una vuelta
    if (frog && input && input.keys.tonguePressed && this.bossState !== 'intro' && this.bossState !== 'crashing' && this.bossState !== 'defeated' && this.pendingThrowTimer <= 0) {
      if (this.heldTrash) {
        this.pendingThrowTimer = 0.26;
        frog.triggerSpinThrow();
        audio.playSpinWhoosh(1.1);
      } else {
        let nearest = null;
        let bestDist = 7.5;
        const candidates = [...this.trashItems, ...this.miniRobots];
        for (const item of candidates) {
          if (!item.active) continue;
          const d = frog.position.distanceTo(item.position);
          if (d < bestDist) {
            bestDist = d;
            nearest = item;
          }
        }
        if (nearest) {
          nearest.active = false;
          nearest.respawnTimer = nearest.isRobot ? 8.5 : 6.0;
          this.heldTrash = nearest;
          this.tongueGrabTimer = 0.16;
          this.tongueGrabTarget.copy(nearest.position);
          audio.playTongueShoot();
        }
      }
    }

    // Actualizar basura lanzada hacia el helicóptero
    this.updateThrownTrash(dt, frog);

    // Actualizar helicóptero de Pato Lemus y sus bombas
    this.updateBoss(dt, frog);
    this.updateBossBombs(dt, frog);

    // Verificar caída al agua tóxica alrededor de la arena
    if (frog && frog.invulnerableTimer <= 0 && frog.position.y < 0.05) {
      if (frog.consumeWaterBounce && frog.consumeWaterBounce()) {
        return;
      }
      audio.playWaterSplash();
      if (this.particles) this.particles.spawnWaterSplash(frog.position, 20);
      frog.takeHit(null, 1);
      frog.position.set(0, 1.8, 6);
      frog.prevPosition.copy(frog.position);
      frog.velocity.set(0, 0, 0);
      frog.fallPeakY = 1.8;
    }

    // Actualizar HUD de ayuda contextual
    if (hud && hud.interactBtn && hud.interactPrompt) {
      if (this.heldTrash) {
        hud.interactBtn.style.display = 'flex';
        hud.interactPrompt.textContent = '🗑️ [CLIC / E] ¡Lanzar al helicóptero!';
      } else if (this.phaseBannerTimer > 0) {
        hud.interactBtn.style.display = 'flex';
        hud.interactPrompt.textContent = '🔥 ¡PATO LEMUS ENFURECIÓ! ¡SALTA LAS ONDAS Y ESQUIVA EL BOMBARDEO!';
      } else if (this.companionDistractTimer > 2.2) {
        hud.interactBtn.style.display = 'flex';
        hud.interactPrompt.textContent = '🐸 ¡Tu compañero distrajo a los bots! ¡Aprovecha!';
      } else if (frog && this.bossState !== 'intro') {
        const nearItem = [...this.trashItems, ...this.miniRobots].some(t => t.active && frog.position.distanceTo(t.position) < 7.5);
        if (nearItem) {
          hud.interactBtn.style.display = 'flex';
          hud.interactPrompt.textContent = '👅 [CLIC / E] Agarrar con lengua';
        }
      }
    }
  }

  updateMiniRobots(dt, frog) {
    for (const bot of this.miniRobots) {
      if (!bot.active) {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0 && this.heldTrash !== bot) {
          bot.active = true;
          bot.position.copy(bot.spawn);
          bot.mesh.position.copy(bot.position);
          bot.mesh.visible = true;
        }
        continue;
      }

      if (this.bossState === 'intro' || this.bossState === 'crashing' || this.bossState === 'defeated') {
        continue;
      }

      const easyScale = window.__gameDifficulty === 'easy' ? 0.55 : 1.0;
      const isDistracted = this.companion && this.companionDistractTimer > 0;
      if (isDistracted) {
        // Perseguir al compañero distractor en lugar de Frogbert
        const toComp = new THREE.Vector3(this.companion.position.x - bot.position.x, 0, this.companion.position.z - bot.position.z);
        const dist = toComp.length();
        if (dist > 0.9) {
          toComp.divideScalar(dist);
          bot.position.addScaledVector(toComp, 4.4 * easyScale * dt);
          bot.mesh.rotation.y = Math.atan2(toComp.x, toComp.z);
        }
      } else if (frog && !frog.hasRobotDisguise) {
        // Perseguir a Frogbert si no lleva disfraz
        const toFrog = new THREE.Vector3(frog.position.x - bot.position.x, 0, frog.position.z - bot.position.z);
        const dist = toFrog.length();
        if (dist > 0.1) {
          toFrog.divideScalar(dist);
          bot.position.addScaledVector(toFrog, 3.8 * easyScale * dt);
          bot.mesh.rotation.y = Math.atan2(toFrog.x, toFrog.z);
        }
        if (dist < 1.35 && frog.invulnerableTimer <= 0) {
          frog.takeHit(toFrog, 1);
        }
      } else {
        // Patrullar tranquilamente si Frogbert está camuflado con el disfraz de robot
        const angle = this.time * 0.9 + bot.phase;
        const tx = bot.spawn.x + Math.cos(angle) * 2.2;
        const tz = bot.spawn.z + Math.sin(angle) * 2.2;
        bot.mesh.rotation.y = Math.atan2(tx - bot.position.x, tz - bot.position.z);
        bot.position.x = tx;
        bot.position.z = tz;
      }

      // Colisión horizontal contra las 4 torres de tierra para que sean zonas seguras
      const botRadius = 0.68;
      for (const tower of this.towerColliders) {
        const dx = bot.position.x - tower.x;
        const dz = bot.position.z - tower.z;
        const tDist = Math.hypot(dx, dz);
        const minDist = tower.radius + botRadius;
        if (tDist < minDist) {
          const nx = tDist > 0.001 ? dx / tDist : 1;
          const nz = tDist > 0.001 ? dz / tDist : 0;
          bot.position.x = tower.x + nx * minDist;
          bot.position.z = tower.z + nz * minDist;
        }
      }

      bot.mesh.position.set(bot.position.x, 1.05 + Math.abs(Math.sin(this.time * 6 + bot.phase)) * 0.12, bot.position.z);
    }
  }

  launchHeldItem(frog) {
    const item = this.heldTrash;
    this.heldTrash = null;
    audio.playThrow();
    frog.squashStretch?.set(0.8, 1.3, 0.8);

    const startPos = item.mesh.position.clone();
    const projMesh = item.isRobot ? this.createMiniRobotMesh() : this.createTrashMesh(item.variant);
    projMesh.position.copy(startPos);
    this.group.add(projMesh);

    // Solo acierta si Pato Lemus está en la dirección hacia donde mira Frogbert
    const forward = new THREE.Vector3(Math.sin(frog.facingAngle), 0, Math.cos(frog.facingAngle)).normalize();
    const toBossXZ = new THREE.Vector3(this.bossPos.x - frog.position.x, 0, this.bossPos.z - frog.position.z);
    if (toBossXZ.lengthSq() > 0.001) toBossXZ.normalize();
    const isAimed = forward.dot(toBossXZ) >= 0.45;

    this.thrownTrash.push({
      mesh: projMesh,
      position: startPos,
      speed: 28,
      life: 2.2,
      homing: isAimed,
      vel: new THREE.Vector3(forward.x * 26, 7.5, forward.z * 26)
    });
    item.mesh.visible = false;
  }

  updateThrownTrash(dt, frog = null) {
    for (let i = this.thrownTrash.length - 1; i >= 0; i--) {
      const proj = this.thrownTrash[i];
      proj.life -= dt;

      if (proj.homing) {
        // Dirección guiada hacia el helicóptero de Pato Lemus
        const target = this.bossPos.clone().add(new THREE.Vector3(0, 1.0, 0));
        const dir = target.sub(proj.position);
        const dist = dir.length();

        if (dist < 2.6 && this.bossState === 'flying') {
          this.damageBoss(frog);
          this.group.remove(proj.mesh);
          this.thrownTrash.splice(i, 1);
          continue;
        }

        dir.normalize();
        proj.position.addScaledVector(dir, proj.speed * dt);
      } else {
        // Tiro fallido: sale recto hacia donde mira Frogbert y cae por gravedad
        proj.vel.y -= 18 * dt;
        proj.position.addScaledVector(proj.vel, dt);
      }

      if (proj.life <= 0 || proj.position.y < -1) {
        this.group.remove(proj.mesh);
        this.thrownTrash.splice(i, 1);
        continue;
      }

      proj.mesh.position.copy(proj.position);
      proj.mesh.rotation.x += dt * 10;
      proj.mesh.rotation.z += dt * 8;
      if (this.particles && Math.random() < 0.45) {
        this.particles.spawnDustPuff(proj.position, 1, 0xa3e635);
      }
    }
  }

  damageBoss(frog = null) {
    if (frog && frog.hasRobotDisguise && frog.breakRobotDisguise) {
      frog.breakRobotDisguise();
    }
    this.bossHp = Math.max(0, this.bossHp - 1);
    audio.playBossHit();
    audio.playBossAlarm();
    this.camera?.addTrauma(0.45);
    if (this.particles) {
      this.particles.spawnSparks(this.bossPos, 28);
      this.particles.spawnShockwave(this.bossPos, 0xfacc15);
      this.particles.spawnDustPuff(this.bossPos, 12, 0x475569);
    }

    if (this.bossHp <= 0) {
      this.bossState = 'crashing';
      this.crashTimer = 0;
      audio.playCrashLanding();
      audio.playExplosion();
    } else {
      if (this.bossHp <= 4 && this.bossPhase === 1) {
        this.bossPhase = 2;
        this.phaseBannerTimer = 3.5;
        this.shockwaveTimer = 2.0;
        this.camera?.addTrauma(0.75);
        audio.playExplosion();
        if (this.bossSpotlightMat) this.bossSpotlightMat.color.setHex(0xef4444);
        if (this.bossLight) {
          this.bossLight.color.setHex(0xef4444);
          this.bossLight.intensity = 3.8;
        }
        if (this.particles) {
          this.particles.spawnShockwave(this.bossPos, 0xef4444);
          this.particles.spawnSparks(this.bossPos, 40);
        }
      }
      this.bossState = 'hurt';
      this.hurtTimer = 0.85;
    }
  }

  updateBoss(dt, frog) {
    if (!this.helicopter) return;

    // Girar rotores del helicóptero
    if (this.helicopter.mainRotor) this.helicopter.mainRotor.rotation.y += 28 * dt;
    if (this.helicopter.tailRotor) this.helicopter.tailRotor.rotation.x += 34 * dt;

    if (this.bossState === 'intro') {
      this.introTimer -= dt;
      this.helicopter.mesh.position.set(0, 7.8 + Math.sin(this.time * 2.5) * 0.25, -5.5);
      if (this.patoGround) {
        const elapsed = 2.4 - this.introTimer;
        if (elapsed < 0.8) {
          this.patoGround.position.set(0, 1.05 + Math.abs(Math.sin(elapsed * 8)) * 0.3, -3.5);
        } else {
          const climbT = Math.min(1, (elapsed - 0.8) / 1.6);
          const y = THREE.MathUtils.lerp(1.05, 8.2, climbT) + Math.sin(climbT * Math.PI) * 1.4;
          const z = THREE.MathUtils.lerp(-3.5, -5.5, climbT);
          this.patoGround.position.set(0, y, z);
          this.patoGround.rotation.y = climbT * Math.PI * 2;
        }
      }
      if (this.introTimer <= 0) {
        if (this.patoGround) this.patoGround.visible = false;
        if (this.patoPilot) this.patoPilot.visible = true;
        this.bossState = 'flying';
      }
      return;
    }

    if (this.bossState === 'defeated') {
      this.helicopter.mesh.visible = false;
      return;
    }

    if (this.bossState === 'crashing') {
      const prevTimer = this.crashTimer;
      this.crashTimer += dt;
      // Caída en espiral cómica con rebote en el centro y múltiples explosiones
      if (this.crashTimer < 1.35) {
        this.bossPos.y = Math.max(2.1, this.bossPos.y - dt * 5.2);
        this.bossPos.x += Math.sin(this.crashTimer * 10) * dt * 4.5;
      } else if (this.crashTimer < 2.2) {
        if (prevTimer < 1.35) {
          audio.playCrashLanding();
          audio.playExplosion();
          this.camera?.addTrauma(0.65);
          this.particles?.spawnShockwave(this.bossPos, 0xfacc15);
          this.particles?.spawnSparks(this.bossPos, 28);
        }
        const bounceT = (this.crashTimer - 1.35) / 0.85;
        this.bossPos.y = 2.1 + Math.sin(bounceT * Math.PI) * 3.2;
      } else {
        this.bossPos.y = Math.max(1.3, this.bossPos.y - dt * 4.0);
        if (prevTimer < 2.2) {
          audio.playExplosion();
          this.camera?.addTrauma(0.5);
          this.particles?.spawnShockwave(this.bossPos, 0xef4444);
        }
      }

      this.helicopter.mesh.position.copy(this.bossPos);
      this.helicopter.mesh.rotation.z += dt * 7.5;
      this.helicopter.mesh.rotation.y += dt * 9.0;
      this.helicopter.mesh.rotation.x = Math.sin(this.crashTimer * 14) * 0.45;
      if (this.patoPilot) {
        this.patoPilot.rotation.y += dt * 14;
      }
      if (this.particles && Math.random() < 0.75) {
        this.particles.spawnSparks(this.bossPos, 14);
        this.particles.spawnDustPuff(this.bossPos, 5, 0x334155);
      }
      if (this.crashTimer >= 3.2 && !this.isVictory) {
        this.isVictory = true;
        this.bossState = 'defeated';
        if (this.onVictoryCallback) this.onVictoryCallback();
      }
      return;
    }

    // Sonido periódico de aspas del helicóptero y humo si está dañado
    this.bladeSoundTimer += dt;
    if (this.bladeSoundTimer >= 0.24) {
      this.bladeSoundTimer = 0;
      audio.playHelicopterBlade();
    }
    if (this.bossHp <= 2 && this.particles && Math.random() < 0.35) {
      this.particles.spawnDustPuff(this.bossPos, 2, 0x334155);
      if (Math.random() < 0.3) this.particles.spawnSparks(this.bossPos, 3);
    }

    if (this.bossState === 'hurt') {
      this.hurtTimer -= dt;
      this.helicopter.mesh.rotation.z = Math.sin(this.time * 35) * 0.35;
      if (this.hurtTimer <= 0) {
        this.bossState = 'flying';
        this.helicopter.mesh.rotation.z = 0;
      }
    }

    // Patrulla aérea solo frente al jugador (lado -Z) para no dificultar el control de cámara
    const easyScale = window.__gameDifficulty === 'easy' ? 0.62 : 1.0;
    const speedScale = (1 + (this.bossMaxHp - this.bossHp) * 0.22) * easyScale;
    this.bossAngle += dt * 0.85 * speedScale;
    const heightY = 7.6 + Math.sin(this.time * 1.6) * 1.3;

    this.bossPos.set(
      Math.sin(this.bossAngle) * 11.5,
      heightY,
      -8.5 - Math.cos(this.bossAngle * 0.7) * 4.0
    );
    this.helicopter.mesh.position.copy(this.bossPos);
    if (frog) {
      this.helicopter.mesh.lookAt(frog.position.x, this.bossPos.y - 1.5, frog.position.z);
    }

    // Lanzar bombas tóxicas periódicamente (en Fase 2 lanza triple bombardeo y ondas expansivas)
    this.attackTimer -= dt * speedScale;
    if (this.attackTimer <= 0 && frog && this.bossState === 'flying' && !frog.hasRobotDisguise) {
      if (this.bossPhase === 2) {
        this.attackTimer = 2.7;
        this.dropBomb(frog.position);
        const angle = Math.random() * Math.PI * 2;
        this.dropBomb(new THREE.Vector3(frog.position.x + Math.cos(angle) * 4.8, 1.08, frog.position.z + Math.sin(angle) * 4.8));
        this.dropBomb(new THREE.Vector3(frog.position.x - Math.cos(angle) * 4.8, 1.08, frog.position.z - Math.sin(angle) * 4.8));
      } else {
        this.attackTimer = 2.4;
        this.dropBomb(frog.position);
      }
    }

    if (this.bossPhase === 2 && this.bossState === 'flying' && frog && !frog.hasRobotDisguise) {
      this.shockwaveTimer -= dt;
      if (this.shockwaveTimer <= 0) {
        this.shockwaveTimer = 5.4;
        this.spawnBossShockwave();
      }
    }
    this.updateBossShockwaves(dt, frog);
  }

  spawnBossShockwave() {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.35, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 1.22, 0);
    this.group.add(ring);
    audio.playHeavyStomp();
    this.camera?.addTrauma(0.35);
    this.shockwaves.push({ mesh: ring, mat: ringMat, radius: 1.1, speed: 9.5 });
  }

  updateBossShockwaves(dt, frog) {
    const easyScale = window.__gameDifficulty === 'easy' ? 0.65 : 1.0;
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * easyScale * dt;
      sw.mesh.scale.setScalar(sw.radius);
      sw.mat.opacity = Math.max(0, 0.92 * (1 - sw.radius / 17.5));

      if (frog && frog.invulnerableTimer <= 0 && frog.position.y < 1.85) {
        const dist = Math.hypot(frog.position.x, frog.position.z);
        if (Math.abs(dist - sw.radius) < 0.75) {
          const pushDir = new THREE.Vector3(frog.position.x, 0, frog.position.z);
          if (pushDir.lengthSq() > 0.001) pushDir.normalize();
          frog.takeHit(pushDir, 1);
        }
      }

      if (sw.radius >= 17.5) {
        this.group.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }
  }

  dropBomb(targetPos) {
    const landingPos = new THREE.Vector3(
      THREE.MathUtils.clamp(targetPos.x, -12, 12),
      1.08,
      THREE.MathUtils.clamp(targetPos.z, -12, 12)
    );

    // Mega-bomba pesada TALACORP con franja de peligro
    const bomb = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.78, 1.45, 10),
      new THREE.MeshLambertMaterial({ color: 0xdc2626, flatShading: true })
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.78, 0.28, 10),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    bomb.add(body, band);
    bomb.position.copy(this.bossPos);
    this.group.add(bomb);

    const marker = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.65, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.copy(landingPos);
    this.group.add(marker);

    this.bossBombs.push({
      bomb,
      marker,
      pos: this.bossPos.clone(),
      target: landingPos,
      vy: -3.5
    });
  }

  updateBossBombs(dt, frog) {
    for (let i = this.bossBombs.length - 1; i >= 0; i--) {
      const b = this.bossBombs[i];
      b.vy -= 22 * dt;
      b.pos.x = THREE.MathUtils.lerp(b.pos.x, b.target.x, dt * 2.5);
      b.pos.z = THREE.MathUtils.lerp(b.pos.z, b.target.z, dt * 2.5);
      b.pos.y += b.vy * dt;
      b.bomb.position.copy(b.pos);
      b.bomb.rotation.x += dt * 3.2;
      b.bomb.rotation.z += dt * 1.8;
      b.marker.scale.setScalar(1 + Math.sin(this.time * 14) * 0.14);

      if (b.pos.y <= b.target.y + 0.45) {
        audio.playHeavyStomp();
        audio.playExplosion();
        this.camera?.addTrauma(0.45);
        if (this.particles) {
          this.particles.spawnShockwave(b.target, 0xef4444);
          this.particles.spawnSparks(b.target, 22);
          this.particles.spawnDustPuff(b.target, 14, 0x475569);
        }
        if (frog && frog.position.distanceTo(b.target) < 3.0 && frog.invulnerableTimer <= 0) {
          frog.takeHit(b.target, 1);
        }
        this.group.remove(b.bomb, b.marker);
        this.bossBombs.splice(i, 1);
      }
    }
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  applyDifficulty() {
    const scale = window.__gameDifficulty === 'easy' ? 1.3 : 1.0;
    if (!this.towerPlatforms) return;
    for (const tp of this.towerPlatforms) {
      const r = tp.collider.baseRadius * scale;
      tp.radius = r;
      tp.collider.radius = r + 0.15;
      tp.mesh.scale.set(scale, 1, scale);
      tp.box.min.set(tp.px - r, 0.8, tp.pz - r);
      tp.box.max.set(tp.px + r, 3.44, tp.pz + r);
    }
  }

  reset() {
    this.isVictory = false;
    this.applyDifficulty();
    this.bossHp = this.bossMaxHp;
    this.bossPhase = 1;
    this.bossState = 'intro';
    this.introTimer = 2.4;
    this.attackTimer = 2.4;
    this.shockwaveTimer = 4.5;
    this.phaseBannerTimer = 0;
    this.heldTrash = null;
    this.pendingThrowTimer = 0;
    this.tongueGrabTimer = 0;
    if (this.bossSpotlightMat) this.bossSpotlightMat.color.setHex(0xfacc15);
    if (this.bossLight) {
      this.bossLight.color.setHex(0xf97316);
      this.bossLight.intensity = 2.4;
    }
    this.shockwaves.forEach(sw => this.group.remove(sw.mesh));
    this.shockwaves = [];
    this.companionCooldown = 4.0;
    this.companionDistractTimer = 0;
    if (this.companion) {
      this.companion.position.set(-3.5, 1.05, 6.5);
      this.companion.targetPos.copy(this.companion.position);
      this.companion.mesh.position.copy(this.companion.position);
      this.companion.decoyRing.visible = false;
      this.companion.bell.scale.setScalar(1);
    }
    if (this.patoGround) {
      this.patoGround.visible = true;
      this.patoGround.position.set(0, 1.05, -3.5);
      this.patoGround.rotation.set(0, 0, 0);
    }
    if (this.patoPilot) this.patoPilot.visible = false;
    if (this.helicopter) {
      this.helicopter.mesh.visible = true;
      this.helicopter.mesh.rotation.set(0, 0, 0);
      this.helicopter.mesh.position.set(0, 7.8, -5.5);
    }
    this.miniRobots.forEach(bot => {
      bot.active = true;
      bot.respawnTimer = 0;
      bot.position.copy(bot.spawn);
      bot.mesh.position.copy(bot.spawn);
      bot.mesh.visible = true;
    });
    this.bossBombs.forEach(b => this.group.remove(b.bomb, b.marker));
    this.bossBombs = [];
    this.thrownTrash.forEach(p => this.group.remove(p.mesh));
    this.thrownTrash = [];
    this.trashItems.forEach(t => {
      t.active = true;
      t.respawnTimer = 0;
      t.mesh.visible = true;
      t.mesh.position.copy(t.position);
    });
    this.bugs.forEach(b => {
      b.alive = true;
      b.mesh.visible = true;
    });
  }
}
