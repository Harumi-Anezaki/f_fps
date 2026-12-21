import * as THREE from 'three';
import { ISLAND_RADIUS } from '../config/gameConstants';
import { ColliderRegistry, getTerrainHeight, isOnRoad } from './terrainAndColliders';

export interface WorldSpawnData {
  lootPoints: THREE.Vector3[];
  vehiclePoints: Array<{ x: number; z: number; yaw: number }>;
  group: THREE.Group;
}

function addBoxMesh(
  group: THREE.Group,
  colliders: ColliderRegistry,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  mat: THREE.Material,
  blocksBullets = true,
  isFloor = false,
): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = !isFloor;
  mesh.receiveShadow = true;
  group.add(mesh);
  colliders.addBox(cx, cy, cz, sx, sy, sz, blocksBullets, isFloor);
}

function buildEnterableHouse(
  group: THREE.Group,
  colliders: ColliderRegistry,
  cx: number,
  cz: number,
  w: number,
  d: number,
  wallH: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  floorMat: THREE.Material,
  lootPoints: THREE.Vector3[],
): void {
  const baseY = getTerrainHeight(cx, cz) + 0.15;
  const thick = 0.45;
  const doorW = 2.6;
  const doorH = 2.4;

  // Floor slab
  addBoxMesh(group, colliders, cx, baseY - 0.15, cz, w, 0.35, d, floorMat, true, true);
  // Roof slab
  addBoxMesh(group, colliders, cx, baseY + wallH + 0.15, cz, w + 0.6, 0.35, d + 0.6, roofMat, true, true);

  // Back wall (North, -Z) with small window gap
  const backWinW = 2.2;
  const sideSegW = Math.max(0.8, (w - backWinW) * 0.5);
  addBoxMesh(group, colliders, cx - (backWinW * 0.5 + sideSegW * 0.5), baseY + wallH * 0.5, cz - d * 0.5, sideSegW, wallH, thick, wallMat);
  addBoxMesh(group, colliders, cx + (backWinW * 0.5 + sideSegW * 0.5), baseY + wallH * 0.5, cz - d * 0.5, sideSegW, wallH, thick, wallMat);
  addBoxMesh(group, colliders, cx, baseY + 0.6, cz - d * 0.5, backWinW, 1.2, thick, wallMat);
  addBoxMesh(group, colliders, cx, baseY + wallH - 0.55, cz - d * 0.5, backWinW, 1.1, thick, wallMat);

  // Front wall (South, +Z) with open doorway
  const doorSideW = Math.max(0.8, (w - doorW) * 0.5);
  addBoxMesh(group, colliders, cx - (doorW * 0.5 + doorSideW * 0.5), baseY + wallH * 0.5, cz + d * 0.5, doorSideW, wallH, thick, wallMat);
  addBoxMesh(group, colliders, cx + (doorW * 0.5 + doorSideW * 0.5), baseY + wallH * 0.5, cz + d * 0.5, doorSideW, wallH, thick, wallMat);
  addBoxMesh(group, colliders, cx, baseY + doorH + (wallH - doorH) * 0.5, cz + d * 0.5, doorW, wallH - doorH, thick, wallMat);

  // Left & Right solid walls
  addBoxMesh(group, colliders, cx - w * 0.5, baseY + wallH * 0.5, cz, thick, wallH, d, wallMat);
  addBoxMesh(group, colliders, cx + w * 0.5, baseY + wallH * 0.5, cz, thick, wallH, d, wallMat);

  // Interior loot points
  lootPoints.push(new THREE.Vector3(cx - w * 0.24, baseY + 0.08, cz - d * 0.16));
  lootPoints.push(new THREE.Vector3(cx + w * 0.24, baseY + 0.08, cz + d * 0.1));
}

function buildContainer(
  group: THREE.Group,
  colliders: ColliderRegistry,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  lootPoints: THREE.Vector3[],
): void {
  const y = getTerrainHeight(cx, cz);
  addBoxMesh(group, colliders, cx, y + h * 0.5, cz, w, h, d, mat, true, false);
  lootPoints.push(new THREE.Vector3(cx + w * 0.5 + 1.8, getTerrainHeight(cx + w * 0.5 + 1.8, cz) + 0.1, cz));
}

function buildWatchtower(
  group: THREE.Group,
  colliders: ColliderRegistry,
  cx: number,
  cz: number,
  mat: THREE.Material,
  lootPoints: THREE.Vector3[],
): void {
  const y = getTerrainHeight(cx, cz);
  const legOffset = 2.6;
  const h = 5.4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBoxMesh(group, colliders, cx + sx * legOffset, y + h * 0.5, cz + sz * legOffset, 0.55, h, 0.55, mat);
    }
  }
  addBoxMesh(group, colliders, cx, y + h, cz, 6.2, 0.4, 6.2, mat, true, true);
  addBoxMesh(group, colliders, cx, y + h + 0.65, cz - 2.9, 6.2, 1.0, 0.35, mat);
  addBoxMesh(group, colliders, cx, y + h + 0.65, cz + 2.9, 6.2, 1.0, 0.35, mat);
  lootPoints.push(new THREE.Vector3(cx, y + 0.15, cz));
}

export function buildWorldGeometry(scene: THREE.Scene, colliders: ColliderRegistry): WorldSpawnData {
  const group = new THREE.Group();
  const lootPoints: THREE.Vector3[] = [];

  const wallLight = new THREE.MeshLambertMaterial({ color: 0xd0c6b5 });
  const wallWarm = new THREE.MeshLambertMaterial({ color: 0xbda78e });
  const roofDark = new THREE.MeshLambertMaterial({ color: 0x4b535c });
  const roofRust = new THREE.MeshLambertMaterial({ color: 0x6e4438 });
  const floorMat = new THREE.MeshLambertMaterial({ color: 0x77736d });
  const containerBlue = new THREE.MeshLambertMaterial({ color: 0x355c7d });
  const containerRed = new THREE.MeshLambertMaterial({ color: 0x8b4238 });
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x6f7375 });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c422c });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x376632 });

  // Central Town (中央市街)
  buildEnterableHouse(group, colliders, -19, -18, 12, 10, 4.0, wallLight, roofDark, floorMat, lootPoints);
  buildEnterableHouse(group, colliders, 19, -19, 13, 10, 4.2, wallWarm, roofRust, floorMat, lootPoints);
  buildEnterableHouse(group, colliders, -20, 20, 11, 11, 3.8, wallWarm, roofDark, floorMat, lootPoints);
  buildEnterableHouse(group, colliders, 20, 19, 12, 9, 4.0, wallLight, roofRust, floorMat, lootPoints);

  // North Warehouses (北倉庫群)
  buildEnterableHouse(group, colliders, -34, -108, 16, 12, 5.2, wallLight, roofDark, floorMat, lootPoints);
  buildEnterableHouse(group, colliders, 0, -124, 15, 11, 5.0, wallWarm, roofDark, floorMat, lootPoints);
  buildContainer(group, colliders, -18, -94, 7, 2.8, 3, containerBlue, lootPoints);
  buildContainer(group, colliders, -6, -104, 3, 2.8, 7, containerRed, lootPoints);

  // South Village (南集落)
  buildEnterableHouse(group, colliders, 16, 104, 11, 9, 3.8, wallWarm, roofRust, floorMat, lootPoints);
  buildEnterableHouse(group, colliders, 38, 116, 12, 10, 3.8, wallLight, roofDark, floorMat, lootPoints);
  buildContainer(group, colliders, 12, 124, 6.5, 2.7, 3, containerBlue, lootPoints);

  // East Watchtower (東監視塔)
  buildWatchtower(group, colliders, 112, -16, roofDark, lootPoints);
  buildEnterableHouse(group, colliders, 126, -2, 10, 9, 3.8, wallLight, roofDark, floorMat, lootPoints);
  buildContainer(group, colliders, 98, -22, 6, 2.6, 3, containerRed, lootPoints);

  // West Camp (西キャンプ)
  buildEnterableHouse(group, colliders, -110, 18, 12, 10, 4.0, wallWarm, roofRust, floorMat, lootPoints);
  buildContainer(group, colliders, -126, 34, 7, 2.8, 3, containerBlue, lootPoints);
  buildContainer(group, colliders, -96, 32, 3, 2.8, 7, containerRed, lootPoints);
  buildWatchtower(group, colliders, -108, 42, roofDark, lootPoints);

  // Natural cover: trees and boulders (deterministic pseudo-random)
  let seed = 1337;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.45, 3.6, 6);
  const crownGeo = new THREE.ConeGeometry(2.4, 5.2, 7);
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);

  for (let i = 0; i < 120; i++) {
    const angle = rand() * Math.PI * 2;
    const rad = 36 + rand() * (ISLAND_RADIUS - 58);
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    if (isOnRoad(x, z)) continue;
    // Avoid spawning inside compound centers
    if (
      Math.hypot(x + 18, z + 112) < 28 ||
      Math.hypot(x - 24, z - 112) < 26 ||
      Math.hypot(x - 114, z + 14) < 24 ||
      Math.hypot(x + 112, z - 22) < 24
    ) {
      continue;
    }
    const y = getTerrainHeight(x, z);
    if (y < 0.1) continue;

    if (i % 4 === 0) {
      const s = 1.6 + rand() * 2.2;
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.scale.set(s * 1.2, s * 0.78, s);
      rock.position.set(x, y + s * 0.4, z);
      rock.rotation.set(rand(), rand(), rand());
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
      colliders.addBox(x, y + s * 0.4, z, s * 1.7, s * 1.3, s * 1.5, true, false);
    } else {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, y + 1.8, z);
      trunk.castShadow = true;
      const crown = new THREE.Mesh(crownGeo, leafMat);
      crown.position.set(x, y + 5.2, z);
      crown.castShadow = true;
      group.add(trunk, crown);
      colliders.addBox(x, y + 1.9, z, 0.9, 3.8, 0.9, true, false);
    }
  }

  // Extra scattered outdoor loot crates along compounds
  const roadSpots = [
    new THREE.Vector3(0, getTerrainHeight(0, -40) + 0.1, -40),
    new THREE.Vector3(0, getTerrainHeight(0, 42) + 0.1, 42),
    new THREE.Vector3(52, getTerrainHeight(52, 0) + 0.1, 0),
    new THREE.Vector3(-54, getTerrainHeight(-54, 0) + 0.1, 0),
  ];
  lootPoints.push(...roadSpots);

  const vehiclePoints = [
    { x: 0, z: -28, yaw: 0 },
    { x: 0, z: 32, yaw: Math.PI },
    { x: 48, z: 4, yaw: Math.PI / 2 },
    { x: -48, z: -4, yaw: -Math.PI / 2 },
    { x: -10, z: -84, yaw: 0.4 },
    { x: 24, z: 86, yaw: -2.4 },
  ];

  scene.add(group);
  return { lootPoints, vehiclePoints, group };
}
