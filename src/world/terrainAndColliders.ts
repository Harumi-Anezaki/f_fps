import * as THREE from 'three';
import { ISLAND_RADIUS, MAP_HALF_SIZE, WATER_LEVEL } from '../config/gameConstants';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  blocksBullets: boolean;
  isFloor?: boolean;
}

const SCRATCH_BOX = new THREE.Box3();
const SCRATCH_RAY = new THREE.Ray();
const SCRATCH_HIT = new THREE.Vector3();

export function getTerrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const edgeT = Math.max(0, Math.min(1, (dist - (ISLAND_RADIUS - 28)) / 42));
  const rolling =
    Math.sin(x * 0.017) * Math.cos(z * 0.015) * 4.6 +
    Math.sin((x + z) * 0.0085) * 3.8 +
    Math.cos(x * 0.036 - z * 0.029) * 1.4;
  // Flatten central town slightly for cleaner building placement
  const centerFlat = Math.max(0, Math.min(1, (Math.hypot(x, z) - 34) / 36));
  const roadX = Math.max(0, 1 - Math.abs(x) / 14);
  const roadZ = Math.max(0, 1 - Math.abs(z) / 14);
  const roadFlat = 1 - Math.max(roadX, roadZ) * 0.55;
  const h = (rolling * centerFlat * roadFlat + 2.4) * (1 - edgeT * edgeT) - edgeT * 5.8;
  return h;
}

export function isOnRoad(x: number, z: number): boolean {
  const dist = Math.hypot(x, z);
  if (dist > 145) return false;
  return Math.abs(x) < 7 || Math.abs(z) < 7;
}

export class ColliderRegistry {
  public readonly boxes: BoxCollider[] = [];

  public addBox(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    blocksBullets = true,
    isFloor = false,
  ): void {
    this.boxes.push({
      minX: cx - sx * 0.5,
      maxX: cx + sx * 0.5,
      minY: cy - sy * 0.5,
      maxY: cy + sy * 0.5,
      minZ: cz - sz * 0.5,
      maxZ: cz + sz * 0.5,
      blocksBullets,
      isFloor,
    });
  }

  public clear(): void {
    this.boxes.length = 0;
  }

  public resolveHorizontal(pos: THREE.Vector3, radius: number, entityHeight: number): boolean {
    let collided = false;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (b.isFloor) continue;
      if (pos.y + entityHeight <= b.minY + 0.08 || pos.y >= b.maxY - 0.12) continue;
      const clampedX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const clampedZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const dx = pos.x - clampedX;
      const dz = pos.z - clampedZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penBack = Math.abs(pos.z - b.minZ);
          const penFront = Math.abs(b.maxZ - pos.z);
          const m = Math.min(penLeft, penRight, penBack, penFront);
          if (m === penLeft) pos.x = b.minX - radius;
          else if (m === penRight) pos.x = b.maxX + radius;
          else if (m === penBack) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
    const maxCoord = MAP_HALF_SIZE - 8;
    pos.x = Math.max(-maxCoord, Math.min(maxCoord, pos.x));
    pos.z = Math.max(-maxCoord, Math.min(maxCoord, pos.z));
    return collided;
  }

  public getSupportHeight(x: number, z: number, currentY: number): number {
    let bestY = getTerrainHeight(x, z);
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.isFloor && b.maxY > bestY + 2.5) {
        // Allow standing on crates/roofs if feet are near or above top
        if (currentY + 0.55 < b.maxY) continue;
      }
      if (x >= b.minX - 0.15 && x <= b.maxX + 0.15 && z >= b.minZ - 0.15 && z <= b.maxZ + 0.15) {
        if (b.maxY <= currentY + 0.85 && b.maxY > bestY) {
          bestY = b.maxY;
        }
      }
    }
    return bestY;
  }

  public raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number {
    SCRATCH_RAY.origin.copy(origin);
    SCRATCH_RAY.direction.copy(dir);
    let closest = maxDist;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.blocksBullets) continue;
      SCRATCH_BOX.min.set(b.minX, b.minY, b.minZ);
      SCRATCH_BOX.max.set(b.maxX, b.maxY, b.maxZ);
      const hit = SCRATCH_RAY.intersectBox(SCRATCH_BOX, SCRATCH_HIT);
      if (hit) {
        const d = origin.distanceTo(hit);
        if (d < closest) closest = d;
      }
    }
    // Approximate terrain intersection by fixed ray marching
    const step = 4.5;
    for (let d = 2; d < closest; d += step) {
      const sx = origin.x + dir.x * d;
      const sy = origin.y + dir.y * d;
      const sz = origin.z + dir.z * d;
      if (sy <= getTerrainHeight(sx, sz)) {
        closest = Math.min(closest, d);
        break;
      }
    }
    return closest;
  }
}

export function createEnvironmentBase(scene: THREE.Scene): THREE.Group {
  const group = new THREE.Group();
  scene.background = new THREE.Color(0x9bc4e2);
  scene.fog = new THREE.FogExp2(0x9bc4e2, 0.0022);

  const hemi = new THREE.HemisphereLight(0xd9eeff, 0x4b5c3e, 0.9);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4dd, 1.35);
  sun.position.set(140, 210, 90);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 40;
  sun.shadow.camera.far = 520;
  const d = 180;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  group.add(sun);

  // Vertex-colored rolling terrain
  const segs = 100;
  const size = MAP_HALF_SIZE * 2;
  const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    if (isOnRoad(x, z) && y > WATER_LEVEL + 0.5) {
      tmpColor.setHex(0x8e7c5c);
    } else if (y < WATER_LEVEL + 1.2) {
      tmpColor.setHex(0xcab58a);
    } else if (y > 6.5) {
      tmpColor.setHex(0x63734d);
    } else {
      const patch = (Math.sin(x * 0.08) + Math.cos(z * 0.09)) * 0.04;
      tmpColor.setRGB(0.32 + patch, 0.48 + patch, 0.25 + patch * 0.5);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  const waterGeo = new THREE.PlaneGeometry(size * 2.2, size * 2.2);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x2d7aa6, transparent: true, opacity: 0.85 });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = WATER_LEVEL;
  group.add(water);

  scene.add(group);
  return group;
}
