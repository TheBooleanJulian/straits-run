import * as THREE from 'three';

/** A soft round spot of light (or shade), from one colour in the middle to another at the rim: beam pools, contact shadows and lamp glare. */
export function pool(inner: string, outer: string): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31) as CanvasGradient | undefined; r?.addColorStop(0, inner); r?.addColorStop(1, outer); // the blank canvases in the tests have no gradients
  if (r) g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
