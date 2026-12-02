import * as THREE from 'three';
import { RiverLog } from './river-log.js';
import { SwampFly, BarkBeetle, PatrolWasp } from './bugs.js';
import { Coin } from './coin.js';
import { NPC } from './npc.js';
import { Textures } from './textures.js';
import { audio } from './audio.js';
import { TalacorpHelicopter } from './helicopter.js';
import { createPatoLemusModel } from './pato-lemus-model.js';
import { createLemusBanner } from './banner.js';

export const RIVER_CONFIG = Object.freeze({
  START_Z: 10,
  FINISH_Z: -224,
  TOTAL_LENGTH: 234,
  WATER_Y: 0.0,
  RIVER_WIDTH: 26,
  BANK_Y: 1.0
});

export class RiverAnchor {
  constructor(scene, position, color = 0xf39c12) {
    this.scene = scene;
    this.position = position.clone();
    this.color = color;
    this.mesh = new THREE.Group();
    this.mesh.position.copy(position);
    this.time = Math.random() * 10;

    // Cable / liana colgante
    const vineMat = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 5), vineMat);
    vine.position.y = 1.9;
    this.mesh.add(vine);

    // Farol o capullo de flor brillante para enganchar la lengua
    const bulbMat = new THREE.MeshBasicMaterial({ color: this.color });
    this.bulb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), bulbMat);
    this.mesh.add(this.bulb);

    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true });
    this.halo = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), haloMat);
    this.mesh.add(this.halo);

    const light = new THREE.PointLight(this.color, 1.8, 8);
    this.mesh.add(light);

    scene.add(this.mesh);
  }

  update(dt) {
    this.time += dt;
    this.bulb.scale.setScalar(1 + Math.sin(this.time * 4) * 0.1);
    this.halo.rotation.y += dt * 2;
    this.halo.rotation.x = Math.sin(this.time * 2.5) * 0.3;
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}

export class RiverLevel {
  constructor(scene, particles = null) {
    this.scene = scene;
    this.particles = particles;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    // Colecciones de entidades
    this.platforms = [];
    this.logs = [];
    this.dynamicPlatforms = this.logs;
    this.anchors = [];
    this.bugs = [];
    this.coins = [];
    this.npcs = [];
    this.checkpoints = [];
    this.flagCheckpoints = [];

    // Estado del nivel
    this.waterMesh = null;
    this.waterFoam = null;
    this.waterTime = 0;
    this.floatingProps = [];
    this.fireflies = [];
    this.riverBubbles = [];
    this.jumpingFish = [];
    this.isGoalReached = false;
    this.onVictoryCallback = null;

    // Construcción del mundo del Río Caudaloso
    this.buildTerrain();
    this.buildWater();
    this.buildPollutedProps();
    this.buildStartBank();
    this.buildRiverLogs();
    this.buildIslands();
    this.buildTongueAnchors();
    this.buildGoalSanctuary();
    this.spawnFaunaAndCoins();
    this.spawnNPCs();
  }

  // 1. Cañón y Acantilados del Río
  buildTerrain() {
    const canyonMat = new THREE.MeshLambertMaterial({
      color: 0x3d352e,
      flatShading: true
    });
    const grassTopMat = new THREE.MeshLambertMaterial({
      color: 0x225528,
      flatShading: true
    });

    const cliffCount = 28;
    const length = 270;
    const zStep = length / cliffCount;

    // Paredes de cañón izquierda y derecha
    for (let i = 0; i < cliffCount; i++) {
      const z = 20 - i * zStep;
      
      [-1, 1].forEach(side => {
        const x = side * (14.5 + Math.sin(i * 0.8) * 1.8);
        const height = 12 + Math.cos(i * 1.2) * 4;
        const width = 8 + Math.sin(i) * 2;
        const depth = zStep * 1.3;

        // Pilar rocoso
        const cliffGeo = new THREE.BoxGeometry(width, height, depth);
        const cliff = new THREE.Mesh(cliffGeo, canyonMat);
        cliff.position.set(x + side * (width * 0.5), height * 0.5 - 1, z);
        this.group.add(cliff);

        // Capa superior con vegetación montañosa
        const capGeo = new THREE.BoxGeometry(width + 0.4, 0.6, depth + 0.4);
        const cap = new THREE.Mesh(capGeo, grassTopMat);
        cap.position.set(x + side * (width * 0.5), height - 0.7, z);
        this.group.add(cap);

        // Pinos estilizados en la cima del cañón
        if (i % 2 === 0) {
          const tree = this.createLowPolyPine();
          tree.position.set(x + side * (width * 0.4 + Math.random() * 2), height - 0.4, z + (Math.random() - 0.5) * 4);
          this.group.add(tree);
        }
      });
    }

    // Lecho del río en el fondo
    const bedGeo = new THREE.PlaneGeometry(36, length, 12, 24);
    const bedMat = new THREE.MeshLambertMaterial({ color: 0x14211a, flatShading: true });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(0, -1.8, -115);
    this.group.add(bed);
  }

  createLowPolyPine() {
    const pine = new THREE.Group();
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a2e16 });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x1f542b, flatShading: true });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 3, 5), trunkMat);
    trunk.position.y = 1.5;
    pine.add(trunk);

    for (let layer = 0; layer < 3; layer++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.0 - layer * 0.45, 2.5, 5), leafMat);
      cone.position.y = 2.8 + layer * 1.5;
      pine.add(cone);
    }
    return pine;
  }

  // 2. Agua del Río Animada (superficie líquida brillante con textura fluida y contaminación)
  createLiquidWaterTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#d8f3f7';
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 42; i++) {
        const x = (i * 37) % 128;
        const y = (i * 53) % 128;
        const h = 14 + (i % 4) * 8;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(120,210,225,0.22)';
        ctx.fillRect(x, y, 3, h);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 28);
    return tex;
  }

  buildWater() {
    const waterLength = 270;
    const waterGeo = new THREE.PlaneGeometry(30, waterLength, 12, 28);
    const vertexCount = waterGeo.attributes.position.count;
    waterGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3));

    this.waterTexture = this.createLiquidWaterTexture();
    const waterMat = new THREE.MeshPhongMaterial({
      color: 0xffffff,
      map: this.waterTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      shininess: 85,
      specular: 0x67e8f9
    });

    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, RIVER_CONFIG.WATER_Y, -115);
    this.group.add(this.waterMesh);
    this.waterFoam = null;
    this._waterFrame = 0;

    this.updatePollutedWater(true);
  }

  // Barriles tóxicos, heces flotantes, tuberías de desagüe y vegetación para llenar el ambiente del río
  buildPollutedProps() {
    const barrelBodyMat = new THREE.MeshLambertMaterial({ color: 0x3b6e28, flatShading: true });
    const barrelRustMat = new THREE.MeshLambertMaterial({ color: 0x6b3a24, flatShading: true });
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const sludgeMat = new THREE.MeshBasicMaterial({ color: 0x84cc16, transparent: true, opacity: 0.8 });
    const wasteMat = new THREE.MeshLambertMaterial({ color: 0x4b2e13, flatShading: true });
    const wasteDarkMat = new THREE.MeshLambertMaterial({ color: 0x331d0a, flatShading: true });
    const pipeMat = new THREE.MeshLambertMaterial({ color: 0x475569, flatShading: true });
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x4b5563, flatShading: true });
    const reedMat = new THREE.MeshLambertMaterial({ color: 0x4d7c0f, flatShading: true });

    // 1. Barriles tóxicos flotando o semihundidos en el agua
    for (let i = 0; i < 24; i++) {
      const z = -8 - i * 8.6 + (Math.sin(i * 2.1) * 1.8);
      const x = (i % 2 === 0 ? -1 : 1) * (4.5 + (i % 4) * 2.1);
      const barrel = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 1.35, 10),
        i % 3 === 0 ? barrelRustMat : barrelBodyMat
      );
      barrel.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.22, 10), hazardMat);
      barrel.add(band);
      const spill = new THREE.Mesh(new THREE.CircleGeometry(0.9, 8), sludgeMat);
      spill.rotation.x = -Math.PI / 2;
      spill.position.y = -0.15;
      barrel.add(spill);

      barrel.position.set(x, RIVER_CONFIG.WATER_Y + 0.12, z);
      barrel.rotation.set(0.35 + (i % 3) * 0.25, i * 0.9, 0.4 * (i % 2 ? 1 : -1));
      this.group.add(barrel);
      this.floatingProps.push({
        mesh: barrel,
        baseY: RIVER_CONFIG.WATER_Y + 0.12,
        phase: i * 0.85,
        bobAmp: 0.12,
        rotAmp: 0.1
      });
    }

    // 2. Heces fecales / desechos orgánicos flotando en el río
    for (let i = 0; i < 30; i++) {
      const z = -4 - i * 7.0 + Math.cos(i * 1.7) * 1.5;
      const x = Math.sin(i * 2.4) * 10.5;
      const clump = new THREE.Group();
      const mat = i % 2 === 0 ? wasteMat : wasteDarkMat;

      const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), mat);
      base.scale.set(1.2, 0.65, 1.1);
      clump.add(base);

      const mid = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mat);
      mid.position.set(0.06, 0.22, -0.04);
      mid.scale.set(1.1, 0.7, 1.0);
      clump.add(mid);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.26, 6), mat);
      tip.position.set(0.08, 0.42, -0.04);
      tip.rotation.z = -0.25;
      clump.add(tip);

      clump.position.set(x, RIVER_CONFIG.WATER_Y + 0.04, z);
      clump.rotation.y = i * 1.3;
      this.group.add(clump);
      this.floatingProps.push({
        mesh: clump,
        baseY: RIVER_CONFIG.WATER_Y + 0.04,
        phase: i * 1.1,
        bobAmp: 0.08,
        rotAmp: 0.14
      });
    }

    // 3. Tuberías de desagüe de TALACORP en los acantilados
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -16 - i * 20;
      const pipeGroup = new THREE.Group();
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 4.5, 8), pipeMat);
      pipe.rotation.z = Math.PI / 2;
      pipeGroup.add(pipe);
      const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 3.2, 6), wasteMat);
      stream.position.set(-side * 1.9, -1.6, 0);
      pipeGroup.add(stream);
      pipeGroup.position.set(side * 12.2, 3.0, z);
      this.group.add(pipeGroup);
    }

    // 4. Rocas y juncos en las orillas para dar más volumen al entorno
    for (let i = 0; i < 36; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 8 - i * 6.5;
      const x = side * (11.5 + (i % 3) * 1.1);
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.8 + (i % 3) * 0.45, 0),
        rockMat
      );
      rock.position.set(x, 0.25, z);
      rock.scale.set(1.2, 0.8, 1.1);
      rock.rotation.set(i * 0.4, i * 0.7, 0);
      this.group.add(rock);

      // Juncos junto a las rocas
      for (let r = 0; r < 3; r++) {
        const reed = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.8 + r * 0.35, 4), reedMat);
        reed.position.set(x - side * 0.6 + (r - 1) * 0.25, 0.9, z + (r - 1) * 0.3);
        reed.rotation.z = side * 0.12;
        this.group.add(reed);
      }
    }

    // 5. Banderas de Pato Lemus / TALACORP a lo largo del río y las orillas
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x78350f, flatShading: true });
    const bannerSpots = [
      { x: -10.5, y: 3.2, z: 10, rotY: 0.4 },
      { x: 10.5, y: 3.2, z: 10, rotY: -0.4 },
      { x: -11.5, y: 3.5, z: -34, rotY: 0.7 },
      { x: 11.5, y: 3.5, z: -50, rotY: -0.7 },
      { x: -5.2, y: 3.0, z: -68, rotY: 0.3 },
      { x: 11.5, y: 3.5, z: -112, rotY: -0.7 },
      { x: 5.4, y: 3.0, z: -148, rotY: -0.3 },
      { x: -11.5, y: 3.5, z: -178, rotY: 0.7 },
      { x: -11.5, y: 3.8, z: -222, rotY: 0.4 },
      { x: 11.5, y: 3.8, z: -222, rotY: -0.4 }
    ];
    bannerSpots.forEach((spot, idx) => {
      const stand = new THREE.Group();
      stand.position.set(spot.x, spot.y - 0.6, spot.z);
      stand.rotation.y = spot.rotY;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.6, 6), poleMat);
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.85, 6), poleMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(0.85, 2.15, 0);

      // Colgar el estandarte a un costado del poste para que el palo no tape la cara
      const banner = createLemusBanner(1.6, 2.8, { dirty: idx % 2 === 1 });
      banner.position.set(0.95, 0.75, 0);
      stand.add(post, crossbar, banner);
      this.group.add(stand);
    });

    // 6. Luciérnagas brillantes flotando para dar más vida al río
    const fireflyMat = new THREE.MeshBasicMaterial({ color: 0xd9f99d });
    const fireflyGeo = new THREE.SphereGeometry(0.11, 5, 4);
    for (let i = 0; i < 36; i++) {
      const f = new THREE.Mesh(fireflyGeo, fireflyMat);
      const base = new THREE.Vector3((Math.random() - 0.5) * 24, 1.8 + Math.random() * 3.5, 10 - Math.random() * 235);
      f.position.copy(base);
      this.group.add(f);
      this.fireflies.push({ mesh: f, base, phase: i * 0.9 });
    }

    // 7. Burbujas tóxicas ascendentes y peces mutantes saltando del río
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xa3e635, transparent: true, opacity: 0.75 });
    const bubbleGeo = new THREE.SphereGeometry(0.22, 6, 5);
    for (let i = 0; i < 20; i++) {
      const b = new THREE.Mesh(bubbleGeo, bubbleMat);
      const x = (Math.random() - 0.5) * 22;
      const z = 5 - Math.random() * 225;
      b.position.set(x, -0.8 + Math.random() * 1.4, z);
      this.group.add(b);
      this.riverBubbles.push({ mesh: b, x, z, speed: 0.9 + Math.random() * 1.1, phase: i * 0.7 });
    }

    const fishMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8, flatShading: true });
    const finMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, flatShading: true });
    for (let i = 0; i < 5; i++) {
      const fish = new THREE.Group();
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), fishMat);
      body.scale.set(0.7, 0.9, 1.5);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 4), finMat);
      tail.rotation.x = Math.PI / 2;
      tail.position.z = -0.65;
      fish.add(body, tail);
      const x = (i % 2 === 0 ? -1 : 1) * (5 + (i % 3) * 2.5);
      const z = -25 - i * 42;
      fish.position.set(x, -2.0, z);
      this.group.add(fish);
      this.jumpingFish.push({ mesh: fish, baseX: x, baseZ: z, phase: i * 1.6 });
    }
  }

  updatePollutedWater(updateColors = false) {
    if (!this.waterMesh) return;
    const pos = this.waterMesh.geometry.attributes.position;
    const colors = updateColors ? this.waterMesh.geometry.attributes.color : null;
    const t = this.waterTime;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);

      // Onda suave de corriente río abajo
      const wave = Math.sin(x * 0.35 + t * 2.1) * 0.06 + Math.cos(y * 0.14 - t * 2.6) * 0.06;
      pos.setZ(i, wave);

      if (colors) {
        // Mezcla entre azul (#1577a6), café lodo (#4a3219) y negro petróleo (#0c1012)
        const plume = Math.sin(y * 0.065 - t * 1.15 + Math.sin(x * 0.22 + t * 0.45) * 1.6);
        const swirl = Math.cos(x * 0.18 + y * 0.04 - t * 0.75);
        const pollution = THREE.MathUtils.clamp((plume * 0.65 + swirl * 0.35 + 0.2) * 0.75, 0, 1);

        let r, g, b;
        if (pollution < 0.55) {
          const k = pollution / 0.55;
          r = THREE.MathUtils.lerp(0.08, 0.29, k);
          g = THREE.MathUtils.lerp(0.47, 0.20, k);
          b = THREE.MathUtils.lerp(0.65, 0.10, k);
        } else {
          const k = (pollution - 0.55) / 0.45;
          r = THREE.MathUtils.lerp(0.29, 0.05, k);
          g = THREE.MathUtils.lerp(0.20, 0.06, k);
          b = THREE.MathUtils.lerp(0.10, 0.07, k);
        }
        colors.setXYZ(i, r, g, b);
      }
    }

    pos.needsUpdate = true;
    if (colors) colors.needsUpdate = true;
  }

  // 3. Orilla de Inicio (Muelle y Césped)
  buildStartBank() {
    const bankGeo = new THREE.BoxGeometry(28, 2.4, 16);
    const bankMat = new THREE.MeshLambertMaterial({ color: 0x2e7d32, flatShading: true });
    const bank = new THREE.Mesh(bankGeo, bankMat);
    bank.position.set(0, 0.5, 14);
    this.group.add(bank);

    const bankBox = new THREE.Box3(
      new THREE.Vector3(-14, -1, 6),
      new THREE.Vector3(14, 1.7, 22)
    );
    this.platforms.push({ mesh: bank, getBounds: () => bankBox });

    // Muelle de madera sobresaliendo al agua
    const dockGeo = new THREE.BoxGeometry(10, 0.4, 6);
    const dockMat = new THREE.MeshLambertMaterial({
      map: Textures.createTreeBark(),
      color: 0xa27546,
      flatShading: true
    });
    const dock = new THREE.Mesh(dockGeo, dockMat);
    dock.position.set(0, 0.85, 5);
    this.group.add(dock);

    const dockBox = new THREE.Box3(
      new THREE.Vector3(-5, 0.4, 2),
      new THREE.Vector3(5, 1.05, 8)
    );
    this.platforms.push({ mesh: dock, getBounds: () => dockBox });

    // Pilotes de madera del muelle clavados en el río
    [-4, 4].forEach(x => {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.25, 2.8, 6),
        dockMat
      );
      pole.position.set(x, 0.2, 2.2);
      this.group.add(pole);
    });

    // Cartel y Antorcha de Inicio
    const torchPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.6, 6), dockMat);
    torchPole.position.set(-4.5, 1.9, 7.5);
    this.group.add(torchPole);

    const flameGeo = new THREE.DodecahedronGeometry(0.3, 0);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(-4.5, 3.2, 7.5);
    this.group.add(flame);
  }

  // 4. Filas de Troncos en Movimiento (El corazón del Nivel 2)
  buildRiverLogs() {
    // Definición de las filas de troncos río abajo:
    // z, width, speed, dir, type, count, spacing
    const rows = [
      // SECTOR 1: Introducción a los Rápidos (Z = 0 a Z = -58)
      { z: -2.5, width: 6.0, speed: 2.2, dir: 1, type: 'straight', count: 3, spacing: 10 },
      { z: -9.0, width: 5.2, speed: 2.8, dir: -1, type: 'straight', count: 3, spacing: 11 },
      { z: -16.0, width: 4.8, speed: 3.2, dir: 1, type: 'straight', count: 3, spacing: 10 },
      { z: -23.5, width: 3.6, speed: 0.0, dir: 0, type: 'lilypad', count: 2, spacing: 8 }, // Nenúfares flotantes
      { z: -31.0, width: 5.5, speed: 3.5, dir: -1, type: 'straight', count: 3, spacing: 11 },
      { z: -39.0, width: 4.6, speed: 3.8, dir: 1, type: 'straight', count: 3, spacing: 10 },
      { z: -47.5, width: 5.8, speed: 4.2, dir: -1, type: 'straight', count: 2, spacing: 14 },
      { z: -55.0, width: 4.5, speed: 3.0, dir: 1, type: 'straight', count: 3, spacing: 11 },

      // SECTOR 2: Cañón de los Troncos Inestables (Z = -78 a Z = -138)
      { z: -78.0, width: 4.6, speed: 2.8, dir: -1, type: 'sinking', count: 3, spacing: 9 }, // Troncos hundibles
      { z: -86.0, width: 5.2, speed: 3.6, dir: 1, type: 'straight', count: 3, spacing: 11 },
      { z: -94.0, width: 4.8, speed: 0.0, dir: 0, type: 'sinking', count: 3, spacing: 8 }, // Tramo de troncos hundibles
      { z: -102.0, width: 5.0, speed: 4.0, dir: -1, type: 'spiked', count: 2, spacing: 14 }, // Troncos con púas
      { z: -110.0, width: 6.2, speed: 3.2, dir: 1, type: 'straight', count: 2, spacing: 13 },
      { z: -119.0, width: 4.0, speed: 0.0, dir: 0, type: 'lilypad', count: 3, spacing: 7 }, // Nenúfares salvavidas
      { z: -127.0, width: 4.8, speed: 4.2, dir: -1, type: 'sinking', count: 3, spacing: 10 },
      { z: -136.0, width: 5.5, speed: 4.5, dir: 1, type: 'straight', count: 3, spacing: 11 },

      // SECTOR 3: El Gran Desfiladero y la Carrera Final (Z = -158 a Z = -212)
      { z: -158.0, width: 4.8, speed: 4.5, dir: -1, type: 'straight', count: 3, spacing: 10 },
      { z: -166.0, width: 5.0, speed: 5.0, dir: 1, type: 'straight', count: 3, spacing: 11 },
      { z: -174.0, width: 4.2, speed: 3.0, dir: -1, type: 'sinking', count: 3, spacing: 9 },
      { z: -182.0, width: 5.6, speed: 5.2, dir: 1, type: 'rotating', count: 2, spacing: 14 }, // Tronco rodante
      { z: -190.0, width: 4.6, speed: 4.8, dir: -1, type: 'spiked', count: 2, spacing: 13 },
      { z: -198.0, width: 5.2, speed: 5.4, dir: 1, type: 'straight', count: 3, spacing: 10 },
      { z: -206.0, width: 4.8, speed: 4.0, dir: -1, type: 'sinking', count: 3, spacing: 9 },
      { z: -213.0, width: 6.0, speed: 3.5, dir: 1, type: 'straight', count: 2, spacing: 13 }
    ];

    rows.forEach(r => {
      for (let i = 0; i < r.count; i++) {
        const posX = -13 + i * r.spacing + (Math.random() - 0.5) * 1.5;
        const log = new RiverLog(this.group, {
          position: new THREE.Vector3(posX, 0.45, r.z),
          width: r.width,
          speed: r.speed,
          direction: r.dir,
          type: r.type,
          wrapMinX: -16.5,
          wrapMaxX: 16.5
        });
        this.logs.push(log);
        this.platforms.push(log);
      }
    });
  }

  // 5. Islotes Intermedios con Checkpoints
  buildIslands() {
    const islandsData = [
      { z: -68, name: "Islote de la Tortuga (Checkpoint 1)", w: 14, d: 9 },
      { z: -148, name: "Campamento de la Cascada (Checkpoint 2)", w: 15, d: 10 }
    ];

    islandsData.forEach((data, index) => {
      // Base rocosa y césped del islote
      const islandGeo = new THREE.CylinderGeometry(data.w * 0.48, data.w * 0.52, 1.8, 12);
      const islandMat = new THREE.MeshLambertMaterial({ color: 0x2d6a4f, flatShading: true });
      const island = new THREE.Mesh(islandGeo, islandMat);
      island.position.set(0, 0.5, data.z);
      this.group.add(island);

      const radius = data.w * 0.5;
      const islandBox = new THREE.Box3(
        new THREE.Vector3(-radius, -0.5, data.z - radius),
        new THREE.Vector3(radius, 1.45, data.z + radius)
      );
      this.platforms.push({
        mesh: island,
        getBounds: () => islandBox,
        supportsFoot: (pos, footR = 0.55) => Math.hypot(pos.x, pos.z - data.z) <= radius + footR * 0.45
      });

      // Palmera / Árbol exótico en el islote
      const tree = this.createLowPolyPine();
      tree.position.set(-data.w * 0.28, 1.4, data.z);
      this.group.add(tree);

      // Tótem / Bandera de Checkpoint
      const totemPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.18, 3.6, 6),
        new THREE.MeshLambertMaterial({ color: 0xd97706 })
      );
      totemPole.position.set(2.5, 2.5, data.z);
      this.group.add(totemPole);

      // Bandera brillante
      const flagMat = new THREE.MeshBasicMaterial({ color: 0xf1c40f });
      const flagGeo = new THREE.BoxGeometry(1.2, 0.7, 0.08);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(3.1, 3.8, data.z);
      this.group.add(flag);

      // Halo emisivo del checkpoint (ligero para GPU integrada)
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf1c40f, transparent: true, opacity: 0.45 });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 5), beaconMat);
      beacon.position.set(2.5, 4.1, data.z);
      this.group.add(beacon);

      const cpPos = new THREE.Vector3(0, 1.6, data.z);
      this.checkpoints.push(cpPos);
      this.flagCheckpoints.push({
        position: cpPos,
        material: flagMat,
        light: { color: beaconMat.color },
        active: false
      });
    });
  }

  // 6. Ganchos de Lengua (Anchors) sobre Rápidos
  buildTongueAnchors() {
    const anchorPositions = [
      new THREE.Vector3(0, 6.0, -27),
      new THREE.Vector3(0, 6.2, -106),
      new THREE.Vector3(0, 6.0, -186)
    ];

    anchorPositions.forEach(pos => {
      const anchor = new RiverAnchor(this.group, pos, 0xf59e0b);
      this.anchors.push(anchor);
    });
  }

  // 7. Desembocadura / Campo de Batalla del Nivel 3 (Meta del Río con Pato Lemus y su Helicóptero)
  buildGoalSanctuary() {
    const goalZ = RIVER_CONFIG.FINISH_Z;

    // Arena octagonal igual al campo de batalla del Nivel 3
    const arenaRadius = 15.5;
    const rimMat = new THREE.MeshLambertMaterial({ color: 0x5c4732, flatShading: true });
    const arenaMat = new THREE.MeshLambertMaterial({ color: 0x3b4d3b, flatShading: true });

    const temple = new THREE.Mesh(new THREE.CylinderGeometry(arenaRadius, arenaRadius + 1.4, 2.4, 16), rimMat);
    temple.position.set(0, 0.7, goalZ);
    this.group.add(temple);

    const arenaTop = new THREE.Mesh(new THREE.CylinderGeometry(arenaRadius - 0.3, arenaRadius - 0.3, 0.4, 16), arenaMat);
    arenaTop.position.set(0, 1.9, goalZ);
    this.group.add(arenaTop);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.7, 24),
      new THREE.MeshBasicMaterial({ color: 0xd97706 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 2.12, goalZ);
    this.group.add(ring);

    const templeBox = new THREE.Box3(
      new THREE.Vector3(-arenaRadius, -1, goalZ - arenaRadius),
      new THREE.Vector3(arenaRadius, 2.1, goalZ + arenaRadius)
    );
    this.platforms.push({
      mesh: temple,
      getBounds: () => templeBox,
      supportsFoot: (pos, r = 0.55) => Math.hypot(pos.x, pos.z - goalZ) <= arenaRadius + r * 0.45
    });

    // Pato Lemus esperando abajo de su helicóptero en la meta
    const pato = createPatoLemusModel();
    this.goalPato = pato.mesh;
    this.goalPato.scale.setScalar(0.68);
    this.goalPato.position.set(0, 2.1, goalZ - 3.5);
    this.group.add(this.goalPato);

    this.goalHelicopter = new TalacorpHelicopter(this.group);
    this.goalHelicopter.mesh.visible = true;
    this.goalHelicopter.mesh.position.set(0, 8.2, goalZ - 5.5);

    const goalLight = new THREE.PointLight(0xfacc15, 3.0, 20);
    goalLight.position.set(0, 5.5, goalZ - 3.0);
    this.group.add(goalLight);
  }

  // 8. Bichos para cazar y Monedas de oro
  spawnFaunaAndCoins() {
    // Moscas sobre los troncos para recuperar vida
    const flyZs = [-12, -28, -44, -70, -90, -114, -132, -150, -170, -194, -208];
    flyZs.forEach(z => {
      const fly = new SwampFly(this.group, new THREE.Vector3((Math.random() - 0.5) * 8, 1.8, z), 2.2);
      this.bugs.push(fly);
    });

    // Monedas flotantes formando arcos de salto tentadores
    const coinZs = [
      -4, -6, -8,
      -14, -16, -18,
      -22, -24,
      -36, -38, -40,
      -52, -54,
      -66, -68, -70, // Checkpoint 1
      -82, -84,
      -98, -100, -102,
      -122, -124,
      -146, -148, -150, // Checkpoint 2
      -162, -164,
      -178, -180,
      -194, -196,
      -210, -212,
      -220, -222, -224 // Meta
    ];

    coinZs.forEach(z => {
      const cx = Math.sin(z * 0.3) * 3;
      let coinY = 1.75;
      // Ajustar altura exacta sobre cualquier plataforma fija (orilla, islotes o meta) para que nunca quede enterrada
      for (const p of this.platforms) {
        if (p.supportsFoot && !p.supportsFoot({ x: cx, z }, 0.5)) continue;
        const box = p.getBounds ? p.getBounds() : null;
        if (box && cx >= box.min.x - 0.5 && cx <= box.max.x + 0.5 && z >= box.min.z - 0.5 && z <= box.max.z + 0.5) {
          coinY = Math.max(coinY, box.max.y + 0.9);
        }
      }
      const coin = new Coin(this.group, new THREE.Vector3(cx, coinY, z));
      this.coins.push(coin);
    });
  }

  // 9. NPCs en las orillas
  spawnNPCs() {
    // Chippy la Ardilla en el muelle de salida animando a Frogbert
    this.npcs.push(new NPC(this.group, {
      type: 'squirrel',
      name: 'CHIPPY LA ARDILLA',
      dialogue: '¡Frogbert! ¡Venciste al robot gigante en la copa! Pero TALACORP dinamitó la presa y el río está furioso lleno de troncos. ¡Salta de tronco en tronco hasta llegar al Santuario Sagrado al final del río! ¡Ten cuidado de no tocar el agua!',
      position: new THREE.Vector3(-3.2, 0.85, 7.0),
      rotationY: 0.3
    }));

    // Don Caparazón en el Checkpoint 1
    this.npcs.push(new NPC(this.group, {
      type: 'turtle',
      name: 'DON CAPARAZÓN',
      dialogue: '¡Buen ritmo, jovencito! Estás en la mitad del río. Los troncos que siguen son inestables y se hundirán si te quedas quieto mucho tiempo. ¡Usa tu lengua para impulsarte en las lianas altas!',
      position: new THREE.Vector3(-2.8, 1.4, -66.0),
      rotationY: 0.5
    }));
  }

  // Actualización por cuadro
  update(dt, frog, hud = null, input = null) {
    this.waterTime += dt;

    // 1. Animación del agua contaminada y corriente líquida (vértices a 30Hz, textura a 60fps)
    this._waterFrame = (this._waterFrame + 1) & 1;
    if (this._waterFrame === 0) {
      this.updatePollutedWater(false);
    }
    if (this.waterTexture) {
      this.waterTexture.offset.y -= dt * 1.4;
      this.waterTexture.offset.x = Math.sin(this.waterTime * 0.6) * 0.08;
    }
    for (let i = 0; i < this.floatingProps.length; i++) {
      const item = this.floatingProps[i];
      item.mesh.position.y = item.baseY + Math.sin(this.waterTime * 2.4 + item.phase) * item.bobAmp;
      item.mesh.rotation.z += Math.sin(this.waterTime * 1.8 + item.phase) * item.rotAmp * dt;
    }
    for (let i = 0; i < this.fireflies.length; i++) {
      const ff = this.fireflies[i];
      ff.mesh.position.y = ff.base.y + Math.sin(this.waterTime * 2.2 + ff.phase) * 0.55;
      ff.mesh.position.x = ff.base.x + Math.cos(this.waterTime * 1.4 + ff.phase) * 0.8;
    }
    for (const b of this.riverBubbles) {
      b.mesh.position.y += b.speed * dt;
      const scale = 0.6 + ((b.mesh.position.y + 0.8) / 1.8) * 0.7;
      b.mesh.scale.setScalar(scale);
      if (b.mesh.position.y > 0.7) {
        b.mesh.position.y = -0.8;
      }
    }
    for (const f of this.jumpingFish) {
      const cycle = (this.waterTime * 0.65 + f.phase) % 3.2;
      if (cycle < 1.3) {
        const t = cycle / 1.3;
        f.mesh.visible = true;
        f.mesh.position.set(f.baseX + Math.sin(t * Math.PI) * 1.2, -1.6 + Math.sin(t * Math.PI) * 4.2, f.baseZ);
        f.mesh.rotation.x = -(0.5 - t) * 2.2;
      } else {
        f.mesh.visible = false;
      }
    }

    // 2. Helicóptero de Pato Lemus en la meta
    if (this.goalHelicopter) {
      if (this.goalHelicopter.mainRotor) this.goalHelicopter.mainRotor.rotation.y += 24 * dt;
      if (this.goalHelicopter.tailRotor) this.goalHelicopter.tailRotor.rotation.x += 28 * dt;
      this.goalHelicopter.mesh.position.y = 8.2 + Math.sin(this.waterTime * 2.2) * 0.3;
    }

    // 3. Actualizar troncos
    this.logs.forEach(log => log.update(dt));

    // 4. Actualizar ganchos
    this.anchors.forEach(anc => anc.update(dt));

    // 5. Actualizar bichos y monedas
    this.bugs.forEach(bug => {
      if (bug.update) bug.update(dt);
    });
    this.coins.forEach(coin => coin.update(dt, frog));

    // 6. Actualizar NPCs
    this.npcs.forEach(npc => npc.update(dt, frog, hud));

    // 7. Detección de peligro: ¡Caída al agua del río!
    this.checkWaterHazard(frog);

    // 8. Comprobar activación de Checkpoints
    this.flagCheckpoints.forEach(cp => {
      const dist = Math.hypot(frog.position.x - cp.position.x, frog.position.z - cp.position.z);
      if (dist < 4.0 && frog.isGrounded) {
        if (!cp.active) {
          cp.active = true;
          cp.material.color.setHex(0x10b981);
          cp.light.color.setHex(0x10b981);
          frog.setCheckpoint(cp.position);
          if (this.particles) {
            this.particles.spawnShockwave(cp.position, 0x10b981);
            this.particles.spawnSparks(cp.position, 20);
          }
        }
      }
    });

    // 9. Comprobar Llegada a la Meta (al acercarse al centro frente a Pato Lemus)
    if (!this.isGoalReached && frog.position.z <= -224 && frog.isGrounded && Math.abs(frog.position.x) <= 8) {
      this.isGoalReached = true;
      if (this.onVictoryCallback) {
        this.onVictoryCallback();
      }
    }
  }

  checkWaterHazard(frog) {
    if (frog.invulnerableTimer > 0) return;

    // Si el jugador está sobre el cauce del río (entre el inicio y la meta)
    const inRiverArea = frog.position.z < 3.0 && frog.position.z > -215.0 && Math.abs(frog.position.x) < 14.0;
    
    // Si la rana está a nivel del agua y no está apoyada en ningún tronco ni suelo
    if (inRiverArea && frog.position.y <= RIVER_CONFIG.WATER_Y + 0.45 && !frog.isGrounded) {
      this.onPlayerSplash(frog);
    }
  }

  onPlayerSplash(frog) {
    if (frog.consumeWaterBounce && frog.consumeWaterBounce()) {
      return;
    }

    audio.playWaterSplash();

    if (this.particles) {
      this.particles.spawnWaterSplash(frog.position, 24);
      this.particles.spawnDustPuff(frog.position, 12, 0xa5f3fc);
    }

    // Recibe daño y reaparece en el último checkpoint seguro
    frog.takeHit(null, 1);
    frog.position.copy(frog.lastCheckpoint);
    frog.prevPosition.copy(frog.lastCheckpoint);
    frog.velocity.set(0, 0, 0);
    frog.platformImpulse.set(0, 0, 0);
    frog.fallPeakY = frog.position.y;
    frog.isGrounded = true;
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  applyDifficulty() {
    const isEasy = window.__gameDifficulty === 'easy';
    this.logs.forEach(log => log.setDifficulty?.(isEasy));
  }

  reset() {
    this.isGoalReached = false;
    this.applyDifficulty();
    this.coins.forEach(c => {
      c.alive = true;
      c.mesh.visible = true;
      this.group.add(c.mesh);
    });
    this.bugs.forEach(b => {
      b.alive = true;
      b.mesh.visible = true;
    });
    this.flagCheckpoints.forEach(cp => {
      cp.active = false;
      cp.material.color.setHex(0xf1c40f);
      cp.light.color.setHex(0xf1c40f);
    });
  }

  dispose() {
    this.scene.remove(this.group);
  }
}
