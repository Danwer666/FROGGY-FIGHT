import * as THREE from 'three';
import { TalacorpHelicopter } from './helicopter.js';
import { createPatoLemusModel } from './pato-lemus-model.js';

const BEAT = 0.5;
const INTRO = 8;

// Escenario independiente: la celebración evoluciona del pantano muy sucio (N1) al más limpio con Pato Lemus derrotado atrás (N3).
export class VictoryCelebration {
  constructor(player, aspect, level = 1) {
    this.player = player;
    this.level = level;
    this.time = 0;
    this.parent = player.mesh.parent;
    this.pose = [];
    player.mesh.traverse(object => this.pose.push({ object,
      position: object.position.clone(), rotation: object.rotation.clone(),
      scale: object.scale.clone(), visible: object.visible }));
    this.scene = new THREE.Scene();

    const bgHex = level === 1 ? 0x2a2114 : level === 2 ? 0x173f42 : 0x1e565c;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, level === 1 ? 14 : 20, level === 1 ? 46 : 60);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight(level === 1 ? 0xd6c79c : 0xfff2ca, level === 1 ? 0x3b2f1e : 0x326560, 2.5));
    const key = new THREE.DirectionalLight(0xffd390, 3);
    key.position.set(-3, 6, 5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x77ffcb, 2);
    rim.position.set(3, 4, -4);
    this.scene.add(rim);
    this.stage = new THREE.Group();
    this.scene.add(this.stage);
    const podium = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, .5, 16),
      new THREE.MeshLambertMaterial({ color: 0x93623c, flatShading: true }));
    podium.position.y = -.27;
    this.stage.add(podium);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.65, .045, 32),
      new THREE.MeshLambertMaterial({ color: 0xe1b76b }));
    top.position.y = -.01;
    this.stage.add(top);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(.7, 16),
      new THREE.MeshBasicMaterial({ color: 0x304230, transparent: true, opacity: .3, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = .02;
    this.stage.add(this.shadow);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, .055, 4, 48),
      new THREE.MeshBasicMaterial({ color: 0xffe091 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .025;
    this.stage.add(ring);
    const trunkGeo = new THREE.CylinderGeometry(.2, .4, 5, 5);
    const crownGeo = new THREE.ConeGeometry(2.2, 7, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: level === 1 ? 0x33291f : 0x284337 });
    const leafMat = new THREE.MeshLambertMaterial({ color: level === 1 ? 0x4b5320 : level === 2 ? 0x287567 : 0x2e8b57, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const angle = i / 16 * Math.PI * 2;
      const x = Math.cos(angle) * 15;
      const z = Math.sin(angle) * 15;
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, -2, z);
      const crown = new THREE.Mesh(crownGeo, leafMat);
      crown.position.set(x, 1 + Math.sin(i * 3) * 2, z);
      this.stage.add(trunk, crown);
    }

    // Nivel 1: ambiente muy sucio con barriles tóxicos y lodo; Nivel 3: helicóptero estrellado y Pato Lemus tirado atrás
    if (level === 1) {
      const sludgeMat = new THREE.MeshLambertMaterial({ color: 0x3b2a14, flatShading: true });
      const barrelMat = new THREE.MeshLambertMaterial({ color: 0x4d7c0f, flatShading: true });
      const sludgeFloor = new THREE.Mesh(new THREE.CircleGeometry(14, 20), sludgeMat);
      sludgeFloor.rotation.x = -Math.PI / 2;
      sludgeFloor.position.y = -0.52;
      this.stage.add(sludgeFloor);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 8), barrelMat);
        barrel.position.set(Math.cos(a) * 6.2, -0.2, Math.sin(a) * 6.2 - 1.5);
        barrel.rotation.set(0.6, a, 0.4);
        this.stage.add(barrel);
      }
    } else if (level === 3) {
      const crashedHeli = new TalacorpHelicopter(this.stage);
      crashedHeli.mesh.visible = true;
      crashedHeli.mesh.scale.setScalar(0.85);
      crashedHeli.mesh.position.set(-2.6, -0.1, -6.5);
      crashedHeli.mesh.rotation.set(0.25, 0.7, -0.65);

      const pato = createPatoLemusModel();
      pato.mesh.scale.setScalar(0.75);
      pato.mesh.position.set(2.2, 0.15, -5.8);
      pato.mesh.rotation.set(-Math.PI * 0.48, 0.4, 0.35); // Tirado panza arriba / de lado
      this.stage.add(pato.mesh);

      // Llamas y humo cómicos sobre Pato Lemus tirado y su helicóptero
      this.victoryFlames = [];
      const flameColors = [0xef4444, 0xf97316, 0xfacc15];
      for (let i = 0; i < 14; i++) {
        const isHeli = i >= 9;
        const basePos = isHeli ? new THREE.Vector3(-2.6, 0.5, -6.4) : new THREE.Vector3(2.2, 0.35, -5.6);
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.24 + (i % 3) * 0.08, 0.7 + (i % 3) * 0.25, 5),
          new THREE.MeshBasicMaterial({ color: flameColors[i % 3], transparent: true, opacity: 0.9 })
        );
        const ox = (Math.sin(i * 2.3) * 0.65);
        const oz = (Math.cos(i * 1.9) * 0.55);
        flame.position.set(basePos.x + ox, basePos.y, basePos.z + oz);
        this.stage.add(flame);
        this.victoryFlames.push({ mesh: flame, baseY: basePos.y, seed: i * 1.4 });
      }
    }

    const paper = new THREE.PlaneGeometry(.10, .19);
    const colors = level === 1
      ? [0x57534e, 0x84cc16, 0x78350f, 0xa8a29e]
      : [0xffd66b, 0xff7c8e, 0x7effb2, 0x86c7ff];
    const materials = colors.map(color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    this.confetti = [];
    for (let i = 0; i < 88; i++) {
      const mesh = new THREE.Mesh(paper, materials[i % colors.length]);
      mesh.userData.seed = i * 2.39996;
      this.confetti.push(mesh);
      this.stage.add(mesh);
    }
    player.setSleepingPose(false);
    player.setAngryPose(false);
    player.mesh.visible = true;
    player.tongueMesh.visible = false;
    this.scene.add(player.mesh);
    this.update(0);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    const beat = t / BEAT;
    // Dos brincos, pasos laterales, giro completo y salto final con brazos arriba.
    const phrase = t % INTRO;
    let hop = 0;
    let spin = 0;
    let cheer = false;
    if (phrase < 2) {
      hop = Math.max(0, Math.sin(phrase * Math.PI * 2)) * 1.35;
      cheer = hop > .15;
    } else if (phrase < 4) {
      hop = Math.abs(Math.sin(beat * Math.PI)) * .16;
    } else if (phrase < 5.5) {
      const progress = (phrase - 4) / 1.5;
      spin = progress * Math.PI * 2;
      hop = Math.sin(progress * Math.PI) * .8;
    } else if (phrase < 7) {
      hop = Math.sin((phrase - 5.5) / 1.5 * Math.PI) * 1.8;
      cheer = true;
    } else {
      cheer = true;
    }
    const p = this.player;
    const sway = Math.sin(beat * Math.PI);
    p.mesh.position.set(phrase >= 2 && phrase < 4 ? sway * .45 : 0, hop, 0);
    this.shadow.position.x = p.mesh.position.x;
    this.shadow.scale.setScalar(1 - hop * .22);
    this.shadow.material.opacity = .3 - hop * .08;
    p.mesh.rotation.set(0, spin + (spin ? 0 : sway * .16), 0);
    p.modelContainer.position.set(0, .60, 0);
    p.modelContainer.rotation.set(-.08 * hop, 0, sway * .09);
    const squash = hop > .1 ? 1.06 : 1 - .07 * Math.max(0, Math.cos(beat * Math.PI * 2));
    p.modelContainer.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    p.body.position.y = 0;
    p.body.rotation.set(0, 0, 0);
    p.arms.forEach((arm, i) => {
      const side = i === 0 ? -1 : 1;
      arm.rotation.set(cheer ? -2.3 : sway * .8 * side, 0, side * (cheer ? 1 : .5 + .35 * sway));
      arm.position.y = cheer ? .18 : -.2;
    });
    p.legs.forEach((leg, i) => {
      leg.rotation.set(hop > .1 ? -.45 : Math.sin(beat * Math.PI + i * Math.PI) * .55, 0, (i ? 1 : -1) * hop * .12);
    });
    p.mouth.scale.y = cheer ? 1.7 : 1;
    for (const piece of this.confetti) {
      const seed = piece.userData.seed;
      piece.position.set(Math.sin(seed) * 4 + Math.sin(t + seed) * .3,
        5 - ((t * (0.7 + (seed % 1) * .7) + seed) % 6), Math.cos(seed) * 3);
      piece.rotation.set(t * 2 + seed, seed + t, t * 1.5);
    }
    if (this.victoryFlames) {
      for (const fl of this.victoryFlames) {
        fl.mesh.scale.y = 0.8 + Math.abs(Math.sin(t * 14 + fl.seed)) * 0.85;
        fl.mesh.scale.x = 0.85 + Math.cos(t * 11 + fl.seed) * 0.25;
        fl.mesh.position.y = fl.baseY + Math.abs(Math.sin(t * 10 + fl.seed)) * 0.28;
        fl.mesh.rotation.y = t * 3 + fl.seed;
      }
    }
    const orbit = .16 * Math.sin(t * .35);
    const distance = this.camera.aspect < 1 ? 10.5 : 8;
    this.camera.position.set(Math.sin(orbit) * distance, 3.2, Math.cos(orbit) * distance);
    this.camera.lookAt(0, 1.1, 0);
  }

  dispose() {
    this.parent.add(this.player.mesh);
    for (const pose of this.pose) {
      pose.object.position.copy(pose.position);
      pose.object.rotation.copy(pose.rotation);
      pose.object.scale.copy(pose.scale);
      pose.object.visible = pose.visible;
    }
    const geometries = new Set();
    const materials = new Set();
    this.stage.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) materials.add(object.material);
    });
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    this.scene.clear();
  }
}
