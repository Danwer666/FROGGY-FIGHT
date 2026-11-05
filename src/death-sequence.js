import * as THREE from 'three';

export class DeathSequence {
  constructor(player, aspect) {
    this.player = player;
    this.startedAt = performance.now();
    this.time = 0;
    this.parent = player.mesh.parent;
    this.pose = [];
    player.mesh.traverse(object => this.pose.push({ object,
      position: object.position.clone(), rotation: object.rotation.clone(),
      scale: object.scale.clone(), visible: object.visible }));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x102c2c);
    this.camera = new THREE.PerspectiveCamera(42, aspect, .1, 40);
    this.scene.add(new THREE.HemisphereLight(0xc3e8c6, 0x243831, 2));
    const light = new THREE.DirectionalLight(0xffd79d, 2.5);
    light.position.set(-3, 5, 4);
    this.scene.add(light);
    this.stage = new THREE.Group();
    this.scene.add(this.stage);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, .25, 16),
      new THREE.MeshLambertMaterial({ color: 0x3d6054, flatShading: true }));
    floor.position.y = -.15;
    this.stage.add(floor);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(.8, 16),
      new THREE.MeshBasicMaterial({ color: 0x0a1c1a, transparent: true, opacity: .4, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = .001;
    this.stage.add(this.shadow);
    const starGeometry = new THREE.OctahedronGeometry(.13);
    const starMaterial = new THREE.MeshBasicMaterial({ color: 0xffda76 });
    this.stars = Array.from({ length: 3 }, () => {
      const star = new THREE.Mesh(starGeometry, starMaterial);
      this.stage.add(star);
      return star;
    });
    player.setSleepingPose(false);
    player.setAngryPose(false);
    player.mesh.visible = true;
    player.tongueMesh.visible = false;
    this.scene.add(player.mesh);
    this.update();
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update() {
    this.time = (performance.now() - this.startedAt) / 1000;
    const t = Math.min(this.time, 2.65);
    const p = this.player;
    const hopProgress = THREE.MathUtils.clamp(t / 1.05, 0, 1);
    const hop = Math.sin(hopProgress * Math.PI) * 1.4;
    const fall = THREE.MathUtils.smoothstep(t, 1.05, 1.7);
    p.mesh.position.set(-.2 * fall, hop, 0);
    p.mesh.rotation.set(0, hopProgress * Math.PI * 2, 0);
    p.modelContainer.position.set(-.18 * fall, .6 + .25 * fall, 0);
    p.modelContainer.rotation.set(-.12 * fall, 0, -Math.PI / 2 * fall);
    p.modelContainer.scale.set(1, 1 - .12 * Math.sin(hopProgress * Math.PI), 1);
    p.body.position.y = 0;
    p.body.rotation.set(0, 0, 0);
    p.arms.forEach((arm, i) => {
      arm.rotation.set(-1.8 * (1 - fall), 0, (i ? 1 : -1) * (.5 + .7 * (1 - fall)));
    });
    p.legs.forEach((leg, i) => {
      leg.rotation.set((1 - fall) * Math.sin(t * 18 + i * Math.PI) * .7, 0, 0);
    });
    p.eyelids.forEach(lid => { lid.rotation.x = t > 1.2 ? 0 : -Math.PI / 2.8; });
    p.pupils.forEach(pupil => { pupil.visible = t <= 1.2; });
    p.mouth.scale.set(1, 1.6 - fall, 1);
    this.shadow.scale.setScalar(1 - hop * .25);
    this.stars.forEach((star, i) => {
      const angle = this.time * 3 + i * Math.PI * 2 / 3;
      star.visible = t > 1.4;
      star.position.set(-.3 + Math.cos(angle) * .65, 1.65 + Math.sin(angle * 2) * .08, Math.sin(angle) * .4);
      star.rotation.y = angle;
    });
    const distance = this.camera.aspect < 1 ? 8 : 5.8;
    this.camera.position.set(.35, 2.4, distance - Math.min(t, 2.4) * .18);
    this.camera.lookAt(0, .85, 0);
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
