import * as THREE from 'three';

const BEAT = 0.5;
const INTRO = 8;

// Escenario independiente: la celebración no depende de dónde cayó el jefe.
export class VictoryCelebration {
  constructor(player, aspect) {
    this.player = player;
    this.time = 0;
    this.parent = player.mesh.parent;
    this.pose = [];
    player.mesh.traverse(object => this.pose.push({ object,
      position: object.position.clone(), rotation: object.rotation.clone(),
      scale: object.scale.clone(), visible: object.visible }));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x173f42);
    this.scene.fog = new THREE.Fog(0x173f42, 20, 60);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight(0xfff2ca, 0x326560, 2.5));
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
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x284337 });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x287567, flatShading: true });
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
    const paper = new THREE.PlaneGeometry(.10, .19);
    const colors = [0xffd66b, 0xff7c8e, 0x7effb2, 0x86c7ff];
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
