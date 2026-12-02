import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];

    // Geometrías reutilizables low-poly estilo N64
    this.sphereGeo = new THREE.DodecahedronGeometry(0.18, 0);
    this.cubeGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    this.ringGeo = new THREE.RingGeometry(0.2, 0.5, 8);
    this.ringGeo.rotateX(-Math.PI / 2);

    // Materiales en caché (evita clonar/compilar shaders por partícula)
    this.matCache = new Map();
    this.maxParticles = 85;
    this.fireflyGeo = new THREE.DodecahedronGeometry(0.12, 0);

    // Luciérnagas ambientales del pantano
    this.fireflies = [];
    this.initFireflies();
  }

  getCachedMat(key, factory) {
    let mat = this.matCache.get(key);
    if (!mat) {
      mat = factory();
      this.matCache.set(key, mat);
    }
    return mat;
  }

  initFireflies() {
    const ffMat = new THREE.MeshBasicMaterial({ color: 0xa8ff78 });
    for (let i = 0; i < 35; i++) {
      const mesh = new THREE.Mesh(this.fireflyGeo, ffMat);
      const angle = Math.random() * Math.PI * 2;
      const radius = 6 + Math.random() * 18;
      const y = 1 + Math.random() * 22;
      mesh.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      mesh.userData = {
        baseY: y,
        speed: 0.5 + Math.random() * 0.8,
        angle: angle,
        radius: radius,
        offset: Math.random() * 10
      };
      this.scene.add(mesh);
      this.fireflies.push(mesh);
    }
  }

  // Nubes cómicas de polvo al saltar o aterrizar
  spawnDustPuff(position, count = 6, color = 0xecf0f1) {
    const budget = Math.max(0, this.maxParticles - this.particles.length);
    const n = Math.min(count, budget);
    if (n <= 0) return;
    const mat = this.getCachedMat(`dust_${color}`, () =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
    );
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(this.sphereGeo, mat);
      p.position.set(
        position.x + (Math.random() - 0.5) * 0.6,
        position.y + 0.1,
        position.z + (Math.random() - 0.5) * 0.6
      );

      const angle = (i / n) * Math.PI * 2;
      const speed = 1.5 + Math.random() * 2.0;
      p.userData = {
        vel: new THREE.Vector3(Math.cos(angle) * speed, 1.2 + Math.random() * 1.5, Math.sin(angle) * speed),
        life: 0.45,
        maxLife: 0.45,
        rotSpeed: (Math.random() - 0.5) * 8
      };
      this.scene.add(p);
      this.particles.push(p);
    }
  }

  // Chispas metálicas del jefe o impacto de lengua
  spawnSparks(position, count = 10) {
    const budget = Math.max(0, this.maxParticles - this.particles.length);
    const n = Math.min(count, budget);
    if (n <= 0) return;
    const mat = this.getCachedMat('spark_0xf1c40f', () => new THREE.MeshBasicMaterial({ color: 0xf1c40f }));
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(this.cubeGeo, mat);
      p.position.copy(position);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 7,
        2 + Math.random() * 6,
        (Math.random() - 0.5) * 7
      );
      p.userData = {
        vel: vel,
        life: 0.35,
        maxLife: 0.35,
        rotSpeed: (Math.random() - 0.5) * 15
      };
      this.scene.add(p);
      this.particles.push(p);
    }
  }

  // Ondas de choque en el suelo
  spawnShockwave(position, color = 0xfffae6) {
    if (this.particles.length >= this.maxParticles) return;
    const ringMat = this.getCachedMat(`ring_${color}`, () =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.set(position.x, position.y + 0.05, position.z);
    ring.userData = {
      life: 0.5,
      maxLife: 0.5,
      scaleSpeed: 14.0
    };
    this.scene.add(ring);
    this.particles.push(ring);
  }

  // Chapuzón con salpicaduras y ondas en el agua del río
  spawnWaterSplash(position, count = 22) {
    const ringMat = this.getCachedMat('ring_water', () =>
      new THREE.MeshBasicMaterial({ color: 0x90e0ef, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    const ripple = new THREE.Mesh(this.ringGeo, ringMat);
    ripple.position.set(position.x, 0.05, position.z);
    ripple.userData = {
      life: 0.65,
      maxLife: 0.65,
      scaleSpeed: 16.0
    };
    this.scene.add(ripple);
    this.particles.push(ripple);

    const budget = Math.max(0, this.maxParticles - this.particles.length);
    const n = Math.min(count, budget);
    const foamMat = this.getCachedMat('water_foam', () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
    const dropMat = this.getCachedMat('water_drop', () => new THREE.MeshBasicMaterial({ color: 0x00b4d8, transparent: true, opacity: 0.75 }));

    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(this.sphereGeo, Math.random() < 0.45 ? foamMat : dropMat);
      p.position.set(
        position.x + (Math.random() - 0.5) * 0.9,
        0.1,
        position.z + (Math.random() - 0.5) * 0.9
      );
      const angle = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const speed = 2.0 + Math.random() * 4.0;
      p.userData = {
        vel: new THREE.Vector3(Math.cos(angle) * speed, 4.0 + Math.random() * 5.0, Math.sin(angle) * speed),
        life: 0.55,
        maxLife: 0.55,
        rotSpeed: (Math.random() - 0.5) * 10
      };
      this.scene.add(p);
      this.particles.push(p);
    }
  }

  update(dt) {
    // 1. Actualizar luciérnagas
    const t = performance.now() * 0.001;
    this.fireflies.forEach(ff => {
      const data = ff.userData;
      data.angle += dt * 0.35 * data.speed;
      ff.position.x = Math.cos(data.angle) * data.radius;
      ff.position.z = Math.sin(data.angle) * data.radius;
      ff.position.y = data.baseY + Math.sin(t * data.speed + data.offset) * 0.8;
      const pulse = 0.5 + Math.sin(t * 3 + data.offset) * 0.5;
      ff.scale.setScalar(0.7 + pulse * 0.5);
    });

    // 2. Actualizar partículas efímeras (sin destruir geometrías/materiales compartidos)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      const data = p.userData;
      data.life -= dt;

      if (data.life <= 0) {
        this.scene.remove(p);
        this.particles.splice(i, 1);
        continue;
      }

      const progress = 1 - (data.life / data.maxLife);

      if (data.vel) {
        p.position.addScaledVector(data.vel, dt);
        data.vel.y -= 12 * dt; // gravedad
        if (data.rotSpeed) {
          p.rotation.x += data.rotSpeed * dt;
          p.rotation.y += data.rotSpeed * dt;
        }
        p.scale.setScalar(Math.max(0.05, 1 - progress * 0.92));
      }

      if (data.scaleSpeed) {
        const s = 1 + progress * data.scaleSpeed;
        p.scale.set(s, 1, s);
      }
    }
  }
}
