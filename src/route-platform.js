import * as THREE from 'three';
import { audio } from './audio.js';
import { Textures } from './textures.js';
import { trunkRadiusAt } from './world-config.js';

const PALETTE = { safe: 0xa78955, crumble: 0xb7a353, moving: 0x4aab74,
  spikes: 0x678f48, gust: 0x80cba1, spring: 0xb36b9e };
const UP = new THREE.Vector3(0, 1, 0);

function leafGeometry(w, d, thickness = .3) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -d / 2);
  shape.bezierCurveTo(-w * .62, -d * .3, -w * .62, d * .25, 0, d / 2);
  shape.bezierCurveTo(w * .62, d * .25, w * .62, -d * .3, 0, -d / 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true,
    bevelSegments: 1, steps: 1, bevelSize: .05, bevelThickness: .04, curveSegments: 5 });
  geo.rotateX(Math.PI / 2); geo.center();
  return geo;
}

// Un solo reloj por puente: tocar cualquiera de sus hojas despierta todo el grupo.
export class CollapseCluster {
  constructor(delay = 2.7) {
    this.delay = delay; this.elapsed = 0; this.state = 'idle'; this.members = [];
  }
  trigger() {
    if (this.state !== 'idle') return;
    this.state = 'warning'; this.elapsed = 0; audio.playLeafCreak();
    this.members.forEach(member => { member.state = 'warning'; });
  }
  update(dt) {
    if (this.state === 'idle') return;
    this.elapsed += dt;
    if (this.elapsed >= this.delay && this.state === 'warning') {
      this.state = 'collapsed'; audio.playLeafCreak();
    }
    if (this.elapsed >= this.delay + 3.6) this.reset();
  }
  reset() {
    this.elapsed = 0; this.state = 'idle';
    this.members.forEach(member => member.reset(false, true));
  }
}

export class RoutePlatform {
  constructor(scene, position, type, angle = 0, options = {}) {
    this.type = type; this.options = options;
    this.home = position.clone(); this.position = position.clone(); this.angle = angle;
    this.direction = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
    if (type === 'gust') this.direction.multiplyScalar(-1);
    this.mesh = new THREE.Group(); this.mesh.position.copy(position);
    this.size = { w: options.w || 4, d: options.d || 3.4, h: .4 };
    this.box = new THREE.Box3(); this.delta = new THREE.Vector3();
    this.time = 0; this.timer = 0; this.cooldown = 0; this.state = 'idle';
    this.isWalkable = true; this.active = false;
    this.requiresLanding = true;
    this.amplitude = options.amplitude || 2.8;
    this.speed = options.speed || .74;
    this.color = PALETTE[type];
    this.material = new THREE.MeshLambertMaterial({ color: this.color,
      map: type === 'safe' ? Textures.createTreeBark() : Textures.createLeafTexture(), flatShading: true });
    this.spikes = []; this.seeds = []; this.vines = [];
    if (type === 'safe') this.buildBranch();
    else if (type === 'spring') this.buildMushroom();
    else this.buildLeaf();
    if (type === 'spikes') this.buildThorns();
    if (type === 'gust') this.buildWind();
    if (type === 'moving') this.buildVines(scene);
    this.cluster = options.cluster || null;
    if (this.cluster) this.cluster.members.push(this);
    scene.add(this.mesh); this.update(0);
  }

  buildBranch() {
    const { w, d } = this.size;
    const geo = new THREE.CylinderGeometry(d / 2, d * .46, w, 10);
    geo.rotateZ(Math.PI / 2); geo.scale(1, .4 / d, 1);
    this.surface = new THREE.Mesh(geo, this.material); this.mesh.add(this.surface);
    const twigMat = new THREE.MeshLambertMaterial({ color: 0x64512f, map: Textures.createTreeBark(), flatShading: true });
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(.17, .3, 3.2, 6), twigMat);
    twig.rotation.z = Math.PI / 2; twig.rotation.y = this.angle + Math.PI / 2;
    twig.position.set(-Math.sin(this.angle) * 1.4, -.25, -Math.cos(this.angle) * 1.4);
    this.mesh.add(twig);
    for (const side of [-1, 1]) {
      const sprout = new THREE.Mesh(leafGeometry(.8, 1.4, .08),
        new THREE.MeshLambertMaterial({ color: 0x5c9a4b, flatShading: true }));
      sprout.position.set(side * (w / 2 + .15), -.06, .45);
      sprout.rotation.z = side * .3; this.mesh.add(sprout);
    }
  }

  buildLeaf() {
    const { w, d } = this.size;
    this.surface = new THREE.Mesh(leafGeometry(w, d), this.material); this.mesh.add(this.surface);
    const veinMat = new THREE.MeshLambertMaterial({ color: this.type === 'crumble' ? 0x69502d : 0xb0ca6e, flatShading: true });
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(.055, .085, d * .94, 5), veinMat);
    rib.rotation.x = Math.PI / 2; rib.position.y = .21; this.mesh.add(rib);
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const vein = new THREE.Mesh(new THREE.BoxGeometry(w * .34, .028, .055), veinMat);
      vein.position.set(side * w * .18, .205, (i - 1) * d * .23);
      vein.rotation.y = side * -.45; this.mesh.add(vein);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.12, .22, 2.5, 5), veinMat);
    stem.rotation.x = .9; stem.position.set(0, -.8, -d * .38); this.mesh.add(stem);
    if (this.type === 'crumble') {
      // Bordes secos y manchas: el estado frágil se lee incluso antes del temblor.
      for (let i = 0; i < 5; i++) {
        const spot = new THREE.Mesh(new THREE.CircleGeometry(.15 + i * .015, 5), veinMat);
        spot.rotation.x = -Math.PI / 2;
        spot.position.set(Math.sin(i * 4) * w * .23, .217, (i - 2) * d * .14); this.mesh.add(spot);
      }
    }
  }

  buildMushroom() {
    const { w, d } = this.size;
    this.material.map = null;
    const capGeo = new THREE.CylinderGeometry(w / 2, w * .44, .4, 12);
    capGeo.scale(1, 1, d / w);
    this.surface = new THREE.Mesh(capGeo, this.material); this.mesh.add(this.surface);
    const cream = new THREE.MeshLambertMaterial({ color: 0xf2e0ab, flatShading: true });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.3, .5, 1.3, 7), cream);
    stem.position.y = -.8; this.mesh.add(stem);
    for (let i = 0; i < 7; i++) {
      const spot = new THREE.Mesh(new THREE.CircleGeometry(i ? .23 : .32, 7), cream);
      spot.rotation.x = -Math.PI / 2;
      spot.position.set(i ? Math.cos(i) * this.size.w * .29 : 0, .209, i ? Math.sin(i) * this.size.d * .28 : 0);
      this.surface.add(spot);
    }
  }

  buildThorns() {
    const geo = new THREE.ConeGeometry(.19, .75, 5);
    const mat = new THREE.MeshLambertMaterial({ color: 0xbed17b, flatShading: true });
    for (let i = 0; i < 9; i++) {
      const thorn = new THREE.Mesh(geo, mat);
      thorn.position.set((i % 3 - 1) * .7, .23, (Math.floor(i / 3) - 1) * .7);
      thorn.rotation.z = (i % 3 - 1) * .16;
      this.spikes.push(thorn); this.mesh.add(thorn);
    }
  }

  buildWind() {
    const geo = new THREE.SphereGeometry(.055, 4, 3);
    this.windMaterial = new THREE.MeshBasicMaterial({ color: 0xe3ffd3, transparent: true, opacity: .75 });
    for (let i = 0; i < 15; i++) {
      const seed = new THREE.Mesh(geo, this.windMaterial);
      seed.scale.set(3.5, .65, .65);
      seed.rotation.y = -Math.atan2(this.direction.z, this.direction.x);
      this.mesh.add(seed); this.seeds.push(seed);
    }
  }

  buildVines(scene) {
    const radial = new THREE.Vector3(Math.sin(this.angle), 0, Math.cos(this.angle));
    const length = Math.max(2, Math.hypot(this.home.x, this.home.z) - trunkRadiusAt(this.home.y + 5) + 1);
    const wood = new THREE.MeshLambertMaterial({ color: 0x7c6844, map: Textures.createTreeBark(), flatShading: true });
    const bough = new THREE.Mesh(new THREE.CylinderGeometry(.17, .35, length, 7), wood);
    bough.quaternion.setFromUnitVectors(UP, radial);
    bough.position.copy(this.home).addScaledVector(radial, -length / 2 + .25);
    bough.position.y += 5; scene.add(bough);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, 2.1, 6), wood);
    fork.rotation.z = Math.PI / 2; fork.position.copy(this.home); fork.position.y += 5; scene.add(fork);
    const mat = new THREE.MeshLambertMaterial({ color: 0x37633c, flatShading: true });
    this.vineVector = new THREE.Vector3();
    for (const side of [-1, 1]) {
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(.055, .08, 1, 5), mat);
      this.vines.push({ mesh: vine, side }); this.mesh.add(vine);
    }
  }

  getBounds() {
    const p = this.mesh.position;
    this.box.min.set(p.x - this.size.w / 2, p.y - .2, p.z - this.size.d / 2);
    this.box.max.set(p.x + this.size.w / 2, p.y + .2, p.z + this.size.d / 2);
    return this.box;
  }

  setScaleFactor(factor) {
    if (!this.baseSize) this.baseSize = { ...this.size };
    this.size.w = this.baseSize.w * factor;
    this.size.d = this.baseSize.d * factor;
    this.mesh.scale.set(factor, 1, factor);
  }

  supportsFoot(position, radius) {
    if (this.type === 'safe') return true;
    const x = (position.x - this.mesh.position.x) / (this.size.w * .54 + radius);
    const z = (position.z - this.mesh.position.z) / (this.size.d * .54 + radius);
    return x * x + z * z <= 1;
  }

  onFrogStep(dt, frog) {
    if (this.type === 'moving') frog.position.add(this.delta);
    if (this.type === 'crumble') {
      if (this.cluster) this.cluster.trigger();
      else if (this.state === 'idle') { this.state = 'warning'; this.timer = 0; audio.playLeafCreak(); }
    }
    if (this.type === 'spikes' && this.active) frog.takeHit(this.direction);
    if (this.type === 'gust' && this.active) {
      frog.position.addScaledVector(this.direction, 2.2 * dt);
      frog.platformImpulse.addScaledVector(this.direction, 8 * dt);
      frog.platformImpulse.clampLength(0, 6.5);
    }
    if (this.type === 'spring' && this.cooldown <= 0) {
      frog.velocity.y = 22; frog.isGrounded = false; frog.coyoteTime = 0;
      frog.jumpBuffer = 0; frog.isChargingJump = false; this.cooldown = .8;
      audio.playJump(1); frog.particles?.spawnShockwave(frog.position, 0x94e8a1);
    }
  }

  update(dt) {
    this.time += dt; this.cooldown = Math.max(0, this.cooldown - dt);
    this.delta.set(0, 0, 0);
    if (this.type === 'moving') {
      const next = Math.sin(this.time * this.speed) * this.amplitude;
      const x = this.mesh.position.x, z = this.mesh.position.z;
      this.mesh.position.copy(this.home).addScaledVector(this.direction, next);
      this.delta.set(this.mesh.position.x - x, 0, this.mesh.position.z - z);
      this.surface.rotation.z = Math.sin(this.time * this.speed) * .035;
      for (const { mesh: vine, side } of this.vines) {
        const endX = side * .85;
        this.vineVector.set(this.home.x - this.mesh.position.x, 5, this.home.z - this.mesh.position.z);
        vine.scale.y = this.vineVector.length(); vine.quaternion.setFromUnitVectors(UP, this.vineVector.normalize());
        vine.position.set(endX + (this.home.x - this.mesh.position.x) / 2, 2.5,
          (this.home.z - this.mesh.position.z) / 2);
      }
    }
    if (this.type === 'crumble') {
      if (this.cluster) { this.state = this.cluster.state; this.timer = this.cluster.elapsed; }
      else if (this.state !== 'idle') this.timer += dt;
      const delay = this.cluster?.delay || .95;
      if (this.state !== 'idle') {
        const progress = Math.min(1, this.timer / delay);
        this.material.color.setHex(progress > .72 ? 0xbd6047 : 0xe8bd59);
        this.material.emissive.setHex(progress > .72 ? 0x34140a : 0x201608);
        if (this.timer < delay) this.mesh.rotation.z = Math.sin(this.timer * (28 + progress * 30)) * (.015 + progress * .04);
        else {
          this.state = 'collapsed'; this.isWalkable = false; this.mesh.rotation.z = 0;
          this.mesh.position.y = this.home.y - Math.min(9, (this.timer - delay) ** 2 * 6);
          this.mesh.visible = this.timer < delay + 1.3;
        }
        if (!this.cluster && this.timer > delay + 3.6) this.reset(false);
      }
    }
    if (this.type === 'spikes') {
      const phase = this.time % 4.6;
      this.active = phase >= 2.7 && phase < 3.8;
      this.material.color.setHex(this.active ? 0xa64b4f : phase > 2.1 && phase < 2.7 ? 0xd8b553 : this.color);
      this.spikes.forEach(spike => { spike.scale.y = this.active ? 1 : .08; spike.position.y = this.active ? .58 : .22; });
    }
    if (this.type === 'gust') {
      const phase = this.time % 4.8;
      const warning = phase > 2.0 && phase < 2.8;
      this.active = phase >= 2.8 && phase < 4.0;
      this.surface.rotation.z = Math.sin(this.time * (this.active ? 18 : 3)) * (this.active ? .1 : .025);
      this.material.color.setHex(warning ? 0xdad879 : this.color);
      this.seeds.forEach((seed, i) => {
        seed.visible = this.active || warning;
        const travel = ((this.time * (this.active ? 8 : 2) + i * .43) % 6) - 3;
        const spread = Math.sin(i * 7) * 1.15;
        seed.position.set(this.direction.x * travel - this.direction.z * spread,
          .6 + (i % 4) * .22, this.direction.z * travel + this.direction.x * spread);
      });
    }
    if (this.type === 'spring') {
      const squash = this.cooldown > .55 ? .72 + (.8 - this.cooldown) * 1.12 : 1 + Math.sin(this.time * 3) * .025;
      this.surface.scale.y = squash;
    }
  }

  reset(resetClock = true, fromCluster = false) {
    if (this.cluster && !fromCluster) { this.cluster.reset(); return; }
    if (resetClock) this.time = 0;
    this.timer = 0; this.cooldown = 0; this.state = 'idle'; this.active = false;
    this.isWalkable = true; this.mesh.visible = true;
    this.mesh.position.copy(this.home); this.mesh.rotation.set(0, 0, 0);
    this.surface.rotation.set(0, 0, 0); this.surface.scale.set(1, 1, 1);
    this.delta.set(0, 0, 0); this.material.color.setHex(this.color); this.material.emissive.setHex(0);
    this.spikes.forEach(spike => { spike.scale.y = .08; spike.position.y = .22; });
  }
}
