import * as THREE from 'three';

export const lambert = (color: number, extra?: THREE.MeshLambertMaterialParameters) =>
  new THREE.MeshLambertMaterial({ color, ...extra });
