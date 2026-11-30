import * as THREE from 'three';
import bannerUrl from './assets/pato-lemus-banner.webp';

let sharedCleanTexture;
let sharedDirtyTexture;

function getBannerTexture(dirty = false) {
  if (!dirty && sharedCleanTexture) return sharedCleanTexture;
  if (dirty && sharedDirtyTexture) return sharedDirtyTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#12682c';
  ctx.fillRect(0, 0, 256, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;

  const paintDirtyStains = () => {
    if (!dirty) return;
    const stains = [
      { x: 52, y: 145, r: 26, c: '#4b2e13' },
      { x: 185, y: 210, r: 34, c: '#331d0a' },
      { x: 112, y: 315, r: 40, c: '#4b2e13' },
      { x: 75, y: 380, r: 22, c: '#5c3a1a' },
      { x: 195, y: 365, r: 25, c: '#331d0a' },
      { x: 138, y: 120, r: 16, c: '#5c3a1a' }
    ];
    stains.forEach(s => {
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(s.x - 4, s.y, 8, s.r * 1.9);
    });
  };

  paintDirtyStains();
  const image = new Image();
  image.onload = () => {
    // Pad with the artwork's cloth edge; keep the duck emblem square.
    ctx.drawImage(image, 0, 0, image.width, 8, 0, 0, 256, 512);
    ctx.drawImage(image, 0, 90, 256, 256);
    paintDirtyStains();
    tex.needsUpdate = true;
  };
  image.src = bannerUrl;
  if (dirty) sharedDirtyTexture = tex;
  else sharedCleanTexture = tex;
  return tex;
}

export function createLemusBanner(width = 2, height = 4, { dirty = false } = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, height / 2);
  shape.lineTo(width / 2, height / 2);
  shape.lineTo(width / 2, -height / 2);
  shape.lineTo(0, -height / 2 + height * 0.17);
  shape.lineTo(-width / 2, -height / 2);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape);
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < positions.count; i++) {
    uv.setXY(i, positions.getX(i) / width + 0.5, positions.getY(i) / height + 0.5);
  }
  const banner = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
    map: getBannerTexture(dirty), side: THREE.DoubleSide,
    emissive: 0x123b1c, emissiveIntensity: 0.16
  }));
  banner.name = 'pato-lemus-banner';
  return banner;
}
