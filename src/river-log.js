import * as THREE from 'three';
import { Textures } from './textures.js';
import { audio } from './audio.js';

export class RiverLog {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.type = options.type || 'straight'; // 'straight' | 'sinking' | 'lilypad' | 'rotating' | 'spiked'
    
    // Dimensiones del tronco
    this.baseWidth = options.width || 5.0; // Largo del tronco (a lo largo de X)
    this.width = this.baseWidth;
    this.baseDiameter = options.diameter || 1.35; // Grosor
    this.diameter = this.baseDiameter;
    this.height = this.diameter * 0.7; // Altura efectiva de pisada
    
    // Posición y movimiento
    this.home = (options.position || new THREE.Vector3(0, 0.4, 0)).clone();
    this.position = this.home.clone();
    this.baseSpeed = options.speed !== undefined ? options.speed : 3.0; // Velocidad de desplazamiento
    this.speed = this.baseSpeed;
    this.direction = options.direction !== undefined ? options.direction : 1; // 1 = derecha, -1 = izquierda
    this.wrapMinX = options.wrapMinX !== undefined ? options.wrapMinX : -15.5;
    this.wrapMaxX = options.wrapMaxX !== undefined ? options.wrapMaxX : 15.5;
    this.oscillate = options.oscillate || false;
    this.amplitude = options.amplitude || 7.0;
    
    // Estado físico y colisiones
    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.position);
    this.box = new THREE.Box3();
    this.delta = new THREE.Vector3();
    this.prevPos = this.position.clone();
    this.isWalkable = true;
    this.requiresLanding = false;

    // Estados dinámicos (hundimiento, rotación, púas)
    this.time = Math.random() * 10;
    this.sinkState = 'idle'; // 'idle' | 'shaking' | 'sunk' | 'rising'
    this.sinkTimer = 0;
    this.shakeIntensity = 0;
    this.sinkDepth = 1.3;
    this.steppedOnThisFrame = false;

    this.spikes = [];
    this.spikesActive = false;
    this.hazardCooldown = 0;

    this.buildModel();
    this.updateBounds();
    this.scene.add(this.mesh);
  }

  buildModel() {
    if (this.type === 'lilypad') {
      this.buildLilypadModel();
      return;
    }

    const barkColors = this.type === 'sinking'
      ? [0x5a422d, 0x4b3624, 0x674c35]
      : [0x7a5230, 0x684426, 0x8a5e38];
    const barkMat = new THREE.MeshLambertMaterial({
      map: Textures.createTreeBark(),
      color: barkColors[Math.floor(Math.random() * barkColors.length)],
      flatShading: true
    });

    const ringsMat = new THREE.MeshLambertMaterial({
      map: Textures.createWoodRings(),
      color: this.type === 'sinking' ? 0x8b6f47 : 0xcfa46a,
      flatShading: true
    });

    const mossMat = new THREE.MeshLambertMaterial({
      color: this.type === 'sinking' ? 0x2e6f40 : 0x48b02a,
      flatShading: true
    });

    // 1. Tronco cilíndrico horizontal con deformación orgánica irregular
    const radius = this.diameter * (0.47 + Math.random() * 0.08);
    const logGeo = new THREE.CylinderGeometry(radius * (0.86 + Math.random() * 0.14), radius * (0.94 + Math.random() * 0.12), this.width, 10, 4);
    logGeo.rotateZ(Math.PI / 2); // Orientar horizontalmente
    const posAttr = logGeo.attributes.position;
    const seed = Math.random() * 10;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const bump = 1 + Math.sin(vx * 1.4 + seed) * 0.07 + Math.cos(vy * 3.0 + vz * 2.5 + seed) * 0.05;
      posAttr.setXYZ(i, vx, vy * bump, vz * bump);
    }
    logGeo.computeVertexNormals();

    this.bodyMesh = new THREE.Mesh(logGeo, barkMat);
    this.mesh.add(this.bodyMesh);

    // Tocones de ramas rotas para variar la silueta de cada tronco
    const stubCount = 1 + Math.floor(Math.random() * 2);
    for (let s = 0; s < stubCount; s++) {
      const stub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.17, 0.55 + Math.random() * 0.35, 6),
        barkMat
      );
      const sx = (Math.random() - 0.5) * this.width * 0.65;
      const side = Math.random() < 0.5 ? 1 : -1;
      stub.position.set(sx, radius * 0.35, side * radius * 0.88);
      stub.rotation.x = side * (0.7 + Math.random() * 0.4);
      stub.rotation.z = (Math.random() - 0.5) * 0.5;
      this.mesh.add(stub);
    }

    // 2. Tapas de anillos de madera en ambos extremos
    [-this.width / 2, this.width / 2].forEach(x => {
      const capGeo = new THREE.CircleGeometry(radius * 0.92, 10);
      capGeo.rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, ringsMat);
      cap.position.set(x * 1.002, 0, 0);
      this.mesh.add(cap);
    });

    // 3. Parches de musgo en la parte superior para pisada firme
    const mossCount = Math.max(2, Math.floor(this.width / 1.6));
    for (let i = 0; i < mossCount; i++) {
      const mx = -this.width * 0.38 + (i / Math.max(1, mossCount - 1)) * (this.width * 0.76);
      const mossGeo = new THREE.BoxGeometry(0.85, 0.08, radius * 1.3);
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.set(mx, radius * 0.92, 0);
      this.mesh.add(moss);
    }

    // 4. Espuma de agua / estela de flotación
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xccfbf1,
      transparent: true,
      opacity: 0.55
    });
    const foamGeo = new THREE.PlaneGeometry(this.width + 0.6, radius * 2.8);
    foamGeo.rotateX(-Math.PI / 2);
    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.position.y = -radius * 0.35;
    this.mesh.add(foam);

    // 5. Trampas o púas mecánicas de TALACORP si es 'spiked'
    if (this.type === 'spiked') {
      const spikeMat = new THREE.MeshLambertMaterial({
        color: 0xd9534f,
        flatShading: true
      });
      const spikeGeo = new THREE.ConeGeometry(0.25, 0.8, 5);
      for (let i = -1; i <= 1; i++) {
        const spike = new THREE.Mesh(spikeGeo, spikeMat);
        spike.position.set(i * (this.width * 0.28), radius + 0.35, 0);
        this.mesh.add(spike);
        this.spikes.push(spike);
      }
    }
  }

  buildLilypadModel() {
    const padMat = new THREE.MeshLambertMaterial({
      color: 0x22c55e,
      flatShading: true,
      side: THREE.DoubleSide
    });
    const veinMat = new THREE.MeshLambertMaterial({
      color: 0x15803d,
      flatShading: true
    });
    const radius = this.width * 0.5;

    // Gran hoja de nenúfar con muesca clásica en V (totalmente segura, sin daño)
    const padGeo = new THREE.CylinderGeometry(radius, radius * 0.95, 0.16, 18, 1, false, 0.35, Math.PI * 1.82);
    this.bodyMesh = new THREE.Mesh(padGeo, padMat);
    this.mesh.add(this.bodyMesh);

    // Nervaduras suaves sobre la hoja
    for (let i = 0; i < 6; i++) {
      const a = 0.65 + (i / 5) * (Math.PI * 1.45);
      const vein = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.78, 0.03, 0.08), veinMat);
      vein.position.set(Math.cos(a) * radius * 0.42, 0.09, Math.sin(a) * radius * 0.42);
      vein.rotation.y = -a;
      this.mesh.add(vein);
    }

    // Flor de loto redondeada (pétalos suaves, sin forma de picos)
    const flowerGroup = new THREE.Group();
    flowerGroup.position.set(radius * 0.32, 0.14, -radius * 0.22);
    const petalMat = new THREE.MeshLambertMaterial({ color: 0xf472b6, flatShading: true });
    const innerPetalMat = new THREE.MeshLambertMaterial({ color: 0xfbcfe8, flatShading: true });
    const centerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), i % 2 === 0 ? petalMat : innerPetalMat);
      petal.scale.set(1.25, 0.42, 0.8);
      petal.position.set(Math.cos(a) * 0.26, 0.04, Math.sin(a) * 0.26);
      petal.rotation.y = -a;
      flowerGroup.add(petal);
    }
    const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), centerMat);
    stamen.position.y = 0.09;
    flowerGroup.add(stamen);
    this.mesh.add(flowerGroup);
  }

  getBounds() {
    return this.box;
  }

  setDifficulty(isEasy) {
    const scale = isEasy ? 1.35 : 1.0;
    this.width = this.baseWidth * scale;
    this.diameter = this.baseDiameter * scale;
    this.mesh.scale.set(scale, 1, scale);
    this.speed = this.baseSpeed * (isEasy ? 0.65 : 1.0);
  }

  supportsFoot(position, footRadius = 0.55) {
    if (!this.isWalkable) return false;
    const p = this.mesh.position;
    const halfW = this.width * 0.5 + footRadius;
    const halfD = (this.diameter * 0.65) + footRadius;
    return Math.abs(position.x - p.x) <= halfW && Math.abs(position.z - p.z) <= halfD;
  }

  onFrogStep(dt, frog) {
    if (!this.isWalkable) return;
    this.steppedOnThisFrame = true;

    // 1. Arrastre de plataforma: la rana se mueve junto con la velocidad del tronco
    if (this.delta.lengthSq() > 0.000001) {
      frog.position.add(this.delta);
    }

    // 2. Mecánica de Tronco Hundible
    if (this.type === 'sinking') {
      if (this.sinkState === 'idle') {
        this.sinkState = 'shaking';
        this.sinkTimer = 0;
        audio.playLeafCreak();
      }
    }

    // 3. Daño de púas TALACORP
    if (this.type === 'spiked' && this.spikesActive) {
      frog.takeHit(new THREE.Vector3(0, 1, 0));
    }
  }

  update(dt) {
    this.time += dt;
    this.prevPos.copy(this.mesh.position);

    // 1. Movimiento del tronco
    if (this.oscillate) {
      // Oscilación sinusoidal
      const nextX = this.home.x + Math.sin(this.time * this.speed) * this.amplitude;
      this.mesh.position.x = nextX;
    } else if (this.speed > 0) {
      // Flujo continuo estilo Frogger con wrap-around en los bordes
      this.mesh.position.x += this.direction * this.speed * dt;

      const span = this.wrapMaxX - this.wrapMinX;
      if (this.direction > 0 && this.mesh.position.x > this.wrapMaxX) {
        this.mesh.position.x -= span;
        this.prevPos.x -= span;
      } else if (this.direction < 0 && this.mesh.position.x < this.wrapMinX) {
        this.mesh.position.x += span;
        this.prevPos.x += span;
      }
    }

    // 2. Ondulación suave de flotación vertical en el agua
    let floatBob = Math.sin(this.time * 2.8 + this.home.z) * 0.06;

    // 3. Mecánica de hundimiento (Sinking Log)
    if (this.type === 'sinking') {
      if (this.sinkState === 'shaking') {
        this.sinkTimer += dt;
        this.shakeIntensity = Math.min(1.0, this.sinkTimer / 1.1);
        this.mesh.rotation.z = Math.sin(this.time * 35) * (0.04 * this.shakeIntensity);
        this.mesh.position.y = this.home.y + floatBob - this.shakeIntensity * 0.2;

        if (this.sinkTimer >= 1.2) {
          this.sinkState = 'sunk';
          this.sinkTimer = 0;
          this.isWalkable = false;
          audio.playWaterSplash?.();
        }
      } else if (this.sinkState === 'sunk') {
        this.sinkTimer += dt;
        // Sumergido bajo el agua
        this.mesh.position.y = this.home.y - this.sinkDepth;
        this.mesh.rotation.z = 0;

        if (this.sinkTimer >= 1.5) {
          this.sinkState = 'rising';
          this.sinkTimer = 0;
        }
      } else if (this.sinkState === 'rising') {
        this.sinkTimer += dt;
        const progress = Math.min(1.0, this.sinkTimer / 0.8);
        this.mesh.position.y = THREE.MathUtils.lerp(this.home.y - this.sinkDepth, this.home.y, progress);
        if (progress >= 1.0) {
          this.sinkState = 'idle';
          this.isWalkable = true;
          this.mesh.position.y = this.home.y;
        }
      } else {
        this.mesh.position.y = this.home.y + floatBob;
        this.mesh.rotation.z = 0;
      }
    } else {
      this.mesh.position.y = this.home.y + floatBob;
    }

    // 4. Mecánica de tronco rotatorio
    if (this.type === 'rotating' && this.bodyMesh) {
      this.bodyMesh.rotation.x += dt * 1.5;
    }

    // 5. Mecánica de púas TALACORP
    if (this.type === 'spiked') {
      const cycle = (this.time * 1.5) % 4.0;
      this.spikesActive = cycle >= 2.0 && cycle < 3.5;
      this.spikes.forEach(s => {
        s.position.y = this.spikesActive ? (this.diameter * 0.5 + 0.45) : (this.diameter * 0.5 - 0.25);
        s.scale.setScalar(this.spikesActive ? 1.0 : 0.2);
      });
    }

    // 6. Calcular delta para mover al jugador
    this.delta.copy(this.mesh.position).sub(this.prevPos);

    // 7. Actualizar caja AABB para detección de colisiones
    this.updateBounds();
  }

  updateBounds() {
    const p = this.mesh.position;
    const halfW = this.width * 0.5;
    const halfH = this.height * 0.5;
    const halfD = this.diameter * 0.5;

    this.box.min.set(p.x - halfW, p.y - halfH, p.z - halfD);
    this.box.max.set(p.x + halfW, p.y + halfH + 0.15, p.z + halfD);
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}
