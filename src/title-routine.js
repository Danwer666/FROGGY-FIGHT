import * as THREE from 'three';

// Coreografía de menú, solo visual: no mueve la posición física ni gasta vidas.
export class TitleRoutine {
  constructor(player, camera) {
    this.player = player; this.camera = camera; this.time = 0;
    this.pose = [];
    player.mesh.traverse(object => this.pose.push({ object, position: object.position.clone(),
      rotation: object.rotation.clone(), scale: object.scale.clone(), visible: object.visible }));
    this.shadowPose = { position: player.shadow.position.clone(), scale: player.shadow.scale.clone(), visible: player.shadow.visible };
    this.cameraPose = { position: camera.position.clone(), quaternion: camera.quaternion.clone() };
    player.setSleepingPose(false); player.setAngryPose(false);
    this.update(0);
  }

  update(dt) {
    this.time += dt;
    const t = this.time % 10.5;
    const p = this.player;
    let hop = 0, turn = 0, wave = 0, scratch = 0;
    const sway = Math.sin(this.time * 4);
    if (t > 1.1 && t < 3.1) hop = Math.abs(Math.sin((t - 1.1) * Math.PI * 2)) * .72;
    if (t >= 3.1 && t < 4.4) {
      const u = (t - 3.1) / 1.3; turn = u * Math.PI * 2; hop = Math.sin(u * Math.PI) * .42;
    }
    if (t >= 4.4 && t < 6.3) wave = Math.sin((t - 4.4) / 1.9 * Math.PI);
    if (t >= 6.3 && t < 8) scratch = Math.sin((t - 6.3) / 1.7 * Math.PI);
    if (t >= 8.5 && t < 10) hop = Math.sin((t - 8.5) / 1.5 * Math.PI) * 1.15;
    p.mesh.visible = true;
    p.mesh.scale.setScalar(1.18);
    p.mesh.position.set(.8 + sway * .14, p.position.y + hop, 11 + Math.cos(this.time * 2) * .12);
    p.mesh.rotation.set(0, turn + .08 + sway * .13, 0);
    p.modelContainer.position.set(0, .6, 0);
    p.modelContainer.rotation.set(-hop * .06, 0, sway * .055);
    const stretch = hop > .1 ? 1.04 : 1 - .045 * Math.cos(this.time * 5);
    p.modelContainer.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
    p.body.position.y = Math.sin(this.time * 3) * .018;
    p.body.rotation.set(0, 0, 0);
    p.arms.forEach((arm, i) => {
      const side = i ? 1 : -1;
      arm.position.y = -.2 + (i ? wave * .45 + scratch * .5 : 0);
      arm.rotation.set(-.2 - hop * .45 - (i ? wave * 2.1 + scratch * 2 : 0),
        0, side * (.2 + Math.abs(sway) * .2) + (i ? wave * Math.sin(this.time * 18) * .45 : 0));
    });
    p.legs.forEach((leg, i) => leg.rotation.set(hop > .1 ? -.35 : Math.sin(this.time * 5 + i * Math.PI) * .22, 0, 0));
    const blink = this.time % 3.7 > 3.52;
    p.pupils.forEach(pupil => { pupil.visible = !blink; });
    p.eyelids.forEach(lid => { lid.rotation.x = blink ? 0 : -Math.PI / 2.8; });
    p.mouth.scale.set(1, 1 + wave * .35 + scratch * .2, 1);
    p.shadow.visible = true;
    p.shadow.position.set(p.mesh.position.x, 1.525, p.mesh.position.z);
    p.shadow.scale.setScalar(1.05 - hop * .22);
    const desktop = this.camera.aspect > 1.15;
    this.camera.position.set(desktop ? -2 : 0, 5.2, 21);
    this.camera.lookAt(desktop ? -2.5 : .8, 2.65, 11);
  }

  dispose() {
    for (const pose of this.pose) {
      pose.object.position.copy(pose.position); pose.object.rotation.copy(pose.rotation);
      pose.object.scale.copy(pose.scale); pose.object.visible = pose.visible;
    }
    this.player.shadow.position.copy(this.shadowPose.position);
    this.player.shadow.scale.copy(this.shadowPose.scale);
    this.player.shadow.visible = this.shadowPose.visible;
    this.camera.position.copy(this.cameraPose.position);
    this.camera.quaternion.copy(this.cameraPose.quaternion);
  }
}
